import type { SpeciesId } from './types';

export type SizeRecords = Partial<Record<SpeciesId, number>>;

/** Türlerin boy aralığı (cm); çöplerin boyu tutulmaz. */
const SIZE_CM: Partial<Record<SpeciesId, [number, number]>> = {
  hamsi: [8, 18],
  istavrit: [12, 30],
  cipura: [18, 55],
  palyaco: [6, 15],
  levrek: [25, 80],
  altin: [10, 30],
  lufer: [22, 75],
  mezgit: [18, 45],
  palamut: [30, 70],
  kalkan: [30, 90],
  kilic: [90, 300],
  fener: [30, 120],
  kopekbaligi: [120, 400],
  kalamar: [15, 60],
  ahtapot: [25, 120],
};

/** Küçükler sık, iriler seyrek çıksın diye rastgele sayının karesi alınır. */
export function rollSize(sp: SpeciesId, random: () => number): number | null {
  const range = SIZE_CM[sp];
  if (!range) return null;
  const [min, max] = range;
  return Math.round(min + (max - min) * random() ** 2);
}

export function mergeRecords(a: SizeRecords, b: SizeRecords): SizeRecords {
  const merged = { ...a };
  for (const [sp, cm] of Object.entries(b) as [SpeciesId, number][]) {
    merged[sp] = Math.max(cm, merged[sp] ?? 0);
  }
  return merged;
}
