import type { SpeciesId } from './types';
import type { SizeRecords } from './size';
import { SPECIES } from './species';

export interface BestCatch {
  sp: SpeciesId;
  cm: number;
}

/** Övünmeye değer av: boyu ölçülenler içinde en pahalı tür. */
export function bestCatch(sizes: SizeRecords): BestCatch | null {
  const entries = Object.entries(sizes) as [SpeciesId, number][];
  if (entries.length === 0) return null;
  const [sp, cm] = entries.reduce((best, next) => (SPECIES[next[0]].price > SPECIES[best[0]].price ? next : best));
  return { sp, cm };
}
