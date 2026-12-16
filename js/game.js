import {
  AVATARS,
  COLOR_META,
  COLORS,
  DEFAULT_PLAYER_PRESETS,
  ELIMINATED_ROASTS,
  EMOJIS,
  LAST_HEART_ROASTS,
  MATCH_FORMATS,
  MISS_QUIPS,
  PLAYER_ACCENTS,
  STORAGE_KEYS,
  WIN_QUIPS,
  createSeededRng,
  generateRoomCode,
  getRoundDifficulty,
  normalizeRoomCode,
} from './config.js?v=4';
import { createSoundEngine } from './audio.js?v=4';
import { createRoomSync } from './room.js?v=4';
import {
  animateArenaFeedback,
  animateColorActive,
  animateColorIdle,
  animateEmojiHide,
  animateEmojiShow,
  animateHeartBreak,
  animateLogoBeat,
  animateProgressNode,
  celebrateLogo,
  closeTopLayer,
  launchConfetti,
  pickRandom,
  setupDialogEnhancements,
  showFloatingDelta,
  transitionToScreen,
  triggerRipple,
} from './animations.js?v=4';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadSoloBest() {
  try {
    const v3 = Number.parseInt(localStorage.getItem(STORAGE_KEYS.soloBest), 10);
    const legacy = Number.parseInt(
      localStorage.getItem(STORAGE_KEYS.legacyBest),
      10
    );
    return Math.max(
      Number.isFinite(v3) ? v3 : 0,
      Number.isFinite(legacy) ? legacy : 0,
      0
    );
  } catch {
    return 0;
  }
}

function saveSoloBest(score) {
  try {
    localStorage.setItem(STORAGE_KEYS.soloBest, String(score));
  } catch {
    // Ignore storage errors
  }
}

function loadShapesPref() {
  try {
    return localStorage.getItem(STORAGE_KEYS.shapes) === 'true';
  } catch {
    return false;
  }
}

function saveShapesPref(val) {
  try {
    localStorage.setItem(STORAGE_KEYS.shapes, String(val));
  } catch {
    // Ignore storage errors
  }
}

function loadSavedRoster() {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.savedPlayers);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length >= 2 && parsed.length <= 4) {
      return parsed.map((p, idx) => ({
        id: `p${idx + 1}`,
        name:
          String(p.name || DEFAULT_PLAYER_PRESETS[idx].name)
            .trim()
            .slice(0, 14) || DEFAULT_PLAYER_PRESETS[idx].name,
        avatar: AVATARS.includes(p.avatar)
          ? p.avatar
          : DEFAULT_PLAYER_PRESETS[idx].avatar,
        accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
      }));
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

function saveRoster(roster) {
  try {
    localStorage.setItem(
      STORAGE_KEYS.savedPlayers,
      JSON.stringify(roster.map(({ name, avatar }) => ({ name, avatar })))
    );
  } catch {
    // Ignore storage errors
  }
}

export function createPomicApp(elements) {
  const sound = createSoundEngine();

  const initialRoster = loadSavedRoster() || [
    {
      id: 'p1',
      name: DEFAULT_PLAYER_PRESETS[0].name,
      avatar: DEFAULT_PLAYER_PRESETS[0].avatar,
      accent: PLAYER_ACCENTS[0],
    },
    {
      id: 'p2',
      name: DEFAULT_PLAYER_PRESETS[1].name,
      avatar: DEFAULT_PLAYER_PRESETS[1].avatar,
      accent: PLAYER_ACCENTS[1],
    },
  ];

  const state = {
    view: 'home', // 'home' | 'lobby' | 'arena' | 'podium'
    format: 'showdown', // 'showdown' | 'trickster' | 'solo'
    totalRounds: 3,
    roomCode: generateRoomCode(),
    matchNumber: 1,
    peerCount: 1,
    showShapes: loadShapesPref(),
    soloBest: loadSoloBest(),
    beatSoloBest: false,

    // Lobby roster (2-4 players)
    lobbyPlayers: initialRoster,

    // Active match runtime
    players: [],
    activePlayerIdx: 0,
    round: 1,
    attemptNumber: 0,
    phase: 'idle', // 'handoff' | 'watch' | 'repeat' | 'sabotage-color' | 'sabotage-trap' | 'feedback'
    token: 0,
    currentSequence: [],
    currentEmojis: [],
    clickedColors: [],
    tricksterChain: [],
    plantedTrap: null, // { color, emoji }

    turnStartTime: 0,
    turnDurationMs: 0,
    timerRafId: null,
  };

  const padMap = {};
  const emojiMap = {};
  COLORS.forEach((c) => {
    padMap[c] = document.querySelector(`.jewel-pad[data-color="${c}"]`);
    emojiMap[c] = document.querySelector(`.pad-emoji[data-emoji-color="${c}"]`);
  });

  // === Room Code & Multi-Tab Sync ===
  const roomSync = createRoomSync({
    onPeerEvent(msg) {
      state.peerCount = msg.peerCount || 1;
      renderSyncBadge();

      if (msg.type === 'PEER_HELLO' && state.view === 'lobby') {
        broadcastLobbyState();
      } else if (msg.type === 'LOBBY_SYNC' && msg.payload) {
        applyRemoteLobbyState(msg.payload);
      } else if (msg.type === 'SCORE_SYNC' && msg.payload) {
        applyRemoteScoreSync(msg.payload);
      }
    },
  });

  roomSync.connect(state.roomCode);

  function broadcastLobbyState() {
    roomSync.broadcast('LOBBY_SYNC', {
      format: state.format === 'solo' ? 'showdown' : state.format,
      totalRounds: state.totalRounds,
      lobbyPlayers: state.lobbyPlayers,
    });
  }

  function applyRemoteLobbyState(payload) {
    if (state.view !== 'lobby') return;
    if (payload.format && MATCH_FORMATS[payload.format]) {
      state.format = payload.format;
    }
    if (payload.totalRounds) {
      state.totalRounds = payload.totalRounds;
    }
    if (Array.isArray(payload.lobbyPlayers) && payload.lobbyPlayers.length >= 2) {
      state.lobbyPlayers = payload.lobbyPlayers.slice(0, 4).map((p, idx) => ({
        id: `p${idx + 1}`,
        name: String(p.name || `Player ${idx + 1}`).slice(0, 14),
        avatar: AVATARS.includes(p.avatar) ? p.avatar : AVATARS[idx],
        accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
      }));
      saveRoster(state.lobbyPlayers);
    }
    renderLobby();
  }

  function applyRemoteScoreSync(payload) {
    if (state.view !== 'arena' || !Array.isArray(payload.scores)) return;
    payload.scores.forEach((remote, idx) => {
      if (state.players[idx] && remote.score > state.players[idx].score) {
        state.players[idx].score = remote.score;
      }
    });
    renderScoreboard();
  }

  // === View Navigation ===
  function setView(nextView) {
    state.token++;
    stopTurnTimer();
    clearPadsVisual();

    const headingMap = {
      home: elements.homeHeading,
      lobby: elements.lobbyHeading,
      arena:
        state.players.length > 1 ? elements.turnReadyBtn : elements.arenaHeading,
      podium: elements.podiumHeading,
    };

    transitionToScreen(() => {
      state.view = nextView;
      Object.entries(elements.views).forEach(([key, section]) => {
        if (section) section.hidden = key !== nextView;
      });

      if (nextView === 'home') renderHome();
      if (nextView === 'lobby') renderLobby();
    }, headingMap[nextView]);
  }

  // === Global Header Preferences ===
  function updateSoundUI() {
    const muted = sound.isMuted();
    elements.soundToggle.setAttribute('aria-pressed', String(!muted));
    elements.soundToggle.setAttribute(
      'aria-label',
      muted ? 'Sound off (press M to unmute)' : 'Sound on (press M to mute)'
    );
    elements.soundToggle.classList.toggle('is-muted', muted);
  }

  function updateShapesUI() {
    document.body.classList.toggle('show-shapes', state.showShapes);
    if (elements.shapesToggle) {
      elements.shapesToggle.setAttribute(
        'aria-pressed',
        String(state.showShapes)
      );
    }
  }

  function setStageAura(hexColor = null) {
    if (!elements.ambientAura) return;
    if (hexColor) {
      elements.ambientAura.style.setProperty('--aura-active', hexColor);
    } else {
      elements.ambientAura.style.removeProperty('--aura-active');
    }
  }

  // === Home Rendering ===
  function renderHome() {
    if (elements.homeSoloBest) {
      elements.homeSoloBest.textContent = state.soloBest;
    }
    if (elements.joinCodeInput) {
      elements.joinCodeInput.value = '';
    }
    if (elements.joinCodeError) {
      elements.joinCodeError.textContent = '';
    }
  }

  // === Lobby Rendering ===
  function renderSyncBadge() {
    if (!elements.syncStatusPill) return;
    const peers = roomSync.getPeerCount();
    state.peerCount = peers;
    if (peers > 1) {
      elements.syncStatusPill.textContent = `🟢 ${peers} Tabs Synced Live`;
      elements.syncStatusPill.classList.add('is-live');
    } else {
      elements.syncStatusPill.textContent = 'Seeded Match Code Ready';
      elements.syncStatusPill.classList.remove('is-live');
    }
  }

  function renderLobby() {
    if (state.format === 'solo') {
      state.format = 'showdown';
    }

    elements.roomCodeDisplay.textContent = state.roomCode;
    renderSyncBadge();

    // Format radios
    elements.formatRadios.forEach((radio) => {
      radio.checked = radio.value === state.format;
    });

    // Rounds selector (only relevant in Showdown)
    if (elements.roundsFieldset) {
      elements.roundsFieldset.hidden = state.format !== 'showdown';
    }
    elements.roundRadios.forEach((radio) => {
      radio.checked = Number(radio.value) === state.totalRounds;
    });

    // Player roster cards
    elements.lobbyRoster.innerHTML = '';
    state.lobbyPlayers.forEach((player, idx) => {
      const card = document.createElement('div');
      card.className = 'roster-card';
      card.style.setProperty('--player-accent', player.accent);

      const topRow = document.createElement('div');
      topRow.className = 'roster-card-top';

      const avatarBtn = document.createElement('button');
      avatarBtn.type = 'button';
      avatarBtn.className = 'avatar-picker-btn';
      avatarBtn.setAttribute(
        'aria-label',
        `Change avatar for ${player.name} (currently ${player.avatar})`
      );
      avatarBtn.innerHTML = `<span class="avatar-emoji" aria-hidden="true">${player.avatar}</span><span class="avatar-cycle-hint" aria-hidden="true">↻</span>`;
      avatarBtn.addEventListener('click', () => {
        const curIdx = AVATARS.indexOf(player.avatar);
        player.avatar = AVATARS[(curIdx + 1) % AVATARS.length];
        sound.playUiTap();
        saveRoster(state.lobbyPlayers);
        renderLobby();
        broadcastLobbyState();
      });

      const slotTag = document.createElement('span');
      slotTag.className = 'slot-tag';
      slotTag.textContent = idx === 0 ? 'P1 · Host' : `P${idx + 1}`;

      topRow.append(avatarBtn, slotTag);

      if (state.lobbyPlayers.length > 2) {
        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'roster-remove-btn';
        removeBtn.setAttribute('aria-label', `Remove ${player.name}`);
        removeBtn.textContent = '✕';
        removeBtn.addEventListener('click', () => {
          state.lobbyPlayers.splice(idx, 1);
          state.lobbyPlayers.forEach((p, i) => {
            p.id = `p${i + 1}`;
            p.accent = PLAYER_ACCENTS[i % PLAYER_ACCENTS.length];
          });
          sound.playUiTap();
          saveRoster(state.lobbyPlayers);
          renderLobby();
          broadcastLobbyState();
        });
        topRow.appendChild(removeBtn);
      }

      const fieldWrap = document.createElement('div');
      fieldWrap.className = 'roster-field';

      const inputId = `player-name-${idx}`;
      const label = document.createElement('label');
      label.setAttribute('for', inputId);
      label.textContent = 'Player Name';

      const input = document.createElement('input');
      input.type = 'text';
      input.id = inputId;
      input.name = inputId;
      input.maxLength = 14;
      input.value = player.name;
      input.autocomplete = 'off';
      input.spellcheck = false;
      input.addEventListener('input', (e) => {
        player.name = e.target.value.slice(0, 14) || `Player ${idx + 1}`;
        saveRoster(state.lobbyPlayers);
        broadcastLobbyState();
      });

      fieldWrap.append(label, input);
      card.append(topRow, fieldWrap);
      elements.lobbyRoster.appendChild(card);
    });

    if (elements.addPlayerBtn) {
      elements.addPlayerBtn.hidden = state.lobbyPlayers.length >= 4;
    }
  }

  // === Match Initialization ===
  function buildMatchPlayers(isSolo) {
    if (isSolo) {
      return [
        {
          id: 'solo',
          name: 'You',
          avatar: '😎',
          accent: '#ff2e63',
          score: 0,
          streak: 0,
          bestStreak: 0,
          speedBonusTotal: 0,
          trapsPlanted: 0,
          lives: MATCH_FORMATS.solo.livesPerPlayer,
          maxLives: MATCH_FORMATS.solo.livesPerPlayer,
          peeks: 1,
          eliminated: false,
        },
      ];
    }

    const formatCfg = MATCH_FORMATS[state.format];
    return state.lobbyPlayers.map((p, idx) => ({
      id: p.id,
      name: p.name.trim() || `Player ${idx + 1}`,
      avatar: p.avatar,
      accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
      score: 0,
      streak: 0,
      bestStreak: 0,
      speedBonusTotal: 0,
      trapsPlanted: 0,
      lives: formatCfg.livesPerPlayer,
      maxLives: formatCfg.livesPerPlayer,
      peeks: 1,
      eliminated: false,
    }));
  }

  function startMatch(formatOverride = null) {
    if (formatOverride) {
      state.format = formatOverride;
    }
    const isSolo = state.format === 'solo';

    state.token++;
    state.players = buildMatchPlayers(isSolo);
    state.activePlayerIdx = 0;
    state.round = 1;
    state.attemptNumber = 0;
    state.beatSoloBest = false;
    state.clickedColors = [];
    state.plantedTrap = null;

    if (state.format === 'trickster') {
      const rng = createSeededRng(
        `${state.roomCode}-m${state.matchNumber}-trickster-init`
      );
      state.tricksterChain = [
        pickRandom(COLORS, rng),
        pickRandom(COLORS, rng),
      ];
    } else {
      state.tricksterChain = [];
    }

    setView('arena');
    prepareTurn();
  }

  function getActivePlayer() {
    return state.players[state.activePlayerIdx];
  }

  function getNextAlivePlayerIndex(fromIdx) {
    const total = state.players.length;
    for (let offset = 1; offset <= total; offset++) {
      const candidate = (fromIdx + offset) % total;
      if (!state.players[candidate].eliminated) {
        return candidate;
      }
    }
    return fromIdx;
  }

  // === Arena UI & Timer ===
  function stopTurnTimer() {
    if (state.timerRafId) {
      cancelAnimationFrame(state.timerRafId);
      state.timerRafId = null;
    }
    elements.timerTrack.classList.remove('active');
    elements.timerFill.style.transform = 'scaleX(0)';
  }

  function startTurnTimer(token, durationMs) {
    stopTurnTimer();
    if (durationMs <= 0) return;

    state.turnStartTime = performance.now();
    state.turnDurationMs = durationMs;
    elements.timerTrack.classList.add('active');

    const tick = (now) => {
      if (token !== state.token || state.phase !== 'repeat') return;
      const ratio = Math.max(0, 1 - (now - state.turnStartTime) / durationMs);
      elements.timerFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      if (ratio > 0) {
        state.timerRafId = requestAnimationFrame(tick);
      } else {
        state.timerRafId = null;
      }
    };
    state.timerRafId = requestAnimationFrame(tick);
  }

  function computeSpeedBonus() {
    if (state.turnDurationMs <= 0) return 0;
    const ratio = Math.max(
      0,
      1 - (performance.now() - state.turnStartTime) / state.turnDurationMs
    );
    return Math.round(ratio * 8);
  }

  function getMultiplier(streak) {
    if (streak >= 5) return 3;
    if (streak >= 2) return 2;
    return 1;
  }

  function setPadsInteractive(enabled) {
    elements.jewelPads.forEach((pad) => {
      pad.disabled = !enabled;
    });
    updatePeekUI();
  }

  function clearPadsVisual() {
    elements.jewelPads.forEach((pad) => {
      pad.classList.remove('active', 'missed-target');
      animateColorIdle(pad);
    });
    elements.padEmojis.forEach((em) => {
      em.classList.remove('active');
      animateEmojiHide(em);
      em.textContent = '';
    });
    setStageAura(null);
  }

  function renderArenaHeader() {
    const player = getActivePlayer();
    if (!player) return;

    if (state.format === 'showdown') {
      elements.arenaRoundBadge.textContent = `Round ${state.round} of ${state.totalRounds}`;
    } else if (state.format === 'trickster') {
      elements.arenaRoundBadge.textContent = `Trickster · Chain ${state.tricksterChain.length}`;
    } else {
      elements.arenaRoundBadge.textContent = `Solo Arcade · Level ${state.round}`;
    }

    if (player.streak >= 2) {
      const mult = getMultiplier(player.streak);
      elements.arenaStreakBadge.hidden = false;
      elements.arenaStreakBadge.textContent = `🔥 ${player.streak} Streak · ×${mult}`;
    } else {
      elements.arenaStreakBadge.hidden = true;
    }
  }

  function renderHeartsHtml(lives, maxLives, idPrefix) {
    const isCritical = lives === 1;
    const hearts = Array.from({ length: maxLives }, (_, i) => {
      const alive = i < lives;
      const gradId = `heart-grad-${idPrefix}-${i}`;
      if (alive) {
        return `
          <span class="heart-jewel is-alive${isCritical ? ' is-critical' : ''}" data-heart-idx="${i}" aria-hidden="true">
            <svg viewBox="0 0 32 32" class="heart-svg">
              <defs>
                <linearGradient id="${gradId}" x1="18%" y1="10%" x2="84%" y2="90%">
                  <stop offset="0%" stop-color="#ff7aa2" />
                  <stop offset="48%" stop-color="#ff2e63" />
                  <stop offset="100%" stop-color="#b5103d" />
                </linearGradient>
              </defs>
              <path d="M16 28.6 C16 28.6 3.4 20.6 3.4 11.4 C3.4 6.7 7 3.4 11.3 3.4 C13.8 3.4 15.3 4.8 16 6.2 C16.7 4.8 18.2 3.4 20.7 3.4 C25 3.4 28.6 6.7 28.6 11.4 C28.6 20.6 16 28.6 16 28.6 Z" fill="url(#${gradId})" stroke="rgba(255,255,255,0.52)" stroke-width="1.6" stroke-linejoin="round" />
              <path d="M16 24.4 C16 24.4 7.4 18.4 7.4 11.8 C7.4 9 9.5 7 11.9 7 C13.6 7 15 8.1 16 9.5 C17 8.1 18.4 7 20.1 7 C22.5 7 24.6 9 24.6 11.8 C24.6 18.4 16 24.4 16 24.4 Z" fill="rgba(255,255,255,0.16)" />
              <ellipse cx="10.4" cy="9.6" rx="3.3" ry="1.8" transform="rotate(-28 10.4 9.6)" fill="rgba(255,255,255,0.58)" />
            </svg>
          </span>
        `;
      }
      return `
        <span class="heart-jewel is-lost" data-heart-idx="${i}" aria-hidden="true">
          <svg viewBox="0 0 32 32" class="heart-svg">
            <path d="M16 28.6 C16 28.6 3.4 20.6 3.4 11.4 C3.4 6.7 7 3.4 11.3 3.4 C13.8 3.4 15.3 4.8 16 6.2 C16.7 4.8 18.2 3.4 20.7 3.4 C25 3.4 28.6 6.7 28.6 11.4 C28.6 20.6 16 28.6 16 28.6 Z" fill="rgba(255,255,255,0.06)" stroke="rgba(255,255,255,0.22)" stroke-width="1.6" stroke-linejoin="round" />
            <path d="M17.4 6.4 L14.4 13.6 L18 16.4 L14.6 24.6" fill="none" stroke="rgba(255,255,255,0.28)" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
      `;
    });

    return `<div class="hearts-cluster" role="img" aria-label="${lives} of ${maxLives} lives remaining">${hearts.join('')}</div>`;
  }

  function renderScoreboard(deltaInfo = null, brokenHeartInfo = null) {
    elements.arenaScoreboard.innerHTML = '';
    const maxScore = Math.max(...state.players.map((p) => p.score), 0);
    const isSolo = state.format === 'solo';

    state.players.forEach((p, idx) => {
      const pill = document.createElement('div');
      const isTurn = idx === state.activePlayerIdx;
      const isLeader = state.players.length > 1 && p.score > 0 && p.score === maxScore;

      pill.className = [
        'rival-card',
        isSolo ? 'is-solo' : '',
        isTurn ? 'is-turn' : '',
        p.eliminated ? 'is-out' : '',
      ]
        .filter(Boolean)
        .join(' ');
      pill.style.setProperty('--player-accent', p.accent);

      const crownHtml = isLeader
        ? `<span class="leader-crown" aria-label="Current leader">👑</span>`
        : '';

      let metaHtml = '';
      let heartsHtml = '';

      if (isSolo) {
        heartsHtml = renderHeartsHtml(p.lives, p.maxLives, `solo`);
        pill.innerHTML = `
          <div class="solo-player-left">
            <div class="rival-avatar" aria-hidden="true">${p.avatar}</div>
            <div class="solo-best-block">
              <span class="solo-best-label">Best</span>
              <strong class="solo-best-value">${state.soloBest}</strong>
            </div>
          </div>
          ${heartsHtml}
          <div class="rival-score-wrap">
            <span class="rival-score">${p.score}</span>
            <span class="rival-delta" aria-hidden="true"></span>
          </div>
        `;
      } else {
        if (p.maxLives > 0) {
          metaHtml = p.eliminated
            ? `<span class="rival-sub out-tag">Eliminated</span>`
            : isTurn
              ? `<span class="rival-sub turn-tag">Up Now</span>`
              : '';
          heartsHtml = renderHeartsHtml(p.lives, p.maxLives, `p${idx}`);
        } else if (isTurn) {
          metaHtml = `<span class="rival-sub turn-tag">Up Now</span>`;
        }

        pill.innerHTML = `
          <div class="rival-avatar" aria-hidden="true">${p.avatar}</div>
          <div class="rival-info">
            <div class="rival-name-row">
              <span class="rival-name">${escapeHtml(p.name)}</span>
              ${crownHtml}
            </div>
            ${metaHtml}
          </div>
          ${heartsHtml}
          <div class="rival-score-wrap">
            <span class="rival-score">${p.score}</span>
            <span class="rival-delta" aria-hidden="true"></span>
          </div>
        `;
      }

      elements.arenaScoreboard.appendChild(pill);

      if (deltaInfo && deltaInfo.playerIdx === idx) {
        const deltaEl = pill.querySelector('.rival-delta');
        showFloatingDelta(deltaEl, deltaInfo.text, deltaInfo.isPositive);
      }

      if (brokenHeartInfo && brokenHeartInfo.playerIdx === idx) {
        const heartEl = pill.querySelector(
          `.heart-jewel[data-heart-idx="${brokenHeartInfo.heartIdx}"]`
        );
        if (heartEl) animateHeartBreak(heartEl);
      }
    });
  }

  function updatePeekUI() {
    const player = getActivePlayer();
    const canPeek =
      player &&
      state.phase === 'repeat' &&
      player.peeks > 0;
    elements.peekBtn.disabled = !canPeek;
    elements.peekCount.textContent = player ? String(player.peeks) : '0';
  }

  function renderProgressTrack({
    animateLatest = false,
    playingIndex = -1,
    wrongIndex = -1,
  } = {}) {
    const count = state.currentSequence.length;
    elements.progressTrack.innerHTML = '';

    for (let i = 0; i < count; i++) {
      const node = document.createElement('span');
      node.className = 'step-node';

      if (i === playingIndex) {
        node.classList.add('is-playing');
      }

      const picked = state.clickedColors[i];
      if (picked) {
        if (i === wrongIndex) {
          node.classList.add('is-wrong');
        } else {
          node.classList.add('is-filled', picked);
        }
        if (animateLatest && i === state.clickedColors.length - 1) {
          animateProgressNode(node);
        }
      }

      elements.progressTrack.appendChild(node);
    }
  }

  function setStatusPrompt(headline, subline = '', { isRoast = false } = {}) {
    elements.arenaStatus.textContent = headline;
    elements.arenaSubstatus.textContent = subline;
    const banner = elements.arenaStatus.closest('.prompt-banner');
    if (banner) {
      banner.classList.toggle('is-roast', isRoast);
    }
  }

  // === Sequence & Distraction Generation ===
  function buildTurnSequence() {
    state.clickedColors = [];
    state.currentEmojis = [];

    if (state.format === 'trickster') {
      state.currentSequence = [...state.tricksterChain];
      const seqLen = state.currentSequence.length;
      const rng = createSeededRng(
        `${state.roomCode}-m${state.matchNumber}-t${seqLen}-${state.activePlayerIdx}`
      );
      const settings = getRoundDifficulty(Math.max(1, seqLen - 1));
      populateDistractionEmojis(settings.emojiCount, rng);

      // Inject human-planted sabotage trap on the final beat!
      if (state.plantedTrap) {
        const lastStep = seqLen - 1;
        state.currentEmojis = state.currentEmojis.filter(
          (e) => !(e.iteration === lastStep && e.color === state.plantedTrap.color)
        );
        state.currentEmojis.push({
          iteration: lastStep,
          color: state.plantedTrap.color,
          emoji: state.plantedTrap.emoji,
        });
      }
      return getRoundDifficulty(Math.max(1, seqLen - 1));
    }

    // Showdown & Solo: deterministic per (roomCode, matchNumber, round, attempt, playerSlot)
    const rng = createSeededRng(
      `${state.roomCode}-m${state.matchNumber}-r${state.round}-a${state.attemptNumber}-p${state.activePlayerIdx}`
    );
    const settings = getRoundDifficulty(state.round);
    state.currentSequence = [];
    for (let i = 0; i < settings.count; i++) {
      state.currentSequence.push(pickRandom(COLORS, rng));
    }
    populateDistractionEmojis(settings.emojiCount, rng);
    return settings;
  }

  function populateDistractionEmojis(targetEmojiCount, rng) {
    const seqLen = state.currentSequence.length;
    if (seqLen === 0) return;

    const pool = [...EMOJIS].sort(() => rng() - 0.5);
    let attempts = 0;

    while (state.currentEmojis.length < targetEmojiCount && attempts < 55) {
      attempts++;
      const step = Math.floor(rng() * seqLen);
      const litColor = state.currentSequence[step];
      const candidateColors =
        rng() < 0.84 ? COLORS.filter((c) => c !== litColor) : COLORS;
      const decoyColor = pickRandom(candidateColors, rng);
      const emoji = pool[state.currentEmojis.length % pool.length];

      const duplicate = state.currentEmojis.some(
        (e) => e.iteration === step && e.color === decoyColor
      );
      const stepCount = state.currentEmojis.filter(
        (e) => e.iteration === step
      ).length;

      if (!duplicate && stepCount < 2) {
        state.currentEmojis.push({
          iteration: step,
          color: decoyColor,
          emoji,
        });
      }
    }
  }

  // === Turn Flow: Handoff -> Watch -> Repeat -> (Sabotage) -> Next ===
  function prepareTurn() {
    state.token++;
    const token = state.token;
    const player = getActivePlayer();
    stopTurnTimer();
    clearPadsVisual();
    setPadsInteractive(false);

    const settings = buildTurnSequence();
    renderArenaHeader();
    renderScoreboard();
    renderProgressTrack();

    // Multiplayer uses Turn Spotlight Handoff gate so players never miss beat 1
    if (state.players.length > 1) {
      state.phase = 'handoff';
      elements.handoffOverlay.hidden = false;
      elements.stagePlayArea.classList.add('is-dimmed');

      elements.handoffAvatar.textContent = player.avatar;
      elements.handoffAvatar.style.setProperty('--player-accent', player.accent);
      elements.handoffTitle.textContent = `${player.name}'s Turn!`;

      if (state.format === 'trickster') {
        elements.handoffSubtitle.textContent = state.plantedTrap
          ? `Chain of ${state.currentSequence.length} · Watch out for planted emoji traps!`
          : `Chain of ${state.currentSequence.length} · Repeat it to plant your own trap!`;
      } else {
        elements.handoffSubtitle.textContent = `Round ${state.round} of ${state.totalRounds} · ${settings.count} colors to master`;
      }

      elements.turnReadyBtn.focus({ preventScroll: true });
    } else {
      // Solo launches smoothly right into the sequence
      elements.handoffOverlay.hidden = true;
      elements.stagePlayArea.classList.remove('is-dimmed');
      playSequence(token, settings);
    }
  }

  async function confirmTurnReady() {
    if (state.phase !== 'handoff') return;
    sound.playReady();
    elements.handoffOverlay.hidden = true;
    elements.stagePlayArea.classList.remove('is-dimmed');
    const token = ++state.token;
    const settings = getRoundDifficulty(
      state.format === 'trickster'
        ? Math.max(1, state.currentSequence.length - 1)
        : state.round
    );
    await playSequence(token, settings);
  }

  async function playSequence(token, settings) {
    state.phase = 'watch';
    setPadsInteractive(false);
    stopTurnTimer();
    clearPadsVisual();
    setStatusPrompt(
      '👀 Watch the glowing jewels…',
      'Remember the colors — ignore the sneaky emojis!'
    );

    await sleep(360);
    if (token !== state.token) return;

    for (let i = 0; i < state.currentSequence.length; i++) {
      if (token !== state.token) return;

      const color = state.currentSequence[i];
      const pad = padMap[color];
      if (!pad) continue;

      renderProgressTrack({ playingIndex: i });
      pad.classList.add('active');
      setStageAura(COLOR_META[color].hex);
      animateColorActive(pad);
      animateLogoBeat(elements.brandLogo);
      triggerRipple(pad, color);
      sound.playColor(color, settings.displayTime);

      const stepEmojis = state.currentEmojis.filter((e) => e.iteration === i);
      for (const item of stepEmojis) {
        const emEl = emojiMap[item.color];
        if (emEl) {
          emEl.textContent = item.emoji;
          emEl.classList.add('active');
          animateEmojiShow(emEl);
          sound.playEmojiPop();
        }
      }

      await sleep(settings.displayTime);
      if (token !== state.token) return;

      pad.classList.remove('active');
      animateColorIdle(pad);
      elements.padEmojis.forEach((em) => {
        if (em.classList.contains('active')) {
          em.classList.remove('active');
          animateEmojiHide(em);
        }
      });

      if (i < state.currentSequence.length - 1) {
        await sleep(Math.max(150, settings.pauseTime - settings.displayTime));
      }
    }

    if (token !== state.token) return;
    setStageAura(null);
    renderProgressTrack();

    state.phase = 'repeat';
    setPadsInteractive(true);
    setStatusPrompt(
      `🎯 ${getActivePlayer().name}, repeat the colors!`,
      'Click the jewels in order'
    );
    startTurnTimer(token, settings.turnTimeMs);
  }

  async function handlePadInput(color) {
    if (state.view !== 'arena') return;

    // Trickster Phase 1: Add next color to shared chain
    if (state.phase === 'sabotage-color') {
      await handleSabotageAddColor(color);
      return;
    }

    // Trickster Phase 2: Plant emoji decoy trap on chosen pad
    if (state.phase === 'sabotage-trap') {
      await handleSabotagePlantTrap(color);
      return;
    }

    if (state.phase !== 'repeat') return;

    const token = state.token;
    const pad = padMap[color];
    const stepIndex = state.clickedColors.length;
    const expectedColor = state.currentSequence[stepIndex];

    state.clickedColors.push(color);

    if (pad) {
      pad.classList.add('active');
      setStageAura(COLOR_META[color].hex);
      animateColorActive(pad);
      triggerRipple(pad, color);
      setTimeout(() => {
        if (token === state.token) {
          pad.classList.remove('active');
          animateColorIdle(pad);
        }
      }, 240);
    }

    if (color !== expectedColor) {
      await handleTurnMistake(stepIndex, expectedColor, token);
      return;
    }

    sound.playColor(color, 210);
    renderProgressTrack({ animateLatest: true });

    if (state.clickedColors.length === state.currentSequence.length) {
      setPadsInteractive(false);
      stopTurnTimer();
      await sleep(180);
      if (token !== state.token) return;
      await handleTurnSuccess(token);
    }
  }

  async function handleTurnSuccess(token) {
    state.phase = 'feedback';
    const player = getActivePlayer();
    player.streak++;
    if (player.streak > player.bestStreak) {
      player.bestStreak = player.streak;
    }

    const mult = getMultiplier(player.streak);
    const speedBonus = computeSpeedBonus();
    player.speedBonusTotal += speedBonus;
    const earned = (10 + speedBonus) * mult;
    player.score += earned;

    if (state.format === 'solo') {
      if (player.streak % 3 === 0 && player.peeks < 3) {
        player.peeks++;
      }
      if (player.score > state.soloBest) {
        state.soloBest = player.score;
        state.beatSoloBest = true;
        saveSoloBest(state.soloBest);
      }
    }

    roomSync.broadcast('SCORE_SYNC', {
      scores: state.players.map((p) => ({ id: p.id, score: p.score })),
    });

    const deltaText = speedBonus > 0 ? `+${earned} ⚡` : `+${earned}`;
    renderArenaHeader();
    renderScoreboard({
      playerIdx: state.activePlayerIdx,
      text: deltaText,
      isPositive: true,
    });

    sound.playWin(player.streak >= 3 || state.beatSoloBest);
    celebrateLogo(elements.brandLogo);
    launchConfetti(elements.confettiLayer, player.streak >= 3 ? 36 : 22);
    elements.arenaStageCard.classList.add('is-correct');
    animateArenaFeedback(elements.arenaStageCard, true);

    setStatusPrompt(
      pickRandom(WIN_QUIPS),
      speedBonus > 0
        ? `+${earned} pts (${mult > 1 ? `×${mult} streak + ` : ''}⚡ speed bonus!)`
        : `+${earned} pts earned!`
    );

    await sleep(780);
    if (token !== state.token) return;
    elements.arenaStageCard.classList.remove('is-correct');

    // Trickster mode branches into Player-authored Sabotage!
    if (state.format === 'trickster') {
      const nextIdx = getNextAlivePlayerIndex(state.activePlayerIdx);
      const nextRival = state.players[nextIdx];
      state.phase = 'sabotage-color';
      clearPadsVisual();
      setPadsInteractive(true);
      setStatusPrompt(
        '😈 Trickster Time! Add 1 color to the chain',
        `Tap any jewel to extend the sequence for ${nextRival.name}`
      );
      return;
    }

    await advanceAfterTurn(true);
  }

  async function handleSabotageAddColor(color) {
    state.phase = 'feedback';
    setPadsInteractive(false);
    const token = state.token;
    const pad = padMap[color];

    state.tricksterChain.push(color);
    sound.playColor(color, 260);
    if (pad) {
      pad.classList.add('active');
      animateColorActive(pad);
      triggerRipple(pad, color);
    }
    renderProgressTrack();

    await sleep(360);
    if (token !== state.token) return;
    clearPadsVisual();

    const nextIdx = getNextAlivePlayerIndex(state.activePlayerIdx);
    const nextRival = state.players[nextIdx];
    state.phase = 'sabotage-trap';
    setPadsInteractive(true);
    if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = false;
    setStatusPrompt(
      `🎭 Plant a sneaky emoji decoy for ${nextRival.name}!`,
      'Tap a decoy jewel where an emoji will pop on the final beat'
    );
  }

  async function handleSabotagePlantTrap(color) {
    state.phase = 'feedback';
    setPadsInteractive(false);
    if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;

    const token = state.token;
    const player = getActivePlayer();
    const emoji = pickRandom(EMOJIS);

    state.plantedTrap = { color, emoji };
    player.trapsPlanted++;

    const emEl = emojiMap[color];
    if (emEl) {
      emEl.textContent = emoji;
      emEl.classList.add('active');
      animateEmojiShow(emEl);
    }
    sound.playTrapPlant();
    setStatusPrompt('🤫 Trap armed!', 'Passing the spotlight…');

    await sleep(600);
    if (token !== state.token) return;
    clearPadsVisual();
    await advanceAfterTurn();
  }

  async function skipSabotageTrap() {
    if (state.phase !== 'sabotage-trap') return;
    if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
    state.plantedTrap = null;
    sound.playUiTap();
    await advanceAfterTurn();
  }

  async function handleTurnMistake(stepIndex, expectedColor, token) {
    state.phase = 'feedback';
    setPadsInteractive(false);
    stopTurnTimer();

    const player = getActivePlayer();
    player.streak = 0;

    renderProgressTrack({ animateLatest: true, wrongIndex: stepIndex });

    const expectedPad = padMap[expectedColor];
    if (expectedPad) {
      expectedPad.classList.add('missed-target');
    }

    let brokenHeartInfo = null;
    if (player.maxLives > 0) {
      player.lives = Math.max(0, player.lives - 1);
      brokenHeartInfo = {
        playerIdx: state.activePlayerIdx,
        heartIdx: player.lives,
      };
      if (player.lives <= 0) {
        player.eliminated = true;
      }
    }

    // Score sting on mistakes so you can't keep stacking points after failing
    let scorePenalty = 0;
    if (state.format === 'solo' && player.score > 0) {
      scorePenalty = Math.min(5, player.score);
      player.score -= scorePenalty;
    }

    // Play comedic roast SFX (dramatic sad trombone on elimination, rotating comedy SFX otherwise)
    sound.playRoast(player.eliminated);

    elements.arenaStageCard.classList.add('is-incorrect');
    animateArenaFeedback(elements.arenaStageCard, false);

    const expectedName = COLOR_META[expectedColor]?.label || expectedColor;
    let roastHeadline;
    if (player.eliminated) {
      roastHeadline = pickRandom(ELIMINATED_ROASTS);
    } else if (player.maxLives > 0 && player.lives === 1) {
      roastHeadline = pickRandom(LAST_HEART_ROASTS);
    } else {
      roastHeadline = pickRandom(MISS_QUIPS);
    }

    // Personalize roast in multiplayer
    if (state.players.length > 1) {
      roastHeadline = `${player.name}: ${roastHeadline}`;
    }

    let stingDetail = `Step ${stepIndex + 1} needed ${expectedName}`;
    if (player.eliminated) {
      stingDetail += ' · Run terminated — no more progress!';
    } else if (state.format === 'solo') {
      stingDetail +=
        scorePenalty > 0
          ? ` · -${scorePenalty} pts & stuck on Level ${state.round}!`
          : ` · Stuck on Level ${state.round} — 0 pts!`;
    } else {
      stingDetail += ' · 0 pts & streak wiped!';
    }

    setStatusPrompt(roastHeadline, stingDetail, { isRoast: true });

    const deltaInfo = {
      playerIdx: state.activePlayerIdx,
      text: player.eliminated
        ? 'OUT! 💀'
        : scorePenalty > 0
          ? `-${scorePenalty} 💀`
          : 'NOPE! 💀',
      isPositive: false,
    };

    renderArenaHeader();
    renderScoreboard(deltaInfo, brokenHeartInfo);

    await sleep(1850);
    if (token !== state.token) return;
    elements.arenaStageCard.classList.remove('is-incorrect');
    clearPadsVisual();

    // Clear planted trap after it claimed or tested its victim
    state.plantedTrap = null;
    await advanceAfterTurn(false);
  }

  async function advanceAfterTurn(didWin = true) {
    // 1. Solo mode: you only advance a level if you actually beat it!
    if (state.format === 'solo') {
      const soloPlayer = state.players[0];
      if (soloPlayer.eliminated) {
        openPodium();
        return;
      }
      if (didWin) {
        state.round++;
        state.attemptNumber = 0;
      } else {
        state.attemptNumber++;
      }
      prepareTurn();
      return;
    }

    // 2. Trickster mode: check last survivor
    if (state.format === 'trickster') {
      const alive = state.players.filter((p) => !p.eliminated);
      if (alive.length <= 1) {
        if (alive[0]) {
          alive[0].score += 25; // Survivor crown bonus
        }
        openPodium();
        return;
      }
      state.activePlayerIdx = getNextAlivePlayerIndex(state.activePlayerIdx);
      prepareTurn();
      return;
    }

    // 3. Fair Showdown: cycle through all players per round
    if (state.activePlayerIdx < state.players.length - 1) {
      state.activePlayerIdx++;
      prepareTurn();
      return;
    }

    if (state.round < state.totalRounds) {
      state.round++;
      state.activePlayerIdx = 0;
      prepareTurn();
      return;
    }

    openPodium();
  }

  async function handlePeek() {
    const player = getActivePlayer();
    if (!player || state.phase !== 'repeat' || player.peeks <= 0) return;

    player.peeks--;
    state.clickedColors = [];
    const token = ++state.token;
    sound.playPeek();
    updatePeekUI();
    renderProgressTrack();

    const settings = getRoundDifficulty(
      state.format === 'trickster'
        ? Math.max(1, state.currentSequence.length - 1)
        : state.round
    );
    await playSequence(token, settings);
  }

  // === Act 5: Victory Podium ===
  function computePlayerAward(player, idx, sorted) {
    if (state.format === 'solo') {
      if (state.beatSoloBest && player.score > 0) return '🏆 New Personal Best';
      if (player.score === 0) return '🐠 Goldfish Memory';
      return '🫠 Almost Had It';
    }
    if (idx === 0) return '👑 Grand Champion';
    const topSpeed = Math.max(...sorted.map((p) => p.speedBonusTotal));
    if (player.speedBonusTotal > 0 && player.speedBonusTotal === topSpeed) {
      return '⚡ Speed Demon';
    }
    const topTraps = Math.max(...sorted.map((p) => p.trapsPlanted));
    if (player.trapsPlanted > 0 && player.trapsPlanted === topTraps) {
      return '🎭 Master Trickster';
    }
    if (player.bestStreak >= 2) {
      return '🧠 Iron Focus';
    }
    return '🪩 Party Star';
  }

  function openPodium() {
    setView('podium');

    const sorted = [...state.players].sort((a, b) => {
      if (b.eliminated !== a.eliminated && state.format === 'trickster') {
        return a.eliminated ? 1 : -1;
      }
      if (b.score !== a.score) return b.score - a.score;
      return b.bestStreak - a.bestStreak;
    });

    const winner = sorted[0];

    if (state.format === 'solo') {
      if (state.beatSoloBest && winner.score > 0) {
        sound.playPodiumFanfare();
        launchConfetti(elements.confettiLayer, 52);
        elements.podiumHeading.textContent = '🏆 New High Score!';
        elements.podiumSubtitle.textContent = `Stalled out on Level ${state.round} — not bad before you choked!`;
      } else {
        sound.playRoast(true);
        elements.podiumHeading.textContent = '💀 Roasted & Benched!';
        elements.podiumSubtitle.textContent = `${pickRandom(ELIMINATED_ROASTS)} (Stopped on Level ${state.round})`;
      }
      elements.podiumLobbyBtn.textContent = 'Try Party Mode';
    } else {
      sound.playPodiumFanfare();
      launchConfetti(elements.confettiLayer, 52);
      const isTie =
        sorted.length > 1 &&
        sorted[0].score === sorted[1].score &&
        sorted[0].eliminated === sorted[1].eliminated;
      elements.podiumHeading.textContent = isTie
        ? `🤝 Photo-Finish Tie!`
        : `${winner.avatar} ${winner.name} Takes the Crown!`;
      elements.podiumSubtitle.textContent =
        state.format === 'trickster'
          ? `Survived a chain of ${state.tricksterChain.length} colors in Trickster Duel!`
          : `Completed ${state.totalRounds} rounds in Room ${state.roomCode}`;
      elements.podiumLobbyBtn.textContent = 'Edit Party Lobby';
    }

    const medals = ['🥇 1st', '🥈 2nd', '🥉 3rd', '4th'];
    elements.podiumGrid.innerHTML = '';

    sorted.forEach((p, rankIdx) => {
      const isSolo = state.format === 'solo';
      const isSoloRoasted = isSolo && !(state.beatSoloBest && p.score > 0);
      const card = document.createElement('div');
      card.className = isSoloRoasted
        ? 'podium-card is-roasted'
        : `podium-card rank-${rankIdx + 1}`;
      card.style.setProperty('--player-accent', p.accent);

      const award = computePlayerAward(p, rankIdx, sorted);
      const rankHtml = isSolo
        ? ''
        : `<span class="podium-rank">${medals[rankIdx] || `#${rankIdx + 1}`}</span>`;

      card.innerHTML = `
        ${rankHtml}
        <div class="podium-avatar" aria-hidden="true">${p.avatar}</div>
        ${isSolo ? '' : `<h2 class="podium-name">${escapeHtml(p.name)}</h2>`}
        <span class="podium-award">${award}</span>
        <div class="podium-stats">
          <div>
            <span class="podium-stat-label">Score</span>
            <strong class="podium-stat-val">${p.score}</strong>
          </div>
          <div>
            <span class="podium-stat-label">Best Streak</span>
            <strong class="podium-stat-val">🔥 ${p.bestStreak}</strong>
          </div>
        </div>
      `;
      elements.podiumGrid.appendChild(card);
    });
  }

  // === Event Wiring ===
  elements.goPartyBtn.addEventListener('click', () => {
    sound.playUiTap();
    state.format = 'showdown';
    setView('lobby');
  });

  elements.goSoloBtn.addEventListener('click', () => {
    sound.playUiTap();
    startMatch('solo');
  });

  elements.joinCodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = normalizeRoomCode(elements.joinCodeInput.value);
    if (code.length < 4) {
      elements.joinCodeError.textContent =
        'Enter a 4-character Room Code (e.g. K7M2).';
      elements.joinCodeInput.setAttribute('aria-invalid', 'true');
      elements.joinCodeInput.focus();
      return;
    }
    elements.joinCodeInput.removeAttribute('aria-invalid');
    elements.joinCodeError.textContent = '';
    state.roomCode = code;
    roomSync.connect(code);
    sound.playReady();
    state.format = 'showdown';
    setView('lobby');
  });

  elements.joinCodeInput.addEventListener('input', () => {
    elements.joinCodeInput.removeAttribute('aria-invalid');
    elements.joinCodeError.textContent = '';
  });

  elements.copyCodeBtn.addEventListener('click', async () => {
    sound.playUiTap();
    try {
      await navigator.clipboard.writeText(state.roomCode);
      elements.copyCodeBtn.textContent = 'Copied ✓';
      setTimeout(() => {
        elements.copyCodeBtn.textContent = 'Copy Code';
      }, 1500);
    } catch {
      elements.copyCodeBtn.textContent = state.roomCode;
    }
  });

  elements.rerollCodeBtn.addEventListener('click', () => {
    sound.playUiTap();
    state.roomCode = generateRoomCode();
    roomSync.connect(state.roomCode);
    renderLobby();
  });

  elements.addPlayerBtn.addEventListener('click', () => {
    if (state.lobbyPlayers.length >= 4) return;
    const idx = state.lobbyPlayers.length;
    const preset = DEFAULT_PLAYER_PRESETS[idx];
    const usedAvatars = new Set(state.lobbyPlayers.map((p) => p.avatar));
    const uniqueAvatar =
      (!usedAvatars.has(preset.avatar) && preset.avatar) ||
      AVATARS.find((a) => !usedAvatars.has(a)) ||
      preset.avatar;
    state.lobbyPlayers.push({
      id: `p${idx + 1}`,
      name: preset.name,
      avatar: uniqueAvatar,
      accent: PLAYER_ACCENTS[idx % PLAYER_ACCENTS.length],
    });
    sound.playUiTap();
    saveRoster(state.lobbyPlayers);
    renderLobby();
    broadcastLobbyState();
  });

  elements.formatRadios.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      state.format = e.target.value;
      sound.playUiTap();
      renderLobby();
      broadcastLobbyState();
    });
  });

  elements.roundRadios.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      state.totalRounds = Number(e.target.value);
      sound.playUiTap();
      broadcastLobbyState();
    });
  });

  elements.lobbyBackBtn.addEventListener('click', () => {
    sound.playUiTap();
    setView('home');
  });

  elements.launchMatchBtn.addEventListener('click', () => {
    sound.playReady();
    state.matchNumber++;
    startMatch(state.format);
  });

  elements.turnReadyBtn.addEventListener('click', () => {
    confirmTurnReady();
  });

  elements.arenaExitBtn.addEventListener('click', () => {
    sound.playUiTap();
    setView(state.format === 'solo' ? 'home' : 'lobby');
  });

  elements.brandHomeBtn.addEventListener('click', () => {
    sound.playUiTap();
    celebrateLogo(elements.brandLogo);
    if (state.view !== 'home') {
      setView('home');
    }
  });

  elements.jewelPads.forEach((pad) => {
    pad.addEventListener('click', () => {
      handlePadInput(pad.dataset.color);
    });
  });

  elements.peekBtn.addEventListener('click', () => {
    handlePeek();
  });

  if (elements.skipTrapBtn) {
    elements.skipTrapBtn.addEventListener('click', () => {
      skipSabotageTrap();
    });
  }

  elements.rematchBtn.addEventListener('click', () => {
    sound.playReady();
    state.matchNumber++;
    startMatch(state.format);
  });

  elements.podiumLobbyBtn.addEventListener('click', () => {
    sound.playUiTap();
    state.format = 'showdown';
    setView('lobby');
  });

  elements.podiumHomeBtn.addEventListener('click', () => {
    sound.playUiTap();
    setView('home');
  });

  elements.soundToggle.addEventListener('click', () => {
    sound.toggleMute();
    updateSoundUI();
  });

  if (elements.shapesToggle) {
    elements.shapesToggle.addEventListener('click', () => {
      state.showShapes = !state.showShapes;
      saveShapesPref(state.showShapes);
      sound.playUiTap();
      updateShapesUI();
    });
  }

  setupDialogEnhancements(elements.helpDialog);

  elements.helpBtn.addEventListener('click', () => {
    sound.playUiTap();
    if (!elements.helpDialog.open) {
      elements.helpDialog.showModal();
    }
  });

  elements.dialogCloseBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playUiTap();
      const dlg = btn.closest('dialog');
      if (dlg) closeTopLayer(dlg);
    });
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    if (elements.helpDialog?.open) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const tag = document.activeElement?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    const key = event.key.toLowerCase();

    if (key === 'm') {
      sound.toggleMute();
      updateSoundUI();
      return;
    }

    if (key === '?' || (key === '/' && event.shiftKey)) {
      if (!elements.helpDialog.open) {
        elements.helpDialog.showModal();
      }
      return;
    }

    if (state.view !== 'arena') return;

    if (
      (key === ' ' || key === 'enter') &&
      state.phase === 'handoff' &&
      tag !== 'BUTTON'
    ) {
      event.preventDefault();
      confirmTurnReady();
      return;
    }

    if (key === 'p' && state.phase === 'repeat') {
      event.preventDefault();
      handlePeek();
      return;
    }

    const idx = Number.parseInt(event.key, 10) - 1;
    if (idx >= 0 && idx < COLORS.length) {
      handlePadInput(COLORS[idx]);
    }
  });

  // Initialize
  updateSoundUI();
  updateShapesUI();
  renderHome();
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
