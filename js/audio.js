import { COLOR_META, STORAGE_KEYS } from './config.js';

export function createSoundEngine() {
  let ctx = null;
  let muted = loadMuted();

  function loadMuted() {
    try {
      return localStorage.getItem(STORAGE_KEYS.muted) === 'true';
    } catch {
      return false;
    }
  }

  function saveMuted(value) {
    try {
      localStorage.setItem(STORAGE_KEYS.muted, String(value));
    } catch {
      // Ignore storage errors
    }
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playTone({
    freq = 440,
    endFreq = null,
    type = 'triangle',
    duration = 0.22,
    gain = 0.18,
    delay = 0,
    harmonic = true,
  }) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const env = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(endFreq, 30),
        now + duration
      );
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.014);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);

    if (harmonic) {
      const subOsc = audio.createOscillator();
      const subEnv = audio.createGain();
      subOsc.type = 'sine';
      subOsc.frequency.setValueAtTime(freq * 2, now);
      subEnv.gain.setValueAtTime(0.0001, now);
      subEnv.gain.linearRampToValueAtTime(gain * 0.26, now + 0.01);
      subEnv.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.65);

      subOsc.connect(subEnv);
      subEnv.connect(audio.destination);
      subOsc.start(now);
      subOsc.stop(now + duration * 0.7);
    }
  }

  return {
    isMuted: () => muted,

    toggleMute() {
      muted = !muted;
      saveMuted(muted);
      if (!muted) {
        playTone({
          freq: 660,
          endFreq: 880,
          type: 'sine',
          duration: 0.14,
          gain: 0.12,
          harmonic: false,
        });
      }
      return muted;
    },

    playColor(color, durationMs = 260) {
      const meta = COLOR_META[color];
      if (!meta) return;
      const dur = Math.min(Math.max(durationMs / 1000, 0.16), 0.42);
      playTone({
        freq: meta.freq,
        type: 'triangle',
        duration: dur,
        gain: 0.21,
        harmonic: true,
      });
    },

    playEmojiPop() {
      const base = 370 + Math.random() * 150;
      playTone({
        freq: base,
        endFreq: base * 1.65,
        type: 'sine',
        duration: 0.11,
        gain: 0.08,
        harmonic: false,
      });
    },

    playTrapPlant() {
      playTone({
        freq: 420,
        endFreq: 690,
        type: 'triangle',
        duration: 0.14,
        gain: 0.14,
        harmonic: true,
      });
    },

    playReady() {
      playTone({
        freq: 523.25,
        type: 'triangle',
        duration: 0.11,
        gain: 0.13,
        delay: 0,
      });
      playTone({
        freq: 783.99,
        type: 'triangle',
        duration: 0.18,
        gain: 0.15,
        delay: 0.08,
      });
    },

    playUiTap() {
      playTone({
        freq: 540,
        endFreq: 640,
        type: 'sine',
        duration: 0.065,
        gain: 0.08,
        harmonic: false,
      });
    },

    playPeek() {
      playTone({
        freq: 587.33,
        type: 'sine',
        duration: 0.12,
        gain: 0.11,
        delay: 0,
        harmonic: false,
      });
      playTone({
        freq: 880,
        type: 'sine',
        duration: 0.18,
        gain: 0.13,
        delay: 0.09,
        harmonic: true,
      });
    },

    playWin(extraBig = false) {
      const notes = extraBig
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5]
        : [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        playTone({
          freq,
          type: 'triangle',
          duration: idx === notes.length - 1 ? 0.34 : 0.15,
          gain: 0.16,
          delay: idx * 0.062,
          harmonic: true,
        });
      });
    },

    playPodiumFanfare() {
      const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      chord.forEach((freq, idx) => {
        playTone({
          freq,
          type: 'triangle',
          duration: idx === chord.length - 1 ? 0.55 : 0.18,
          gain: 0.16,
          delay: idx * 0.075,
          harmonic: true,
        });
      });
    },

    playMiss() {
      playTone({
        freq: 250,
        endFreq: 145,
        type: 'sawtooth',
        duration: 0.26,
        gain: 0.11,
        delay: 0,
        harmonic: false,
      });
      playTone({
        freq: 190,
        endFreq: 112,
        type: 'triangle',
        duration: 0.3,
        gain: 0.13,
        delay: 0.09,
        harmonic: false,
      });
    },
  };
}
