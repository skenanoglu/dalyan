import { describe, expect, it } from 'vitest';
import { dayTime } from '../../src/app/day-time';

describe('dayTime', () => {
  it('saat sınırlarını doğru böler', () => {
    expect([4, 5, 11, 17, 21].map(dayTime)).toEqual(['gece', 'sabah', 'gunduz', 'aksam', 'gece']);
  });
});
