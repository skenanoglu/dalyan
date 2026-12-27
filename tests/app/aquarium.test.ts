import { describe, expect, it } from 'vitest';
import { AQUARIUM_SLOTS, collect, defaultAquarium, keepFish, pendingIncome, sellFish } from '../../src/app/aquarium';
import { parseProfile } from '../../src/app/save';

const HOUR = 3_600_000;
const withKilic = { fish: ['kilic' as const], collectedAt: 10 * HOUR };

describe('aquarium', () => {
  it('geliri saatle biriktirir ve 8 saatte keser', () => {
    expect(pendingIncome(withKilic, 12 * HOUR)).toBe(13);
    expect(pendingIncome(withKilic, 100 * HOUR)).toBe(52);
  });

  it('saat geri alınırsa ödeme yapmaz ve sayacı yeniler', () => {
    expect(collect(withKilic, HOUR)).toEqual({ aquarium: { ...withKilic, collectedAt: HOUR }, payout: 0 });
  });

  it('1₺ birikmeden toplayınca süre kaybolmaz', () => {
    expect(collect(withKilic, 10 * HOUR + 60_000).aquarium).toBe(withKilic);
  });

  it('aynı türü, çöpü ve dolu akvaryumu reddeder', () => {
    expect(keepFish(withKilic, 'kilic', 0)).toBeNull();
    expect(keepFish(defaultAquarium(), 'cizme', 0)).toBeNull();
    const full = { fish: ['hamsi', 'istavrit', 'cipura', 'levrek', 'lufer', 'fener'] as const, collectedAt: 0 };
    expect(full.fish).toHaveLength(AQUARIUM_SLOTS);
    expect(keepFish({ ...full, fish: [...full.fish] }, 'kilic', 0)).toBeNull();
  });

  it('satışta birikeni ve balık fiyatını öder', () => {
    expect(sellFish(withKilic, 'kilic', 12 * HOUR)?.payout).toBe(13 + 65);
  });

  it('bozuk kaydı ayıklar', () => {
    const p = parseProfile(JSON.stringify({ aquarium: { fish: ['hamsi', 'hamsi', 'cizme', 'yok'], collectedAt: 5 } }));
    expect(p.aquarium).toEqual({ fish: ['hamsi'], collectedAt: 5 });
  });
});
