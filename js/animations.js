import { animate } from 'https://cdn.jsdelivr.net/npm/motion@latest/+esm';
import { COLOR_META, CONFETTI_COLORS, CONFETTI_EMOJIS } from './config.js';

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function pickRandom(list, rng = Math.random) {
  return list[Math.floor(rng() * list.length)];
}

/**
 * Transitions between main SPA screens using native View Transitions API
 * with mandatory accessibility focus routing after completion.
 */
export function transitionToScreen(applyDomChange, focusTargetEl) {
  const routeFocus = () => {
    if (focusTargetEl && typeof focusTargetEl.focus === 'function') {
      focusTargetEl.focus({ preventScroll: true });
    }
  };

  if (!document.startViewTransition || prefersReducedMotion()) {
    applyDomChange();
    routeFocus();
    return;
  }

  const transition = document.startViewTransition(() => {
    applyDomChange();
  });

  transition.finished.finally(() => {
    routeFocus();
  });
}

export function animateLogoBeat(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [1, 1.13, 1], rotate: [0, -5, 5, 0] },
    { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
  );
}

export function celebrateLogo(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [1, 1.25, 1.12, 1], rotate: [0, -15, 14, -6, 0] },
    { duration: 0.7, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorActive(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scale: [1, 1.14, 1.07], y: [0, -6, -3] },
    { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorIdle(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scale: 1, y: 0 },
    { type: 'spring', stiffness: 340, damping: 24 }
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
    { scale: [0.94, 1.55], opacity: [0.92, 0] },
    { duration: 0.54, ease: [0.22, 1, 0.36, 1] }
  );
  controls.finished.then(() => ring.remove());
}

export function animateEmojiShow(emojiEl) {
  if (!emojiEl) return;
  if (prefersReducedMotion()) {
    emojiEl.style.opacity = '1';
    return;
  }
  animate(
    emojiEl,
    {
      y: [18, -10, -4],
      scale: [0.35, 1.24, 1],
      rotate: [-14, 12, -4, 0],
      opacity: [0, 1, 1],
    },
    { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateEmojiHide(emojiEl) {
  if (!emojiEl) return;
  if (prefersReducedMotion()) {
    emojiEl.style.opacity = '0';
    return;
  }
  animate(
    emojiEl,
    { y: 12, scale: 0.45, opacity: 0 },
    { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateArenaFeedback(arenaEl, isCorrect) {
  if (!arenaEl || prefersReducedMotion()) return;
  if (isCorrect) {
    animate(
      arenaEl,
      { y: [0, -8, 2, 0], scale: [1, 1.014, 1] },
      { duration: 0.58, ease: [0.22, 1, 0.36, 1] }
    );
  } else {
    animate(
      arenaEl,
      { x: [0, -10, 9, -6, 4, 0] },
      { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
    );
  }
}

export function animateProgressNode(nodeEl) {
  if (!nodeEl || prefersReducedMotion()) return;
  animate(
    nodeEl,
    { scale: [0.6, 1.28, 1] },
    { duration: 0.3, ease: [0.22, 1, 0.36, 1] }
  );
}

export function showFloatingDelta(el, text, isPositive = true) {
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('plus', isPositive);
  el.classList.toggle('minus', !isPositive);
  if (prefersReducedMotion()) return;
  animate(
    el,
    { y: [6, -24], scale: [0.85, 1.12, 1], opacity: [0, 1, 1, 0] },
    { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
  );
}

export function launchConfetti(containerEl, count = 34) {
  if (!containerEl || prefersReducedMotion()) return;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';

    if (i % 4 === 0) {
      piece.textContent = pickRandom(CONFETTI_EMOJIS);
    } else {
      piece.classList.add('confetti-dot');
      piece.style.backgroundColor = pickRandom(CONFETTI_COLORS);
      if (i % 2 === 1) {
        piece.style.borderRadius = '999px';
        piece.style.width = '15px';
        piece.style.height = '6px';
      }
    }

    containerEl.appendChild(piece);

    const angle = Math.random() * Math.PI * 2;
    const distance = 110 + Math.random() * 260;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 50;
    const rot = (Math.random() - 0.5) * 640;
    const duration = 1.0 + Math.random() * 0.6;

    const controls = animate(
      piece,
      {
        x: [0, tx],
        y: [0, ty, ty + 48],
        scale: [0.45, 1.12, 0.85],
        rotate: [0, rot],
        opacity: [0, 1, 1, 0],
      },
      { duration, ease: [0.22, 1, 0.36, 1] }
    );
    controls.finished.then(() => piece.remove());
  }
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
        new Promise((r) => setTimeout(r, 400)),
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
