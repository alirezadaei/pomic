document.addEventListener('DOMContentLoaded', () => {
  // Game state
  const state = {
    score: 0,
    gameStarted: false,
    gameColors: ['red', 'purple', 'green', 'blue', 'orange'],
    gameEmojis: [
      '😒',
      '😎',
      '😃',
      '🤔',
      '😱',
      '🏰',
      '🚢',
      '🌳',
      '😂',
      '😛',
      '🐋',
      '🦁',
      '🐤',
      '🚀',
      '🌈',
      '🍕',
      '🎮',
      '🎯',
      '🎸',
      '🎭',
    ],
    gameDifficulty: 'easy', // default difficulty
    colorsActivated: [],
    emojisActivated: [],
    clickedColors: [],
    difficultySettings: {
      easy: { count: 3, emojiCount: 1, displayTime: 500, pauseTime: 1500 },
      medium: { count: 5, emojiCount: 2, displayTime: 400, pauseTime: 1200 },
      hard: { count: 7, emojiCount: 3, displayTime: 300, pauseTime: 1000 },
    },
  };

  const elements = {
    startButton: document.querySelector('.start'),
    resetButton: document.querySelector('.reset'),
    colorButtons: document.querySelectorAll('.color'),
    scoreNumber: document.querySelector('.score-number'),
    difficultySelector: document.querySelector('.difficulty'),
    emojiElements: document.querySelectorAll('.emoji'),
  };

  function resetGame() {
    state.score = 0;
    state.gameStarted = false;
    state.colorsActivated = [];
    state.emojisActivated = [];
    state.clickedColors = [];

    elements.scoreNumber.textContent = state.score;
    elements.colorButtons.forEach((button) => {
      button.classList.remove('active');
    });
    elements.emojiElements.forEach((emoji) => {
      emoji.classList.remove('active');
      emoji.textContent = '';
    });

    elements.startButton.disabled = false;
    elements.resetButton.disabled = true;
    elements.difficultySelector.disabled = false;
  }

  function resetGameState() {
    state.colorsActivated = [];
    state.emojisActivated = [];
    state.clickedColors = [];
    elements.colorButtons.forEach((button) => {
      button.classList.remove('active');
    });
    elements.emojiElements.forEach((emoji) => {
      emoji.classList.remove('active');
      emoji.textContent = '';
    });
  }

  function generateColors() {
    const settings = state.difficultySettings[state.gameDifficulty];
    state.colorsActivated = [];

    // Generate random sequence of colors
    for (let i = 0; i < settings.count; i++) {
      const randomIndex = Math.floor(Math.random() * state.gameColors.length);
      state.colorsActivated.push(state.gameColors[randomIndex]);
    }

    // Generate emojis
    generateEmojis();

    // Display sequence to player
    return displaySequence();
  }

  function generateEmojis() {
    const settings = state.difficultySettings[state.gameDifficulty];
    state.emojisActivated = [];

    // Create a shuffled copy of emojis to ensure
    // every time this is generating the place of
    // emojis are different
    const shuffledEmojis = [...state.gameEmojis].sort(
      () => Math.random() - 0.5
    );

    // Maximum attempts to prevent infinite loop
    let attempts = 0;
    const maxAttempts = 50;

    while (
      state.emojisActivated.length < settings.emojiCount &&
      attempts < maxAttempts
    ) {
      attempts++;

      // Pick an emoji from the shuffled array
      const emoji =
        shuffledEmojis[state.emojisActivated.length % shuffledEmojis.length];

      // Generate a random iteration
      // this will be used for showing the emoji
      // in which iteration of showing colors
      const randomIteration = Math.floor(Math.random() * settings.count);

      // Generate a random color
      const randomColor =
        state.gameColors[Math.floor(Math.random() * state.gameColors.length)];

      // Check for uniqueness in the current sequence
      // if the emojis in the emojisActivated till now
      // is not equals to the one that we created recently and
      // also for the iteration and random color then
      // things that we have created are unique
      // and we can add to the emojisActivated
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

    // Sort by iteration for easier processing later
    state.emojisActivated.sort((a, b) => a.iteration - b.iteration);
  }

  // Sleep helper function
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  async function displaySequence() {
    const settings = state.difficultySettings[state.gameDifficulty];

    // Disable buttons during sequence display
    elements.colorButtons.forEach((btn) => (btn.disabled = true));

    try {
      // Clear all emojis at once
      elements.emojiElements.forEach((emoji) => {
        emoji.textContent = '';
        emoji.classList.remove('active');
      });

      // Pre-cache DOM elements for better performance
      const colorButtonsMap = {};
      state.gameColors.forEach((color) => {
        colorButtonsMap[color] = document.querySelector(
          `[data-color=${color}]`
        );
      });

      const emojiElementsMap = {};
      state.gameColors.forEach((color) => {
        emojiElementsMap[color] = document.querySelector(
          `[data-emoji-color=${color}]`
        );
      });

      // Display sequence
      for (let i = 0; i < state.colorsActivated.length; i++) {
        const currentColor = state.colorsActivated[i];
        const button = colorButtonsMap[currentColor];

        if (!button) continue; // Skip if button not found

        button.classList.add('active');

        // Find emojis for this iteration
        const currentEmojis = state.emojisActivated.filter(
          (e) => e.iteration === i
        );

        // Display all emojis for this iteration
        for (const emojiData of currentEmojis) {
          const emojiElement = emojiElementsMap[emojiData.randomColor];
          if (emojiElement) {
            emojiElement.textContent = emojiData.emoji;
            emojiElement.classList.add('active');
          }
        }

        // Wait for display time
        await sleep(settings.displayTime);

        // Clear active states
        button.classList.remove('active');
        elements.emojiElements.forEach((emoji) =>
          emoji.classList.remove('active')
        );

        // Wait for pause time between items (except after the last item)
        if (i < state.colorsActivated.length - 1) {
          await sleep(settings.pauseTime - settings.displayTime);
        }
      }
    } finally {
      // Always re-enable buttons when sequence is complete
      elements.colorButtons.forEach((btn) => (btn.disabled = false));
    }
  }

  async function checkClickedColors() {
    const isCorrect =
      JSON.stringify(state.clickedColors) ===
      JSON.stringify(state.colorsActivated);

    if (isCorrect) {
      state.score++;
      await showFeedback(true);
    } else {
      if (state.score > 0) {
        state.score--;
      }
      await showFeedback(false);
    }

    elements.scoreNumber.textContent = state.score;
    resetGameState();

    await sleep(1000);
    await generateColors();
  }

  function showFeedback(isCorrect) {
    return new Promise((resolve) => {
      const feedbackClass = isCorrect ? 'correct' : 'incorrect';
      document.querySelector('.game').classList.add(feedbackClass);

      setTimeout(() => {
        document.querySelector('.game').classList.remove(feedbackClass);
        resolve();
      }, 500);
    });
  }

  // Event listeners
  elements.difficultySelector.addEventListener('change', (e) => {
    state.gameDifficulty = e.target.value;
  });

  elements.colorButtons.forEach((button) => {
    button.addEventListener('click', async (event) => {
      if (!state.gameStarted) return;

      const clickedColor = event.target.dataset.color;
      state.clickedColors.push(clickedColor);
      event.target.classList.add('active');

      const settings = state.difficultySettings[state.gameDifficulty];

      if (state.clickedColors.length === settings.count) {
        await sleep(100);
        await checkClickedColors();
      }
    });
  });

  elements.startButton.addEventListener('click', async function () {
    state.gameStarted = true;
    elements.resetButton.disabled = false;
    elements.startButton.disabled = true;
    elements.difficultySelector.disabled = true;

    await generateColors();
  });

  elements.resetButton.addEventListener('click', function () {
    resetGame();
  });

  // Initialize game
  resetGame();
});
