import { describe, expect, it } from 'vitest';
import { TYPES } from '../../src/scenes/fishing/data';
import { FishingWorld, SURFACE } from '../../src/scenes/fishing/world';

const idle = { left: false, right: false, up: false, down: false };
const create = (calmGulls = false): FishingWorld =>
  new FishingWorld({ zone: 'kiyi', viewHeight: 900, misinaM: 20, inisHizi: 200, makara: 1, duration: 90, baitLikes: [], random: () => 0.5, calmGulls });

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
