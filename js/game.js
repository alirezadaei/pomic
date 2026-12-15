import {
  BEST_SCORE_KEY,
  COLORS,
  DIFFICULTY_SETTINGS,
  EMOJIS,
  MISS_QUIPS,
  WIN_QUIPS,
} from './config.js';
import {
  animateCardCorrect,
  animateCardIncorrect,
  animateColorActive,
  animateColorIdle,
  animateEmojiHide,
  animateEmojiShow,
  animateLogoIntro,
  animateProgressDot,
  animateStreakPill,
  celebrateLogo,
  launchConfetti,
  pickRandom,
  setStatusMessage,
  showScoreDelta,
  triggerRipple,
} from './animations.js';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function loadBestScore() {
  try {
    const saved = Number.parseInt(localStorage.getItem(BEST_SCORE_KEY), 10);
    return Number.isFinite(saved) && saved > 0 ? saved : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    localStorage.setItem(BEST_SCORE_KEY, String(score));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export function createColorGame(elements) {
  const state = {
    score: 0,
    bestScore: loadBestScore(),
    streak: 0,
    gameStarted: false,
    isAcceptingInput: false,
    roundToken: 0,
    gameDifficulty: 'easy',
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

  function setColorButtonsEnabled(enabled) {
    state.isAcceptingInput = enabled;
    elements.colorButtons.forEach((btn) => {
      btn.disabled = !enabled;
    });
  }

  function renderStats() {
    elements.scoreNumber.textContent = state.score;
    elements.bestNumber.textContent = state.bestScore;

    if (state.streak >= 2) {
      elements.streakPill.hidden = false;
      elements.streakText.textContent = `🔥 ${state.streak} in a row`;
      animateStreakPill(elements.streakPill);
    } else {
      elements.streakPill.hidden = true;
    }
  }

  function renderProgressDots(animateLatest = false) {
    const { count } = DIFFICULTY_SETTINGS[state.gameDifficulty];
    elements.progressDots.innerHTML = '';

    for (let i = 0; i < count; i++) {
      const dot = document.createElement('span');
      dot.classList.add('progress-dot');
      const clickedColor = state.clickedColors[i];
      if (clickedColor) {
        dot.classList.add('filled', clickedColor);
        if (animateLatest && i === state.clickedColors.length - 1) {
          animateProgressDot(dot);
        }
      }
      elements.progressDots.appendChild(dot);
    }
  }

  function clearVisualStates() {
    elements.colorButtons.forEach((button) => {
      button.classList.remove('active');
      animateColorIdle(button);
    });
    elements.emojiElements.forEach((emoji) => {
      emoji.classList.remove('active');
      animateEmojiHide(emoji);
      emoji.textContent = '';
    });
  }

  function resetRoundState() {
    state.colorsActivated = [];
    state.emojisActivated = [];
    state.clickedColors = [];
    clearVisualStates();
    renderProgressDots();
  }

  function resetGame() {
    state.roundToken++;
    state.score = 0;
    state.streak = 0;
    state.gameStarted = false;
    setColorButtonsEnabled(false);
    resetRoundState();

    elements.gameCard.classList.remove('correct', 'incorrect');
    renderStats();
    setStatusMessage(elements.statusText, 'Ready to play? 👀');

    elements.startButton.disabled = false;
    elements.resetButton.disabled = true;
    elements.difficultySelector.disabled = false;
  }

  function generateEmojis() {
    const settings = DIFFICULTY_SETTINGS[state.gameDifficulty];
    state.emojisActivated = [];

    const shuffledEmojis = [...EMOJIS].sort(() => Math.random() - 0.5);
    let attempts = 0;
    const maxAttempts = 50;

    while (
      state.emojisActivated.length < settings.emojiCount &&
      attempts < maxAttempts
    ) {
      attempts++;
      const emoji =
        shuffledEmojis[state.emojisActivated.length % shuffledEmojis.length];
      const randomIteration = Math.floor(Math.random() * settings.count);
      const randomColor = COLORS[Math.floor(Math.random() * COLORS.length)];

      const isUnique = state.emojisActivated.every(
        (e) =>
          e.emoji !== emoji ||
          e.iteration !== randomIteration ||
          e.randomColor !== randomColor
      );

      if (isUnique) {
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
    const settings = DIFFICULTY_SETTINGS[state.gameDifficulty];
    setColorButtonsEnabled(false);
    clearVisualStates();
    setStatusMessage(elements.statusText, '👀 Watch closely...');

    for (let i = 0; i < state.colorsActivated.length; i++) {
      if (token !== state.roundToken) return;

      const currentColor = state.colorsActivated[i];
      const button = colorButtonsMap[currentColor];
      if (!button) continue;

      button.classList.add('active');
      animateColorActive(button);
      triggerRipple(button);

      const currentEmojis = state.emojisActivated.filter(
        (e) => e.iteration === i
      );
      for (const emojiData of currentEmojis) {
        const emojiElement = emojiElementsMap[emojiData.randomColor];
        if (emojiElement) {
          emojiElement.textContent = emojiData.emoji;
          emojiElement.classList.add('active');
          animateEmojiShow(emojiElement);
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
        await sleep(settings.pauseTime - settings.displayTime);
      }
    }

    if (token !== state.roundToken) return;
    setColorButtonsEnabled(true);
    setStatusMessage(elements.statusText, '🎯 Your turn!');
  }

  async function startNewRound(token) {
    if (token !== state.roundToken) return;

    const settings = DIFFICULTY_SETTINGS[state.gameDifficulty];
    state.colorsActivated = [];
    state.clickedColors = [];
    renderProgressDots();

    for (let i = 0; i < settings.count; i++) {
      const randomIndex = Math.floor(Math.random() * COLORS.length);
      state.colorsActivated.push(COLORS[randomIndex]);
    }

    generateEmojis();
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

    await sleep(750);
    if (token !== state.roundToken) return;
    elements.gameCard.classList.remove(feedbackClass);
  }

  async function checkClickedColors(token) {
    setColorButtonsEnabled(false);

    const isCorrect =
      state.clickedColors.length === state.colorsActivated.length &&
      state.clickedColors.every(
        (color, idx) => color === state.colorsActivated[idx]
      );

    if (isCorrect) {
      state.score++;
      state.streak++;
      const beatBest = state.score > state.bestScore;
      if (beatBest) {
        state.bestScore = state.score;
        saveBestScore(state.bestScore);
      }

      renderStats();
      showScoreDelta(elements.scoreDelta, '+1', true);
      celebrateLogo(elements.brandLogo);
      launchConfetti(
        elements.confettiLayer,
        beatBest || state.streak >= 3 ? 34 : 20
      );
      setStatusMessage(
        elements.statusText,
        beatBest ? '🏆 New Best Score!' : pickRandom(WIN_QUIPS)
      );
      await showFeedback(true, token);
    } else {
      const hadScore = state.score > 0;
      if (hadScore) {
        state.score--;
      }
      state.streak = 0;

      renderStats();
      if (hadScore) {
        showScoreDelta(elements.scoreDelta, '-1', false);
      }
      setStatusMessage(elements.statusText, pickRandom(MISS_QUIPS));
      await showFeedback(false, token);
    }

    if (token !== state.roundToken) return;

    resetRoundState();
    await sleep(750);
    if (token !== state.roundToken) return;

    await startNewRound(token);
  }

  async function handleColorPick(color) {
    if (!state.gameStarted || !state.isAcceptingInput) return;

    const button = colorButtonsMap[color];
    const token = state.roundToken;

    state.clickedColors.push(color);
    renderProgressDots(true);

    if (button) {
      button.classList.add('active');
      animateColorActive(button);
      triggerRipple(button);
      setTimeout(() => {
        if (token === state.roundToken) {
          button.classList.remove('active');
          animateColorIdle(button);
        }
      }, 280);
    }

    const { count } = DIFFICULTY_SETTINGS[state.gameDifficulty];
    if (state.clickedColors.length === count) {
      setColorButtonsEnabled(false);
      await sleep(160);
      if (token !== state.roundToken) return;
      await checkClickedColors(token);
    }
  }

  // Event listeners
  elements.difficultySelector.addEventListener('change', (e) => {
    state.gameDifficulty = e.target.value;
    renderProgressDots();
  });

  elements.colorButtons.forEach((button) => {
    button.addEventListener('click', () => {
      handleColorPick(button.dataset.color);
    });
  });

  elements.startButton.addEventListener('click', async () => {
    state.roundToken++;
    const token = state.roundToken;
    state.gameStarted = true;
    elements.resetButton.disabled = false;
    elements.startButton.disabled = true;
    elements.difficultySelector.disabled = true;

    await startNewRound(token);
  });

  elements.resetButton.addEventListener('click', () => {
    resetGame();
  });

  elements.brandLogo.addEventListener('click', () => {
    celebrateLogo(elements.brandLogo);
  });

  document.addEventListener('keydown', (event) => {
    if (!state.gameStarted || !state.isAcceptingInput) return;
    const index = Number.parseInt(event.key, 10) - 1;
    if (index >= 0 && index < COLORS.length) {
      handleColorPick(COLORS[index]);
    }
  });

  // Initialize
  resetGame();
  animateLogoIntro(elements.brandLogo);
}
