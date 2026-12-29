import { describe, expect, it } from 'vitest';
import { TYPES } from '../../src/scenes/fishing/data';
import { FishingWorld, SURFACE } from '../../src/scenes/fishing/world';

const idle = { left: false, right: false, up: false, down: false };
const create = (calmGulls = false): FishingWorld =>
  new FishingWorld({ zone: 'kiyi', viewHeight: 900, misinaM: 20, inisHizi: 200, makara: 1, duration: 90, baitLikes: [], random: () => 0.5, calmGulls });

describe('kovadan bırakma', () => {
  it('balığı eksiltir, çöpü bırakmaz', () => {
    const w = create();
    Object.assign(w.catch, { hamsi: 2, cizme: 1 });
    expect(w.release('hamsi')).toBe(true);
    expect(w.release('hamsi')).toBe(true);
    expect(w.release('hamsi')).toBe(false);
    expect(w.release('cizme')).toBe(false);
    expect(w.catch).toEqual({ cizme: 1 });
  });
});

describe('martılar', () => {
  it('dokununca kaçar', () => {
    const w = create();
    w.gulls.push({ x: 200, y: 100, phase: 'circle', t: 0, cx: 0, target: null, carry: null, dir: 1 });
    expect(w.scareGull(400, 100)).toBe(false);
    expect(w.scareGull(210, 105)).toBe(true);
    expect(w.gulls[0].phase).toBe('out');
  });

  it('sürü toplanınca altına balık getirir', () => {
    const w = create();
    w.flockTimer = 0;
    const before = w.fishes.length;
    w.update(0.01, idle);
    expect(w.flock).not.toBeNull();
    expect(w.fishes.length).toBeGreaterThan(before);
  });

  it('sürü ekran dışından gelir ve martılar onunla ilerler', () => {
    const w = create();
    w.fishes.length = 0;
    w.flockTimer = 0;
    w.update(0.01, idle);
    const shoal = w.fishes.filter((f) => f.t.key === 'istavrit');
    expect(shoal.length).toBeGreaterThan(0);
    expect(shoal.every((f) => f.x < 0 || f.x > w.width)).toBe(true);
    const start = w.flock!.x;
    w.update(0.5, idle);
    expect(Math.abs(w.flock!.x - start)).toBeGreaterThan(0);
  });

  it.each([
    [false, 'dive'],
    [true, 'circle'],
  ])('rehber modu %s iken iğnedeki balığa tepki: %s', (calm, phase) => {
    const w = create(calm);
    const t = TYPES.find((type) => type.key === 'hamsi')!;
    const fish = { t, x: w.hook.x, y: SURFACE + 100, baseY: SURFACE + 100, dir: 1 as const, speed: 0, phase: 0, caught: true, cool: 0 };
    w.fishes.push(fish);
    Object.assign(w.hook, { fish, y: SURFACE + 80 });
    w.gulls.push({ x: 200, y: SURFACE - 85, phase: 'circle', t: 0, cx: 0, target: null, carry: null, dir: 1 });
    w.update(0.01, idle);
    expect(w.gulls[0].phase).toBe(phase);
  });
});
