import './gear-page.css';
import { BAITS, BAIT_ORDER, LINES, LINE_ORDER, RODS, TANKS, TANK_ORDER } from '../../app/gear';
import { SLOTS, equippedItem, type GearItem, type SlotId } from '../../app/loadout';
import { canBuyHookSlot, canDive, hooksInUse, nextHookSlotPrice, rodHookCapacity } from '../../app/progress';
import { money } from '../../app/format';
import { SPECIES } from '../../app/species';
import type { Profile } from '../../app/save';
import type { FishMode } from '../../app/types';
import { statPills } from '../../ui/stat-pills';

export function gearPageView(p: Profile, mode: FishMode, activeHook: number): string {
  return `
    ${modeTabs(mode)}
    ${mode === 'zipkin' && !canDive(p) ? '<p class="gear-hint warn">🔒 Dalmak için bir zıpkın ve bir dalış tüpü al. O zamana kadar oltayla avlanırsın.</p>' : ''}
    <div class="rig">
      <div class="rig-surface">${BOAT_ART}${tagView(p, 'boat')}</div>
      <div class="rig-water">${mode === 'olta' ? fishingRig(p, activeHook) : divingRig(p)}</div>
    </div>
    ${mode === 'olta' ? baitView(p, activeHook) : ''}`;
}

const BOAT_ART = `
<svg class="rig-boat" viewBox="0 0 72 40" aria-hidden="true">
  <rect x="33" y="2" width="2" height="18" fill="#d9c9a3"/>
  <path d="M35 3 L50 12 H35Z" fill="#ffc857"/>
  <rect x="20" y="16" width="26" height="12" rx="2" fill="#f1e6c8"/>
  <path d="M2 26 H70 L60 40 H10Z" fill="#e8553a"/>
</svg>`;

/** Çizimdeki derinlik, en uzun misina/en iyi tüpe göre ölçeklenir. */
const depthRatio = (metres: number, max: number): number => Math.round((metres / max) * 100) / 100;

function depthView(metres: number, max: number): string {
  if (!metres) return '';
  return `<div class="rig-depth" style="--depth:${depthRatio(metres, max)}"><span>${metres} m</span></div>`;
}

function fishingRig(p: Profile, activeHook: number): string {
  return `
    ${tagView(p, 'rod')}
    ${tagView(p, 'line')}
    ${depthView(LINES[p.line].depth, LINES[LINE_ORDER[LINE_ORDER.length - 1]].depth)}
    ${tagView(p, 'hook')}
    ${hooksView(p, activeHook)}`;
}

function divingRig(p: Profile): string {
  const depth = p.tanks[p.tank] ? TANKS[p.tank].depth : 0;
  return `
    ${tagView(p, 'harpoon')}
    ${tagView(p, 'tank')}
    ${depthView(depth, TANKS[TANK_ORDER[TANK_ORDER.length - 1]].depth)}`;
}

function modeTabs(mode: FishMode): string {
  const tab = (id: FishMode, label: string): string =>
    `<button class="tab ${mode === id ? 'on' : ''}" data-act="gear-tab" data-arg="${id}" aria-pressed="${mode === id}">${label}</button>`;
  return `<nav class="tabs">${tab('olta', '🎣 Olta')}${tab('zipkin', '🤿 Zıpkın')}</nav>`;
}

function tagView(p: Profile, id: SlotId): string {
  const slot = SLOTS[id];
  const item = equippedItem(p, slot);
  const owned = slot.items.filter((i) => slot.owns(p, i.key)).length;
  const action = !item ? 'Al' : owned > 1 ? 'Değiştir' : 'İncele';
  return `
    <button class="tag ${item ? '' : 'missing'}" data-act="slot-open" data-arg="${id}">
      <span class="tag-icon">${item?.icon ?? '➕'}</span>
      <span class="tag-body">
        <small>${slot.label}</small>
        <b>${item?.name ?? 'Henüz yok'}</b>
      </span>
      <span class="tag-action">${action}</span>
    </button>`;
}

export function slotPickerView(p: Profile, id: SlotId): string {
  const slot = SLOTS[id];
  const current = equippedItem(p, slot);
  const owned = slot.items.filter((i) => slot.owns(p, i.key));
  const next = slot.items.find((i) => !slot.owns(p, i.key));
  return `
    <div class="slot-list">${owned.map((item) => optionCard(id, item, current)).join('')}</div>
    ${
      next
        ? `<div class="row-label">Sıradaki</div>
           <button class="slot-row next-item" data-act="page" data-arg="dukkan">
             <span class="gear-card-icon">${next.icon}</span>
             <span class="gear-card-body"><b>${next.name}</b><small>${money(next.price)}</small></span>
             <span class="slot-row-count">Dükkân<i>›</i></span>
           </button>`
        : ''
    }`;
}

function optionCard(slotId: SlotId, item: GearItem, current: GearItem | null): string {
  const selected = item.key === current?.key;
  return `
    <button class="slot-row option ${selected ? 'selected' : ''}" data-act="equip" data-arg="${slotId}:${item.key}" aria-pressed="${selected}">
      <span class="gear-card-icon">${item.icon}</span>
      <span class="gear-card-body"><b>${item.name}</b>${statPills(item, current)}</span>
      <span class="slot-row-count">${selected ? '✓ Takılı' : 'Kullan'}</span>
    </button>`;
}

function hooksView(p: Profile, activeHook: number): string {
  const inUse = hooksInUse(p);
  const active = Math.min(activeHook, inUse - 1);
  const price = nextHookSlotPrice(p);
  const hooks = p.baitSlots
    .slice(0, inUse)
    .map(
      (id, i) => `
      <button class="hook-slot ${i === active ? 'selected' : ''}" data-act="hook-pick" data-arg="${i}" data-slot="${i}" aria-pressed="${i === active}" aria-label="${i + 1}. iğne, ${BAITS[id].name}">
        <span class="hook-slot-icon">${BAITS[id].icon}</span>
        <span class="hook-slot-bait">${BAITS[id].name}</span>
      </button>`,
    )
    .join('');
  const add =
    price === null
      ? ''
      : `<button class="hook-slot add" data-act="buy-hookslot" ${canBuyHookSlot(p) ? '' : 'disabled'}>
          <span class="hook-slot-icon">➕</span><span class="hook-slot-bait">${money(price)}</span>
        </button>`;
  return `<div class="rig-hooks">${hooks}${add}</div>`;
}

function baitView(p: Profile, activeHook: number): string {
  const inUse = hooksInUse(p);
  const active = Math.min(activeHook, inUse - 1);
  const usable = Math.min(p.hookCount, rodHookCapacity(p));
  const bait = BAITS[p.baitSlots[active]];
  const counts = Array.from({ length: usable }, (_, i) => i + 1)
    .map((n) => `<button class="chip ${n === inUse ? 'on' : ''}" data-act="hook-count" data-arg="${n}" aria-pressed="${n === inUse}">${n} iğne</button>`)
    .join('');
  const tray = BAIT_ORDER.filter((id) => p.baits[id])
    .map(
      (id) =>
        `<button class="bait-chip ${id === bait.id ? 'selected' : ''}" data-act="bait" data-arg="${id}" data-drag-bait="${id}">${BAITS[id].icon} ${BAITS[id].name}</button>`,
    )
    .join('');
  const capacityNote =
    nextHookSlotPrice(p) === null && rodHookCapacity(p) < 3
      ? `<p class="gear-hint">${RODS[p.rod].name} en fazla ${rodHookCapacity(p)} iğne taşır. Fazlası için daha güçlü olta tak.</p>`
      : '';

  return `
    <section class="bait-box">
      <h3>Yem kutusu</h3>
      <p class="gear-hint">${active + 1}. iğneye takmak için bir yeme dokun.</p>
      <div class="rig-tray">${tray}</div>
      <p class="gear-hint">${bait.icon} <b>${bait.name}</b> sever: ${bait.likes.map((id) => SPECIES[id].name).join(', ')}</p>
      ${usable > 1 ? `<div class="chips">${counts}</div>` : ''}
      ${capacityNote}
    </section>`;
}
