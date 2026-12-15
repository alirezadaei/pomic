import {
  COLOR_META,
  COLORS,
  DIFFICULTY_SETTINGS,
  EMOJIS,
  GAME_MODES,
  MISS_QUIPS,
  STORAGE_KEYS,
  WIN_QUIPS,
  getArcadeLevelSettings,
  getEndlessLevelSettings,
} from './config.js';
import { createSoundEngine } from './audio.js';
import {
  animateCardCorrect,
  animateCardIncorrect,
  animateColorActive,
  animateColorIdle,
  animateEmojiHide,
  animateEmojiShow,
  animateHeartBreak,
  animateLogoBeat,
  animateLogoDizzy,
  animateLogoIntro,
  animatePillPop,
  animateProgressDot,
  celebrateLogo,
  closeTopLayer,
  launchConfetti,
  pickRandom,
  setStatusMessage,
  setupDialogEnhancements,
  showScoreDelta,
  triggerRipple,
} from './animations.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadBestScores() {
  const defaults = { arcade: 0, endless: 0, zen: 0 };
  try {
    const legacy = Number.parseInt(
      localStorage.getItem(STORAGE_KEYS.legacyBest),
      10
    );
    if (Number.isFinite(legacy) && legacy > 0) {
      defaults.zen = legacy;
    }
    const raw = localStorage.getItem(STORAGE_KEYS.bestByMode);
    if (raw) {
      const parsed = JSON.parse(raw);
      for (const mode of Object.keys(defaults)) {
        const val = Number.parseInt(parsed?.[mode], 10);
        if (Number.isFinite(val) && val > defaults[mode]) {
          defaults[mode] = val;
        }
      }
    }
  } catch {
    // Ignore storage errors
  }
  return defaults;
}

function saveBestScores(scores) {
  try {
    localStorage.setItem(STORAGE_KEYS.bestByMode, JSON.stringify(scores));
    localStorage.setItem(STORAGE_KEYS.legacyBest, String(scores.zen || 0));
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

function saveShapesPref(enabled) {
  try {
    localStorage.setItem(STORAGE_KEYS.shapes, String(enabled));
  } catch {
    // Ignore storage errors
  }
}

export function createColorGame(elements) {
  const sound = createSoundEngine();

  const state = {
    mode: 'arcade',
    gameDifficulty: 'easy',
    score: 0,
    bestScores: loadBestScores(),
    level: 1,
    streak: 0,
    bestRunStreak: 0,
    lives: GAME_MODES.arcade.initialLives,
    peeks: GAME_MODES.arcade.initialPeeks,
    showShapes: loadShapesPref(),
    gameStarted: false,
    isAcceptingInput: false,
    roundToken: 0,
    turnStartTime: 0,
    turnDurationMs: 0,
    timerRafId: null,
    colorsActivated: [],
    emojisActivated: [],
    clickedColors: [],
  };

  const colorButtonsMap = {};
  const emojiElementsMap = {};
  COLORS.forEach((color) => {
    colorButtonsMap[color] = document.querySelector(`[data-color="${color}"]`);
    emojiElementsMap[color] = document.querySelector(
      `[data-emoji-color="${color}"]`
    );
  });

  function getMultiplier() {
    if (state.mode !== 'arcade') return 1;
    if (state.streak >= 6) return 4;
    if (state.streak >= 4) return 3;
    if (state.streak >= 2) return 2;
    return 1;
  }

  function getCurrentSettings() {
    if (state.mode === 'arcade') {
      return getArcadeLevelSettings(state.level);
    }
    if (state.mode === 'endless') {
      return getEndlessLevelSettings(Math.max(1, state.colorsActivated.length));
    }
    return {
      ...DIFFICULTY_SETTINGS[state.gameDifficulty],
      turnTimeMs: 0,
    };
  }

  function stopTurnTimer() {
    if (state.timerRafId) {
      cancelAnimationFrame(state.timerRafId);
      state.timerRafId = null;
    }
    if (elements.timerTrack) {
      elements.timerTrack.classList.remove('active');
    }
    if (elements.timerFill) {
      elements.timerFill.style.transform = 'scaleX(0)';
    }
  }

  function startTurnTimer(token, durationMs) {
    stopTurnTimer();
    if (state.mode !== 'arcade' || durationMs <= 0) return;

    state.turnStartTime = performance.now();
    state.turnDurationMs = durationMs;

    if (elements.timerTrack) {
      elements.timerTrack.classList.add('active');
    }

    const tick = (now) => {
      if (token !== state.roundToken || !state.isAcceptingInput) return;
      const elapsed = now - state.turnStartTime;
      const ratio = Math.max(0, 1 - elapsed / durationMs);
      if (elements.timerFill) {
        elements.timerFill.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
      if (ratio > 0) {
        state.timerRafId = requestAnimationFrame(tick);
      } else {
        state.timerRafId = null;
      }
    };

    state.timerRafId = requestAnimationFrame(tick);
  }

  function getSpeedBonus() {
    if (state.mode !== 'arcade' || state.turnDurationMs <= 0) return 0;
    const elapsed = performance.now() - state.turnStartTime;
    const ratio = Math.max(0, 1 - elapsed / state.turnDurationMs);
    return Math.round(ratio * 8);
  }

  function setAmbientAccent(colorHex = null) {
    if (!elements.ambientGlow) return;
    if (colorHex) {
      elements.ambientGlow.style.setProperty('--ambient-color', colorHex);
    } else {
      elements.ambientGlow.style.removeProperty('--ambient-color');
    }
  }

  function setColorButtonsEnabled(enabled) {
    state.isAcceptingInput = enabled;
    elements.colorButtons.forEach((btn) => {
      btn.disabled = !enabled;
    });
    updatePeekButton();
  }

  function updateSoundUI() {
    if (!elements.soundToggle) return;
    const muted = sound.isMuted();
    elements.soundToggle.setAttribute('aria-pressed', String(!muted));
    elements.soundToggle.setAttribute(
      'aria-label',
      muted ? 'Sound off (press M to unmute)' : 'Sound on (press M to mute)'
    );
    elements.soundToggle.classList.toggle('is-muted', muted);
  }

  function updateShapesUI() {
    elements.gameCard.classList.toggle('show-shapes', state.showShapes);
    if (elements.shapesToggle) {
      elements.shapesToggle.setAttribute(
        'aria-pressed',
        String(state.showShapes)
      );
    }
  }

  function updateModeUI() {
    elements.modeButtons.forEach((btn) => {
      const isSelected = btn.dataset.mode === state.mode;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    if (elements.difficultyGroup) {
      elements.difficultyGroup.hidden = state.mode !== 'zen';
    }
    if (elements.livesBar) {
      elements.livesBar.hidden = state.mode !== 'arcade';
    }
    if (elements.timerTrack) {
      elements.timerTrack.hidden = state.mode !== 'arcade';
    }
  }

  function updateDifficultyUI() {
    elements.difficultyButtons.forEach((btn) => {
      const isSelected = btn.dataset.difficulty === state.gameDifficulty;
      btn.classList.toggle('active', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });
  }

  function renderLives(brokenIndex = -1) {
    if (!elements.livesBar) return;
    const maxLives = GAME_MODES.arcade.maxLives;
    elements.livesBar.innerHTML = '';

    for (let i = 0; i < maxLives; i++) {
      const heart = document.createElement('span');
      const isAlive = i < state.lives;
      heart.className = `heart-icon ${isAlive ? 'alive' : 'lost'}`;
      heart.textContent = isAlive ? '❤️' : '🖤';
      heart.setAttribute('aria-hidden', 'true');
      elements.livesBar.appendChild(heart);

      if (i === brokenIndex) {
        animateHeartBreak(heart);
      }
    }
    elements.livesBar.setAttribute(
      'aria-label',
      `${state.lives} of ${maxLives} lives remaining`
    );
  }

  function updatePeekButton() {
    if (!elements.peekButton) return;
    const isZen = state.mode === 'zen';
    const hasCharges = isZen || state.peeks > 0;
    const canUse = state.gameStarted && state.isAcceptingInput && hasCharges;

    elements.peekButton.disabled = !canUse;
    if (elements.peekCount) {
      elements.peekCount.textContent = isZen ? '∞' : String(state.peeks);
    }
  }

  function renderStats() {
    const best = state.bestScores[state.mode] || 0;
    elements.scoreNumber.textContent = state.score;
    elements.bestNumber.textContent = best;

    // Level / Chain pill
    if (elements.levelPill && elements.levelText) {
      if (state.mode === 'arcade') {
        elements.levelPill.hidden = false;
        elements.levelText.textContent = `LVL ${state.level}`;
      } else if (state.mode === 'endless') {
        elements.levelPill.hidden = false;
        const chain = Math.max(1, state.colorsActivated.length || 1);
        elements.levelText.textContent = `CHAIN ${chain}`;
      } else {
        elements.levelPill.hidden = true;
      }
    }

    // Streak & Multiplier pill
    if (state.streak >= 2) {
      const mult = getMultiplier();
      elements.streakPill.hidden = false;
      elements.streakText.textContent =
        mult > 1 ? `🔥 ${state.streak} · ×${mult}` : `🔥 ${state.streak}`;
      animatePillPop(elements.streakPill);
    } else {
      elements.streakPill.hidden = true;
    }

    updatePeekButton();
  }

  function renderProgressDots({
    animateLatest = false,
    playingIndex = -1,
    wrongIndex = -1,
  } = {}) {
    const targetCount =
      state.colorsActivated.length > 0
        ? state.colorsActivated.length
        : state.mode === 'endless'
          ? 1
          : getCurrentSettings().count;

    elements.progressDots.innerHTML = '';

    for (let i = 0; i < targetCount; i++) {
      const dot = document.createElement('span');
      dot.classList.add('progress-dot');

      if (i === playingIndex) {
        dot.classList.add('playing');
      }

      const clickedColor = state.clickedColors[i];
      if (clickedColor) {
        if (i === wrongIndex) {
          dot.classList.add('wrong');
        } else {
          dot.classList.add('filled', clickedColor);
        }
        if (animateLatest && i === state.clickedColors.length - 1) {
          animateProgressDot(dot);
        }
      }
      elements.progressDots.appendChild(dot);
    }
  }

  function clearVisualStates() {
    elements.colorButtons.forEach((button) => {
      button.classList.remove('active', 'missed-target');
      animateColorIdle(button);
    });
    elements.emojiElements.forEach((emoji) => {
      emoji.classList.remove('active');
      animateEmojiHide(emoji);
      emoji.textContent = '';
    });
    setAmbientAccent(null);
  }

  function resetRoundState(clearSequence = true) {
    if (clearSequence) {
      state.colorsActivated = [];
    }
    state.emojisActivated = [];
    state.clickedColors = [];
    stopTurnTimer();
    clearVisualStates();
    renderProgressDots();
  }

  function resetGame() {
    state.roundToken++;
    const modeConfig = GAME_MODES[state.mode];
    state.score = 0;
    state.level = 1;
    state.streak = 0;
    state.bestRunStreak = 0;
    state.lives = modeConfig.initialLives;
    state.peeks = modeConfig.initialPeeks;
    state.gameStarted = false;

    setColorButtonsEnabled(false);
    resetRoundState(true);

    elements.gameCard.classList.remove('correct', 'incorrect');
    updateModeUI();
    updateDifficultyUI();
    renderLives();
    renderStats();

    setStatusMessage(elements.statusText, modeConfig.tagline);

    elements.startButton.disabled = false;
    elements.startButton.textContent = 'Start';
    elements.resetButton.disabled = true;
    elements.modeButtons.forEach((b) => (b.disabled = false));
    elements.difficultyButtons.forEach((b) => (b.disabled = false));
  }

  function generateEmojis(settings) {
    state.emojisActivated = [];
    const seqLen = state.colorsActivated.length;
    if (seqLen === 0) return;

    const shuffledEmojis = [...EMOJIS].sort(() => Math.random() - 0.5);
    let attempts = 0;
    const maxAttempts = 60;

    while (
      state.emojisActivated.length < settings.emojiCount &&
      attempts < maxAttempts
    ) {
      attempts++;
      const emoji =
        shuffledEmojis[state.emojisActivated.length % shuffledEmojis.length];
      const randomIteration = Math.floor(Math.random() * seqLen);
      const activeColorAtStep = state.colorsActivated[randomIteration];

      // 82% chance to spawn on a different orb than the lit color for maximum trickery!
      const distractorPool =
        Math.random() < 0.82
          ? COLORS.filter((c) => c !== activeColorAtStep)
          : COLORS;
      const randomColor = pickRandom(distractorPool);

      const alreadyOnSameOrbAtStep = state.emojisActivated.some(
        (e) =>
          e.iteration === randomIteration && e.randomColor === randomColor
      );

      // Cap emojis per beat at 2 so it stays readable
      const countAtStep = state.emojisActivated.filter(
        (e) => e.iteration === randomIteration
      ).length;

      if (!alreadyOnSameOrbAtStep && countAtStep < 2) {
        state.emojisActivated.push({
          iteration: randomIteration,
          emoji,
          randomColor,
        });
      }
    }

    state.emojisActivated.sort((a, b) => a.iteration - b.iteration);
  }

  async function displaySequence(token) {
    const settings = getCurrentSettings();
    setColorButtonsEnabled(false);
    stopTurnTimer();
    clearVisualStates();
    setStatusMessage(
      elements.statusText,
      '👀 Watch the colors — ignore the emojis!'
    );

    await sleep(320);
    if (token !== state.roundToken) return;

    for (let i = 0; i < state.colorsActivated.length; i++) {
      if (token !== state.roundToken) return;

      const currentColor = state.colorsActivated[i];
      const button = colorButtonsMap[currentColor];
      if (!button) continue;

      renderProgressDots({ playingIndex: i });
      button.classList.add('active');
      setAmbientAccent(COLOR_META[currentColor].hex);
      animateColorActive(button);
      animateLogoBeat(elements.brandLogo);
      triggerRipple(button, currentColor);
      sound.playColor(currentColor, settings.displayTime);

      const currentEmojis = state.emojisActivated.filter(
        (e) => e.iteration === i
      );
      for (const emojiData of currentEmojis) {
        const emojiElement = emojiElementsMap[emojiData.randomColor];
        if (emojiElement) {
          emojiElement.textContent = emojiData.emoji;
          emojiElement.classList.add('active');
          animateEmojiShow(emojiElement);
          sound.playEmojiPop();
        }
      }

      await sleep(settings.displayTime);
      if (token !== state.roundToken) return;

      button.classList.remove('active');
      animateColorIdle(button);
      elements.emojiElements.forEach((emoji) => {
        if (emoji.classList.contains('active')) {
          emoji.classList.remove('active');
          animateEmojiHide(emoji);
        }
      });

      if (i < state.colorsActivated.length - 1) {
        await sleep(Math.max(150, settings.pauseTime - settings.displayTime));
      }
    }

    if (token !== state.roundToken) return;
    setAmbientAccent(null);
    renderProgressDots();
    setColorButtonsEnabled(true);
    setStatusMessage(elements.statusText, '🎯 Your turn! Repeat the colors');
    startTurnTimer(token, settings.turnTimeMs);
  }

  async function startNewRound(token, { appendEndless = true } = {}) {
    if (token !== state.roundToken) return;

    state.clickedColors = [];

    if (state.mode === 'endless') {
      if (appendEndless || state.colorsActivated.length === 0) {
        state.colorsActivated.push(pickRandom(COLORS));
      }
      renderStats();
      const settings = getCurrentSettings();
      renderProgressDots();
      generateEmojis(settings);
      await displaySequence(token);
      return;
    }

    const settings = getCurrentSettings();
    state.colorsActivated = [];
    for (let i = 0; i < settings.count; i++) {
      state.colorsActivated.push(pickRandom(COLORS));
    }

    renderStats();
    renderProgressDots();
    generateEmojis(settings);
    await displaySequence(token);
  }

  async function showFeedback(isCorrect, token) {
    const feedbackClass = isCorrect ? 'correct' : 'incorrect';
    elements.gameCard.classList.remove('correct', 'incorrect');
    elements.gameCard.classList.add(feedbackClass);

    if (isCorrect) {
      animateCardCorrect(elements.gameCard);
    } else {
      animateCardIncorrect(elements.gameCard);
    }

    await sleep(760);
    if (token !== state.roundToken) return;
    elements.gameCard.classList.remove(feedbackClass);
  }

  function openGameOverModal(beatBest) {
    if (!elements.gameOverDialog) return;

    const best = state.bestScores[state.mode] || 0;
    elements.goScore.textContent = state.score;
    elements.goBest.textContent = best;
    elements.goStreak.textContent = state.bestRunStreak;

    if (state.mode === 'endless') {
      elements.goLevelLabel.textContent = 'Chain Reached';
      elements.goLevel.textContent = state.colorsActivated.length;
      elements.goSubtitle.textContent = 'Your memory chain snapped!';
    } else {
      elements.goLevelLabel.textContent = 'Level Reached';
      elements.goLevel.textContent = state.level;
      elements.goSubtitle.textContent = 'Out of hearts — awesome run!';
    }

    if (elements.goNewBestBadge) {
      elements.goNewBestBadge.hidden = !beatBest;
    }

    if (!elements.gameOverDialog.open) {
      elements.gameOverDialog.showModal();
    }
  }

  async function handleRoundWin(token) {
    setColorButtonsEnabled(false);
    stopTurnTimer();

    state.streak++;
    if (state.streak > state.bestRunStreak) {
      state.bestRunStreak = state.streak;
    }

    let pointsEarned = 1;
    let bonusLabel = '+1';

    if (state.mode === 'arcade') {
      const mult = getMultiplier();
      const speedBonus = getSpeedBonus();
      pointsEarned = (10 + speedBonus) * mult;
      bonusLabel =
        speedBonus > 0 ? `+${pointsEarned} ⚡` : `+${pointsEarned}`;
      state.score += pointsEarned;
      state.level++;

      // Reward peeks every 3 streak
      if (
        state.streak % 3 === 0 &&
        state.peeks < GAME_MODES.arcade.maxPeeks
      ) {
        state.peeks++;
      }
      // Reward extra heart at 5-streak milestones if missing a heart
      if (
        state.streak % 5 === 0 &&
        state.lives < GAME_MODES.arcade.maxLives
      ) {
        state.lives++;
        renderLives();
      }
    } else if (state.mode === 'endless') {
      state.score = state.colorsActivated.length;
      bonusLabel = '+1 Chain';
      if (
        state.streak % 4 === 0 &&
        state.peeks < GAME_MODES.endless.maxPeeks
      ) {
        state.peeks++;
      }
    } else {
      state.score++;
      bonusLabel = '+1';
    }

    const prevBest = state.bestScores[state.mode] || 0;
    const beatBest = state.score > prevBest;
    if (beatBest) {
      state.bestScores[state.mode] = state.score;
      saveBestScores(state.bestScores);
    }

    renderStats();
    showScoreDelta(elements.scoreDelta, bonusLabel, true);
    sound.playWin(beatBest);
    celebrateLogo(elements.brandLogo);
    launchConfetti(
      elements.confettiLayer,
      beatBest || state.streak >= 3 ? 38 : 22
    );

    setStatusMessage(
      elements.statusText,
      beatBest ? '🏆 New Best Score!' : pickRandom(WIN_QUIPS)
    );

    await showFeedback(true, token);
    if (token !== state.roundToken) return;

    resetRoundState(state.mode !== 'endless');
    await sleep(520);
    if (token !== state.roundToken) return;

    await startNewRound(token, { appendEndless: true });
  }

  async function handleStepMistake(stepIndex, expectedColor, token) {
    setColorButtonsEnabled(false);
    stopTurnTimer();

    renderProgressDots({ animateLatest: true, wrongIndex: stepIndex });
    sound.playMiss();
    animateLogoDizzy(elements.brandLogo);

    // Highlight the actual color that was needed so the player gets instant clarity
    const expectedBtn = colorButtonsMap[expectedColor];
    if (expectedBtn) {
      expectedBtn.classList.add('missed-target');
    }

    const expectedLabel = COLOR_META[expectedColor]?.label || expectedColor;
    const quip = pickRandom(MISS_QUIPS);
    state.streak = 0;

    if (state.mode === 'arcade') {
      const brokenIdx = state.lives - 1;
      state.lives = Math.max(0, state.lives - 1);
      renderLives(brokenIdx);
      renderStats();

      setStatusMessage(
        elements.statusText,
        `${quip} Needed ${expectedLabel} on step ${stepIndex + 1}`
      );
      await showFeedback(false, token);
      if (token !== state.roundToken) return;

      if (state.lives <= 0) {
        sound.playGameOver();
        const beatBest =
          state.score > 0 && state.score >= state.bestScores.arcade;
        state.gameStarted = false;
        elements.startButton.disabled = false;
        elements.startButton.textContent = 'Play Again';
        elements.modeButtons.forEach((b) => (b.disabled = false));
        clearVisualStates();
        openGameOverModal(beatBest);
        return;
      }

      resetRoundState(true);
      await sleep(650);
      if (token !== state.roundToken) return;
      await startNewRound(token);
      return;
    }

    if (state.mode === 'endless') {
      renderStats();
      setStatusMessage(
        elements.statusText,
        `${quip} Needed ${expectedLabel} on step ${stepIndex + 1}`
      );
      await showFeedback(false, token);
      if (token !== state.roundToken) return;

      sound.playGameOver();
      const beatBest =
        state.score > 0 && state.score >= state.bestScores.endless;
      state.gameStarted = false;
      elements.startButton.disabled = false;
      elements.startButton.textContent = 'Play Again';
      elements.modeButtons.forEach((b) => (b.disabled = false));
      clearVisualStates();
      openGameOverModal(beatBest);
      return;
    }

    // Zen mode: chill -1 penalty, never game over
    const hadScore = state.score > 0;
    if (hadScore) {
      state.score--;
      showScoreDelta(elements.scoreDelta, '-1', false);
    }
    renderStats();
    setStatusMessage(
      elements.statusText,
      `${quip} Step ${stepIndex + 1} was ${expectedLabel}`
    );
    await showFeedback(false, token);
    if (token !== state.roundToken) return;

    resetRoundState(true);
    await sleep(650);
    if (token !== state.roundToken) return;
    await startNewRound(token);
  }

  async function handleColorPick(color) {
    if (!state.gameStarted || !state.isAcceptingInput) return;

    const button = colorButtonsMap[color];
    const token = state.roundToken;
    const stepIndex = state.clickedColors.length;
    const expectedColor = state.colorsActivated[stepIndex];

    state.clickedColors.push(color);

    if (button) {
      button.classList.add('active');
      setAmbientAccent(COLOR_META[color].hex);
      animateColorActive(button);
      triggerRipple(button, color);
      setTimeout(() => {
        if (token === state.roundToken) {
          button.classList.remove('active');
          animateColorIdle(button);
        }
      }, 260);
    }

    // Instant step validation!
    if (color !== expectedColor) {
      await handleStepMistake(stepIndex, expectedColor, token);
      return;
    }

    sound.playColor(color, 220);
    renderProgressDots({ animateLatest: true });

    if (state.clickedColors.length === state.colorsActivated.length) {
      setColorButtonsEnabled(false);
      await sleep(180);
      if (token !== state.roundToken) return;
      await handleRoundWin(token);
    }
  }

  async function handlePeek() {
    if (!state.gameStarted || !state.isAcceptingInput) return;
    const isZen = state.mode === 'zen';
    if (!isZen && state.peeks <= 0) return;

    if (!isZen) {
      state.peeks--;
    }

    state.roundToken++;
    const token = state.roundToken;
    state.clickedColors = [];
    sound.playPeek();
    renderStats();
    renderProgressDots();
    await displaySequence(token);
  }

  async function startSession() {
    if (elements.gameOverDialog?.open) {
      await closeTopLayer(elements.gameOverDialog);
    }

    const modeConfig = GAME_MODES[state.mode];
    state.roundToken++;
    const token = state.roundToken;

    state.score = 0;
    state.level = 1;
    state.streak = 0;
    state.bestRunStreak = 0;
    state.lives = modeConfig.initialLives;
    state.peeks = modeConfig.initialPeeks;
    state.colorsActivated = [];
    state.clickedColors = [];
    state.gameStarted = true;

    elements.gameCard.classList.remove('correct', 'incorrect');
    elements.resetButton.disabled = false;
    elements.startButton.disabled = true;
    elements.startButton.textContent = 'Start';
    elements.modeButtons.forEach((b) => (b.disabled = true));
    elements.difficultyButtons.forEach((b) => (b.disabled = true));

    sound.playUiTap();
    renderLives();
    renderStats();

    await startNewRound(token);
  }

  // === Event Listeners ===
  elements.modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.gameStarted) return;
      const nextMode = btn.dataset.mode;
      if (!GAME_MODES[nextMode] || nextMode === state.mode) return;
      state.mode = nextMode;
      sound.playUiTap();
      resetGame();
    });
  });

  elements.difficultyButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.gameStarted) return;
      const diff = btn.dataset.difficulty;
      if (!DIFFICULTY_SETTINGS[diff] || diff === state.gameDifficulty) return;
      state.gameDifficulty = diff;
      sound.playUiTap();
      updateDifficultyUI();
      renderProgressDots();
    });
  });

  elements.colorButtons.forEach((button) => {
    button.addEventListener('click', () => {
      handleColorPick(button.dataset.color);
    });
  });

  elements.startButton.addEventListener('click', () => {
    startSession();
  });

  elements.resetButton.addEventListener('click', () => {
    sound.playUiTap();
    resetGame();
  });

  if (elements.peekButton) {
    elements.peekButton.addEventListener('click', () => {
      handlePeek();
    });
  }

  if (elements.soundToggle) {
    elements.soundToggle.addEventListener('click', () => {
      sound.toggleMute();
      updateSoundUI();
    });
  }

  if (elements.shapesToggle) {
    elements.shapesToggle.addEventListener('click', () => {
      state.showShapes = !state.showShapes;
      saveShapesPref(state.showShapes);
      sound.playUiTap();
      updateShapesUI();
    });
  }

  // Native <dialog> modals
  setupDialogEnhancements(elements.helpDialog);
  setupDialogEnhancements(elements.gameOverDialog);

  if (elements.helpButton && elements.helpDialog) {
    elements.helpButton.addEventListener('click', () => {
      sound.playUiTap();
      if (!elements.helpDialog.open) {
        elements.helpDialog.showModal();
      }
    });
  }

  elements.dialogCloseButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playUiTap();
      const dialog = btn.closest('dialog');
      if (dialog) closeTopLayer(dialog);
    });
  });

  if (elements.playAgainButton) {
    elements.playAgainButton.addEventListener('click', () => {
      startSession();
    });
  }

  elements.brandLogo.addEventListener('click', () => {
    sound.playUiTap();
    celebrateLogo(elements.brandLogo);
  });

  // Keyboard shortcuts
  document.addEventListener('keydown', (event) => {
    // Let open modal dialogs handle keyboard navigation natively
    if (elements.helpDialog?.open || elements.gameOverDialog?.open) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const key = event.key.toLowerCase();

    if (key === 'm') {
      sound.toggleMute();
      updateSoundUI();
      return;
    }

    if (key === '?' || (key === '/' && event.shiftKey)) {
      if (elements.helpDialog && !elements.helpDialog.open) {
        elements.helpDialog.showModal();
      }
      return;
    }

    if (key === 'p' && state.gameStarted && state.isAcceptingInput) {
      event.preventDefault();
      handlePeek();
      return;
    }

    if (
      key === ' ' &&
      !state.gameStarted &&
      document.activeElement?.tagName !== 'BUTTON'
    ) {
      event.preventDefault();
      startSession();
      return;
    }

    if (!state.gameStarted || !state.isAcceptingInput) return;

    const index = Number.parseInt(event.key, 10) - 1;
    if (index >= 0 && index < COLORS.length) {
      handleColorPick(COLORS[index]);
    }
  });

  // Initialize UI
  updateSoundUI();
  updateShapesUI();
  resetGame();
  animateLogoIntro(elements.brandLogo);
}
