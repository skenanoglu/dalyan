import { describe, expect, it } from 'vitest';
import { mergeRecords, rollSize } from '../../src/app/size';
import { parseProfile } from '../../src/app/save';

describe('size', () => {
  it('boyu tür aralığında üretir, çöpe boy vermez', () => {
    expect(rollSize('hamsi', () => 0)).toBe(8);
    expect(rollSize('hamsi', () => 1)).toBe(18);
    expect(rollSize('cizme', () => 1)).toBeNull();
  });

  it('her türün en büyüğünü saklar', () => {
    expect(mergeRecords({ hamsi: 12, lufer: 40 }, { hamsi: 10, lufer: 55, levrek: 30 })).toEqual({ hamsi: 12, lufer: 55, levrek: 30 });
  });

  it('bozuk rekorları ayıklar', () => {
    expect(parseProfile(JSON.stringify({ records: { hamsi: 14, lufer: 'x', yok: 3 } })).records).toEqual({ hamsi: 14 });
  });
});
