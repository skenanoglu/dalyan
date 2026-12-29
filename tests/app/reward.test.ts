import { describe, expect, it } from 'vitest';
import { nextGoal, starRating } from '../../src/app/reward';
import { sellCatch } from '../../src/app/progress';
import { defaultProfile } from '../../src/app/save';

describe('pazar ödülü', () => {
  it('yıldız çeşitle artar', () => {
    expect(starRating(sellCatch({}, 'kiyi'))).toBe(0);
    expect(starRating(sellCatch({ hamsi: 9 }, 'kiyi'))).toBe(1);
    expect(starRating(sellCatch({ hamsi: 1, istavrit: 1, levrek: 1 }, 'kiyi'))).toBe(2);
    expect(starRating(sellCatch({ hamsi: 1, istavrit: 1, levrek: 1, lufer: 1, cipura: 1 }, 'kiyi'))).toBe(3);
  });

  it('sıradaki hedef en ucuz eksik parçadır', () => {
    expect(nextGoal(defaultProfile())?.price).toBeGreaterThan(0);
  });
});
