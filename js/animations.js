import { animate } from 'https://cdn.jsdelivr.net/npm/motion@latest/+esm';
import { COLOR_META, CONFETTI_COLORS, CONFETTI_EMOJIS } from './config.js';

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isCoarsePointer = () =>
  window.matchMedia('(pointer: coarse)').matches;

export function pickRandom(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

// Cancel any in-flight WAAPI/motion animation on an element before starting a new one.
// Eliminates rubbery stuttering & frame fighting on iOS Safari during rapid taps.
const activeAnims = new WeakMap();

function runAnim(el, keyframes, options) {
  const prev = activeAnims.get(el);
  if (prev && typeof prev.cancel === 'function') {
    try {
      prev.cancel();
    } catch {
      // Ignore cancel errors
    }
  }
  const controls = animate(el, keyframes, options);
  activeAnims.set(el, controls);
  controls.finished
    .catch(() => {})
    .finally(() => {
      if (activeAnims.get(el) === controls) {
        activeAnims.delete(el);
      }
    });
  return controls;
}

const EASE_OUT = [0.22, 1, 0.36, 1];
const EASE_BOUNCE_SOFT = [0.34, 1.32, 0.64, 1];
const EASE_BOUNCE = [0.34, 1.52, 0.64, 1];

/**
 * Silky-smooth screen transitions designed for iOS Safari 120Hz.
 * Avoids heavy full-page View Transition snapshots that stall over fixed layers on WebKit.
 */
export function transitionToScreen(applyDomChange, focusTargetEl) {
  const routeFocus = () => {
    if (focusTargetEl && typeof focusTargetEl.focus === 'function') {
      focusTargetEl.focus({ preventScroll: true });
    }
  };

  applyDomChange();

  if (!prefersReducedMotion()) {
    const visibleScreen = document.querySelector('.screen-view:not([hidden])');
    if (visibleScreen) {
      runAnim(
        visibleScreen,
        { opacity: [0.001, 1], y: [16, 0], scale: [0.985, 1] },
        { duration: 0.32, ease: EASE_BOUNCE_SOFT }
      );
    }
  }

  routeFocus();
}

export function animateLogoBeat(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  runAnim(
    logoEl,
    { scale: [1, 1.18, 0.96, 1], rotate: [0, -6, 6, 0] },
    { duration: 0.32, ease: EASE_BOUNCE_SOFT }
  );
}

export function celebrateLogo(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  runAnim(
    logoEl,
    { scale: [1, 1.28, 0.96, 1.08, 1], rotate: [0, -14, 12, -6, 0] },
    { duration: 0.62, ease: EASE_BOUNCE_SOFT }
  );
}

export function animateColorActive(button) {
  if (!button || prefersReducedMotion()) return;
  // GPU-only cubic-bezier pop — bouncy yet clean on interrupted mobile taps
  runAnim(
    button,
    { scale: [1, 1.16, 1.06], y: [0, -8, -3] },
    { duration: 0.26, ease: EASE_BOUNCE }
  );
}

export function animateColorIdle(button) {
  if (!button || prefersReducedMotion()) return;
  runAnim(
    button,
    { scale: 1, y: 0 },
    { duration: 0.22, ease: EASE_BOUNCE_SOFT }
  );
}

export function triggerRipple(button, color) {
  if (!button || prefersReducedMotion()) return;
  const ring = document.createElement('span');
  ring.className = 'ripple-ring';
  if (color && COLOR_META[color]) {
    ring.style.borderColor = COLOR_META[color].hex;
  }
  button.appendChild(ring);

  const controls = animate(
    ring,
    { scale: [0.9, 1.56], opacity: [0.85, 0] },
    { duration: 0.46, ease: EASE_OUT }
  );
  controls.finished.catch(() => {}).finally(() => ring.remove());
}

export function animateEmojiShow(emojiEl) {
  if (!emojiEl) return;
  if (prefersReducedMotion()) {
    emojiEl.style.opacity = '1';
    return;
  }
  runAnim(
    emojiEl,
    {
      y: [18, -9, -2],
      scale: [0.4, 1.24, 0.96, 1],
      rotate: [-12, 10, -4, 0],
      opacity: [0, 1, 1],
    },
    { duration: 0.4, ease: EASE_BOUNCE }
  );
}

export function animateEmojiHide(emojiEl) {
  if (!emojiEl) return;
  if (prefersReducedMotion()) {
    emojiEl.style.opacity = '0';
    return;
  }
  runAnim(
    emojiEl,
    { y: 10, scale: 0.42, opacity: 0 },
    { duration: 0.18, ease: EASE_OUT }
  );
}

export function animateArenaFeedback(arenaEl, isCorrect) {
  if (!arenaEl || prefersReducedMotion()) return;
  if (isCorrect) {
    runAnim(
      arenaEl,
      { y: [0, -10, 2, -2, 0], scale: [1, 1.024, 0.992, 1] },
      { duration: 0.48, ease: EASE_BOUNCE_SOFT }
    );
  } else {
    runAnim(
      arenaEl,
      { x: [0, -10, 9, -6, 4, -1, 0] },
      { duration: 0.42, ease: EASE_OUT }
    );
  }
}

export function animateProgressNode(nodeEl) {
  if (!nodeEl || prefersReducedMotion()) return;
  runAnim(
    nodeEl,
    { scale: [0.55, 1.32, 0.94, 1] },
    { duration: 0.28, ease: EASE_BOUNCE }
  );
}

export function animateHeartBreak(heartEl) {
  if (!heartEl || prefersReducedMotion()) return;

  runAnim(
    heartEl,
    { scale: [1.42, 0.62, 1.14, 0.95, 1], rotate: [0, -16, 14, -6, 0] },
    { duration: 0.48, ease: EASE_BOUNCE_SOFT }
  );

  const rect = heartEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return;

  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  const layer = document.createElement('div');
  layer.className = 'heart-explosion-layer';
  document.body.appendChild(layer);

  const wave = document.createElement('span');
  wave.className = 'heart-explosion-wave';
  wave.style.left = `${cx}px`;
  wave.style.top = `${cy}px`;
  layer.appendChild(wave);

  animate(
    wave,
    { scale: [0.4, 2.5], opacity: [0.9, 0] },
    { duration: 0.42, ease: EASE_OUT }
  );

  const shardColors = ['#ff2e63', '#ff7aa2', '#ffd43b', '#ffffff', '#c41040'];
  const shardCount = isCoarsePointer() ? 10 : 14;
  const animations = [];

  for (let i = 0; i < shardCount; i++) {
    const shard = document.createElement('span');
    shard.className = i % 4 === 0 ? 'heart-spark' : 'heart-shard';
    shard.style.left = `${cx}px`;
    shard.style.top = `${cy}px`;

    if (i % 4 === 0) {
      shard.textContent = i % 8 === 0 ? '💔' : '✦';
    } else {
      shard.style.backgroundColor = shardColors[i % shardColors.length];
      const size = 5 + Math.random() * 5;
      shard.style.width = `${size}px`;
      shard.style.height = `${size}px`;
    }

    layer.appendChild(shard);

    const angle = (Math.PI * 2 * i) / shardCount + (Math.random() - 0.5) * 0.35;
    const dist = 28 + Math.random() * 48;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist - 8;
    const rot = (Math.random() - 0.5) * 420;
    const dur = 0.44 + Math.random() * 0.18;

    const ctrl = animate(
      shard,
      {
        x: [0, dx, dx * 1.1],
        y: [0, dy, dy + 20],
        scale: [0.6, 1.15, 0.2],
        rotate: [0, rot],
        opacity: [1, 1, 0],
      },
      { duration: dur, ease: EASE_OUT }
    );
    animations.push(ctrl.finished);
  }

  Promise.allSettled(animations).then(() => layer.remove());
}

export function showFloatingDelta(el, text, isPositive = true) {
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('plus', isPositive);
  el.classList.toggle('minus', !isPositive);
  if (prefersReducedMotion()) return;
  runAnim(
    el,
    { y: [10, -26, -22], scale: [0.7, 1.22, 1], opacity: [0, 1, 1, 0] },
    { duration: 0.9, ease: EASE_BOUNCE_SOFT }
  );
}

export function launchConfetti(containerEl, count = 34) {
  if (!containerEl || prefersReducedMotion()) return;

  const actualCount = isCoarsePointer()
    ? Math.min(count, 20)
    : count;

  const frag = document.createDocumentFragment();
  const created = [];

  for (let i = 0; i < actualCount; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';

    if (i % 4 === 0) {
      piece.textContent = pickRandom(CONFETTI_EMOJIS);
    } else {
      piece.classList.add('confetti-dot');
      piece.style.backgroundColor = pickRandom(CONFETTI_COLORS);
      if (i % 2 === 1) {
        piece.style.borderRadius = '999px';
        piece.style.width = '14px';
        piece.style.height = '6px';
      }
    }

    frag.appendChild(piece);
    created.push(piece);
  }

  containerEl.appendChild(frag);

  created.forEach((piece) => {
    const angle = Math.random() * Math.PI * 2;
    const distance = (isCoarsePointer() ? 80 : 110) + Math.random() * (isCoarsePointer() ? 150 : 240);
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 40;
    const rot = (Math.random() - 0.5) * 520;
    const duration = 0.85 + Math.random() * 0.45;

    const controls = animate(
      piece,
      {
        x: [0, tx],
        y: [0, ty, ty + 42],
        scale: [0.4, 1.18, 0.85],
        rotate: [0, rot],
        opacity: [0, 1, 1, 0],
      },
      { duration, ease: EASE_OUT }
    );
    controls.finished.catch(() => {}).finally(() => piece.remove());
  });
}

/* === Top-layer <dialog> progressive enhancement & exit animation fallback === */
let supportsDisplayTransition;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement('div');
  probe.style.cssText =
    'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  supportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return supportsDisplayTransition;
}

function supportsTopLayerExit() {
  return window.CSS?.supports?.('overlay', 'auto') && canTransitionDisplay();
}

export async function closeTopLayer(dialog) {
  if (!dialog || !dialog.open) return;
  if (!supportsTopLayerExit()) {
    dialog.setAttribute('data-closing', '');
    const animations = dialog.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 320)),
      ]);
    }
    if (!dialog.hasAttribute('data-closing')) return;
    dialog.removeAttribute('data-closing');
  }
  dialog.close();
}

export function setupDialogEnhancements(dialog) {
  if (!dialog) return;
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(dialog);
  });

  if (
    dialog.getAttribute('closedby') === 'any' &&
    !('closedBy' in HTMLDialogElement.prototype)
  ) {
    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };
    let pressedOutside = false;
    dialog.addEventListener('pointerdown', (e) => {
      pressedOutside = isOutside(e);
    });
    dialog.addEventListener('pointerup', (e) => {
      if (pressedOutside && isOutside(e)) {
        closeTopLayer(dialog);
      }
    });
  }
}
