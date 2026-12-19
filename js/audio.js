import { COLOR_META, STORAGE_KEYS } from './config.js';

/**
 * Comedy-arcade procedural Web Audio engine for pomic.
 * Features a dynamics-compressed master bus, cached noise generator,
 * non-repeating shuffle pools, bouncy marimba/bubble color pads,
 * mischievous trap stingers, joyful party fanfares, and an arsenal of
 * cartoon roast sound effects (rubber chicken, duck choir, vinyl scratch,
 * clown honk, banana slip, deflating balloon, sad kazoo, dun-dun-DUUN!).
 */
export function createSoundEngine() {
  let ctx = null;
  let master = null;
  let noiseBuffer = null;
  let muted = loadMuted();

  const lastPick = Object.create(null);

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

  function pickNoRepeat(bucket, count) {
    if (count <= 1) return 0;
    const prev = lastPick[bucket];
    let idx = Math.floor(Math.random() * count);
    if (idx === prev) {
      idx = (idx + 1 + Math.floor(Math.random() * (count - 1))) % count;
    }
    lastPick[bucket] = idx;
    return idx;
  }

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.14, ctx.currentTime);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.92, ctx.currentTime);

      comp.connect(gain);
      gain.connect(ctx.destination);
      master = comp;

      // Pre-build a 2s white noise buffer for scratches, pops, crashes & snares
      const len = Math.floor(ctx.sampleRate * 2);
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function out() {
    return master || ctx.destination;
  }

  function safeFreq(v) {
    return Math.max(20, Number.isFinite(v) ? v : 440);
  }

  function playTone({
    freq = 440,
    endFreq = null,
    type = 'triangle',
    duration = 0.2,
    gain = 0.16,
    delay = 0,
    attack = 0.012,
    detune = 0,
    filterType = null,
    filterFreq = 1800,
    filterEndFreq = null,
    filterQ = 1,
    vibratoHz = 0,
    vibratoDepth = 0,
  }) {
    const audio = ensureContext();
    if (!audio) return;

    const now = audio.currentTime + delay;
    const dur = Math.max(0.025, duration);
    const osc = audio.createOscillator();
    const env = audio.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(safeFreq(freq), now);
    if (detune) osc.detune.setValueAtTime(detune, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(safeFreq(endFreq), now + dur);
    }

    if (vibratoHz > 0 && vibratoDepth > 0) {
      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(vibratoHz, now);
      lfoGain.gain.setValueAtTime(vibratoDepth, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + dur + 0.04);
    }

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, dur * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (filterType) {
      const filter = audio.createBiquadFilter();
      filter.type = filterType;
      filter.Q.setValueAtTime(filterQ, now);
      filter.frequency.setValueAtTime(safeFreq(filterFreq), now);
      if (filterEndFreq !== null) {
        filter.frequency.exponentialRampToValueAtTime(safeFreq(filterEndFreq), now + dur);
      }
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(out());
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function playNoise({
    duration = 0.12,
    delay = 0,
    gain = 0.14,
    attack = 0.006,
    filterType = 'bandpass',
    filterFreq = 1200,
    filterEndFreq = null,
    filterQ = 1.5,
    offset = 0,
    playbackRate = 1,
  }) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;

    const now = audio.currentTime + delay;
    const dur = Math.max(0.02, duration);
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;
    src.playbackRate.setValueAtTime(Math.max(0.15, playbackRate), now);

    const filter = audio.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(filterQ, now);
    filter.frequency.setValueAtTime(safeFreq(filterFreq), now);
    if (filterEndFreq !== null) {
      filter.frequency.exponentialRampToValueAtTime(safeFreq(filterEndFreq), now + dur);
    }

    const env = audio.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), now + Math.min(attack, dur * 0.4));
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    src.connect(filter);
    filter.connect(env);
    env.connect(out());
    src.start(now, Math.max(0, offset % 1.2));
    src.stop(now + dur + 0.03);
  }

  // =========================================================================
  // Funny micro-helpers (reused by emoji pops, roasts & fanfares)
  // =========================================================================

  function duckQuack(delay = 0, pitch = 1, dur = 0.17, gain = 0.18) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;

    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(safeFreq(310 * pitch), now);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(245 * pitch), now + dur * 0.45);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(185 * pitch), now + dur);

    // Dual vowel-like nasal bandpass filters for authentic cartoon quack
    const f1 = audio.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.setValueAtTime(5.2, now);
    f1.frequency.setValueAtTime(safeFreq(950 * pitch), now);
    f1.frequency.exponentialRampToValueAtTime(safeFreq(1780 * pitch), now + dur * 0.25);
    f1.frequency.exponentialRampToValueAtTime(safeFreq(680 * pitch), now + dur);

    const f2 = audio.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.setValueAtTime(6.0, now);
    f2.frequency.setValueAtTime(safeFreq(2100 * pitch), now);
    f2.frequency.exponentialRampToValueAtTime(safeFreq(1150 * pitch), now + dur);

    const env = audio.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.015);
    env.gain.setValueAtTime(gain * 0.9, now + dur * 0.45);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(f1);
    osc.connect(f2);
    f1.connect(env);
    f2.connect(env);
    env.connect(out());
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  function clownHonk(delay = 0, pitch = 1, dur = 0.16, gain = 0.14) {
    const freqs = [245 * pitch, 294 * pitch, 352 * pitch];
    freqs.forEach((f, idx) => {
      playTone({
        freq: f,
        endFreq: f * 0.96,
        type: 'sawtooth',
        duration: dur,
        delay,
        gain: idx === 1 ? gain * 0.9 : gain * 0.65,
        attack: 0.012,
        filterType: 'bandpass',
        filterFreq: 860 * pitch,
        filterEndFreq: 690 * pitch,
        filterQ: 2.6,
        vibratoHz: 11,
        vibratoDepth: 6,
      });
    });
  }

  function springBoing(delay = 0, baseFreq = 190, dur = 0.56, gain = 0.2) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;

    const osc = audio.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(safeFreq(baseFreq), now);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(baseFreq * 1.9), now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(safeFreq(baseFreq * 0.88), now + dur);

    // Classic wobble FM modulator
    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(22, now);
    lfo.frequency.exponentialRampToValueAtTime(8, now + dur);
    lfoGain.gain.setValueAtTime(baseFreq * 0.65, now);
    lfoGain.gain.exponentialRampToValueAtTime(8, now + dur);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const env = audio.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gain, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(env);
    env.connect(out());
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);
  }

  function kazooNote(freq, delay = 0, dur = 0.22, gain = 0.14, endFreq = null) {
    // Nasal buzzing paper-comb resonance
    playTone({
      freq,
      endFreq,
      type: 'sawtooth',
      duration: dur,
      delay,
      gain,
      attack: 0.018,
      filterType: 'bandpass',
      filterFreq: freq * 2.4,
      filterQ: 5.5,
      vibratoHz: 28,
      vibratoDepth: 11,
    });
    playTone({
      freq: freq * 0.5,
      endFreq: endFreq ? endFreq * 0.5 : null,
      type: 'square',
      duration: dur,
      delay,
      gain: gain * 0.25,
      attack: 0.02,
      filterType: 'highpass',
      filterFreq: 480,
      filterQ: 1.4,
    });
  }

  function recordScratch(delay = 0) {
    // Two frantic DJ back-and-forth vinyl rips
    playNoise({
      delay,
      duration: 0.12,
      gain: 0.22,
      filterType: 'bandpass',
      filterFreq: 2800,
      filterEndFreq: 480,
      filterQ: 3.4,
      playbackRate: 1.8,
    });
    playTone({
      delay,
      freq: 920,
      endFreq: 190,
      type: 'sawtooth',
      duration: 0.12,
      gain: 0.09,
      filterType: 'bandpass',
      filterFreq: 1500,
      filterEndFreq: 380,
      filterQ: 4,
    });
    playNoise({
      delay: delay + 0.13,
      duration: 0.16,
      gain: 0.24,
      filterType: 'bandpass',
      filterFreq: 420,
      filterEndFreq: 2400,
      filterQ: 3.8,
      playbackRate: 1.4,
    });
    playTone({
      delay: delay + 0.13,
      freq: 210,
      endFreq: 760,
      type: 'sawtooth',
      duration: 0.15,
      gain: 0.085,
      filterType: 'bandpass',
      filterFreq: 460,
      filterEndFreq: 1850,
      filterQ: 3.6,
    });
    playNoise({
      delay: delay + 0.3,
      duration: 0.19,
      gain: 0.2,
      filterType: 'bandpass',
      filterFreq: 1900,
      filterEndFreq: 260,
      filterQ: 2.8,
      playbackRate: 0.85,
    });
  }

  function rubberChicken(delay = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + delay;

    // Dramatic inhale squawk up -> chaotic trembling choked honk down
    const dur = 0.72;
    const osc = audio.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(790, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(690, now + 0.3);
    osc.frequency.exponentialRampToValueAtTime(170, now + dur);

    const lfo = audio.createOscillator();
    const lfoGain = audio.createGain();
    lfo.frequency.setValueAtTime(34, now);
    lfo.frequency.exponentialRampToValueAtTime(11, now + dur);
    lfoGain.gain.setValueAtTime(52, now);
    lfoGain.gain.exponentialRampToValueAtTime(14, now + dur);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const formant = audio.createBiquadFilter();
    formant.type = 'bandpass';
    formant.Q.setValueAtTime(5.4, now);
    formant.frequency.setValueAtTime(980, now);
    formant.frequency.exponentialRampToValueAtTime(2350, now + 0.16);
    formant.frequency.exponentialRampToValueAtTime(760, now + dur);

    const env = audio.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.03);
    env.gain.setValueAtTime(0.22, now + 0.24);
    env.gain.linearRampToValueAtTime(0.08, now + 0.36);
    env.gain.linearRampToValueAtTime(0.2, now + 0.44);
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(formant);
    formant.connect(env);
    env.connect(out());
    osc.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.04);
    lfo.stop(now + dur + 0.04);

    // Little airy throat rasp
    playNoise({
      delay: delay + 0.02,
      duration: 0.42,
      gain: 0.055,
      filterType: 'bandpass',
      filterFreq: 1950,
      filterEndFreq: 850,
      filterQ: 4.5,
    });
  }

  function sadTrombone(delay = 0) {
    const notes = [
      { freq: 311.13, dur: 0.23, off: 0 },
      { freq: 293.66, dur: 0.23, off: 0.25 },
      { freq: 277.18, dur: 0.23, off: 0.5 },
      { freq: 261.63, endFreq: 205, dur: 0.72, off: 0.75, wah: true },
    ];
    notes.forEach((n) => {
      playTone({
        freq: n.freq,
        endFreq: n.endFreq ?? null,
        type: 'sawtooth',
        duration: n.dur,
        delay: delay + n.off,
        gain: 0.16,
        attack: 0.024,
        filterType: 'lowpass',
        filterFreq: n.wah ? 1280 : 1020,
        filterEndFreq: 380,
        filterQ: n.wah ? 2.5 : 1.4,
        vibratoHz: n.wah ? 6.5 : 0,
        vibratoDepth: n.wah ? 9.5 : 0,
      });
    });
  }

  function partyHorn(delay = 0, freq = 523.25, dur = 0.26, gain = 0.12) {
    // Festive stacked fifths with a cheerful pitch-up scoop
    [1, 1.25, 1.5].forEach((mult, idx) => {
      playTone({
        freq: freq * mult * 0.96,
        endFreq: freq * mult,
        type: 'sawtooth',
        duration: dur,
        delay,
        gain: gain * (idx === 0 ? 1 : 0.72),
        attack: 0.015,
        filterType: 'lowpass',
        filterFreq: 2400,
        filterEndFreq: 1650,
        filterQ: 1.5,
      });
    });
  }

  function sparkleChime(startFreq = 1046.5, delay = 0, count = 4, stepMs = 0.045) {
    const ratios = [1, 1.25, 1.5, 2, 2.5];
    for (let i = 0; i < count; i++) {
      playTone({
        freq: startFreq * ratios[i % ratios.length],
        type: 'sine',
        duration: 0.24,
        delay: delay + i * stepMs,
        gain: 0.095,
        attack: 0.008,
      });
    }
  }

  function snareHit(delay = 0, gain = 0.14) {
    playNoise({
      delay,
      duration: 0.11,
      gain,
      filterType: 'highpass',
      filterFreq: 1400,
      filterQ: 0.8,
    });
    playTone({
      delay,
      freq: 210,
      endFreq: 110,
      type: 'triangle',
      duration: 0.075,
      gain: gain * 0.75,
      attack: 0.004,
    });
  }

  // =========================================================================
  // Public API (100% compatible with js/game.js)
  // =========================================================================

  return {
    isMuted: () => muted,

    toggleMute() {
      muted = !muted;
      saveMuted(muted);
      if (!muted) {
        // Cheeky "I'm back!" double chirp
        playTone({
          freq: 523.25,
          endFreq: 740,
          type: 'triangle',
          duration: 0.095,
          gain: 0.14,
        });
        playTone({
          freq: 783.99,
          endFreq: 1046.5,
          type: 'triangle',
          duration: 0.15,
          delay: 0.075,
          gain: 0.15,
        });
      }
      return muted;
    },

    playColor(color, durationMs = 260) {
      const meta = COLOR_META[color];
      if (!meta) return;
      const dur = Math.min(Math.max(durationMs / 1000, 0.16), 0.42);

      // Juicy marimba/bubble pop fundamental with playful pitch snap
      playTone({
        freq: meta.freq * 1.045,
        endFreq: meta.freq,
        type: 'triangle',
        duration: dur,
        gain: 0.21,
        attack: 0.009,
        filterType: 'lowpass',
        filterFreq: meta.freq * 5.2,
        filterEndFreq: meta.freq * 2.2,
      });
      // Woody harmonic overtone (classic marimba shimmer)
      playTone({
        freq: meta.freq * 2,
        type: 'sine',
        duration: dur * 0.56,
        gain: 0.075,
        attack: 0.006,
      });
      // Soft bubbly click attack
      playTone({
        freq: meta.freq * 3,
        endFreq: meta.freq * 1.4,
        type: 'sine',
        duration: 0.042,
        gain: 0.055,
        attack: 0.003,
      });
    },

    playEmojiPop() {
      const style = pickNoRepeat('emoji', 5);
      const jitter = 0.92 + Math.random() * 0.22;

      if (style === 0) {
        // Tiny rubber duck squeak
        duckQuack(0, 1.42 * jitter, 0.105, 0.11);
        return;
      }
      if (style === 1) {
        // Double bubble bloop-bloop
        playTone({
          freq: 330 * jitter,
          endFreq: 690 * jitter,
          type: 'sine',
          duration: 0.075,
          gain: 0.11,
        });
        playTone({
          freq: 460 * jitter,
          endFreq: 960 * jitter,
          type: 'sine',
          duration: 0.085,
          delay: 0.055,
          gain: 0.095,
        });
        return;
      }
      if (style === 2) {
        // Mini squeaky toy honk
        clownHonk(0, 1.85 * jitter, 0.09, 0.065);
        return;
      }
      if (style === 3) {
        // Bouncy cartoon spring "boink!"
        springBoing(0, 390 * jitter, 0.18, 0.1);
        return;
      }
      // 4: Cheeky cork-pop!
      playNoise({
        duration: 0.032,
        gain: 0.12,
        filterType: 'bandpass',
        filterFreq: 1900 * jitter,
        filterQ: 2.2,
      });
      playTone({
        freq: 290 * jitter,
        endFreq: 980 * jitter,
        type: 'sine',
        duration: 0.072,
        gain: 0.12,
      });
    },

    playTrapPlant() {
      const style = pickNoRepeat('trap', 3);

      if (style === 0) {
        // Sneaky villain tiptoe + mischievous chirp
        const notes = [329.63, 311.13, 392.0, 523.25];
        notes.forEach((f, idx) => {
          playTone({
            freq: f,
            type: 'triangle',
            duration: idx === 3 ? 0.18 : 0.08,
            delay: idx * 0.055,
            gain: 0.12,
            attack: 0.008,
          });
        });
        duckQuack(0.22, 1.55, 0.09, 0.09);
        return;
      }
      if (style === 1) {
        // Metallic click-snap + mischievous spring wink
        playNoise({
          duration: 0.045,
          gain: 0.16,
          filterType: 'highpass',
          filterFreq: 2100,
        });
        springBoing(0.03, 300, 0.28, 0.14);
        return;
      }
      // 2: Cheeky wolf-whistle blip
      playTone({
        freq: 430,
        endFreq: 920,
        type: 'sine',
        duration: 0.12,
        gain: 0.13,
      });
      playTone({
        freq: 720,
        endFreq: 1180,
        type: 'sine',
        duration: 0.14,
        delay: 0.1,
        gain: 0.13,
      });
    },

    playReady() {
      const style = pickNoRepeat('ready', 2);

      if (style === 0) {
        // Upbeat arcade game-show "ba-da-DING!"
        playTone({ freq: 392.0, type: 'triangle', duration: 0.09, gain: 0.15, delay: 0 });
        playTone({ freq: 523.25, type: 'triangle', duration: 0.09, gain: 0.15, delay: 0.075 });
        partyHorn(0.15, 523.25, 0.24, 0.11);
        sparkleChime(1046.5, 0.16, 3, 0.04);
        return;
      }
      // 1: Punchy countdown "boop-boop-BING!"
      playTone({ freq: 440, endFreq: 490, type: 'sine', duration: 0.09, gain: 0.15, delay: 0 });
      playTone({ freq: 554.37, endFreq: 600, type: 'sine', duration: 0.09, gain: 0.15, delay: 0.09 });
      playTone({ freq: 880, type: 'triangle', duration: 0.28, gain: 0.18, delay: 0.18 });
      playTone({ freq: 1318.5, type: 'sine', duration: 0.24, gain: 0.08, delay: 0.19 });
    },

    playUiTap() {
      const jitter = 0.94 + Math.random() * 0.14;
      playTone({
        freq: 490 * jitter,
        endFreq: 720 * jitter,
        type: 'sine',
        duration: 0.058,
        gain: 0.09,
        attack: 0.005,
      });
      playNoise({
        duration: 0.018,
        gain: 0.035,
        filterType: 'bandpass',
        filterFreq: 2600 * jitter,
        filterQ: 2.5,
      });
    },

    playPeek() {
      // Magical time-rewind shimmer + cheeky wink chime
      const sweep = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      sweep.forEach((f, idx) => {
        playTone({
          freq: f,
          type: 'sine',
          duration: 0.17,
          delay: idx * 0.042,
          gain: 0.1,
          attack: 0.008,
        });
      });
      playNoise({
        delay: 0,
        duration: 0.22,
        gain: 0.055,
        filterType: 'bandpass',
        filterFreq: 1200,
        filterEndFreq: 4200,
        filterQ: 3.2,
      });
      playTone({
        freq: 1567.98,
        endFreq: 1760,
        type: 'triangle',
        duration: 0.16,
        delay: 0.23,
        gain: 0.085,
      });
    },

    playWin(extraBig = false) {
      if (extraBig) {
        // MEGA win! Coin cascade + triple celebratory party horn + sparkle shower
        const coins = [987.77, 1318.5, 1567.98, 2093.0];
        coins.forEach((f, idx) => {
          playTone({
            freq: f,
            type: 'triangle',
            duration: 0.18,
            delay: idx * 0.045,
            gain: 0.13,
          });
        });
        partyHorn(0.16, 523.25, 0.16, 0.1);
        partyHorn(0.32, 659.25, 0.16, 0.1);
        partyHorn(0.48, 783.99, 0.42, 0.13);
        sparkleChime(1318.5, 0.48, 5, 0.048);
        return;
      }

      const style = pickNoRepeat('win', 3);

      if (style === 0) {
        // Cha-ching jackpot!
        playTone({ freq: 987.77, type: 'triangle', duration: 0.11, gain: 0.14, delay: 0 });
        playTone({ freq: 1318.5, type: 'triangle', duration: 0.36, gain: 0.16, delay: 0.075 });
        playTone({ freq: 1975.5, type: 'sine', duration: 0.26, gain: 0.07, delay: 0.08 });
        sparkleChime(1046.5, 0.12, 3, 0.05);
        return;
      }
      if (style === 1) {
        // Bouncy brassy arcade pop-win
        [523.25, 659.25, 783.99].forEach((f, idx) => {
          playTone({
            freq: f,
            type: 'triangle',
            duration: 0.12,
            delay: idx * 0.055,
            gain: 0.15,
          });
        });
        partyHorn(0.18, 523.25, 0.28, 0.11);
        return;
      }
      // 2: Cheerful groovy slide-pop!
      playTone({ freq: 392.0, type: 'triangle', duration: 0.09, gain: 0.14, delay: 0 });
      playTone({ freq: 523.25, type: 'triangle', duration: 0.09, gain: 0.14, delay: 0.065 });
      playTone({
        freq: 659.25,
        endFreq: 1046.5,
        type: 'sine',
        duration: 0.19,
        delay: 0.13,
        gain: 0.15,
      });
      playTone({ freq: 1046.5, type: 'triangle', duration: 0.28, gain: 0.13, delay: 0.28 });
      sparkleChime(1567.98, 0.28, 3, 0.045);
    },

    playPodiumFanfare() {
      // Crisp celebratory snare roll
      [0, 0.06, 0.115, 0.165, 0.21, 0.25].forEach((d, idx) => {
        snareHit(d, 0.075 + idx * 0.015);
      });

      // Triumphant brassy chord parade
      partyHorn(0.28, 523.25, 0.18, 0.11);
      partyHorn(0.47, 523.25, 0.14, 0.11);
      partyHorn(0.62, 659.25, 0.18, 0.12);
      partyHorn(0.81, 783.99, 0.58, 0.14);

      // Party-cork pops!
      [0.32, 0.65, 0.92].forEach((d, idx) => {
        playTone({
          freq: 280 + idx * 60,
          endFreq: 960 + idx * 140,
          type: 'sine',
          duration: 0.07,
          delay: d,
          gain: 0.12,
        });
      });

      // Cheeky celebratory rubber duck cheer hidden in the confetti!
      duckQuack(1.08, 1.35, 0.12, 0.085);
      duckQuack(1.22, 1.5, 0.14, 0.095);

      // Shimmering trophy bell finish
      sparkleChime(1046.5, 0.84, 5, 0.06);
    },

    playRoast(isEliminated = false) {
      const audio = ensureContext();
      if (!audio) return;

      // Extra-dramatic comedy eliminations
      if (isEliminated) {
        const elimStyle = pickNoRepeat('elim', 3);

        if (elimStyle === 0) {
          // Iconic "DUN-DUN-DUUUUN!" -> Sad Trombone
          [
            { f: 196.0, d: 0, dur: 0.18 },
            { f: 196.0, d: 0.22, dur: 0.18 },
            { f: 155.56, d: 0.44, dur: 0.52 },
          ].forEach((hit) => {
            [1, 1.498, 2].forEach((mult, idx) => {
              playTone({
                freq: hit.f * mult,
                type: 'sawtooth',
                duration: hit.dur,
                delay: hit.d,
                gain: idx === 0 ? 0.18 : 0.09,
                filterType: 'lowpass',
                filterFreq: 860,
                filterEndFreq: 280,
              });
            });
          });
          sadTrombone(0.98);
          return;
        }

        if (elimStyle === 1) {
          // Full cartoon wipeout: record scratch -> whistle drop -> crash -> lonely honk
          recordScratch(0);
          playTone({
            freq: 920,
            endFreq: 140,
            type: 'sine',
            duration: 0.48,
            delay: 0.36,
            gain: 0.16,
          });
          playNoise({
            delay: 0.82,
            duration: 0.36,
            gain: 0.24,
            filterType: 'bandpass',
            filterFreq: 950,
            filterEndFreq: 240,
            filterQ: 0.9,
          });
          playTone({
            delay: 0.82,
            freq: 140,
            endFreq: 48,
            type: 'triangle',
            duration: 0.32,
            gain: 0.26,
          });
          clownHonk(1.26, 0.9, 0.22, 0.12);
          return;
        }

        // 2: Sad funeral kazoo march + pathetic balloon deflation
        const march = [
          { f: 293.66, d: 0, dur: 0.26 },
          { f: 293.66, d: 0.3, dur: 0.2 },
          { f: 293.66, d: 0.54, dur: 0.22 },
          { f: 261.63, end: 185, d: 0.8, dur: 0.52 },
        ];
        march.forEach((n) => kazooNote(n.f, n.d, n.dur, 0.13, n.end ?? null));
        springBoing(1.32, 130, 0.34, 0.12);
        return;
      }

      // 8 hilarious non-repeating miss/roast sounds!
      const style = pickNoRepeat('roast', 8);

      if (style === 0) {
        // Classic Clown Honk-Honk! + sad descending squeak
        clownHonk(0, 1.0, 0.15, 0.14);
        clownHonk(0.19, 0.92, 0.22, 0.14);
        playTone({
          freq: 420,
          endFreq: 190,
          type: 'sine',
          duration: 0.28,
          delay: 0.45,
          gain: 0.1,
        });
        return;
      }

      if (style === 1) {
        // Rubber Chicken Squeeze!
        rubberChicken(0);
        return;
      }

      if (style === 2) {
        // DJ Vinyl Record Scratch + "Womp-Womp"
        recordScratch(0);
        playTone({
          freq: 220,
          endFreq: 175,
          type: 'sawtooth',
          duration: 0.24,
          delay: 0.46,
          gain: 0.18,
          filterType: 'lowpass',
          filterFreq: 720,
          filterEndFreq: 260,
        });
        playTone({
          freq: 196,
          endFreq: 118,
          type: 'sawtooth',
          duration: 0.46,
          delay: 0.72,
          gain: 0.19,
          filterType: 'lowpass',
          filterFreq: 680,
          filterEndFreq: 210,
          vibratoHz: 6,
          vibratoDepth: 7,
        });
        return;
      }

      if (style === 3) {
        // Judgmental Duck Quack Choir!
        duckQuack(0, 1.15, 0.14, 0.18);
        duckQuack(0.17, 1.02, 0.14, 0.18);
        duckQuack(0.35, 0.76, 0.34, 0.21);
        return;
      }

      if (style === 4) {
        // Cartoon Banana-Peel Slip -> Bonk -> Dizzy Cuckoo Bird!
        playTone({
          freq: 320,
          endFreq: 1480,
          type: 'sine',
          duration: 0.18,
          delay: 0,
          gain: 0.16,
        });
        playTone({
          freq: 1480,
          endFreq: 210,
          type: 'sine',
          duration: 0.2,
          delay: 0.17,
          gain: 0.16,
        });
        // Hollow coconut bonk!
        playTone({
          freq: 340,
          endFreq: 110,
          type: 'triangle',
          duration: 0.14,
          delay: 0.37,
          gain: 0.25,
        });
        playNoise({
          delay: 0.37,
          duration: 0.055,
          gain: 0.14,
          filterType: 'bandpass',
          filterFreq: 620,
          filterQ: 2.2,
        });
        // Dizzy "coo-koo!" birds
        playTone({ freq: 880, type: 'sine', duration: 0.1, delay: 0.56, gain: 0.1 });
        playTone({ freq: 659.25, type: 'sine', duration: 0.15, delay: 0.69, gain: 0.1 });
        return;
      }

      if (style === 5) {
        // Sputtering Deflating Balloon ("pbbbbb-pffft!")
        const dur = 0.72;
        const now = audio.currentTime;
        const osc = audio.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(165, now);
        osc.frequency.exponentialRampToValueAtTime(92, now + dur * 0.65);
        osc.frequency.exponentialRampToValueAtTime(52, now + dur);

        const lfo = audio.createOscillator();
        const lfoGain = audio.createGain();
        lfo.type = 'square';
        lfo.frequency.setValueAtTime(38, now);
        lfo.frequency.exponentialRampToValueAtTime(14, now + dur);
        lfoGain.gain.setValueAtTime(42, now);
        lfo.connect(lfoGain);
        lfoGain.connect(osc.frequency);

        const filter = audio.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.setValueAtTime(2.6, now);
        filter.frequency.setValueAtTime(580, now);
        filter.frequency.exponentialRampToValueAtTime(240, now + dur);

        const env = audio.createGain();
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(0.24, now + 0.02);
        env.gain.setValueAtTime(0.2, now + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        osc.connect(filter);
        filter.connect(env);
        env.connect(out());
        osc.start(now);
        lfo.start(now);
        osc.stop(now + dur + 0.03);
        lfo.stop(now + dur + 0.03);

        playNoise({
          duration: 0.45,
          delay: 0.05,
          gain: 0.085,
          filterType: 'bandpass',
          filterFreq: 750,
          filterEndFreq: 260,
          filterQ: 2.0,
        });
        return;
      }

      if (style === 6) {
        // Off-key Sad Kazoo Fanfare!
        kazooNote(392.0, 0, 0.14, 0.13);
        kazooNote(370.0, 0.15, 0.14, 0.13);
        kazooNote(329.63, 0.3, 0.16, 0.13);
        kazooNote(246.94, 0.48, 0.48, 0.15, 198);
        return;
      }

      // 7: Game-Show Double "ERRNT!" Buzzer + Giant Doorstop Boing!
      [0, 0.18].forEach((offset, idx) => {
        const dur = idx === 0 ? 0.14 : 0.24;
        [136, 144, 272].forEach((freq) => {
          playTone({
            freq,
            type: 'sawtooth',
            duration: dur,
            delay: offset,
            gain: freq === 272 ? 0.05 : 0.11,
            filterType: 'lowpass',
            filterFreq: 720,
          });
        });
      });
      springBoing(0.45, 210, 0.56, 0.22);
    },

    playMiss() {
      this.playRoast(false);
    },
  };
}
