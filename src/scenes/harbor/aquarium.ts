import { AQUARIUM_MAX_HOURS, AQUARIUM_SLOTS, hourlyIncome, pendingIncome, type AquariumState } from '../../app/aquarium';
import { SPECIES } from '../../app/species';
import { money } from '../../app/format';
import { TYPES } from '../fishing/data';
import { drawCatchable, type GradientCache } from '../fishing/fishart';

export function aquariumView(a: AquariumState): string {
  const pending = pendingIncome(a, Date.now());
  const list = a.fish
    .map((sp) => `<button class="chip" data-act="aquarium-sell" data-arg="${sp}">${SPECIES[sp].name} · Sat ${money(SPECIES[sp].price)}</button>`)
    .join('');
  return `
    <canvas class="tank" data-el="tank" aria-label="Akvaryum"></canvas>
    <p class="log-head">${a.fish.length}/${AQUARIUM_SLOTS} balık · saatte ₺${hourlyIncome(a).toFixed(1)} · en fazla ${AQUARIUM_MAX_HOURS} saat birikir</p>
    <button class="btn primary" data-act="aquarium-collect" ${pending > 0 ? '' : 'disabled'}>Topla ${money(pending)}</button>
    ${list ? `<div class="chips wrap">${list}</div>` : '<p class="log-head">Akvaryum boş. Pazarda balığın yanındaki 🐠 düğmesine bas.</p>'}`;
}

/** Balıkları yüzdürür; dönen işlev animasyonu durdurur. */
export function animateTank(canvas: HTMLCanvasElement, a: AquariumState): () => void {
  const g = canvas.getContext('2d');
  if (!g) return () => {};
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  canvas.width = width * ratio;
  canvas.height = height * ratio;
  const grads: GradientCache = new Map();
  const fish = a.fish.flatMap((sp, i) => TYPES.filter((t) => t.key === sp).map((type) => ({ type, i })));
  let raf = 0;
  const frame = (now: number): void => {
    const time = now / 1000;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    g.clearRect(0, 0, width, height);
    for (const { type, i } of fish) {
      const margin = type.len / 2;
      const span = Math.max(1, width - margin * 2);
      const travelled = (i * 97 + time * (22 + i * 5)) % (span * 2);
      const dir = travelled < span ? 1 : -1;
      const x = margin + (travelled < span ? travelled : span * 2 - travelled);
      const y = ((i + 0.5) / AQUARIUM_SLOTS) * height + Math.sin(time * 1.5 + i) * 6;
      g.save();
      g.translate(x, y);
      drawCatchable(g, type, { dir, phase: time + i, caught: false }, 0, grads);
      g.restore();
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => cancelAnimationFrame(raf);
}
