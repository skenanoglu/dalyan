import type { BaitId, BoatId, FishMode, HookId, LineId, RodId, SpeciesId, TankId, ZoneId } from './types';
import { ZONE_ORDER, isZoneId } from './zones';
import { SPECIES_ORDER, isSpeciesId } from './species';
import { BAIT_ORDER, BOAT_ORDER, HOOK_ORDER, LINE_ORDER, MAX_HARPOON_LEVEL, MAX_HOOK_SLOTS, ROD_ORDER, TANK_ORDER, isBaitId, isBoatId, isHookId, isLineId, isRodId, isTankId } from './gear';
import { ACHIEVEMENT_ORDER, type AchievementId } from './achievements';
import { defaultDaily, type DailyQuestState, type DailyState } from './quests';
import { canKeep, defaultAquarium, type AquariumState } from './aquarium';
import type { SizeRecords } from './size';
import { defaultReferral, isReferralCode, type ReferralState } from './referral';

export const SAVE_KEY = 'dalyan.profil';
export const SAVE_VERSION = 5;

/** Balık tutma sahnesinde seçilebilecek av süreleri (sn). */
export const FISH_SECONDS_OPTIONS = [15, 30, 45, 60, 90] as const;
const DEFAULT_FISH_SECONDS = 90;

export interface Settings {
  sound: boolean;
  music: boolean;
  haptics: boolean;
  /** Oltayı düğmeler yerine parmakla sürükleyerek yönet. */
  drag: boolean;
}

export interface LogEntry {
  count: number;
}

export interface Profile {
  v: number;
  money: number;
  zones: Record<ZoneId, boolean>;
  /** Sahip olunan olta, misina, iğne, yem ve tekneler; seçili olanlar. */
  rods: Record<RodId, boolean>;
  rod: RodId;
  lines: Record<LineId, boolean>;
  line: LineId;
  hooks: Record<HookId, boolean>;
  hook: HookId;
  baits: Record<BaitId, boolean>;
  /** Sahip olunan iğne sayısı (1-3), oyuncunun takmayı seçtiği sayı ve her iğneye takılı yem. */
  hookCount: number;
  hookSel: number;
  baitSlots: BaitId[];
  boats: Record<BoatId, boolean>;
  boat: BoatId;
  /** Zıpkın alındı mı; sahip olunan dalış tüpleri ve seçili tüp. */
  /** Zıpkın seviyesi (0 = zıpkın yok); seviye arttıkça dalış başına zıpkın sayısı artar. */
  harpoonLevel: number;
  /** Elde kullanılan zıpkın seviyesi (1..harpoonLevel); donanımdan değiştirilir. 0 = zıpkın yok. */
  harpoonSel: number;
  tanks: Record<TankId, boolean>;
  tank: TankId;
  /** Av şekli: olta ya da zıpkın (zıpkın için zıpkın + seçili tüp gerekir). */
  fishMode: FishMode;
  /** Son seçilen av süresi (sn). */
  fishSeconds: number;
  lastZone: ZoneId;
  /** Olta için son seçilen zaman: gece mi. */
  night: boolean;
  logbook: Partial<Record<SpeciesId, LogEntry>>;
  settings: Settings;
  stats: { trips: number; totalMoney: number; totalFish: number };
  achievements: Partial<Record<AchievementId, { unlockedAt: number }>>;
  daily: DailyState;
  referral: ReferralState;
  aquarium: AquariumState;
  /** Türlerin tutulan en büyük boyu (cm). */
  records: SizeRecords;
}

const flags = <K extends string>(all: K[], on: K[]): Record<K, boolean> =>
  Object.fromEntries(all.map((k) => [k, on.includes(k)])) as Record<K, boolean>;

export function defaultProfile(): Profile {
  return {
    v: SAVE_VERSION,
    money: 0,
    zones: flags(ZONE_ORDER, ['kiyi']),
    rods: flags(ROD_ORDER, ['kamis']),
    rod: 'kamis',
    lines: flags(LINE_ORDER, ['ince']),
    line: 'ince',
    hooks: flags(HOOK_ORDER, ['adi']),
    hook: 'adi',
    baits: flags(BAIT_ORDER, ['ekmek']),
    hookCount: 1,
    hookSel: MAX_HOOK_SLOTS,
    baitSlots: ['ekmek'],
    boats: flags(BOAT_ORDER, ['sandal']),
    boat: 'sandal',
    harpoonLevel: 0,
    harpoonSel: 0,
    tanks: flags(TANK_ORDER, []),
    tank: 'mini',
    fishMode: 'olta',
    fishSeconds: DEFAULT_FISH_SECONDS,
    lastZone: 'kiyi',
    night: false,
    logbook: {},
    settings: { sound: true, music: true, haptics: true, drag: false },
    stats: { trips: 0, totalMoney: 0, totalFish: 0 },
    achievements: {},
    daily: defaultDaily(),
    referral: defaultReferral(),
    aquarium: defaultAquarium(),
    records: {},
  };
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const int = (v: unknown, min = 0, max = Number.MAX_SAFE_INTEGER): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, Math.floor(v))) : null;

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

/**
 * Kayıttan profil üretir; bozuk, eksik ya da geçersiz alanlar varsayılana döner.
 * Eski sürümlerden kalan alanlar (ör. pazar bulmacası yükseltmeleri) sessizce atılır.
 */
export function parseProfile(raw: string | null): Profile {
  const p = defaultProfile();
  if (!raw) return p;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return p;
  }
  if (!isObj(data)) return p;

  p.money = int(data.money) ?? 0;
  if (isObj(data.zones)) {
    for (const z of ZONE_ORDER) p.zones[z] = bool(data.zones[z], p.zones[z]);
  }
  p.zones.kiyi = true;
  if (isObj(data.rods)) for (const r of ROD_ORDER) p.rods[r] = bool(data.rods[r], p.rods[r]);
  p.rods.kamis = true;
  if (isRodId(data.rod) && p.rods[data.rod]) p.rod = data.rod;
  if (isObj(data.lines)) for (const l of LINE_ORDER) p.lines[l] = bool(data.lines[l], p.lines[l]);
  p.lines.ince = true;
  if (isLineId(data.line) && p.lines[data.line]) p.line = data.line;
  if (isObj(data.hooks)) for (const h of HOOK_ORDER) p.hooks[h] = bool(data.hooks[h], p.hooks[h]);
  p.hooks.adi = true;
  if (isHookId(data.hook) && p.hooks[data.hook]) p.hook = data.hook;
  if (isObj(data.baits)) for (const b of BAIT_ORDER) p.baits[b] = bool(data.baits[b], p.baits[b]);
  p.baits.ekmek = true;
  p.hookCount = Math.min(MAX_HOOK_SLOTS, Math.max(1, int(data.hookCount) ?? 1));
  p.hookSel = int(data.hookSel, 1, MAX_HOOK_SLOTS) ?? MAX_HOOK_SLOTS;
  p.baitSlots = Array.from({ length: p.hookCount }, (_, i) => {
    const v = Array.isArray(data.baitSlots) ? data.baitSlots[i] : null;
    return isBaitId(v) && p.baits[v] ? v : 'ekmek';
  });
  if (isObj(data.boats)) for (const bt of BOAT_ORDER) p.boats[bt] = bool(data.boats[bt], p.boats[bt]);
  p.boats.sandal = true;
  if (isBoatId(data.boat) && p.boats[data.boat]) p.boat = data.boat;
  // Eski kayıtlardaki tek kademeli zıpkın (harpoon: true) seviye 1 sayılır.
  p.harpoonLevel = Math.min(MAX_HARPOON_LEVEL, int(data.harpoonLevel) ?? (data.harpoon === true ? 1 : 0));
  // Seçili zıpkın sahip olunan seviyelerden biri olmalı; yoksa en iyisi takılır.
  const sel = int(data.harpoonSel);
  p.harpoonSel = p.harpoonLevel === 0 ? 0 : sel !== null && sel >= 1 && sel <= p.harpoonLevel ? sel : p.harpoonLevel;
  if (isObj(data.tanks)) for (const t of TANK_ORDER) p.tanks[t] = bool(data.tanks[t], false);
  if (isTankId(data.tank) && p.tanks[data.tank]) p.tank = data.tank;
  else p.tank = TANK_ORDER.find((t) => p.tanks[t]) ?? 'mini';
  // Zıpkın modu yalnızca zıpkın ve seçili tüp varsa geçerlidir.
  p.fishMode = data.fishMode === 'zipkin' && p.harpoonLevel > 0 && p.tanks[p.tank] ? 'zipkin' : 'olta';
  p.fishSeconds = (FISH_SECONDS_OPTIONS as readonly number[]).includes(data.fishSeconds as number)
    ? (data.fishSeconds as number)
    : DEFAULT_FISH_SECONDS;
  if (typeof data.lastZone === 'string' && isZoneId(data.lastZone) && p.zones[data.lastZone]) {
    p.lastZone = data.lastZone;
  }
  p.night = bool(data.night, false);
  if (isObj(data.logbook)) {
    for (const id of SPECIES_ORDER) {
      const entry = data.logbook[id];
      const count = isObj(entry) ? int(entry.count) : null;
      if (count) p.logbook[id] = { count };
    }
  }
  if (isObj(data.settings)) {
    p.settings.sound = bool(data.settings.sound, p.settings.sound);
    p.settings.music = bool(data.settings.music, p.settings.music);
    p.settings.haptics = bool(data.settings.haptics, p.settings.haptics);
    p.settings.drag = bool(data.settings.drag, p.settings.drag);
  }
  if (isObj(data.stats)) {
    p.stats.trips = int(data.stats.trips) ?? 0;
    p.stats.totalMoney = int(data.stats.totalMoney) ?? 0;
    p.stats.totalFish = int(data.stats.totalFish) ?? 0;
  }
  if (isObj(data.achievements)) {
    for (const id of ACHIEVEMENT_ORDER) {
      const entry = data.achievements[id];
      const unlockedAt = isObj(entry) ? int(entry.unlockedAt) : null;
      if (unlockedAt) p.achievements[id] = { unlockedAt };
    }
  }
  if (isObj(data.daily) && typeof data.daily.date === 'string' && Array.isArray(data.daily.quests)) {
    const quests = (data.daily.quests as unknown[])
      .filter(isObj)
      .map((q): DailyQuestState | null => {
        if (q.kind !== 'species' && q.kind !== 'totalFish' && q.kind !== 'earnMoney') return null;
        const target = int(q.target);
        const reward = int(q.reward);
        const progress = int(q.progress);
        if (target === null || reward === null || progress === null) return null;
        const speciesId = typeof q.speciesId === 'string' && isSpeciesId(q.speciesId) ? (q.speciesId as SpeciesId) : undefined;
        if (q.kind === 'species' && !speciesId) return null;
        return { kind: q.kind, speciesId, target, reward, progress: Math.min(progress, target), done: Boolean(q.done) };
      })
      .filter((q): q is DailyQuestState => q !== null);
    p.daily = {
      date: data.daily.date,
      quests,
      streak: int(data.daily.streak) ?? 0,
      lastDate: typeof data.daily.lastDate === 'string' ? data.daily.lastDate : null,
    };
  }
  if (isObj(data.records)) {
    for (const id of SPECIES_ORDER) {
      const cm = int(data.records[id]);
      if (cm) p.records[id] = cm;
    }
  }
  if (isObj(data.aquarium)) {
    for (const sp of Array.isArray(data.aquarium.fish) ? data.aquarium.fish : []) {
      if (typeof sp === 'string' && isSpeciesId(sp) && canKeep(p.aquarium, sp)) p.aquarium.fish.push(sp);
    }
    p.aquarium.collectedAt = int(data.aquarium.collectedAt) ?? 0;
  }
  if (isObj(data.referral)) {
    if (isReferralCode(data.referral.code)) p.referral.code = data.referral.code;
    p.referral.sharedBonusClaimed = bool(data.referral.sharedBonusClaimed, false);
    p.referral.referredBy = isReferralCode(data.referral.referredBy) ? data.referral.referredBy : null;
  }
  return p;
}

export function loadProfile(): Profile {
  try {
    return parseProfile(localStorage.getItem(SAVE_KEY));
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(p));
  } catch {
    /* gizli sekme ya da dolu depo: sessizce geç */
  }
}

export function resetProfile(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    /* yok say */
  }
}
