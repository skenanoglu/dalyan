import { describe, expect, it } from 'vitest';
import { bestCatch } from '../../src/app/best-catch';

describe('bestCatch', () => {
  it('en pahalı türü seçer', () => {
    expect(bestCatch({ hamsi: 18, levrek: 80, istavrit: 20 })).toEqual({ sp: 'levrek', cm: 80 });
  });

  it('ölçülen balık yoksa null döner', () => {
    expect(bestCatch({})).toBeNull();
  });
});
