import { animate } from 'https://cdn.jsdelivr.net/npm/motion@latest/+esm';
import { COLOR_META, CONFETTI_COLORS, CONFETTI_EMOJIS } from './config.js';

export const prefersReducedMotion = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function pickRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export function animateLogoIntro(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [0.55, 1], rotate: [-18, 0], opacity: [0, 1] },
    { type: 'spring', stiffness: 260, damping: 18 }
  );
}

export function animateLogoBeat(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [1, 1.12, 1], rotate: [0, -4, 4, 0] },
    { duration: 0.28, ease: [0.22, 1, 0.36, 1] }
  );
}

export function celebrateLogo(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [1, 1.24, 1.14, 1], rotate: [0, -15, 14, -6, 0] },
    { duration: 0.72, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateLogoDizzy(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { rotate: [0, -18, 16, -10, 6, 0], scale: [1, 0.92, 1] },
    { duration: 0.54, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorActive(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scaleX: [1, 1.17, 0.96, 1.09], scaleY: [1, 0.9, 1.1, 1.09] },
    { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorIdle(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scaleX: 1, scaleY: 1 },
    { type: 'spring', stiffness: 330, damping: 24 }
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
    { scale: [0.92, 1.65], opacity: [0.9, 0] },
    { duration: 0.56, ease: [0.22, 1, 0.36, 1] }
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
      y: [20, -10, -2, -6],
      scale: [0.35, 1.28, 0.96, 1.08],
      rotate: [-16, 14, -8, 4],
      opacity: [0, 1, 1, 1],
    },
    { duration: 0.46, ease: [0.22, 1, 0.36, 1] }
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
    { y: 16, scale: 0.45, rotate: 0, opacity: 0 },
    { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateCardCorrect(cardEl) {
  if (!cardEl || prefersReducedMotion()) return;
  animate(
    cardEl,
    { y: [0, -10, 3, -2, 0], scale: [1, 1.02, 0.996, 1.004, 1] },
    { duration: 0.68, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateCardIncorrect(cardEl) {
  if (!cardEl || prefersReducedMotion()) return;
  animate(
    cardEl,
    {
      x: [0, -11, 10, -7, 5, -2, 0],
      rotate: [0, -1.1, 1.0, -0.6, 0.4, -0.2, 0],
    },
    { duration: 0.54, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animatePillPop(pillEl) {
  if (!pillEl || prefersReducedMotion()) return;
  animate(
    pillEl,
    { scale: [0.8, 1.08, 1], opacity: [0.6, 1, 1] },
    { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateProgressDot(dotEl) {
  if (!dotEl || prefersReducedMotion()) return;
  animate(
    dotEl,
    { scale: [0.55, 1.32, 1] },
    { duration: 0.32, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateHeartBreak(heartEl) {
  if (!heartEl || prefersReducedMotion()) return;
  animate(
    heartEl,
    { scale: [1, 1.35, 0.72, 0.9], rotate: [0, -16, 14, 0] },
    { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
  );
}

export function showScoreDelta(deltaEl, text, isPositive) {
  if (!deltaEl) return;
  deltaEl.textContent = text;
  deltaEl.classList.toggle('plus', isPositive);
  deltaEl.classList.toggle('minus', !isPositive);

  if (prefersReducedMotion()) return;
  animate(
    deltaEl,
    { y: [4, -30], scale: [0.82, 1.15, 1], opacity: [0, 1, 1, 0] },
    { duration: 0.95, ease: [0.22, 1, 0.36, 1] }
  );
}

export function setStatusMessage(statusEl, message) {
  if (!statusEl) return;
  statusEl.textContent = message;
  if (prefersReducedMotion()) return;
  animate(
    statusEl,
    { y: [5, 0], scale: [0.96, 1], opacity: [0.65, 1] },
    { type: 'spring', stiffness: 340, damping: 24 }
  );
}

export function launchConfetti(containerEl, count = 26) {
  if (!containerEl || prefersReducedMotion()) return;

  for (let i = 0; i < count; i++) {
    const piece = document.createElement('span');
    piece.classList.add('confetti-piece');

    const isEmoji = i % 4 === 0;
    if (isEmoji) {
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

    containerEl.appendChild(piece);

    const angle = Math.random() * Math.PI * 2;
    const distance = 95 + Math.random() * 220;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 40;
    const rot = (Math.random() - 0.5) * 620;
    const duration = 0.95 + Math.random() * 0.55;

    const controls = animate(
      piece,
      {
        x: [0, tx],
        y: [0, ty, ty + 42],
        scale: [0.45, 1.1, 0.85],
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

  // Smooth exit on Esc / native cancel
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeTopLayer(dialog);
  });

  // Fallback for closedby="any" light dismiss where unsupported (e.g. Safari)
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
