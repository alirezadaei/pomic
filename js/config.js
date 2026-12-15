export const COLORS = ['red', 'purple', 'green', 'blue', 'orange'];

export const COLOR_META = {
  red: {
    label: 'Red',
    hex: '#ff2e63',
    glow: 'rgba(255, 46, 99, 0.65)',
    freq: 523.25, // C5
    key: '1',
    symbol: '●',
  },
  purple: {
    label: 'Purple',
    hex: '#7c6cf6',
    glow: 'rgba(124, 108, 246, 0.65)',
    freq: 587.33, // D5
    key: '2',
    symbol: '◆',
  },
  green: {
    label: 'Green',
    hex: '#1fab89',
    glow: 'rgba(31, 171, 137, 0.65)',
    freq: 659.25, // E5
    key: '3',
    symbol: '▲',
  },
  blue: {
    label: 'Blue',
    hex: '#2d7ff9',
    glow: 'rgba(45, 127, 249, 0.65)',
    freq: 783.99, // G5
    key: '4',
    symbol: '■',
  },
  orange: {
    label: 'Orange',
    hex: '#f2994a',
    glow: 'rgba(242, 153, 74, 0.65)',
    freq: 880.0, // A5
    key: '5',
    symbol: '★',
  },
};

export const EMOJIS = [
  '😎',
  '🤪',
  '👻',
  '🦄',
  '🐙',
  '🍕',
  '🚀',
  '👾',
  '🎭',
  '🦖',
  '🌈',
  '⚡',
  '🎸',
  '🛸',
  '🦊',
  '🍩',
  '🎯',
  '🐸',
  '🔥',
  '💎',
];

export const GAME_MODES = {
  arcade: {
    id: 'arcade',
    name: 'Arcade',
    tagline: '3 lives, rising levels, speed & streak multipliers!',
    initialLives: 3,
    maxLives: 3,
    initialPeeks: 1,
    maxPeeks: 3,
    turnTimeMs: 9000,
  },
  endless: {
    id: 'endless',
    name: 'Endless',
    tagline: 'One growing chain (+1 color each round) with sneaky emojis!',
    initialLives: 1,
    maxLives: 1,
    initialPeeks: 1,
    maxPeeks: 2,
    turnTimeMs: 0,
  },
  zen: {
    id: 'zen',
    name: 'Zen',
    tagline: 'Chill practice rounds at your chosen difficulty. No game over!',
    initialLives: 0,
    maxLives: 0,
    initialPeeks: 99,
    maxPeeks: 99,
    turnTimeMs: 0,
  },
};

export const DIFFICULTY_SETTINGS = {
  easy: { count: 3, emojiCount: 1, displayTime: 480, pauseTime: 960 },
  medium: { count: 5, emojiCount: 3, displayTime: 380, pauseTime: 780 },
  hard: { count: 7, emojiCount: 5, displayTime: 290, pauseTime: 620 },
};

/**
 * Computes sequence parameters for Arcade mode based on level (1-indexed).
 */
export function getArcadeLevelSettings(level) {
  const count = Math.min(3 + Math.floor((level - 1) / 2), 10);
  const emojiCount = Math.min(1 + Math.floor(level * 0.75), count + 2);
  const displayTime = Math.max(480 - (level - 1) * 18, 220);
  const pauseTime = Math.max(940 - (level - 1) * 34, 450);
  const turnTimeMs = Math.max(count * 1750 - (level - 1) * 90, count * 950);

  return { count, emojiCount, displayTime, pauseTime, turnTimeMs };
}

/**
 * Computes playback speed for Endless mode as the chain grows.
 */
export function getEndlessLevelSettings(chainLength) {
  const count = chainLength;
  const emojiCount = Math.min(Math.max(1, Math.floor(chainLength * 0.6)), 8);
  const displayTime = Math.max(460 - (chainLength - 1) * 14, 230);
  const pauseTime = Math.max(880 - (chainLength - 1) * 26, 460);

  return { count, emojiCount, displayTime, pauseTime, turnTimeMs: 0 };
}

export const WIN_QUIPS = [
  'Nailed it! 🎉',
  'Big brain energy! 🧠',
  'Emoji-proof! 😎',
  'Pure color magic! ✨',
  'Unstoppable! 🚀',
  'Laser focus! 🎯',
  'Too smooth! 🕺',
  'Eyes like a hawk! 🦅',
];

export const MISS_QUIPS = [
  'Bamboozled! 🤪',
  'The emojis got you! 😜',
  'Plot twist! 🫠',
  'Distraction successful! 👻',
  'So close, yet so colorful! 🎨',
  'Oopsie daisy! 🌼',
];

export const CONFETTI_COLORS = [
  '#ff2e63',
  '#7c6cf6',
  '#1fab89',
  '#2d7ff9',
  '#f2994a',
  '#ffe66d',
];

export const CONFETTI_EMOJIS = ['🎉', '✨', '🌈', '⭐', '🥳', '🔥'];

export const STORAGE_KEYS = {
  legacyBest: 'pomic_best_score',
  bestByMode: 'pomic_best_scores_v2',
  muted: 'pomic_sound_muted',
  shapes: 'pomic_show_shapes',
};
