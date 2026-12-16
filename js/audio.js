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

    playRoast(isEliminated = false) {
      const audio = ensureContext();
      if (!audio) return;

      const style = isEliminated ? 0 : Math.floor(Math.random() * 3);

      // 0: Classic "Wah-Wah-Waaah-Waaaaah" Sad Trombone
      if (style === 0) {
        const notes = [
          { freq: 293.66, dur: 0.24, delay: 0 },
          { freq: 277.18, dur: 0.24, delay: 0.26 },
          { freq: 261.63, dur: 0.24, delay: 0.52 },
          { freq: 246.94, endFreq: 208, dur: 0.68, delay: 0.78, vibrato: true },
        ];

        notes.forEach((n) => {
          const now = audio.currentTime + n.delay;
          const osc = audio.createOscillator();
          const filter = audio.createBiquadFilter();
          const env = audio.createGain();

          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(n.freq, now);
          if (n.endFreq) {
            osc.frequency.exponentialRampToValueAtTime(n.endFreq, now + n.dur);
          }

          if (n.vibrato) {
            const lfo = audio.createOscillator();
            const lfoGain = audio.createGain();
            lfo.frequency.setValueAtTime(6.2, now);
            lfoGain.gain.setValueAtTime(7.5, now);
            lfo.connect(lfoGain);
            lfoGain.connect(osc.frequency);
            lfo.start(now);
            lfo.stop(now + n.dur + 0.03);
          }

          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(980, now);
          filter.frequency.exponentialRampToValueAtTime(420, now + n.dur);

          env.gain.setValueAtTime(0.0001, now);
          env.gain.linearRampToValueAtTime(0.16, now + 0.025);
          env.gain.setValueAtTime(0.14, now + n.dur * 0.72);
          env.gain.exponentialRampToValueAtTime(0.0001, now + n.dur);

          osc.connect(filter);
          filter.connect(env);
          env.connect(audio.destination);
          osc.start(now);
          osc.stop(now + n.dur + 0.04);
        });
        return;
      }

      // 1: Game-Show Double "ERRNT!" Buzzer + Cheeky Boing
      if (style === 1) {
        [0, 0.2].forEach((offset, idx) => {
          const dur = idx === 0 ? 0.16 : 0.28;
          const now = audio.currentTime + offset;
          [138, 146].forEach((freq) => {
            const osc = audio.createOscillator();
            const filter = audio.createBiquadFilter();
            const env = audio.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(freq, now);
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(680, now);
            env.gain.setValueAtTime(0.0001, now);
            env.gain.linearRampToValueAtTime(0.1, now + 0.015);
            env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(filter);
            filter.connect(env);
            env.connect(audio.destination);
            osc.start(now);
            osc.stop(now + dur + 0.02);
          });
        });

        // Cheeky spring boing right after
        const boingStart = audio.currentTime + 0.52;
        const bOsc = audio.createOscillator();
        const bEnv = audio.createGain();
        bOsc.type = 'sine';
        bOsc.frequency.setValueAtTime(220, boingStart);
        bOsc.frequency.exponentialRampToValueAtTime(420, boingStart + 0.1);
        bOsc.frequency.exponentialRampToValueAtTime(175, boingStart + 0.32);
        bEnv.gain.setValueAtTime(0.0001, boingStart);
        bEnv.gain.linearRampToValueAtTime(0.16, boingStart + 0.02);
        bEnv.gain.exponentialRampToValueAtTime(0.0001, boingStart + 0.34);
        bOsc.connect(bEnv);
        bEnv.connect(audio.destination);
        bOsc.start(boingStart);
        bOsc.stop(boingStart + 0.36);
        return;
      }

      // 2: Cartoon Slide-Whistle Crash + Hollow Bonk
      const now = audio.currentTime;
      const whistle = audio.createOscillator();
      const wEnv = audio.createGain();
      whistle.type = 'sine';
      whistle.frequency.setValueAtTime(640, now);
      whistle.frequency.exponentialRampToValueAtTime(790, now + 0.09);
      whistle.frequency.exponentialRampToValueAtTime(165, now + 0.52);
      wEnv.gain.setValueAtTime(0.0001, now);
      wEnv.gain.linearRampToValueAtTime(0.15, now + 0.02);
      wEnv.gain.exponentialRampToValueAtTime(0.0001, now + 0.54);
      whistle.connect(wEnv);
      wEnv.connect(audio.destination);
      whistle.start(now);
      whistle.stop(now + 0.56);

      // Comedic low bonk at landing
      playTone({
        freq: 195,
        endFreq: 95,
        type: 'triangle',
        duration: 0.2,
        gain: 0.22,
        delay: 0.52,
        harmonic: false,
      });
    },

    playMiss() {
      this.playRoast(false);
    },
  };
}
