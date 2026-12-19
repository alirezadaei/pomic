import {
  AVATARS,
  COLORS,
  DEFAULT_PLAYER_PRESETS,
  EMOJIS,
  MATCH_FORMATS,
  PLAYER_ACCENTS,
  STORAGE_KEYS,
  createSeededRng,
  generateRoomCode,
  getRoundDifficulty,
  normalizeRoomCode,
} from './config.js?v=4';
import { createSoundEngine } from './audio.js?v=5';
import { createRoomSync } from './room.js?v=5';
import {
  TRANSLATIONS,
  applyStaticTranslations,
  loadSavedLang,
  saveLang,
  t,
  toLocaleDigits,
} from './i18n.js?v=4';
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
} from './animations.js?v=6';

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

function clearSoloBest() {
  try {
    localStorage.removeItem(STORAGE_KEYS.soloBest);
    localStorage.removeItem(STORAGE_KEYS.legacyBest);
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
    lang: loadSavedLang(),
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
    isOnlineParty: false,
    wsConnected: false,
    room: null,
    joiningPending: false,
    lastPlayedPlaybackId: -1,
    lastHandledOutcomeKey: '',
    lobbyRosterSignature: '',
    pendingNameTimers: {},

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
    hasPlantedTrap: false,

    turnStartTime: 0,
    turnDurationMs: 0,
    timerRafId: null,
  };

  const tr = (key, vars = null) => t(state.lang, key, vars);
  const num = (v) => toLocaleDigits(state.lang, v);
  const dict = () => TRANSLATIONS[state.lang] || TRANSLATIONS.en;

  function updateLangUI() {
    applyStaticTranslations(state.lang);
    if (elements.langToggle) {
      const labelEl = elements.langToggle.querySelector('.lang-label');
      if (labelEl) labelEl.textContent = tr('langSwitchLabel');
      elements.langToggle.setAttribute('aria-label', tr('langSwitchAria'));
    }
    updateSoundUI();
    if (state.view === 'home') renderHome();
    if (state.view === 'lobby') {
      state.lobbyRosterSignature = '';
      renderLobby();
    }
    if (state.view === 'arena') {
      renderArenaHeader();
      renderScoreboard();
      updatePeekUI();
      if (state.phase === 'handoff') {
        renderHandoffOverlay();
      } else if (state.phase === 'watch') {
        setStatusPrompt(tr('watchHeadline'), tr('watchSubline'));
      } else if (state.phase === 'repeat') {
        renderRepeatPrompt();
      } else if (state.phase === 'sabotage-color') {
        renderSabotageColorPrompt();
      } else if (state.phase === 'sabotage-trap') {
        renderSabotageTrapPrompt();
      }
    }
    if (state.view === 'podium' && state.players.length > 0) {
      renderPodiumContent();
    }
  }

  const padMap = {};
  const emojiMap = {};
  COLORS.forEach((c) => {
    padMap[c] = document.querySelector(`.jewel-pad[data-color="${c}"]`);
    emojiMap[c] = document.querySelector(`.pad-emoji[data-emoji-color="${c}"]`);
  });

  function getLocalProfile() {
    const first = state.lobbyPlayers[0];
    const fallbackName = tr('defaultPlayerName', { num: num(1) });
    return {
      name: (first?.name || fallbackName).trim().slice(0, 14) || fallbackName,
      avatar: AVATARS.includes(first?.avatar) ? first.avatar : AVATARS[0],
    };
  }

  function isLocalActiveControl() {
    if (!state.isOnlineParty) return true;
    return Boolean(state.room?.match?.canAct);
  }

  function getRoomErrorMessage(error, code = '') {
    const cleanCode = normalizeRoomCode(code || state.room?.code || '');
    switch (error) {
      case 'not_found':
        return tr('roomNotFound', { code: cleanCode });
      case 'room_full':
        return tr('roomFull', { code: cleanCode });
      case 'already_started':
        return tr('roomAlreadyStarted', { code: cleanCode });
      case 'kicked':
        return tr('roomKicked', { code: cleanCode });
      case 'server_full':
        return tr('roomServerFull');
      case 'need_players':
        return tr('lobbyNeedPlayers', { code: cleanCode });
      case 'invalid_code':
      default:
        return tr('roomJoinInvalid');
    }
  }

  function applyRoomSnapshot(room) {
    if (!room) return;
    state.room = room;
    state.isOnlineParty = true;
    state.roomCode = room.code;
    state.format = room.format;
    state.totalRounds = room.totalRounds;
    state.peerCount = room.onlineCount || 1;
    state.players = room.players || [];

    if (room.match) {
      state.round = room.match.round;
      state.activePlayerIdx = room.match.activePlayerIdx;
      state.hasPlantedTrap = Boolean(room.match.hasPlantedTrap);
      if (room.match.phase !== 'watch' && room.match.phase !== 'feedback') {
        state.phase = room.match.phase;
      }
      if (Array.isArray(room.match.currentSequence)) {
        state.currentSequence = room.match.currentSequence;
      }
      if (Array.isArray(room.match.currentEmojis)) {
        state.currentEmojis = room.match.currentEmojis;
      }
      if (Array.isArray(room.match.clickedColors)) {
        state.clickedColors = [...room.match.clickedColors];
      }
      state.tricksterChain = new Array(
        Math.max(0, room.match.tricksterChainLength || 0)
      ).fill('red');
    }
  }

  function renderHandoffOverlay() {
    const player = getActivePlayer();
    if (!player) return;

    const canAct = isLocalActiveControl();
    elements.handoffOverlay.hidden = false;
    elements.stagePlayArea.classList.add('is-dimmed');
    elements.handoffAvatar.textContent = player.avatar;
    elements.handoffAvatar.style.setProperty('--player-accent', player.accent);

    if (state.isOnlineParty) {
      if (canAct && player.isYou) {
        elements.handoffTitle.textContent = tr('handoffYourTitle', {
          name: player.name,
        });
      } else if (canAct) {
        elements.handoffTitle.textContent = tr('handoffTitle', {
          name: player.name,
        });
      } else {
        elements.handoffTitle.textContent = tr('handoffWatchingTitle', {
          name: player.name,
        });
      }
      elements.turnReadyBtn.hidden = !canAct;
    } else {
      elements.handoffTitle.textContent = tr('handoffTitle', {
        name: player.name,
      });
      elements.turnReadyBtn.hidden = false;
    }

    const seqCount =
      state.room?.match?.seqSettings?.count ||
      state.currentSequence.length ||
      getRoundDifficulty(state.round).count;
    const chainLen =
      state.room?.match?.tricksterChainLength ||
      state.currentSequence.length ||
      state.tricksterChain.length;

    if (state.format === 'trickster') {
      const hasTrap = state.isOnlineParty
        ? state.hasPlantedTrap
        : Boolean(state.plantedTrap);
      elements.handoffSubtitle.textContent = hasTrap
        ? tr('handoffTricksterTrap', { len: num(chainLen) })
        : tr('handoffTricksterClean', { len: num(chainLen) });
    } else {
      elements.handoffSubtitle.textContent = tr('handoffShowdown', {
        round: num(state.round),
        total: num(state.totalRounds),
        count: num(seqCount),
      });
    }

    if (canAct && !elements.turnReadyBtn.hidden) {
      elements.turnReadyBtn.focus({ preventScroll: true });
    }
  }

  function renderRepeatPrompt() {
    const player = getActivePlayer();
    if (!player) return;
    if (isLocalActiveControl()) {
      setStatusPrompt(
        tr('repeatHeadline', { name: player.name }),
        tr('repeatSubline')
      );
    } else {
      setStatusPrompt(
        tr('spectateRepeatHeadline', { name: player.name }),
        tr('spectateRepeatSubline')
      );
    }
  }

  function renderSabotageColorPrompt() {
    const nextIdx = getNextAlivePlayerIndex(state.activePlayerIdx);
    const nextRival = state.players[nextIdx] || getActivePlayer();
    const active = getActivePlayer();
    if (isLocalActiveControl()) {
      setStatusPrompt(
        tr('sabotageColorHeadline'),
        tr('sabotageColorSubline', { name: nextRival?.name || '' })
      );
    } else {
      setStatusPrompt(
        tr('spectateSabotageHeadline', { name: active?.name || '' }),
        tr('spectateSabotageSubline')
      );
    }
  }

  function renderSabotageTrapPrompt() {
    const nextIdx = getNextAlivePlayerIndex(state.activePlayerIdx);
    const nextRival = state.players[nextIdx] || getActivePlayer();
    const active = getActivePlayer();
    if (isLocalActiveControl()) {
      setStatusPrompt(
        tr('sabotageTrapHeadline', { name: nextRival?.name || '' }),
        tr('sabotageTrapSubline')
      );
    } else {
      setStatusPrompt(
        tr('spectateTrapHeadline', { name: active?.name || '' }),
        tr('spectateTrapSubline')
      );
    }
  }

  function applyRemoteOutcome(room) {
    const outcome = room.match?.lastOutcome;
    if (!outcome) return;
    const key = `${room.match.turnToken}:${outcome.kind}`;
    if (state.lastHandledOutcomeKey === key) return;
    state.lastHandledOutcomeKey = key;

    state.token++;
    state.phase = 'feedback';
    setPadsInteractive(false);
    stopTurnTimer();
    if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;

    const player = state.players[outcome.playerIdx];
    if (!player) return;

    if (outcome.kind === 'win') {
      const quips = dict().winQuips;
      const winQuip = quips[(outcome.winQuipIndex ?? 0) % quips.length];
      const deltaText =
        outcome.speedBonus > 0
          ? `+${num(outcome.earned)} ⚡`
          : `+${num(outcome.earned)}`;

      renderArenaHeader();
      renderScoreboard({
        playerIdx: outcome.playerIdx,
        text: deltaText,
        isPositive: true,
      });

      sound.playWin(outcome.streak >= 3);
      celebrateLogo(elements.brandLogo);
      launchConfetti(elements.confettiLayer, outcome.streak >= 3 ? 34 : 22);
      elements.arenaStageCard.classList.remove('is-incorrect');
      elements.arenaStageCard.classList.add('is-correct');
      animateArenaFeedback(elements.arenaStageCard, true);

      setStatusPrompt(
        winQuip,
        outcome.speedBonus > 0
          ? tr('winEarnedSpeed', {
              earned: num(outcome.earned),
              multPart:
                outcome.mult > 1
                  ? tr('winEarnedMultPart', { mult: num(outcome.mult) })
                  : '',
            })
          : tr('winEarnedPlain', { earned: num(outcome.earned) })
      );

      setTimeout(() => {
        elements.arenaStageCard.classList.remove('is-correct');
      }, 760);
      return;
    }

    if (outcome.kind === 'mistake') {
      renderProgressTrack({ animateLatest: true, wrongIndex: outcome.stepIndex });
      const expectedPad = padMap[outcome.expectedColor];
      if (expectedPad) {
        expectedPad.classList.add('missed-target');
      }

      sound.playRoast(Boolean(outcome.eliminated));
      elements.arenaStageCard.classList.remove('is-correct');
      elements.arenaStageCard.classList.add('is-incorrect');
      animateArenaFeedback(elements.arenaStageCard, false);

      const expectedName =
        dict().colors?.[outcome.expectedColor] || outcome.expectedColor;
      let roastList = dict().missQuips;
      if (outcome.eliminated) {
        roastList = dict().eliminatedRoasts;
      } else if (player.maxLives > 0 && outcome.livesLeft === 1) {
        roastList = dict().lastHeartRoasts;
      }
      const roastHeadline = `${player.name}: ${
        roastList[(outcome.roastIndex ?? 0) % roastList.length]
      }`;

      const stingDetail =
        tr('mistakeStepNeeded', {
          step: num(outcome.stepIndex + 1),
          color: expectedName,
        }) + (outcome.eliminated ? tr('mistakeEliminated') : tr('mistakeParty'));

      setStatusPrompt(roastHeadline, stingDetail, { isRoast: true });

      const deltaInfo = {
        playerIdx: outcome.playerIdx,
        text: outcome.eliminated ? tr('deltaOut') : tr('deltaNope'),
        isPositive: false,
      };
      const brokenHeartInfo =
        outcome.brokenHeartIdx !== null && outcome.brokenHeartIdx !== undefined
          ? {
              playerIdx: outcome.playerIdx,
              heartIdx: outcome.brokenHeartIdx,
            }
          : null;

      renderArenaHeader();
      renderScoreboard(deltaInfo, brokenHeartInfo);

      setTimeout(() => {
        elements.arenaStageCard.classList.remove('is-incorrect');
      }, 1800);
    }
  }

  function handleServerMessage(msg) {
    if (!msg || typeof msg.type !== 'string') return;

    if (msg.type === 'WELCOME' && msg.room) {
      applyRoomSnapshot(msg.room);
      if (msg.room.status === 'lobby') {
        setView('lobby');
      } else if (msg.room.status === 'arena') {
        setView('arena');
        renderArenaHeader();
        renderScoreboard();
        renderProgressTrack();
        if (msg.room.match.phase === 'handoff') renderHandoffOverlay();
        else if (msg.room.match.phase === 'repeat') {
          elements.handoffOverlay.hidden = true;
          elements.stagePlayArea.classList.remove('is-dimmed');
          setPadsInteractive(Boolean(msg.room.match.canAct));
          renderRepeatPrompt();
          const rem =
            msg.room.match.turnRemainingMs || msg.room.match.turnDurationMs || 0;
          if (rem > 0) startTurnTimer(state.token, rem);
        }
      } else if (msg.room.status === 'podium') {
        openPodium({ playFx: false });
      }
      return;
    }

    if (msg.type === 'ROOM_LEFT') {
      state.room = null;
      state.isOnlineParty = false;
      state.joiningPending = false;
      state.lobbyRosterSignature = '';
      return;
    }

    if (msg.type === 'ROOM_ERROR') {
      state.joiningPending = false;
      const errText = getRoomErrorMessage(msg.error, msg.code);

      if (msg.error === 'kicked') {
        state.room = null;
        state.isOnlineParty = false;
        state.lobbyRosterSignature = '';
        setView('home');
        if (elements.joinCodeError) {
          elements.joinCodeError.textContent = errText;
        }
        sound.playRoast(false);
        return;
      }

      if (state.view === 'home' && elements.joinCodeError) {
        elements.joinCodeError.textContent = errText;
        elements.joinCodeInput.setAttribute('aria-invalid', 'true');
        elements.joinCodeInput.focus();
        sound.playUiTap();
        return;
      }

      if (state.view === 'lobby' && elements.lobbyStatusHint) {
        elements.lobbyStatusHint.hidden = false;
        elements.lobbyStatusHint.textContent = errText;
      }
      return;
    }

    if (msg.type === 'ROOM_CREATED' || msg.type === 'ROOM_JOINED') {
      state.joiningPending = false;
      if (elements.joinCodeError) elements.joinCodeError.textContent = '';
      elements.joinCodeInput?.removeAttribute('aria-invalid');
      applyRoomSnapshot(msg.room);

      if (msg.type === 'ROOM_JOINED' && msg.room.status === 'arena') {
        setView('arena');
        renderArenaHeader();
        renderScoreboard();
        renderProgressTrack();
        if (msg.room.match.phase === 'handoff') renderHandoffOverlay();
        return;
      }

      if (msg.type === 'ROOM_JOINED' && msg.room.status === 'podium') {
        openPodium({ playFx: false });
        return;
      }

      state.lobbyRosterSignature = '';
      setView('lobby');
      return;
    }

    if (msg.type === 'ROOM_STATE' && msg.room) {
      applyRoomSnapshot(msg.room);
      if (msg.room.status === 'lobby') {
        if (state.view !== 'lobby') {
          state.lobbyRosterSignature = '';
          setView('lobby');
        } else {
          renderLobby();
        }
      } else if (msg.room.status === 'arena' && state.view === 'arena') {
        renderArenaHeader();
        renderScoreboard();
        updatePeekUI();
      } else if (msg.room.status === 'podium' && state.view !== 'podium') {
        openPodium({ playFx: false });
      }
      return;
    }

    if (msg.type === 'TURN_HANDOFF' && msg.room) {
      state.lastPlayedPlaybackId = -1;
      state.lastHandledOutcomeKey = '';
      applyRoomSnapshot(msg.room);
      elements.arenaStageCard.classList.remove('is-correct', 'is-incorrect');
      if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
      if (state.view !== 'arena') {
        setView('arena');
      }
      state.token++;
      stopTurnTimer();
      clearPadsVisual();
      setPadsInteractive(false);
      state.phase = 'handoff';
      renderArenaHeader();
      renderScoreboard();
      renderProgressTrack();
      renderHandoffOverlay();
      return;
    }

    if (msg.type === 'SEQUENCE_PLAY' && msg.room) {
      applyRoomSnapshot(msg.room);
      const playbackId = msg.room.match?.playbackId ?? -1;
      if (playbackId === state.lastPlayedPlaybackId) return;
      state.lastPlayedPlaybackId = playbackId;

      if (state.view !== 'arena') {
        setView('arena');
      }
      elements.arenaStageCard.classList.remove('is-correct', 'is-incorrect');
      elements.handoffOverlay.hidden = true;
      elements.stagePlayArea.classList.remove('is-dimmed');
      if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;

      if (msg.isPeek) {
        sound.playPeek();
      } else {
        sound.playReady();
      }

      renderArenaHeader();
      renderScoreboard();
      updatePeekUI();
      const token = ++state.token;
      const settings =
        msg.room.match.seqSettings ||
        getRoundDifficulty(
          state.format === 'trickster'
            ? Math.max(1, state.currentSequence.length - 1)
            : state.round
        );
      playSequence(token, settings, { interactiveAfter: false });
      return;
    }

    if (msg.type === 'PHASE_REPEAT' && msg.room) {
      applyRoomSnapshot(msg.room);
      state.token++;
      clearPadsVisual();
      state.phase = 'repeat';
      elements.handoffOverlay.hidden = true;
      elements.stagePlayArea.classList.remove('is-dimmed');
      if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
      renderProgressTrack();
      renderArenaHeader();
      setPadsInteractive(Boolean(msg.room.match?.canAct));
      renderRepeatPrompt();
      const durationMs =
        msg.room.match?.turnRemainingMs || msg.room.match?.turnDurationMs || 0;
      if (durationMs > 0) {
        startTurnTimer(state.token, durationMs);
      }
      return;
    }

    if (msg.type === 'PAD_FLASH') {
      // Sender already gets instant optimistic flash + audio
      if (msg.fromSessionId && msg.fromSessionId === roomSync.getSessionId()) {
        return;
      }
      const pad = padMap[msg.color];
      const token = state.token;
      if (pad) {
        pad.classList.add('active');
        animateColorActive(pad);
        triggerRipple(pad, msg.color);
        setTimeout(() => {
          if (token === state.token) {
            pad.classList.remove('active');
            animateColorIdle(pad);
          }
        }, 230);
      }
      if (msg.isCorrect !== false) {
        sound.playColor(msg.color, 210);
      }
      if (typeof msg.stepIndex === 'number' && state.phase === 'repeat') {
        state.clickedColors[msg.stepIndex] = msg.color;
        renderProgressTrack({
          animateLatest: true,
          wrongIndex: msg.isCorrect === false ? msg.stepIndex : -1,
        });
      }
      return;
    }

    if (msg.type === 'TURN_RESULT' && msg.room) {
      applyRoomSnapshot(msg.room);
      applyRemoteOutcome(msg.room);
      return;
    }

    if (msg.type === 'SABOTAGE_PHASE' && msg.room) {
      applyRoomSnapshot(msg.room);
      state.token++;
      stopTurnTimer();
      clearPadsVisual();
      elements.arenaStageCard.classList.remove('is-correct', 'is-incorrect');
      const canAct = Boolean(msg.room.match?.canAct);
      state.phase = msg.room.match.phase;
      setPadsInteractive(canAct);
      if (elements.skipTrapBtn) {
        elements.skipTrapBtn.hidden = !(
          state.phase === 'sabotage-trap' && canAct
        );
      }
      renderArenaHeader();
      renderProgressTrack();
      if (state.phase === 'sabotage-color') {
        renderSabotageColorPrompt();
      } else if (state.phase === 'sabotage-trap') {
        renderSabotageTrapPrompt();
      }
      return;
    }

    if (msg.type === 'TRAP_ARMED_PREVIEW') {
      const emEl = emojiMap[msg.color];
      if (emEl) {
        emEl.textContent = msg.emoji;
        emEl.classList.add('active');
        animateEmojiShow(emEl);
      }
      sound.playTrapPlant();
      return;
    }

    if (msg.type === 'TRAP_ARMED' && msg.room) {
      applyRoomSnapshot(msg.room);
      state.phase = 'feedback';
      setPadsInteractive(false);
      if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
      setStatusPrompt(tr('trapArmedHeadline'), tr('trapArmedSubline'));
      return;
    }

    if (msg.type === 'MATCH_PODIUM' && msg.room) {
      applyRoomSnapshot(msg.room);
      elements.arenaStageCard.classList.remove('is-correct', 'is-incorrect');
      openPodium({ playFx: true });
    }
  }

  // === Real Cross-Device WebSocket Sync ===
  const roomSync = createRoomSync({
    onMessage: handleServerMessage,
    onConnectionChange(isConnected) {
      state.wsConnected = isConnected;
      if (state.view === 'lobby') {
        renderSyncBadge();
      }
    },
  });

  roomSync.connect();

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
      muted ? tr('soundOffAria') : tr('soundOnAria')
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

  let resetBestTimer = null;
  let resetBestState = 'idle'; // 'idle' | 'confirm' | 'done'

  function syncResetBestButton() {
    if (!elements.resetBestBtn) return;
    if (resetBestState === 'confirm') {
      elements.resetBestBtn.textContent = tr('resetBestConfirm');
      elements.resetBestBtn.classList.add('is-confirming');
      elements.resetBestBtn.classList.remove('is-reset-done');
      elements.resetBestBtn.disabled = false;
    } else if (resetBestState === 'done') {
      elements.resetBestBtn.textContent = tr('resetBestDone');
      elements.resetBestBtn.classList.remove('is-confirming');
      elements.resetBestBtn.classList.add('is-reset-done');
      elements.resetBestBtn.disabled = true;
    } else {
      elements.resetBestBtn.textContent = tr('resetBestBtn');
      elements.resetBestBtn.classList.remove('is-confirming', 'is-reset-done');
      elements.resetBestBtn.disabled = state.soloBest <= 0;
    }
  }

  function clearResetBestTimer() {
    if (resetBestTimer) {
      clearTimeout(resetBestTimer);
      resetBestTimer = null;
    }
    resetBestState = 'idle';
  }

  // === Home Rendering ===
  function renderHome() {
    if (elements.homeSoloBest) {
      elements.homeSoloBest.textContent = num(state.soloBest);
    }
    syncResetBestButton();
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
    if (!state.wsConnected) {
      elements.syncStatusPill.textContent = tr('syncConnecting');
      elements.syncStatusPill.classList.remove('is-live');
      return;
    }
    const onlineCount = state.room?.onlineCount || 1;
    state.peerCount = onlineCount;
    elements.syncStatusPill.textContent = tr('syncOnlineCount', {
      count: num(onlineCount),
    });
    elements.syncStatusPill.classList.add('is-live');
  }

  function scheduleLobbyNameUpdate(slotIdx, value) {
    if (state.pendingNameTimers[slotIdx]) {
      clearTimeout(state.pendingNameTimers[slotIdx]);
    }
    state.pendingNameTimers[slotIdx] = setTimeout(() => {
      delete state.pendingNameTimers[slotIdx];
      roomSync.updatePlayer(slotIdx, { name: value });
    }, 180);
  }

  function renderLobby() {
    const room = state.room;
    const isHost = Boolean(room?.isHost);
    const players = room?.players || [];

    if (state.format === 'solo') {
      state.format = 'showdown';
    }

    elements.roomCodeDisplay.textContent = room?.code || state.roomCode;
    renderSyncBadge();

    if (elements.rerollCodeBtn) {
      elements.rerollCodeBtn.hidden = !isHost;
    }

    // Format radios (host controls room settings)
    elements.formatRadios.forEach((radio) => {
      radio.checked = radio.value === state.format;
      radio.disabled = !isHost;
    });

    // Rounds selector (only relevant in Showdown)
    if (elements.roundsFieldset) {
      elements.roundsFieldset.hidden = state.format !== 'showdown';
    }
    elements.roundRadios.forEach((radio) => {
      radio.checked = Number(radio.value) === state.totalRounds;
      radio.disabled = !isHost;
    });

    // Keep mobile keyboard focused if only names/avatars changed
    const signature = players
      .map(
        (p) =>
          `${p.id}:${p.isHost}:${p.isLocal}:${p.isYou}:${p.isOwnedByYou}:${p.online}:${isHost}`
      )
      .join('|');
    const canPatchInPlace =
      signature &&
      signature === state.lobbyRosterSignature &&
      elements.lobbyRoster.children.length === players.length;

    if (canPatchInPlace) {
      players.forEach((player, idx) => {
        const card = elements.lobbyRoster.children[idx];
        if (!card) return;
        const avatarEmoji = card.querySelector('.avatar-emoji');
        if (avatarEmoji) avatarEmoji.textContent = player.avatar;
        const avatarBtn = card.querySelector('.avatar-picker-btn');
        if (avatarBtn) {
          avatarBtn.setAttribute(
            'aria-label',
            tr('changeAvatarAria', { name: player.name, avatar: player.avatar })
          );
        }
        const input = card.querySelector('input[type="text"]');
        if (input && document.activeElement !== input && input.value !== player.name) {
          input.value = player.name;
        }
      });
    } else {
      state.lobbyRosterSignature = signature;
      elements.lobbyRoster.innerHTML = '';

      players.forEach((player, idx) => {
        const card = document.createElement('div');
        card.className = 'roster-card';
        card.style.setProperty('--player-accent', player.accent);

        const topRow = document.createElement('div');
        topRow.className = 'roster-card-top';

        const avatarBtn = document.createElement('button');
        avatarBtn.type = 'button';
        avatarBtn.className = 'avatar-picker-btn';
        avatarBtn.disabled = !player.isOwnedByYou;
        avatarBtn.setAttribute(
          'aria-label',
          tr('changeAvatarAria', { name: player.name, avatar: player.avatar })
        );
        avatarBtn.innerHTML = player.isOwnedByYou
          ? `<span class="avatar-emoji" aria-hidden="true">${player.avatar}</span><span class="avatar-cycle-hint" aria-hidden="true">↻</span>`
          : `<span class="avatar-emoji" aria-hidden="true">${player.avatar}</span>`;
        avatarBtn.addEventListener('click', () => {
          if (!player.isOwnedByYou) return;
          const curIdx = AVATARS.indexOf(player.avatar);
          const nextAvatar = AVATARS[(curIdx + 1) % AVATARS.length];
          sound.playUiTap();
          if (player.isYou && state.lobbyPlayers[0]) {
            state.lobbyPlayers[0].avatar = nextAvatar;
            saveRoster(state.lobbyPlayers);
          }
          roomSync.updatePlayer(idx, { avatar: nextAvatar });
        });

        const metaWrap = document.createElement('div');
        metaWrap.className = 'roster-slot-meta';

        const slotTag = document.createElement('span');
        slotTag.className = 'slot-tag';
        slotTag.textContent = player.isHost
          ? tr('hostTag')
          : tr('playerTag', { num: num(idx + 1) });
        metaWrap.appendChild(slotTag);

        if (player.isYou) {
          const youBadge = document.createElement('span');
          youBadge.className = 'seat-badge is-you';
          youBadge.textContent = tr('youTag');
          metaWrap.appendChild(youBadge);
        }

        if (player.isLocal) {
          const localBadge = document.createElement('span');
          localBadge.className = 'seat-badge';
          localBadge.textContent = tr('localTag');
          metaWrap.appendChild(localBadge);
        } else {
          const connBadge = document.createElement('span');
          connBadge.className = `seat-badge ${
            player.online ? 'is-online' : 'is-offline'
          }`;
          connBadge.textContent = player.online
            ? tr('onlineTag')
            : tr('offlineTag');
          metaWrap.appendChild(connBadge);
        }

        topRow.append(avatarBtn, metaWrap);

        if (isHost && (player.isLocal || !player.isYou)) {
          const removeBtn = document.createElement('button');
          removeBtn.type = 'button';
          removeBtn.className = 'roster-remove-btn';
          removeBtn.setAttribute(
            'aria-label',
            tr('removePlayerAria', { name: player.name })
          );
          removeBtn.textContent = '✕';
          removeBtn.addEventListener('click', () => {
            sound.playUiTap();
            roomSync.removePlayer(idx);
          });
          topRow.appendChild(removeBtn);
        }

        const fieldWrap = document.createElement('div');
        fieldWrap.className = 'roster-field';

        const inputId = `player-name-${idx}`;
        const label = document.createElement('label');
        label.setAttribute('for', inputId);
        label.textContent = tr('playerNameLabel');

        const input = document.createElement('input');
        input.type = 'text';
        input.id = inputId;
        input.name = inputId;
        input.maxLength = 14;
        input.value = player.name;
        input.disabled = !player.isOwnedByYou;
        input.autocomplete = 'off';
        input.spellcheck = false;
        input.addEventListener('input', (e) => {
          if (!player.isOwnedByYou) return;
          const cleanName =
            e.target.value.slice(0, 14) ||
            tr('defaultPlayerName', { num: num(idx + 1) });
          if (player.isYou && state.lobbyPlayers[0]) {
            state.lobbyPlayers[0].name = cleanName;
            saveRoster(state.lobbyPlayers);
          }
          scheduleLobbyNameUpdate(idx, cleanName);
        });

        fieldWrap.append(label, input);
        card.append(topRow, fieldWrap);
        elements.lobbyRoster.appendChild(card);
      });
    }

    if (elements.addPlayerBtn) {
      elements.addPlayerBtn.hidden = !isHost || players.length >= 4;
    }

    if (elements.launchMatchBtn) {
      elements.launchMatchBtn.disabled = !isHost || players.length < 2;
    }

    if (elements.lobbyStatusHint) {
      if (!isHost) {
        elements.lobbyStatusHint.hidden = false;
        elements.lobbyStatusHint.textContent = tr('lobbyWaitHost');
      } else if (players.length < 2) {
        elements.lobbyStatusHint.hidden = false;
        elements.lobbyStatusHint.textContent = tr('lobbyNeedPlayers', {
          code: room?.code || state.roomCode,
        });
      } else {
        elements.lobbyStatusHint.hidden = true;
        elements.lobbyStatusHint.textContent = '';
      }
    }
  }

  // === Match Initialization ===
  function buildMatchPlayers(isSolo) {
    if (isSolo) {
      return [
        {
          id: 'solo',
          name: tr('youName'),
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
      name: p.name.trim() || tr('defaultPlayerName', { num: num(idx + 1) }),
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
      elements.arenaRoundBadge.textContent = tr('roundBadge', {
        round: num(state.round),
        total: num(state.totalRounds),
      });
    } else if (state.format === 'trickster') {
      elements.arenaRoundBadge.textContent = tr('tricksterBadge', {
        len: num(state.tricksterChain.length),
      });
    } else {
      elements.arenaRoundBadge.textContent = tr('soloBadge', {
        round: num(state.round),
      });
    }

    if (player.streak >= 2) {
      const mult = getMultiplier(player.streak);
      elements.arenaStreakBadge.hidden = false;
      elements.arenaStreakBadge.textContent = tr('streakBadge', {
        streak: num(player.streak),
        mult: num(mult),
      });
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

    return `<div class="hearts-cluster" role="img" aria-label="${tr('livesAria', { lives: num(lives), max: num(maxLives) })}">${hearts.join('')}</div>`;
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
        ? `<span class="leader-crown" aria-label="${tr('leaderAria')}">👑</span>`
        : '';

      let metaHtml = '';
      let heartsHtml = '';

      if (isSolo) {
        heartsHtml = renderHeartsHtml(p.lives, p.maxLives, `solo`);
        pill.innerHTML = `
          <div class="solo-player-left">
            <div class="rival-avatar" aria-hidden="true">${p.avatar}</div>
            <div class="solo-best-block">
              <span class="solo-best-label">${tr('bestLabel')}</span>
              <strong class="solo-best-value">${num(state.soloBest)}</strong>
            </div>
          </div>
          ${heartsHtml}
          <div class="rival-score-wrap">
            <span class="rival-score">${num(p.score)}</span>
            <span class="rival-delta" aria-hidden="true"></span>
          </div>
        `;
      } else {
        if (p.maxLives > 0) {
          metaHtml = p.eliminated
            ? `<span class="rival-sub out-tag">${tr('eliminatedTag')}</span>`
            : isTurn
              ? `<span class="rival-sub turn-tag">${tr('upNowTag')}</span>`
              : '';
          heartsHtml = renderHeartsHtml(p.lives, p.maxLives, `p${idx}`);
        } else if (isTurn) {
          metaHtml = `<span class="rival-sub turn-tag">${tr('upNowTag')}</span>`;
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
            <span class="rival-score">${num(p.score)}</span>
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
      player.peeks > 0 &&
      isLocalActiveControl();
    elements.peekBtn.disabled = !canPeek;
    elements.peekCount.textContent = player ? num(player.peeks) : num(0);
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
      elements.handoffTitle.textContent = tr('handoffTitle', { name: player.name });

      if (state.format === 'trickster') {
        elements.handoffSubtitle.textContent = state.plantedTrap
          ? tr('handoffTricksterTrap', { len: num(state.currentSequence.length) })
          : tr('handoffTricksterClean', { len: num(state.currentSequence.length) });
      } else {
        elements.handoffSubtitle.textContent = tr('handoffShowdown', {
          round: num(state.round),
          total: num(state.totalRounds),
          count: num(settings.count),
        });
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
    if (state.isOnlineParty) {
      if (!isLocalActiveControl()) return;
      sound.playReady();
      elements.turnReadyBtn.disabled = true;
      roomSync.turnReady();
      setTimeout(() => {
        elements.turnReadyBtn.disabled = false;
      }, 600);
      return;
    }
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

  async function playSequence(token, settings, { interactiveAfter = true } = {}) {
    state.phase = 'watch';
    setPadsInteractive(false);
    stopTurnTimer();
    clearPadsVisual();
    setStatusPrompt(tr('watchHeadline'), tr('watchSubline'));

    await sleep(360);
    if (token !== state.token) return;

    for (let i = 0; i < state.currentSequence.length; i++) {
      if (token !== state.token) return;

      const color = state.currentSequence[i];
      const pad = padMap[color];
      if (!pad) continue;

      renderProgressTrack({ playingIndex: i });
      pad.classList.add('active');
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

    if (!interactiveAfter) {
      return;
    }

    state.phase = 'repeat';
    setPadsInteractive(true);
    renderRepeatPrompt();
    startTurnTimer(token, settings.turnTimeMs);
  }

  async function handlePadInput(color) {
    if (state.view !== 'arena') return;

    // Online cross-device party mode sends validated inputs to the server
    if (state.isOnlineParty) {
      if (!isLocalActiveControl()) return;

      if (state.phase === 'sabotage-color') {
        const pad = padMap[color];
        setPadsInteractive(false);
        sound.playColor(color, 260);
        if (pad) {
          pad.classList.add('active');
          animateColorActive(pad);
          triggerRipple(pad, color);
        }
        roomSync.sabotageColor(color);
        return;
      }

      if (state.phase === 'sabotage-trap') {
        setPadsInteractive(false);
        if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
        roomSync.sabotageTrap(color);
        return;
      }

      if (state.phase !== 'repeat') return;
      if (state.clickedColors.length >= state.currentSequence.length) return;

      const token = state.token;
      const pad = padMap[color];
      const stepIndex = state.clickedColors.length;
      const expectedColor = state.currentSequence[stepIndex];

      state.clickedColors.push(color);
      if (pad) {
        pad.classList.add('active');
        animateColorActive(pad);
        triggerRipple(pad, color);
        setTimeout(() => {
          if (token === state.token) {
            pad.classList.remove('active');
            animateColorIdle(pad);
          }
        }, 230);
      }

      if (color === expectedColor) {
        sound.playColor(color, 210);
        renderProgressTrack({ animateLatest: true });
      } else {
        setPadsInteractive(false);
        stopTurnTimer();
        renderProgressTrack({ animateLatest: true, wrongIndex: stepIndex });
      }

      if (state.clickedColors.length >= state.currentSequence.length) {
        setPadsInteractive(false);
        stopTurnTimer();
      }

      roomSync.tapPad(color);
      return;
    }

    // Solo local mode
    if (state.phase === 'sabotage-color') {
      await handleSabotageAddColor(color);
      return;
    }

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

    const deltaText = speedBonus > 0 ? `+${num(earned)} ⚡` : `+${num(earned)}`;
    renderArenaHeader();
    renderScoreboard({
      playerIdx: state.activePlayerIdx,
      text: deltaText,
      isPositive: true,
    });

    sound.playWin(player.streak >= 3 || state.beatSoloBest);
    celebrateLogo(elements.brandLogo);
    launchConfetti(elements.confettiLayer, player.streak >= 3 ? 34 : 22);
    elements.arenaStageCard.classList.add('is-correct');
    animateArenaFeedback(elements.arenaStageCard, true);

    setStatusPrompt(
      pickRandom(dict().winQuips),
      speedBonus > 0
        ? tr('winEarnedSpeed', {
            earned: num(earned),
            multPart: mult > 1 ? tr('winEarnedMultPart', { mult: num(mult) }) : '',
          })
        : tr('winEarnedPlain', { earned: num(earned) })
    );

    await sleep(760);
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
        tr('sabotageColorHeadline'),
        tr('sabotageColorSubline', { name: nextRival.name })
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
      tr('sabotageTrapHeadline', { name: nextRival.name }),
      tr('sabotageTrapSubline')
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
    setStatusPrompt(tr('trapArmedHeadline'), tr('trapArmedSubline'));

    await sleep(600);
    if (token !== state.token) return;
    clearPadsVisual();
    await advanceAfterTurn();
  }

  async function skipSabotageTrap() {
    if (state.phase !== 'sabotage-trap') return;
    if (elements.skipTrapBtn) elements.skipTrapBtn.hidden = true;
    sound.playUiTap();
    if (state.isOnlineParty) {
      if (!isLocalActiveControl()) return;
      setPadsInteractive(false);
      roomSync.sabotageSkip();
      return;
    }
    state.plantedTrap = null;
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

    const expectedName = dict().colors?.[expectedColor] || expectedColor;
    let roastHeadline;
    if (player.eliminated) {
      roastHeadline = pickRandom(dict().eliminatedRoasts);
    } else if (player.maxLives > 0 && player.lives === 1) {
      roastHeadline = pickRandom(dict().lastHeartRoasts);
    } else {
      roastHeadline = pickRandom(dict().missQuips);
    }

    // Personalize roast in multiplayer
    if (state.players.length > 1) {
      roastHeadline = `${player.name}: ${roastHeadline}`;
    }

    let stingDetail = tr('mistakeStepNeeded', {
      step: num(stepIndex + 1),
      color: expectedName,
    });
    if (player.eliminated) {
      stingDetail += tr('mistakeEliminated');
    } else if (state.format === 'solo') {
      stingDetail +=
        scorePenalty > 0
          ? tr('mistakeSoloPenalty', {
              penalty: num(scorePenalty),
              round: num(state.round),
            })
          : tr('mistakeSoloZero', { round: num(state.round) });
    } else {
      stingDetail += tr('mistakeParty');
    }

    setStatusPrompt(roastHeadline, stingDetail, { isRoast: true });

    const deltaInfo = {
      playerIdx: state.activePlayerIdx,
      text: player.eliminated
        ? tr('deltaOut')
        : scorePenalty > 0
          ? `-${num(scorePenalty)} 💀`
          : tr('deltaNope'),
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

    if (state.isOnlineParty) {
      if (!isLocalActiveControl()) return;
      setPadsInteractive(false);
      stopTurnTimer();
      roomSync.turnPeek();
      return;
    }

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
      if (state.beatSoloBest && player.score > 0) return tr('awardSoloBest');
      if (player.score === 0) return tr('awardSoloZero');
      return tr('awardSoloAlmost');
    }
    if (idx === 0) return tr('awardChamp');
    const topSpeed = Math.max(...sorted.map((p) => p.speedBonusTotal));
    if (player.speedBonusTotal > 0 && player.speedBonusTotal === topSpeed) {
      return tr('awardSpeed');
    }
    const topTraps = Math.max(...sorted.map((p) => p.trapsPlanted));
    if (player.trapsPlanted > 0 && player.trapsPlanted === topTraps) {
      return tr('awardTrickster');
    }
    if (player.bestStreak >= 2) {
      return tr('awardFocus');
    }
    return tr('awardStar');
  }

  function renderPodiumContent({ playFx = false } = {}) {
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
        if (playFx) {
          sound.playPodiumFanfare();
          launchConfetti(elements.confettiLayer, 48);
        }
        elements.podiumHeading.textContent = tr('soloHighScoreTitle');
        elements.podiumSubtitle.textContent = tr('soloHighScoreSub', {
          round: num(state.round),
        });
      } else {
        if (playFx) {
          sound.playRoast(true);
        }
        elements.podiumHeading.textContent = tr('soloRoastedTitle');
        elements.podiumSubtitle.textContent = tr('soloRoastedSub', {
          roast: pickRandom(dict().eliminatedRoasts),
          round: num(state.round),
        });
      }
      elements.podiumLobbyBtn.textContent = tr('tryPartyBtn');
      elements.rematchBtn.hidden = false;
      elements.podiumLobbyBtn.hidden = false;
      if (elements.podiumWaitNote) elements.podiumWaitNote.hidden = true;
    } else {
      if (playFx) {
        sound.playPodiumFanfare();
        launchConfetti(elements.confettiLayer, 48);
      }
      const isTie =
        sorted.length > 1 &&
        sorted[0].score === sorted[1].score &&
        sorted[0].eliminated === sorted[1].eliminated;
      elements.podiumHeading.textContent = isTie
        ? tr('tieTitle')
        : tr('crownTitle', { avatar: winner.avatar, name: winner.name });
      elements.podiumSubtitle.textContent =
        state.format === 'trickster'
          ? tr('tricksterPodiumSub', {
              len: num(
                state.room?.match?.tricksterChainLength ||
                  state.tricksterChain.length
              ),
            })
          : tr('showdownPodiumSub', {
              rounds: num(state.totalRounds),
              code: state.roomCode,
            });
      elements.podiumLobbyBtn.textContent = tr('editLobbyBtn');

      const isHost = !state.isOnlineParty || Boolean(state.room?.isHost);
      elements.rematchBtn.hidden = !isHost;
      elements.podiumLobbyBtn.hidden = !isHost;
      if (elements.podiumWaitNote) {
        elements.podiumWaitNote.hidden = isHost;
        elements.podiumWaitNote.textContent = tr('podiumWaitHost');
      }
    }

    const medals = dict().medals;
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
        : `<span class="podium-rank">${medals[rankIdx] || `#${num(rankIdx + 1)}`}</span>`;

      card.innerHTML = `
        ${rankHtml}
        <div class="podium-avatar" aria-hidden="true">${p.avatar}</div>
        ${isSolo ? '' : `<h2 class="podium-name">${escapeHtml(p.name)}</h2>`}
        <span class="podium-award">${award}</span>
        <div class="podium-stats">
          <div>
            <span class="podium-stat-label">${tr('scoreLabel')}</span>
            <strong class="podium-stat-val">${num(p.score)}</strong>
          </div>
          <div>
            <span class="podium-stat-label">${tr('bestStreakLabel')}</span>
            <strong class="podium-stat-val">🔥 ${num(p.bestStreak)}</strong>
          </div>
        </div>
      `;
      elements.podiumGrid.appendChild(card);
    });
  }

  function openPodium({ playFx = true } = {}) {
    setView('podium');
    renderPodiumContent({ playFx });
  }

  async function copyTextWithFallback(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return ok;
      } catch {
        return false;
      }
    }
  }

  function leavePartyIfActive() {
    if (state.isOnlineParty || state.room) {
      roomSync.leaveRoom();
      state.room = null;
      state.isOnlineParty = false;
      state.lobbyRosterSignature = '';
    }
  }

  function createHostPartyRoom() {
    const profile = getLocalProfile();
    state.isOnlineParty = true;
    state.format = state.format === 'trickster' ? 'trickster' : 'showdown';
    roomSync.createRoom({
      name: profile.name,
      avatar: profile.avatar,
      format: state.format,
      totalRounds: state.totalRounds,
    });
  }

  // === Event Wiring ===
  elements.goPartyBtn.addEventListener('click', () => {
    sound.playUiTap();
    createHostPartyRoom();
  });

  elements.goSoloBtn.addEventListener('click', () => {
    sound.playUiTap();
    clearResetBestTimer();
    leavePartyIfActive();
    startMatch('solo');
  });

  if (elements.resetBestBtn) {
    elements.resetBestBtn.addEventListener('click', () => {
      if (resetBestState === 'done' || state.soloBest <= 0) return;

      if (resetBestState !== 'confirm') {
        sound.playUiTap();
        resetBestState = 'confirm';
        syncResetBestButton();
        if (resetBestTimer) clearTimeout(resetBestTimer);
        resetBestTimer = setTimeout(() => {
          resetBestState = 'idle';
          resetBestTimer = null;
          syncResetBestButton();
        }, 3000);
        return;
      }

      if (resetBestTimer) {
        clearTimeout(resetBestTimer);
        resetBestTimer = null;
      }
      state.soloBest = 0;
      state.beatSoloBest = false;
      clearSoloBest();
      sound.playUiTap();
      if (elements.homeSoloBest) {
        elements.homeSoloBest.textContent = num(0);
      }
      resetBestState = 'done';
      syncResetBestButton();
      resetBestTimer = setTimeout(() => {
        resetBestState = 'idle';
        resetBestTimer = null;
        syncResetBestButton();
      }, 1400);
    });
  }

  elements.joinCodeForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = normalizeRoomCode(elements.joinCodeInput.value);
    if (code.length < 4) {
      elements.joinCodeError.textContent = tr('joinCodeError');
      elements.joinCodeInput.setAttribute('aria-invalid', 'true');
      elements.joinCodeInput.focus();
      return;
    }
    elements.joinCodeInput.removeAttribute('aria-invalid');
    elements.joinCodeError.textContent = '';
    const profile = getLocalProfile();
    state.joiningPending = true;
    state.isOnlineParty = true;
    sound.playReady();
    roomSync.joinRoom({
      code,
      name: profile.name,
      avatar: profile.avatar,
    });
  });

  elements.joinCodeInput.addEventListener('input', () => {
    elements.joinCodeInput.removeAttribute('aria-invalid');
    elements.joinCodeError.textContent = '';
  });

  elements.copyCodeBtn.addEventListener('click', async () => {
    sound.playUiTap();
    const code = state.room?.code || state.roomCode;
    const ok = await copyTextWithFallback(code);
    elements.copyCodeBtn.textContent = ok ? tr('copiedCode') : code;
    setTimeout(() => {
      elements.copyCodeBtn.textContent = tr('copyCode');
    }, 1500);
  });

  if (elements.copyLinkBtn) {
    elements.copyLinkBtn.addEventListener('click', async () => {
      sound.playUiTap();
      const code = state.room?.code || state.roomCode;
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(code)}`;
      const ok = await copyTextWithFallback(inviteUrl);
      elements.copyLinkBtn.textContent = ok ? tr('copiedLink') : code;
      setTimeout(() => {
        elements.copyLinkBtn.textContent = tr('copyLink');
      }, 1700);
    });
  }

  elements.rerollCodeBtn.addEventListener('click', () => {
    if (!state.room?.isHost) return;
    sound.playUiTap();
    roomSync.rerollCode();
  });

  elements.addPlayerBtn.addEventListener('click', () => {
    if (!state.room?.isHost || state.room.players.length >= 4) return;
    const nextNum = state.room.players.length + 1;
    sound.playUiTap();
    roomSync.addLocalPlayer(tr('defaultPlayerName', { num: num(nextNum) }));
  });

  elements.formatRadios.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (!state.room?.isHost) return;
      state.format = e.target.value;
      sound.playUiTap();
      roomSync.updateSettings({ format: state.format });
    });
  });

  elements.roundRadios.forEach((radio) => {
    radio.addEventListener('change', (e) => {
      if (!state.room?.isHost) return;
      state.totalRounds = Number(e.target.value);
      sound.playUiTap();
      roomSync.updateSettings({ totalRounds: state.totalRounds });
    });
  });

  elements.lobbyBackBtn.addEventListener('click', () => {
    sound.playUiTap();
    leavePartyIfActive();
    setView('home');
  });

  elements.launchMatchBtn.addEventListener('click', () => {
    if (!state.room?.isHost || state.room.players.length < 2) return;
    sound.playReady();
    roomSync.startMatch();
  });

  elements.turnReadyBtn.addEventListener('click', () => {
    confirmTurnReady();
  });

  elements.arenaExitBtn.addEventListener('click', () => {
    sound.playUiTap();
    if (state.isOnlineParty) {
      leavePartyIfActive();
      setView('home');
      return;
    }
    setView('home');
  });

  elements.brandHomeBtn.addEventListener('click', () => {
    sound.playUiTap();
    celebrateLogo(elements.brandLogo);
    if (state.view !== 'home') {
      leavePartyIfActive();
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
    if (state.isOnlineParty) {
      if (!state.room?.isHost) return;
      roomSync.startMatch();
      return;
    }
    state.matchNumber++;
    startMatch(state.format);
  });

  elements.podiumLobbyBtn.addEventListener('click', () => {
    sound.playUiTap();
    if (state.isOnlineParty) {
      if (!state.room?.isHost) return;
      roomSync.returnToLobby();
      return;
    }
    createHostPartyRoom();
  });

  elements.podiumHomeBtn.addEventListener('click', () => {
    sound.playUiTap();
    leavePartyIfActive();
    setView('home');
  });

  if (elements.langToggle) {
    elements.langToggle.addEventListener('click', () => {
      state.lang = state.lang === 'fa' ? 'en' : 'fa';
      saveLang(state.lang);
      sound.playUiTap();
      // Update untouched default names when toggling languages
      state.lobbyPlayers.forEach((p, idx) => {
        const enDef = `Player ${idx + 1}`;
        const faDef = `بازیکن ${toLocaleDigits('fa', idx + 1)}`;
        if (p.name === enDef || p.name === faDef) {
          p.name = tr('defaultPlayerName', { num: num(idx + 1) });
        }
      });
      updateLangUI();
    });
  }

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
  updateLangUI();
  updateShapesUI();
  renderHome();

  // Auto-join when opening a shared ?room=XXXX invite link
  try {
    const params = new URLSearchParams(window.location.search);
    const inviteCode = normalizeRoomCode(params.get('room') || '');
    if (inviteCode.length === 4) {
      if (elements.joinCodeInput) elements.joinCodeInput.value = inviteCode;
      params.delete('room');
      const nextUrl = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ''
      }${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
      const profile = getLocalProfile();
      state.joiningPending = true;
      state.isOnlineParty = true;
      roomSync.joinRoom({
        code: inviteCode,
        name: profile.name,
        avatar: profile.avatar,
      });
    }
  } catch {
    // Ignore malformed invite URL
  }
}

function escapeHtml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}
