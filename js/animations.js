import { animate } from 'https://cdn.jsdelivr.net/npm/motion@latest/+esm';
import { CONFETTI_COLORS, CONFETTI_EMOJIS } from './config.js';

const prefersReducedMotion = () =>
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

export function celebrateLogo(logoEl) {
  if (!logoEl || prefersReducedMotion()) return;
  animate(
    logoEl,
    { scale: [1, 1.2, 1.15, 1], rotate: [0, -14, 12, -5, 0] },
    { duration: 0.72, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorActive(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scaleX: [1, 1.16, 0.96, 1.08], scaleY: [1, 0.9, 1.09, 1.08] },
    { duration: 0.38, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateColorIdle(button) {
  if (!button || prefersReducedMotion()) return;
  animate(
    button,
    { scaleX: 1, scaleY: 1 },
    { type: 'spring', stiffness: 320, damping: 24 }
  );
}

export function triggerRipple(button) {
  if (!button || prefersReducedMotion()) return;
  const ring = document.createElement('span');
  ring.className = 'ripple-ring';
  button.appendChild(ring);

  const controls = animate(
    ring,
    { scale: [0.92, 1.55], opacity: [0.8, 0] },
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
      y: [22, -4, 0],
      scale: [0.45, 1.16, 1],
      rotate: [-12, 8, 0],
      opacity: [0, 1, 1],
    },
    { duration: 0.48, ease: [0.22, 1, 0.36, 1] }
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
    { y: 18, scale: 0.5, rotate: 0, opacity: 0 },
    { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateCardCorrect(cardEl) {
  if (!cardEl || prefersReducedMotion()) return;
  animate(
    cardEl,
    { y: [0, -11, 3, -2, 0], scale: [1, 1.022, 0.994, 1.004, 1] },
    { duration: 0.72, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateCardIncorrect(cardEl) {
  if (!cardEl || prefersReducedMotion()) return;
  animate(
    cardEl,
    {
      x: [0, -10, 9, -6, 4, -2, 0],
      rotate: [0, -1.1, 1.0, -0.6, 0.4, -0.2, 0],
    },
    { duration: 0.56, ease: [0.22, 1, 0.36, 1] }
  );
}

export function animateStreakPill(pillEl) {
  if (!pillEl || prefersReducedMotion()) return;
  animate(
    pillEl,
    { scale: [0.78, 1], opacity: [0, 1] },
    { type: 'spring', stiffness: 360, damping: 20 }
  );
}

export function animateProgressDot(dotEl) {
  if (!dotEl || prefersReducedMotion()) return;
  animate(
    dotEl,
    { scale: [0.65, 1.22] },
    { type: 'spring', stiffness: 420, damping: 18 }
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
    { y: [4, -28], scale: [0.85, 1.1], opacity: [0, 1, 1, 0] },
    { duration: 0.88, ease: [0.22, 1, 0.36, 1] }
  );
}

export function setStatusMessage(statusEl, message) {
  if (!statusEl) return;
  statusEl.textContent = message;
  if (prefersReducedMotion()) return;
  animate(
    statusEl,
    { y: [5, 0], scale: [0.95, 1], opacity: [0.65, 1] },
    { type: 'spring', stiffness: 340, damping: 24 }
  );
}

export function launchConfetti(containerEl, count = 24) {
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
    }

    containerEl.appendChild(piece);

    const angle = Math.random() * Math.PI * 2;
    const distance = 90 + Math.random() * 190;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance - 30;
    const rot = (Math.random() - 0.5) * 540;
    const duration = 0.95 + Math.random() * 0.5;

    const controls = animate(
      piece,
      {
        x: [0, tx],
        y: [0, ty, ty + 32],
        scale: [0.45, 1.05, 0.9],
        rotate: [0, rot],
        opacity: [0, 1, 1, 0],
      },
      { duration, ease: [0.22, 1, 0.36, 1] }
    );

    controls.finished.then(() => piece.remove());
  }
}
