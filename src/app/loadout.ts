import { BOATS, BOAT_ORDER, HARPOONS, HOOKS, HOOK_ORDER, LINES, LINE_ORDER, RODS, ROD_ORDER, TANKS, TANK_ORDER } from './gear';
import {
  buyBoat,
  buyHarpoon,
  buyHook,
  buyLine,
  buyRod,
  buyTank,
  canBuyBoat,
  canBuyHarpoon,
  canBuyHook,
  canBuyLine,
  canBuyRod,
  canBuyTank,
  setHarpoon,
} from './progress';
import { money } from './format';
import type { Profile } from './save';
import type { BoatId, HookId, LineId, RodId, TankId } from './types';

export type SlotId = 'rod' | 'line' | 'hook' | 'boat' | 'harpoon' | 'tank';

export interface Stat {
  label: string;
  value: number;
  format: (value: number) => string;
}

export interface GearItem {
  key: string;
  icon: string;
  name: string;
  price: number;
  stats: Stat[];
  desc?: string;
  sharkReady?: boolean;
}

export interface Slot {
  label: string;
  items: GearItem[];
  owns: (p: Profile, key: string) => boolean;
  equippedKey: (p: Profile) => string;
  equip: (p: Profile, key: string) => Profile | null;
  canBuy: (p: Profile, key: string) => boolean;
  buy: (p: Profile, key: string) => Profile | null;
}

const stat = (label: string, value: number, format: (v: number) => string = String): Stat => ({ label, value, format });
const times = (v: number): string => `×${Number(v.toFixed(2))}`;
const metres = (v: number): string => `${v} m`;
const outOf = (max: number) => (v: number): string => `${v}/${max}`;

type RecordField = 'rod' | 'line' | 'hook' | 'boat' | 'tank';

interface Shop<K> {
  canBuy: (p: Profile, id: K) => boolean;
  buy: (p: Profile, id: K) => Profile | null;
}

function recordSlot<K extends string, T extends { id: K; icon: string; name: string; price: number; desc: string; sharkReady?: boolean }>(
  label: string,
  field: RecordField,
  order: K[],
  table: Record<K, T>,
  stats: (item: T) => Stat[],
  shop: Shop<K>,
): Slot {
  const ownedMap = (p: Profile): Record<string, boolean> => p[`${field}s`];
  const owns = (p: Profile, key: string): boolean => Boolean(ownedMap(p)[key]);
  return {
    label,
    items: order.map((id) => {
      const item = table[id];
      return { key: id, icon: item.icon, name: item.name, price: item.price, desc: item.desc, sharkReady: item.sharkReady, stats: stats(item) };
    }),
    owns,
    equippedKey: (p) => p[field],
    equip: (p, key) => (owns(p, key) ? { ...p, [field]: key } : null),
    canBuy: (p, key) => shop.canBuy(p, key as K),
    buy: (p, key) => shop.buy(p, key as K),
  };
}

export const SLOTS: Record<SlotId, Slot> = {
  rod: recordSlot('Olta', 'rod', ROD_ORDER, RODS, (r) => [
    stat('İniş', r.drop / RODS.kamis.drop, times),
    stat('Çekiş', r.reel, times),
    stat('İğne', r.hookCapacity),
  ], { canBuy: canBuyRod, buy: buyRod } satisfies Shop<RodId>),
  line: recordSlot('Misina', 'line', LINE_ORDER, LINES, (l) => [
    stat('Derinlik', l.depth, metres),
    stat('Dayanıklılık', l.durability, outOf(4)),
  ], { canBuy: canBuyLine, buy: buyLine } satisfies Shop<LineId>),
  hook: recordSlot('İğne tipi', 'hook', HOOK_ORDER, HOOKS, (h) => [stat('Isıran balık değeri', h.maxPrice, money)], { canBuy: canBuyHook, buy: buyHook } satisfies Shop<HookId>),
  boat: recordSlot('Tekne', 'boat', BOAT_ORDER, BOATS, (b) => [stat('Kova', b.capacity)], { canBuy: canBuyBoat, buy: buyBoat } satisfies Shop<BoatId>),
  harpoon: {
    label: 'Zıpkın',
    items: HARPOONS.map((h) => ({ key: String(h.level), icon: h.icon, name: h.name, price: h.price, desc: h.desc, stats: [stat('Atış', h.ammo)] })),
    owns: (p, key) => Number(key) <= p.harpoonLevel,
    equippedKey: (p) => String(p.harpoonSel),
    equip: (p, key) => setHarpoon(p, Number(key)),
    canBuy: (p, key) => Number(key) === p.harpoonLevel + 1 && canBuyHarpoon(p),
    buy: (p, key) => (Number(key) === p.harpoonLevel + 1 ? buyHarpoon(p) : null),
  },
  tank: recordSlot('Dalış tüpü', 'tank', TANK_ORDER, TANKS, (t) => [
    stat('Derinlik', t.depth, metres),
    stat('Hız', t.speed),
    stat('Dayanıklılık', t.durability, outOf(3)),
  ], { canBuy: canBuyTank, buy: buyTank } satisfies Shop<TankId>),
};

export const equippedItem = (p: Profile, slot: Slot): GearItem | null => {
  const key = slot.equippedKey(p);
  return (slot.owns(p, key) && slot.items.find((i) => i.key === key)) || null;
};
