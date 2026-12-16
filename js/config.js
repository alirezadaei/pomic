export const COLORS = ['red', 'purple', 'green', 'blue', 'orange'];

export const COLOR_META = {
  red: {
    label: 'Ruby',
    hex: '#ff2e63',
    deep: '#b5123d',
    glow: 'rgba(255, 46, 99, 0.72)',
    freq: 523.25, // C5
    key: '1',
    symbol: '●',
  },
  purple: {
    label: 'Violet',
    hex: '#845ef7',
    deep: '#5230c9',
    glow: 'rgba(132, 94, 247, 0.72)',
    freq: 587.33, // D5
    key: '2',
    symbol: '◆',
  },
  green: {
    label: 'Emerald',
    hex: '#12b886',
    deep: '#087f5b',
    glow: 'rgba(18, 184, 134, 0.72)',
    freq: 659.25, // E5
    key: '3',
    symbol: '▲',
  },
  blue: {
    label: 'Azure',
    hex: '#339af0',
    deep: '#1862ab',
    glow: 'rgba(51, 154, 240, 0.72)',
    freq: 783.99, // G5
    key: '4',
    symbol: '■',
  },
  orange: {
    label: 'Amber',
    hex: '#ff922b',
    deep: '#d9480f',
    glow: 'rgba(255, 146, 43, 0.72)',
    freq: 880.0, // A5
    key: '5',
    symbol: '★',
  },
};

export const AVATARS = ['🦊', '👾', '🦄', '🐸', '🐙', '🦁', '👻', '😎'];

export const PLAYER_ACCENTS = ['#ff2e63', '#845ef7', '#12b886', '#ff922b'];

export const DEFAULT_PLAYER_PRESETS = [
  { name: 'Player 1', avatar: '🦊' },
  { name: 'Player 2', avatar: '👾' },
  { name: 'Player 3', avatar: '🦄' },
  { name: 'Player 4', avatar: '🐸' },
];

export const EMOJIS = [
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
  '🐸',
  '🔥',
  '💎',
  '😜',
  '🪩',
];

export const MATCH_FORMATS = {
  showdown: {
    id: 'showdown',
    name: 'Fair Showdown',
    badge: 'Points Race',
    description:
      'Everyone faces equal-difficulty seeded sequences each round. Speed & streaks multiply your score!',
    defaultRounds: 3,
    livesPerPlayer: 0,
  },
  trickster: {
    id: 'trickster',
    name: 'Trickster Duel',
    badge: 'Pass & Sabotage',
    description:
      'Build one shared growing chain! Repeat it, add the next color, and plant an emoji trap for your rival!',
    defaultRounds: 0,
    livesPerPlayer: 2,
  },
  solo: {
    id: 'solo',
    name: 'Solo Arcade',
    badge: '1 Player',
    description:
      '3 hearts, escalating levels, speed bonus gauge, and personal high scores.',
    defaultRounds: 0,
    livesPerPlayer: 3,
  },
};

export function getRoundDifficulty(roundNumber) {
  const count = Math.min(3 + Math.floor((roundNumber - 1) / 1.5), 9);
  const emojiCount = Math.min(1 + Math.floor(roundNumber * 0.85), count + 2);
  const displayTime = Math.max(470 - (roundNumber - 1) * 24, 230);
  const pauseTime = Math.max(900 - (roundNumber - 1) * 38, 450);
  const turnTimeMs = Math.max(count * 1750 - (roundNumber - 1) * 90, count * 980);
  return { count, emojiCount, displayTime, pauseTime, turnTimeMs };
}

export const WIN_QUIPS = [
  'Nailed it! 🎉',
  'Emoji-proof focus! 😎',
  'Pure color magic! ✨',
  'Unstoppable! 🚀',
  'Laser sharp! 🎯',
  'Too smooth! 🪩',
];

export const MISS_QUIPS = [
  'A goldfish just called—it wants its memory back 🐠',
  'That emoji really had you fighting for your life 😭',
  'Bold strategy clicking a jewel that never even glowed 💀',
  'That high score is looking real safe today 🛋️',
  'Zero progress unlocked. Honestly impressive 👏',
  'Are we memorizing colors or just vibing randomly? 🎲',
  'Plot twist: you are supposed to click the RIGHT one 🫠',
  'Your streak just packed its bags and walked out 🧳',
  'Even the decoy emoji feels kinda bad for you 😬',
  'Nope! You are not getting past this level like that 🚧',
  'Brain.exe has stopped responding 💤',
  'Confidence: 100%. Accuracy: 0% 🎯',
];

export const LAST_HEART_ROASTS = [
  'ONE heart left! Even my toaster is sweating for you 🍞',
  'Final heart! One more slip and you are benched 🪑',
  'Hanging by a thread… try actually watching this time 👀',
  'Last life! Your score is officially on life support 🚑',
];

export const ELIMINATED_ROASTS = [
  'All out of hearts! Pack it up, champ 📦',
  'Knocked out! The emojis officially own you now 👻',
  'Run over! Maybe warm up by counting to 3 first? 😭',
  'Yeah, you are done here. No more points for you 🛑',
];

export const CONFETTI_COLORS = [
  '#ff2e63',
  '#845ef7',
  '#12b886',
  '#339af0',
  '#ff922b',
  '#ffd43b',
];

export const CONFETTI_EMOJIS = ['🎉', '✨', '👑', '⭐', '🥳', '🔥'];

export const STORAGE_KEYS = {
  soloBest: 'pomic_solo_best_v3',
  legacyBest: 'pomic_best_score',
  muted: 'pomic_sound_muted',
  shapes: 'pomic_show_shapes',
  savedPlayers: 'pomic_party_roster_v3',
};

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode() {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 4);
}

export function hashStringSeed(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seedStr) {
  let a = hashStringSeed(String(seedStr));
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
