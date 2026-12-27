import type { BestCatch } from '../app/best-catch';
import { SPECIES } from '../app/species';
import { TYPES } from '../scenes/fishing/data';
import { drawCatchable } from '../scenes/fishing/fishart';

const WIDTH = 1080;
const HEIGHT = 1350;
const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Paylaşım için av kartını PNG olarak çizer. */
export function renderCatchCard({ sp, cm }: BestCatch, code: string): Promise<File | null> {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const g = canvas.getContext('2d');
  const type = TYPES.find((t) => t.key === sp);
  if (!g || !type) return Promise.resolve(null);

  const sea = g.createLinearGradient(0, 0, 0, HEIGHT);
  sea.addColorStop(0, '#2a72b5');
  sea.addColorStop(1, '#0b2747');
  g.fillStyle = sea;
  g.fillRect(0, 0, WIDTH, HEIGHT);

  const write = (str: string, y: number, size: number, color: string): void => {
    g.font = `800 ${size}px ${FONT}`;
    g.fillStyle = color;
    g.textAlign = 'center';
    g.fillText(str, WIDTH / 2, y, WIDTH - 80);
  };
  write('DALYAN', 170, 110, '#ffc857');
  write('Boğaz’da balıkçılık oyunu', 240, 40, '#d5e6fb');

  g.save();
  g.translate(WIDTH / 2, 600);
  const scale = 620 / Math.max(type.len, type.h * 1.5);
  g.scale(scale, scale);
  drawCatchable(g, type, { dir: 1, phase: 0, caught: false }, 0, new Map());
  g.restore();

  write(`${cm} cm ${SPECIES[sp].name}`, 980, 90, '#ffffff');
  write('tuttum!', 1080, 80, '#7dffb0');
  write('Sen daha büyüğünü tutabilir misin?', 1200, 44, '#d5e6fb');
  write(`Davet kodu: ${code}`, 1280, 40, '#ffc857');

  return new Promise((resolve) =>
    canvas.toBlob((blob) => resolve(blob ? new File([blob], 'dalyan-av.png', { type: 'image/png' }) : null), 'image/png'),
  );
}
