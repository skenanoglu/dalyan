import type { SpeciesId } from '../app/types';
import { TYPES } from '../scenes/fishing/data';
import { drawCatchable, type GradientCache } from '../scenes/fishing/fishart';

const SIZE = 44;

/** Canvas'a türün oyun içi çizimini ölçekleyip ortalar. */
export function paintSpeciesIcon(canvas: HTMLCanvasElement, id: SpeciesId): void {
  const type = TYPES.find((t) => t.key === id);
  const g = canvas.getContext('2d');
  if (!type || !g) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = canvas.height = SIZE * ratio;
  const fit = (SIZE * ratio) / (Math.max(type.len, type.h) * 1.5);
  const grads: GradientCache = new Map();
  g.translate(canvas.width / 2, canvas.height / 2);
  g.scale(fit, fit);
  drawCatchable(g, type, { dir: 1, phase: 0, caught: false }, 0, grads);
}
