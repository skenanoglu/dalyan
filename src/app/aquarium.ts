import type { SpeciesId } from './types';
import { SPECIES } from './species';

export const AQUARIUM_SLOTS = 6;
/** Balığın satış fiyatının saatte getirdiği oran. */
const HOURLY_RATE = 0.1;
export const AQUARIUM_MAX_HOURS = 8;
const HOUR_MS = 3_600_000;

export interface AquariumState {
  fish: SpeciesId[];
  /** Gelirin en son toplandığı an (ms). */
  collectedAt: number;
}

export interface Settlement {
  aquarium: AquariumState;
  payout: number;
}

export const defaultAquarium = (): AquariumState => ({ fish: [], collectedAt: 0 });

export const canKeep = (a: AquariumState, sp: SpeciesId): boolean =>
  !SPECIES[sp].junk && a.fish.length < AQUARIUM_SLOTS && !a.fish.includes(sp);

export const hourlyIncome = (a: AquariumState): number =>
  a.fish.reduce((sum, sp) => sum + SPECIES[sp].price * HOURLY_RATE, 0);

export function pendingIncome(a: AquariumState, now: number): number {
  const hours = Math.min(AQUARIUM_MAX_HOURS, Math.max(0, (now - a.collectedAt) / HOUR_MS));
  return Math.floor(hourlyIncome(a) * hours);
}

export function collect(a: AquariumState, now: number): Settlement {
  const payout = pendingIncome(a, now);
  // Henüz 1₺ birikmediyse süre korunur; saat geri alınmışsa sayaç şimdiden başlar.
  const keepClock = payout === 0 && now >= a.collectedAt;
  return { aquarium: keepClock ? a : { ...a, collectedAt: now }, payout };
}

/** Yeni balık geçmiş saatlere gelir yazmasın diye önce birikeni öder. */
export function keepFish(a: AquariumState, sp: SpeciesId, now: number): Settlement | null {
  if (!canKeep(a, sp)) return null;
  const { payout } = collect(a, now);
  return { aquarium: { fish: [...a.fish, sp], collectedAt: now }, payout };
}

/** Birikeni öder, balığı akvaryumdan çıkarıp satış fiyatını ekler. */
export function sellFish(a: AquariumState, sp: SpeciesId, now: number): Settlement | null {
  if (!a.fish.includes(sp)) return null;
  const { payout } = collect(a, now);
  return { aquarium: { fish: a.fish.filter((f) => f !== sp), collectedAt: now }, payout: payout + SPECIES[sp].price };
}
