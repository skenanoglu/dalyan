const CONFETTI = ['#ffc857', '#7dffb0', '#1fb5e8', '#ff7b7b', '#ffffff'];

function spawn(box: HTMLElement, className: string, x: number, y: number, text = ''): HTMLElement {
  const el = document.createElement('span');
  el.className = className;
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  box.append(el);
  return el;
}

function centerIn(box: HTMLElement, el: Element): [number, number] {
  const a = box.getBoundingClientRect();
  const b = el.getBoundingClientRect();
  return [b.left - a.left + b.width / 2, b.top - a.top + b.height / 2];
}

/** Satılan karttan kasaya para uçurur. */
export function flyCoins(box: HTMLElement, from: Element, to: Element, count = 4): void {
  const [x, y] = centerIn(box, from);
  const [tx, ty] = centerIn(box, to);
  for (let i = 0; i < count; i++) {
    const coin = spawn(box, 'bz-coin', x, y, '🪙');
    const spread = (i - (count - 1) / 2) * 26;
    coin
      .animate(
        [
          { transform: 'translate(-50%, -50%) scale(0.6)' },
          { transform: `translate(calc(-50% + ${spread}px), calc(-50% - 36px)) scale(1.1)`, offset: 0.3 },
          { transform: `translate(calc(-50% + ${tx - x}px), calc(-50% + ${ty - y}px)) scale(0.7)` },
        ],
        { duration: 520, delay: i * 45, easing: 'ease-in', fill: 'both' },
      )
      .finished.then(() => coin.remove(), () => coin.remove());
  }
}

export function confetti(box: HTMLElement, origin: Element, count = 40): void {
  const [x, y] = centerIn(box, origin);
  for (let i = 0; i < count; i++) {
    const bit = spawn(box, 'bz-confetti', x, y);
    bit.style.background = CONFETTI[i % CONFETTI.length];
    const dx = (Math.random() - 0.5) * box.clientWidth;
    const up = 60 + Math.random() * 120;
    bit
      .animate(
        [
          { transform: 'translate(0, 0) rotate(0)', opacity: 1 },
          { transform: `translate(${dx * 0.6}px, ${-up}px) rotate(300deg)`, opacity: 1, offset: 0.35 },
          { transform: `translate(${dx}px, ${260 - up / 2}px) rotate(720deg)`, opacity: 0 },
        ],
        { duration: 1300 + Math.random() * 600, easing: 'ease-out', fill: 'both' },
      )
      .finished.then(() => bit.remove(), () => bit.remove());
  }
}
