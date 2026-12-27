import { describe, expect, it } from 'vitest';
import { tutorialHint } from '../../src/scenes/fishing/tutorial';

const state = { hookInWater: false, fishOnHook: false, caught: 0 };

describe('tutorialHint', () => {
  it('adımları sırayla gösterir', () => {
    expect(tutorialHint(state)).toMatch(/^1\/3/);
    expect(tutorialHint({ ...state, hookInWater: true })).toMatch(/^2\/3/);
    expect(tutorialHint({ ...state, hookInWater: true, fishOnHook: true })).toMatch(/^3\/3/);
  });

  it('ilk avdan sonra susar', () => {
    expect(tutorialHint({ ...state, caught: 1 })).toBeNull();
  });
});
