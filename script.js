import { createPomicApp } from './js/game.js?v=13';

document.addEventListener('DOMContentLoaded', () => {
  const elements = {
    ambientAura: document.querySelector('.ambient-aura'),
    confettiLayer: document.querySelector('.confetti-layer'),
    brandHomeBtn: document.querySelector('#brand-home-btn'),
    brandLogo: document.querySelector('.brand-logo'),
    langToggle: document.querySelector('#lang-toggle'),
    soundToggle: document.querySelector('#sound-toggle'),
    shapesToggle: document.querySelector('#shapes-toggle'),
    helpBtn: document.querySelector('#help-button'),
    helpDialog: document.querySelector('#help-dialog'),
    dialogCloseBtns: document.querySelectorAll('[data-close-dialog]'),

    views: {
      home: document.querySelector('#view-home'),
      lobby: document.querySelector('#view-lobby'),
      arena: document.querySelector('#view-arena'),
      podium: document.querySelector('#view-podium'),
    },

    // Home
    homeHeading: document.querySelector('#home-heading'),
    homeSoloBest: document.querySelector('#home-solo-best'),
    resetBestBtn: document.querySelector('#btn-reset-best'),
    goPartyBtn: document.querySelector('#btn-go-party'),
    goSoloBtn: document.querySelector('#btn-go-solo'),
    joinCodeForm: document.querySelector('#join-code-form'),
    joinCodeInput: document.querySelector('#join-code-input'),
    joinCodeError: document.querySelector('#join-code-error'),

    // Lobby
    lobbyHeading: document.querySelector('#lobby-heading'),
    roomCodeDisplay: document.querySelector('#room-code-display'),
    copyCodeBtn: document.querySelector('#btn-copy-code'),
    copyLinkBtn: document.querySelector('#btn-copy-link'),
    rerollCodeBtn: document.querySelector('#btn-reroll-code'),
    syncStatusPill: document.querySelector('#sync-status-pill'),
    lobbyRoster: document.querySelector('#lobby-roster'),
    addPlayerBtn: document.querySelector('#btn-add-player'),
    formatRadios: document.querySelectorAll('input[name="match-format"]'),
    roundsFieldset: document.querySelector('#rounds-fieldset'),
    roundRadios: document.querySelectorAll('input[name="round-count"]'),
    lobbyBackBtn: document.querySelector('#btn-lobby-back'),
    lobbyStatusHint: document.querySelector('#lobby-status-hint'),
    launchMatchBtn: document.querySelector('#btn-launch-match'),

    // Arena
    arenaHeading: document.querySelector('#arena-heading'),
    arenaExitBtn: document.querySelector('#btn-arena-exit'),
    arenaRoundBadge: document.querySelector('#arena-round-badge'),
    arenaStreakBadge: document.querySelector('#arena-streak-badge'),
    arenaScoreboard: document.querySelector('#arena-scoreboard'),
    arenaStageCard: document.querySelector('#arena-stage-card'),
    handoffOverlay: document.querySelector('#handoff-overlay'),
    handoffAvatar: document.querySelector('#handoff-avatar'),
    handoffTitle: document.querySelector('#handoff-title'),
    handoffSubtitle: document.querySelector('#handoff-subtitle'),
    turnReadyBtn: document.querySelector('#btn-turn-ready'),
    stagePlayArea: document.querySelector('#stage-play-area'),
    arenaStatus: document.querySelector('#arena-status'),
    arenaSubstatus: document.querySelector('#arena-substatus'),
    skipTrapBtn: document.querySelector('#btn-skip-trap'),
    timerTrack: document.querySelector('.timer-track'),
    timerFill: document.querySelector('.timer-fill'),
    jewelPads: document.querySelectorAll('.jewel-pad'),
    padEmojis: document.querySelectorAll('.pad-emoji'),
    progressTrack: document.querySelector('#progress-track'),
    peekBtn: document.querySelector('#btn-peek'),
    peekCount: document.querySelector('#peek-count'),

    // Podium
    podiumHeading: document.querySelector('#podium-heading'),
    podiumSubtitle: document.querySelector('#podium-subtitle'),
    podiumGrid: document.querySelector('#podium-grid'),
    rematchBtn: document.querySelector('#btn-rematch'),
    podiumLobbyBtn: document.querySelector('#btn-podium-lobby'),
    podiumHomeBtn: document.querySelector('#btn-podium-home'),
    podiumWaitNote: document.querySelector('#podium-wait-note'),
  };

  createPomicApp(elements);
});
