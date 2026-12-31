import { describe, expect, it } from 'vitest';
import { steer } from '../../src/scenes/fishing/steer';

const idle = { left: false, right: false, up: false, down: false };

describe('steer', () => {
  it('parmağa doğru yönlendirir', () => {
    expect(steer(idle, { x: 300, y: 400 }, { x: 100, y: 100 })).toMatchObject({ left: false, right: true, up: false, down: true });
  });

  it('hedefe yakınken durur, basılı düğmeyi korur', () => {
    expect(steer({ ...idle, up: true }, { x: 105, y: 104 }, { x: 100, y: 100 })).toMatchObject({ left: false, right: false, up: true, down: false });
  });
});
