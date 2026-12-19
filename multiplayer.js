import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import {
  AVATARS,
  COLORS,
  EMOJIS,
  MATCH_FORMATS,
  PLAYER_ACCENTS,
  createSeededRng,
  generateRoomCode,
  getRoundDifficulty,
  normalizeRoomCode,
} from './js/config.js';

const MAX_ROOMS = 500;
const MAX_PLAYERS = 4;
const EMPTY_ROOM_TTL_MS = 10 * 60 * 1000;
const DISCONNECT_LOBBY_GRACE_MS = 45 * 1000;
const HEARTBEAT_MS = 25 * 1000;

function pickRandom(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

function sanitizeName(raw, fallback) {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, 14);
  return cleaned || fallback;
}

function sanitizeAvatar(raw, fallbackIdx = 0) {
  if (typeof raw === 'string' && AVATARS.includes(raw)) return raw;
  return AVATARS[fallbackIdx % AVATARS.length];
}

function isValidCode(code) {
  return typeof code === 'string' && /^[A-Z0-9]{4}$/.test(code);
}

export function attachMultiplayerServer(httpServer) {
  const wss = new WebSocketServer({
    server: httpServer,
    path: '/ws',
    maxPayload: 8192,
  });

  /** @type {Map<string, object>} */
  const rooms = new Map();
  /** @type {Map<string, { roomCode: string | null, ws: WebSocket | null, disconnectTimer: any }>} */
  const sessions = new Map();

  function send(ws, msg) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      try {
        ws.send(JSON.stringify(msg));
      } catch {
        // Ignore transient send errors
      }
    }
  }

  function broadcast(room, msg, excludeSessionId = null) {
    const json = JSON.stringify(msg);
    for (const sid of room.connectedSessions) {
      if (excludeSessionId && sid === excludeSessionId) continue;
      const sess = sessions.get(sid);
      if (sess?.ws && sess.ws.readyState === WebSocket.OPEN) {
        try {
          sess.ws.send(json);
        } catch {
          // Ignore send errors
        }
      }
    }
  }

  function serializeRoom(room, viewerSessionId) {
    const activePlayer = room.players[room.activePlayerIdx] || null;
    const canAct = Boolean(activePlayer && activePlayer.ownerSessionId === viewerSessionId);
    return {
      code: room.code,
      status: room.status, // 'lobby' | 'arena' | 'podium'
      format: room.format,
      totalRounds: room.totalRounds,
      hostSessionId: room.hostSessionId,
      isHost: room.hostSessionId === viewerSessionId,
      yourSessionId: viewerSessionId,
      onlineCount: room.connectedSessions.size,
      players: room.players.map((p, idx) => ({
        id: p.id,
        slotIdx: idx,
        name: p.name,
        avatar: p.avatar,
        accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
        isHost: p.ownerSessionId === room.hostSessionId && !p.isLocal,
        isLocal: Boolean(p.isLocal),
        isYou: p.ownerSessionId === viewerSessionId && !p.isLocal,
        isOwnedByYou: p.ownerSessionId === viewerSessionId,
        online: p.isLocal
          ? room.connectedSessions.has(p.ownerSessionId)
          : room.connectedSessions.has(p.ownerSessionId),
        score: p.score,
        streak: p.streak,
        bestStreak: p.bestStreak,
        speedBonusTotal: p.speedBonusTotal,
        trapsPlanted: p.trapsPlanted,
        lives: p.lives,
        maxLives: p.maxLives,
        peeks: p.peeks,
        eliminated: p.eliminated,
      })),
      match:
        room.status === 'lobby'
          ? null
          : {
              matchNumber: room.matchNumber,
              round: room.round,
              activePlayerIdx: room.activePlayerIdx,
              phase: room.phase,
              canAct,
              currentSequence: room.phase === 'handoff' ? [] : room.currentSequence,
              currentEmojis: room.phase === 'watch' ? room.currentEmojis : [],
              clickedColors: room.clickedColors,
              tricksterChainLength: room.tricksterChain.length,
              hasPlantedTrap: Boolean(room.plantedTrap),
              turnDurationMs: room.turnDurationMs,
              turnRemainingMs:
                room.phase === 'repeat' && room.turnStartTime > 0
                  ? Math.max(0, room.turnDurationMs - (Date.now() - room.turnStartTime))
                  : 0,
              seqSettings: room.seqSettings,
              // Never reveal planted trap emoji to the victim before playback
              lastOutcome: room.lastOutcome,
              roastIndex: room.roastIndex,
              winQuipIndex: room.winQuipIndex,
              turnToken: room.turnToken,
              playbackId: room.playbackId,
            },
    };
  }

  function broadcastRoomState(room, eventType = 'ROOM_STATE', extra = null) {
    for (const sid of room.connectedSessions) {
      const sess = sessions.get(sid);
      if (sess?.ws && sess.ws.readyState === WebSocket.OPEN) {
        send(sess.ws, {
          type: eventType,
          room: serializeRoom(room, sid),
          ...(extra || {}),
        });
      }
    }
  }

  function clearRoomTimer(room) {
    if (room.phaseTimer) {
      clearTimeout(room.phaseTimer);
      room.phaseTimer = null;
    }
  }

  function scheduleCleanupIfEmpty(room) {
    if (room.cleanupTimer) {
      clearTimeout(room.cleanupTimer);
      room.cleanupTimer = null;
    }
    if (room.connectedSessions.size === 0) {
      room.cleanupTimer = setTimeout(() => {
        if (room.connectedSessions.size === 0) {
          clearRoomTimer(room);
          rooms.delete(room.code);
        }
      }, EMPTY_ROOM_TTL_MS);
    }
  }

  function reassignAccentsAndIds(room) {
    room.players.forEach((p, idx) => {
      p.id = `p${idx + 1}`;
      p.accent = PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length];
    });
  }

  function generateUniqueRoomCode() {
    for (let i = 0; i < 40; i++) {
      const candidate = generateRoomCode();
      if (!rooms.has(candidate)) return candidate;
    }
    return generateRoomCode();
  }

  function populateDistractionEmojis(sequence, targetEmojiCount, rng) {
    const emojis = [];
    const seqLen = sequence.length;
    if (seqLen === 0) return emojis;

    const pool = [...EMOJIS].sort(() => rng() - 0.5);
    let attempts = 0;
    while (emojis.length < targetEmojiCount && attempts < 55) {
      attempts++;
      const step = Math.floor(rng() * seqLen);
      const litColor = sequence[step];
      const candidateColors =
        rng() < 0.84 ? COLORS.filter((c) => c !== litColor) : COLORS;
      const decoyColor = pickRandom(candidateColors, rng);
      const emoji = pool[emojis.length % pool.length];

      const duplicate = emojis.some(
        (e) => e.iteration === step && e.color === decoyColor
      );
      const stepCount = emojis.filter((e) => e.iteration === step).length;
      if (!duplicate && stepCount < 2) {
        emojis.push({ iteration: step, color: decoyColor, emoji });
      }
    }
    return emojis;
  }

  function buildTurnSequence(room) {
    room.clickedColors = [];
    if (room.format === 'trickster') {
      room.currentSequence = [...room.tricksterChain];
      const seqLen = room.currentSequence.length;
      const rng = createSeededRng(
        `${room.code}-m${room.matchNumber}-t${seqLen}-${room.activePlayerIdx}`
      );
      const settings = getRoundDifficulty(Math.max(1, seqLen - 1));
      const emojis = populateDistractionEmojis(
        room.currentSequence,
        settings.emojiCount,
        rng
      );
      if (room.plantedTrap) {
        const lastStep = seqLen - 1;
        const filtered = emojis.filter(
          (e) => !(e.iteration === lastStep && e.color === room.plantedTrap.color)
        );
        filtered.push({
          iteration: lastStep,
          color: room.plantedTrap.color,
          emoji: room.plantedTrap.emoji,
        });
        room.currentEmojis = filtered;
      } else {
        room.currentEmojis = emojis;
      }
      room.seqSettings = settings;
      return settings;
    }

    const rng = createSeededRng(
      `${room.code}-m${room.matchNumber}-r${room.round}-a${room.attemptNumber}-p${room.activePlayerIdx}`
    );
    const settings = getRoundDifficulty(room.round);
    const seq = [];
    for (let i = 0; i < settings.count; i++) {
      seq.push(pickRandom(COLORS, rng));
    }
    room.currentSequence = seq;
    room.currentEmojis = populateDistractionEmojis(seq, settings.emojiCount, rng);
    room.seqSettings = settings;
    return settings;
  }

  function getMultiplier(streak) {
    if (streak >= 5) return 3;
    if (streak >= 2) return 2;
    return 1;
  }

  function getNextAlivePlayerIndex(room, fromIdx) {
    const total = room.players.length;
    for (let offset = 1; offset <= total; offset++) {
      const candidate = (fromIdx + offset) % total;
      if (!room.players[candidate].eliminated) {
        return candidate;
      }
    }
    return fromIdx;
  }

  function prepareTurn(room) {
    clearRoomTimer(room);
    room.turnToken++;
    room.lastOutcome = null;
    room.turnStartTime = 0;
    room.turnDurationMs = 0;
    buildTurnSequence(room);
    room.phase = 'handoff';
    broadcastRoomState(room, 'TURN_HANDOFF');
  }

  function startSequencePlayback(room, isPeek = false) {
    clearRoomTimer(room);
    room.turnToken++;
    const token = room.turnToken;
    room.playbackId++;
    room.phase = 'watch';
    room.clickedColors = [];
    room.turnStartTime = 0;
    room.turnDurationMs = 0;

    const settings = room.seqSettings || getRoundDifficulty(room.round);
    const gapMs = Math.max(150, settings.pauseTime - settings.displayTime);
    const totalPlaybackMs =
      360 +
      room.currentSequence.length * settings.displayTime +
      Math.max(0, room.currentSequence.length - 1) * gapMs +
      160;

    broadcastRoomState(room, 'SEQUENCE_PLAY', { isPeek });

    room.phaseTimer = setTimeout(() => {
      if (room.status !== 'arena' || room.turnToken !== token) return;
      room.phase = 'repeat';
      room.turnStartTime = Date.now();
      room.turnDurationMs = settings.turnTimeMs;
      broadcastRoomState(room, 'PHASE_REPEAT');
    }, totalPlaybackMs);
  }

  function advanceAfterTurn(room, didWin) {
    if (room.format === 'trickster') {
      const alive = room.players.filter((p) => !p.eliminated);
      if (alive.length <= 1) {
        if (alive[0]) alive[0].score += 25;
        room.status = 'podium';
        room.phase = 'podium';
        clearRoomTimer(room);
        broadcastRoomState(room, 'MATCH_PODIUM');
        return;
      }
      room.activePlayerIdx = getNextAlivePlayerIndex(room, room.activePlayerIdx);
      prepareTurn(room);
      return;
    }

    if (room.activePlayerIdx < room.players.length - 1) {
      room.activePlayerIdx++;
      prepareTurn(room);
      return;
    }

    if (room.round < room.totalRounds) {
      room.round++;
      room.activePlayerIdx = 0;
      prepareTurn(room);
      return;
    }

    room.status = 'podium';
    room.phase = 'podium';
    clearRoomTimer(room);
    broadcastRoomState(room, 'MATCH_PODIUM', { lastDidWin: didWin });
  }

  function detachSessionFromRoom(sessionId, { removeSeat = false } = {}) {
    const sess = sessions.get(sessionId);
    if (!sess || !sess.roomCode) return;

    const room = rooms.get(sess.roomCode);
    sess.roomCode = null;
    if (!room) return;

    room.connectedSessions.delete(sessionId);

    if (removeSeat) {
      const prevHost = room.hostSessionId;
      // Remove player's remote seat (and any local seats owned by them) in lobby
      if (room.status === 'lobby') {
        room.players = room.players.filter((p) => p.ownerSessionId !== sessionId);
        reassignAccentsAndIds(room);
      } else {
        // In active match, mark their seats eliminated so match doesn't deadlock
        let activeRemoved = false;
        room.players.forEach((p, idx) => {
          if (p.ownerSessionId === sessionId) {
            p.eliminated = true;
            if (idx === room.activePlayerIdx) activeRemoved = true;
          }
        });
        if (activeRemoved && room.status === 'arena') {
          const alive = room.players.filter((p) => !p.eliminated);
          if (alive.length <= 1) {
            room.status = 'podium';
            room.phase = 'podium';
            clearRoomTimer(room);
          } else {
            room.activePlayerIdx = getNextAlivePlayerIndex(room, room.activePlayerIdx);
            prepareTurn(room);
          }
        }
      }

      if (prevHost === sessionId) {
        const nextHostSeat = room.players.find(
          (p) => !p.isLocal && room.connectedSessions.has(p.ownerSessionId)
        );
        if (nextHostSeat) {
          room.hostSessionId = nextHostSeat.ownerSessionId;
        } else {
          const anySid = room.connectedSessions.values().next().value;
          if (anySid) room.hostSessionId = anySid;
        }
      }
    }

    if (room.connectedSessions.size === 0) {
      scheduleCleanupIfEmpty(room);
    } else {
      broadcastRoomState(room, 'ROOM_STATE');
    }
  }

  function handleMessage(ws, sessionId, raw) {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    const sess = sessions.get(sessionId);
    if (!sess) return;

    // Ping/keepalive from client
    if (msg.type === 'PING') {
      send(ws, { type: 'PONG' });
      return;
    }

    // CREATE ROOM
    if (msg.type === 'ROOM_CREATE') {
      detachSessionFromRoom(sessionId, { removeSeat: true });

      if (rooms.size >= MAX_ROOMS) {
        send(ws, { type: 'ROOM_ERROR', error: 'server_full' });
        return;
      }

      const code = generateUniqueRoomCode();
      const name = sanitizeName(msg.name, 'Player 1');
      const avatar = sanitizeAvatar(msg.avatar, 0);
      const format =
        msg.format === 'trickster' ? 'trickster' : 'showdown';
      const totalRounds = Number(msg.totalRounds) === 5 ? 5 : 3;

      const room = {
        code,
        status: 'lobby',
        format,
        totalRounds,
        hostSessionId: sessionId,
        connectedSessions: new Set([sessionId]),
        players: [
          {
            id: 'p1',
            ownerSessionId: sessionId,
            isLocal: false,
            name,
            avatar,
            accent: PLAYER_ACCENTS[0],
            score: 0,
            streak: 0,
            bestStreak: 0,
            speedBonusTotal: 0,
            trapsPlanted: 0,
            lives: 0,
            maxLives: 0,
            peeks: 1,
            eliminated: false,
          },
        ],
        matchNumber: 0,
        round: 1,
        attemptNumber: 0,
        activePlayerIdx: 0,
        phase: 'idle',
        turnToken: 0,
        playbackId: 0,
        currentSequence: [],
        currentEmojis: [],
        clickedColors: [],
        tricksterChain: [],
        plantedTrap: null,
        seqSettings: null,
        turnStartTime: 0,
        turnDurationMs: 0,
        lastOutcome: null,
        roastIndex: 0,
        winQuipIndex: 0,
        phaseTimer: null,
        cleanupTimer: null,
      };

      rooms.set(code, room);
      sess.roomCode = code;
      send(ws, {
        type: 'ROOM_CREATED',
        room: serializeRoom(room, sessionId),
      });
      return;
    }

    // JOIN EXISTING ROOM
    if (msg.type === 'ROOM_JOIN') {
      const code = normalizeRoomCode(msg.code);
      if (!isValidCode(code)) {
        send(ws, { type: 'ROOM_ERROR', error: 'invalid_code', code });
        return;
      }

      const room = rooms.get(code);
      if (!room) {
        send(ws, { type: 'ROOM_ERROR', error: 'not_found', code });
        return;
      }

      // Check if reconnecting to an existing seat in this room
      const existingSeat = room.players.find(
        (p) => !p.isLocal && p.ownerSessionId === sessionId
      );

      if (existingSeat) {
        if (sess.roomCode && sess.roomCode !== code) {
          detachSessionFromRoom(sessionId, { removeSeat: true });
        }
        if (room.cleanupTimer) {
          clearTimeout(room.cleanupTimer);
          room.cleanupTimer = null;
        }
        sess.roomCode = code;
        room.connectedSessions.add(sessionId);
        broadcastRoomState(room, 'ROOM_JOINED', { joinedSessionId: sessionId });
        return;
      }

      if (room.status !== 'lobby') {
        send(ws, { type: 'ROOM_ERROR', error: 'already_started', code });
        return;
      }

      if (room.players.length >= MAX_PLAYERS) {
        send(ws, { type: 'ROOM_ERROR', error: 'room_full', code });
        return;
      }

      if (sess.roomCode && sess.roomCode !== code) {
        detachSessionFromRoom(sessionId, { removeSeat: true });
      }
      if (room.cleanupTimer) {
        clearTimeout(room.cleanupTimer);
        room.cleanupTimer = null;
      }

      const idx = room.players.length;
      const usedAvatars = new Set(room.players.map((p) => p.avatar));
      const requestedAvatar =
        typeof msg.avatar === 'string' && AVATARS.includes(msg.avatar)
          ? msg.avatar
          : null;
      const avatar =
        requestedAvatar && !usedAvatars.has(requestedAvatar)
          ? requestedAvatar
          : AVATARS.find((a) => !usedAvatars.has(a)) || AVATARS[idx % AVATARS.length];
      const name = sanitizeName(msg.name, `Player ${idx + 1}`);

      room.players.push({
        id: `p${idx + 1}`,
        ownerSessionId: sessionId,
        isLocal: false,
        name,
        avatar,
        accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
        score: 0,
        streak: 0,
        bestStreak: 0,
        speedBonusTotal: 0,
        trapsPlanted: 0,
        lives: 0,
        maxLives: 0,
        peeks: 1,
        eliminated: false,
      });
      reassignAccentsAndIds(room);

      sess.roomCode = code;
      room.connectedSessions.add(sessionId);
      broadcastRoomState(room, 'ROOM_JOINED', { joinedSessionId: sessionId });
      return;
    }

    // All remaining actions require being in a room
    const room = sess.roomCode ? rooms.get(sess.roomCode) : null;
    if (!room) return;

    if (msg.type === 'ROOM_LEAVE') {
      detachSessionFromRoom(sessionId, { removeSeat: true });
      send(ws, { type: 'ROOM_LEFT' });
      return;
    }

    // LOBBY: Add local pass-and-play player (host only)
    if (msg.type === 'LOBBY_ADD_LOCAL') {
      if (room.status !== 'lobby') return;
      if (room.hostSessionId !== sessionId) return;
      if (room.players.length >= MAX_PLAYERS) return;

      const idx = room.players.length;
      const usedAvatars = new Set(room.players.map((p) => p.avatar));
      const avatar =
        AVATARS.find((a) => !usedAvatars.has(a)) || AVATARS[idx % AVATARS.length];
      const name = sanitizeName(msg.name, `Player ${idx + 1}`);

      room.players.push({
        id: `p${idx + 1}`,
        ownerSessionId: sessionId,
        isLocal: true,
        name,
        avatar,
        accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
        score: 0,
        streak: 0,
        bestStreak: 0,
        speedBonusTotal: 0,
        trapsPlanted: 0,
        lives: 0,
        maxLives: 0,
        peeks: 1,
        eliminated: false,
      });
      reassignAccentsAndIds(room);
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // LOBBY: Update player name/avatar (seat owner or host for local seats)
    if (msg.type === 'LOBBY_UPDATE_PLAYER') {
      if (room.status !== 'lobby') return;
      const slotIdx = Number(msg.slotIdx);
      const seat = room.players[slotIdx];
      if (!seat) return;
      const allowed = seat.ownerSessionId === sessionId;
      if (!allowed) return;

      if (typeof msg.name === 'string') {
        seat.name = sanitizeName(msg.name, `Player ${slotIdx + 1}`);
      }
      if (typeof msg.avatar === 'string' && AVATARS.includes(msg.avatar)) {
        seat.avatar = msg.avatar;
      }
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // LOBBY: Remove player (host removes local/any non-host seat)
    if (msg.type === 'LOBBY_REMOVE_PLAYER') {
      if (room.status !== 'lobby') return;
      if (room.hostSessionId !== sessionId) return;
      const slotIdx = Number(msg.slotIdx);
      const seat = room.players[slotIdx];
      if (!seat) return;
      // Don't let host accidentally delete their own primary seat
      if (!seat.isLocal && seat.ownerSessionId === sessionId) return;

      room.players.splice(slotIdx, 1);
      reassignAccentsAndIds(room);

      if (!seat.isLocal) {
        const kickedSess = sessions.get(seat.ownerSessionId);
        if (kickedSess && kickedSess.roomCode === room.code) {
          kickedSess.roomCode = null;
          room.connectedSessions.delete(seat.ownerSessionId);
          send(kickedSess.ws, { type: 'ROOM_ERROR', error: 'kicked', code: room.code });
        }
      }
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // LOBBY: Update format / round count (host only)
    if (msg.type === 'LOBBY_SETTINGS') {
      if (room.status !== 'lobby') return;
      if (room.hostSessionId !== sessionId) return;
      if (msg.format === 'showdown' || msg.format === 'trickster') {
        room.format = msg.format;
      }
      if (Number(msg.totalRounds) === 3 || Number(msg.totalRounds) === 5) {
        room.totalRounds = Number(msg.totalRounds);
      }
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // HOST: Reroll room code in lobby
    if (msg.type === 'LOBBY_REROLL_CODE') {
      if (room.status !== 'lobby') return;
      if (room.hostSessionId !== sessionId) return;
      const oldCode = room.code;
      const newCode = generateUniqueRoomCode();
      rooms.delete(oldCode);
      room.code = newCode;
      rooms.set(newCode, room);
      for (const sid of room.connectedSessions) {
        const s = sessions.get(sid);
        if (s) s.roomCode = newCode;
      }
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // HOST: Launch match (or rematch)
    if (msg.type === 'MATCH_START') {
      if (room.hostSessionId !== sessionId) return;
      if (room.players.length < 2) {
        send(ws, { type: 'ROOM_ERROR', error: 'need_players', code: room.code });
        return;
      }
      const formatCfg = MATCH_FORMATS[room.format] || MATCH_FORMATS.showdown;
      clearRoomTimer(room);
      room.matchNumber++;
      room.status = 'arena';
      room.round = 1;
      room.attemptNumber = 0;
      room.activePlayerIdx = 0;
      room.clickedColors = [];
      room.plantedTrap = null;

      room.players.forEach((p) => {
        p.score = 0;
        p.streak = 0;
        p.bestStreak = 0;
        p.speedBonusTotal = 0;
        p.trapsPlanted = 0;
        p.lives = formatCfg.livesPerPlayer;
        p.maxLives = formatCfg.livesPerPlayer;
        p.peeks = 1;
        p.eliminated = false;
      });

      if (room.format === 'trickster') {
        const rng = createSeededRng(`${room.code}-m${room.matchNumber}-trickster-init`);
        room.tricksterChain = [pickRandom(COLORS, rng), pickRandom(COLORS, rng)];
      } else {
        room.tricksterChain = [];
      }

      prepareTurn(room);
      return;
    }

    // HOST: Return everyone to lobby from podium/arena
    if (msg.type === 'RETURN_TO_LOBBY') {
      if (room.hostSessionId !== sessionId) return;
      clearRoomTimer(room);
      room.status = 'lobby';
      room.phase = 'idle';
      room.turnToken++;
      room.plantedTrap = null;
      broadcastRoomState(room, 'ROOM_STATE');
      return;
    }

    // === Gameplay Actions (Strictly validated against active turn owner!) ===
    if (room.status !== 'arena') return;
    const activePlayer = room.players[room.activePlayerIdx];
    if (!activePlayer || activePlayer.ownerSessionId !== sessionId) return;

    if (msg.type === 'TURN_READY') {
      if (room.phase !== 'handoff') return;
      startSequencePlayback(room, false);
      return;
    }

    if (msg.type === 'TURN_PEEK') {
      if (room.phase !== 'repeat') return;
      if (activePlayer.peeks <= 0) return;
      activePlayer.peeks--;
      startSequencePlayback(room, true);
      return;
    }

    if (msg.type === 'PAD_TAP') {
      if (room.phase !== 'repeat') return;
      if (!COLORS.includes(msg.color)) return;

      const color = msg.color;
      const stepIndex = room.clickedColors.length;
      const expectedColor = room.currentSequence[stepIndex];
      room.clickedColors.push(color);

      // Broadcast live tap flash so everyone watching sees the tap immediately
      broadcast(room, {
        type: 'PAD_FLASH',
        color,
        stepIndex,
        isCorrect: color === expectedColor,
        turnToken: room.turnToken,
        fromSessionId: sessionId,
      });

      if (color !== expectedColor) {
        clearRoomTimer(room);
        room.phase = 'feedback';
        const token = ++room.turnToken;
        activePlayer.streak = 0;

        let brokenHeartIdx = null;
        if (activePlayer.maxLives > 0) {
          activePlayer.lives = Math.max(0, activePlayer.lives - 1);
          brokenHeartIdx = activePlayer.lives;
          if (activePlayer.lives <= 0) {
            activePlayer.eliminated = true;
          }
        }

        room.roastIndex = Math.floor(Math.random() * 12);
        room.lastOutcome = {
          kind: 'mistake',
          playerIdx: room.activePlayerIdx,
          stepIndex,
          expectedColor,
          eliminated: activePlayer.eliminated,
          livesLeft: activePlayer.lives,
          brokenHeartIdx,
          roastIndex: room.roastIndex,
        };

        broadcastRoomState(room, 'TURN_RESULT');

        room.phaseTimer = setTimeout(() => {
          if (room.status !== 'arena' || room.turnToken !== token) return;
          room.plantedTrap = null;
          advanceAfterTurn(room, false);
        }, 1900);
        return;
      }

      // Check full sequence completed!
      if (room.clickedColors.length === room.currentSequence.length) {
        clearRoomTimer(room);
        room.phase = 'feedback';
        const token = ++room.turnToken;

        activePlayer.streak++;
        if (activePlayer.streak > activePlayer.bestStreak) {
          activePlayer.bestStreak = activePlayer.streak;
        }
        const mult = getMultiplier(activePlayer.streak);
        const ratio =
          room.turnDurationMs > 0
            ? Math.max(0, 1 - (Date.now() - room.turnStartTime) / room.turnDurationMs)
            : 0;
        const speedBonus = Math.round(ratio * 8);
        activePlayer.speedBonusTotal += speedBonus;
        const earned = (10 + speedBonus) * mult;
        activePlayer.score += earned;
        room.winQuipIndex = Math.floor(Math.random() * 6);

        room.lastOutcome = {
          kind: 'win',
          playerIdx: room.activePlayerIdx,
          earned,
          speedBonus,
          mult,
          streak: activePlayer.streak,
          winQuipIndex: room.winQuipIndex,
        };

        broadcastRoomState(room, 'TURN_RESULT');

        room.phaseTimer = setTimeout(() => {
          if (room.status !== 'arena' || room.turnToken !== token) return;
          if (room.format === 'trickster') {
            room.phase = 'sabotage-color';
            room.lastOutcome = null;
            broadcastRoomState(room, 'SABOTAGE_PHASE');
          } else {
            advanceAfterTurn(room, true);
          }
        }, 900);
      }
      return;
    }

    if (msg.type === 'SABOTAGE_COLOR') {
      if (room.phase !== 'sabotage-color') return;
      if (!COLORS.includes(msg.color)) return;
      room.tricksterChain.push(msg.color);
      room.phase = 'feedback';
      const token = ++room.turnToken;

      broadcast(room, {
        type: 'PAD_FLASH',
        color: msg.color,
        isCorrect: true,
        turnToken: room.turnToken,
        fromSessionId: sessionId,
      });

      broadcastRoomState(room, 'ROOM_STATE');

      room.phaseTimer = setTimeout(() => {
        if (room.status !== 'arena' || room.turnToken !== token) return;
        room.phase = 'sabotage-trap';
        broadcastRoomState(room, 'SABOTAGE_PHASE');
      }, 360);
      return;
    }

    if (msg.type === 'SABOTAGE_TRAP') {
      if (room.phase !== 'sabotage-trap') return;
      if (!COLORS.includes(msg.color)) return;
      const emoji = pickRandom(EMOJIS);
      room.plantedTrap = { color: msg.color, emoji };
      activePlayer.trapsPlanted++;
      room.phase = 'feedback';
      const token = ++room.turnToken;

      // Only reveal trap emoji preview to the player who planted it!
      send(ws, {
        type: 'TRAP_ARMED_PREVIEW',
        color: msg.color,
        emoji,
      });
      broadcastRoomState(room, 'TRAP_ARMED');

      room.phaseTimer = setTimeout(() => {
        if (room.status !== 'arena' || room.turnToken !== token) return;
        advanceAfterTurn(room, true);
      }, 650);
      return;
    }

    if (msg.type === 'SABOTAGE_SKIP') {
      if (room.phase !== 'sabotage-trap') return;
      room.plantedTrap = null;
      advanceAfterTurn(room, true);
    }
  }

  wss.on('connection', (ws, req) => {
    // Allow resuming an existing session token passed via query string
    let sessionId = null;
    try {
      const url = new URL(req.url || '/ws', 'http://localhost');
      const tokenParam = url.searchParams.get('sid');
      if (
        tokenParam &&
        /^[a-f0-9-]{20,64}$/i.test(tokenParam) &&
        sessions.has(tokenParam)
      ) {
        sessionId = tokenParam;
      }
    } catch {
      // Ignore malformed query string
    }

    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessions.set(sessionId, {
        roomCode: null,
        ws,
        disconnectTimer: null,
      });
    } else {
      const existing = sessions.get(sessionId);
      if (existing.disconnectTimer) {
        clearTimeout(existing.disconnectTimer);
        existing.disconnectTimer = null;
      }
      existing.ws = ws;
      if (existing.roomCode) {
        const room = rooms.get(existing.roomCode);
        if (room) {
          if (room.cleanupTimer) {
            clearTimeout(room.cleanupTimer);
            room.cleanupTimer = null;
          }
          room.connectedSessions.add(sessionId);
          send(ws, {
            type: 'WELCOME',
            sessionId,
            room: serializeRoom(room, sessionId),
          });
          broadcastRoomState(room, 'ROOM_STATE');
        }
      }
    }

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    const curSess = sessions.get(sessionId);
    if (!curSess?.roomCode) {
      send(ws, { type: 'WELCOME', sessionId, room: null });
    }

    ws.on('message', (data) => {
      handleMessage(ws, sessionId, data);
    });

    ws.on('close', () => {
      const s = sessions.get(sessionId);
      if (!s || s.ws !== ws) return;
      s.ws = null;

      if (s.roomCode) {
        const room = rooms.get(s.roomCode);
        if (room) {
          room.connectedSessions.delete(sessionId);
          broadcastRoomState(room, 'ROOM_STATE');
          scheduleCleanupIfEmpty(room);

          // Give mobile devices a grace window to reconnect before freeing lobby seat
          s.disconnectTimer = setTimeout(() => {
            if (!s.ws && s.roomCode) {
              detachSessionFromRoom(sessionId, { removeSeat: true });
            }
            if (!s.ws) {
              sessions.delete(sessionId);
            }
          }, DISCONNECT_LOBBY_GRACE_MS);
          return;
        }
      }
      sessions.delete(sessionId);
    });
  });

  // Periodic ping/pong to clear silently dropped mobile sockets
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, HEARTBEAT_MS);

  wss.on('close', () => {
    clearInterval(heartbeat);
  });

  return {
    getStats: () => ({
      rooms: rooms.size,
      sessions: sessions.size,
    }),
  };
}
