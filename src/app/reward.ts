import { BOATS, BOAT_ORDER, HOOKS, HOOK_ORDER, LINES, LINE_ORDER, RODS, ROD_ORDER } from './gear';
import type { Profile } from './save';
import type { MarketOut } from './types';
import { ZONES, ZONE_ORDER } from './zones';

export interface Goal {
  icon: string;
  name: string;
  price: number;
}

/** Satışın yıldızı: çeşit arttıkça yükselir. */
export function starRating(sale: MarketOut): 0 | 1 | 2 | 3 {
  if (sale.earned <= 0) return 0;
  if (sale.varieties >= 5) return 3;
  return sale.varieties >= 3 ? 2 : 1;
}

const nextIn = <K extends string>(order: readonly K[], owned: Partial<Record<K, unknown>>): K | undefined => order.find((id) => !owned[id]);

/** Her kategorinin sıradaki parçaları içinde en ucuzu. */
export function nextGoal(p: Profile): Goal | null {
  const rod = nextIn(ROD_ORDER, p.rods);
  const line = nextIn(LINE_ORDER, p.lines);
  const hook = nextIn(HOOK_ORDER, p.hooks);
  const boat = nextIn(BOAT_ORDER, p.boats);
  const zone = nextIn(ZONE_ORDER, p.zones);
  const goals: Goal[] = [
    ...(rod ? [RODS[rod]] : []),
    ...(line ? [LINES[line]] : []),
    ...(hook ? [HOOKS[hook]] : []),
    ...(boat ? [BOATS[boat]] : []),
    ...(zone ? [{ ...ZONES[zone], icon: '🗺️' }] : []),
  ];
  return goals.sort((a, b) => a.price - b.price)[0] ?? null;
}
