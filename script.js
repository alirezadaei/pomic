import { createColorGame } from './js/game.js';

document.addEventListener('DOMContentLoaded', () => {
  const elements = {
    gameCard: document.querySelector('.game'),
    brandLogo: document.querySelector('.brand-logo'),
    confettiLayer: document.querySelector('.confetti-layer'),
    startButton: document.querySelector('.start'),
    resetButton: document.querySelector('.reset'),
    colorButtons: document.querySelectorAll('.color'),
    scoreNumber: document.querySelector('.score-number'),
    bestNumber: document.querySelector('.best-number'),
    scoreDelta: document.querySelector('.score-delta'),
    streakPill: document.querySelector('.streak-pill'),
    streakText: document.querySelector('.streak-text'),
    statusText: document.querySelector('.game-status'),
    progressDots: document.querySelector('.progress-dots'),
    difficultySelector: document.querySelector('.difficulty'),
    emojiElements: document.querySelectorAll('.emoji'),
  };

  createColorGame(elements);
});
