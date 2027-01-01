import { describe, expect, it } from 'vitest';
import { SLOTS, equippedItem } from '../../src/app/loadout';
import { activeBaitSlots, buyHookSlot, buyRod, setHookCount } from '../../src/app/progress';
import { defaultProfile, parseProfile } from '../../src/app/save';

const rich = () => ({ ...defaultProfile(), money: 1_000_000 });

describe('loadout', () => {
  it('yükseltmeden sonra eski parçaya dönülebilir', () => {
    const upgraded = buyRod(rich(), 'bambu')!;
    const back = SLOTS.rod.equip(upgraded, 'kamis')!;
    expect(back.rod).toBe('kamis');
    expect(back.rods.bambu).toBe(true);
    expect(parseProfile(JSON.stringify(back)).rod).toBe('kamis');
  });

  it('dükkân sırayı atlatmaz', () => {
    expect(SLOTS.rod.buy(rich(), 'karbon')).toBeNull();
    expect(SLOTS.harpoon.buy(rich(), '2')).toBeNull();
    expect(SLOTS.harpoon.buy(rich(), '1')!.harpoonLevel).toBe(1);
  });

  it('sahip olunmayan parça takılamaz', () => {
    expect(SLOTS.rod.equip(defaultProfile(), 'derin')).toBeNull();
    expect(SLOTS.harpoon.equip(defaultProfile(), '1')).toBeNull();
  });

  it('alınmamış tüp takılı sayılmaz', () => {
    expect(equippedItem(defaultProfile(), SLOTS.tank)).toBeNull();
  });

  it('iğne ekledikten sonra daha az iğneyle oynanabilir', () => {
    const two = buyHookSlot({ ...rich(), rods: { ...rich().rods, karbon: true }, rod: 'karbon' })!;
    expect(activeBaitSlots(two)).toHaveLength(2);
    const one = setHookCount(two, 1)!;
    expect(activeBaitSlots(one)).toHaveLength(1);
    expect(parseProfile(JSON.stringify(one)).hookSel).toBe(1);
  });

  it('eski kayıtta tüm iğneler takılı gelir', () => {
    expect(parseProfile(JSON.stringify({ hookCount: 3, rods: { derin: true }, rod: 'derin' })).hookSel).toBe(3);
  });
});
