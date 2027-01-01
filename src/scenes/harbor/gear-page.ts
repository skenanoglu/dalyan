import './gear-page.css';
import { BAITS, BAIT_ORDER, BOATS, LINES, RODS, TANKS, harpoonAmmo } from '../../app/gear';
import { SLOTS, equippedItem, type GearItem, type SlotId } from '../../app/loadout';
import { canBuyHookSlot, canDive, hooksInUse, nextHookSlotPrice, rodHookCapacity } from '../../app/progress';
import { money } from '../../app/format';
import { SPECIES } from '../../app/species';
import type { Profile } from '../../app/save';
import type { FishMode } from '../../app/types';

const MODE_SLOTS: Record<FishMode, SlotId[]> = {
  olta: ['rod', 'line', 'hook', 'boat'],
  zipkin: ['harpoon', 'tank', 'boat'],
};

export function gearPageView(p: Profile, mode: FishMode, activeHook: number): string {
  return `
    ${modeTabs(mode)}
    ${mode === 'zipkin' && !canDive(p) ? '<p class="gear-hint warn">🔒 Dalmak için bir zıpkın ve bir dalış tüpü al. O zamana kadar oltayla avlanırsın.</p>' : ''}
    ${summaryView(p, mode)}
    <div class="row-label">Parçalar · değiştirmek için dokun</div>
    <div class="slot-list">${MODE_SLOTS[mode].map((id) => slotRow(p, id)).join('')}</div>
    ${mode === 'olta' ? baitView(p, activeHook) : ''}`;
}

function modeTabs(mode: FishMode): string {
  const tab = (id: FishMode, label: string): string =>
    `<button class="tab ${mode === id ? 'on' : ''}" data-act="gear-tab" data-arg="${id}" aria-pressed="${mode === id}">${label}</button>`;
  return `<nav class="tabs">${tab('olta', '🎣 Olta')}${tab('zipkin', '🤿 Zıpkın')}</nav>`;
}

function summaryView(p: Profile, mode: FishMode): string {
  const bucket: [string, string] = [String(BOATS[p.boat].capacity), 'Kova'];
  const tank = p.tanks[p.tank] ? TANKS[p.tank] : null;
  const stats: [string, string][] =
    mode === 'olta'
      ? [
          [`${LINES[p.line].depth} m`, 'Derinlik'],
          [`×${RODS[p.rod].reel}`, 'Çekiş'],
          [String(hooksInUse(p)), 'İğne'],
          bucket,
        ]
      : [
          [tank ? `${tank.depth} m` : '—', 'Derinlik'],
          [tank ? String(tank.speed) : '—', 'Hız'],
          [String(harpoonAmmo(p.harpoonSel)), 'Atış'],
          bucket,
        ];
  return `<dl class="loadout-summary">${stats.map(([value, label]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>`;
}

function slotRow(p: Profile, id: SlotId): string {
  const slot = SLOTS[id];
  const item = equippedItem(p, slot);
  const owned = slot.items.filter((i) => slot.owns(p, i.key)).length;
  return `
    <button class="slot-row ${item ? '' : 'empty-slot'}" data-act="slot-open" data-arg="${id}">
      <span class="gear-card-icon">${item?.icon ?? '➕'}</span>
      <span class="gear-card-body">
        <small>${slot.label}</small>
        <b>${item?.name ?? 'Henüz yok'}</b>
        ${item ? `<small>${item.stats.map((s) => `${s.label} ${s.format(s.value)}`).join(' · ')}</small>` : ''}
      </span>
      <span class="slot-row-count">${owned}/${slot.items.length}<i>›</i></span>
    </button>`;
}

export function slotPickerView(p: Profile, id: SlotId): string {
  const slot = SLOTS[id];
  const current = equippedItem(p, slot);
  const owned = slot.items.filter((i) => slot.owns(p, i.key));
  const next = slot.items.find((i) => !slot.owns(p, i.key));
  return `
    <div class="slot-list">${owned.map((item) => optionCard(item, current)).join('')}</div>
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

function optionCard(item: GearItem, current: GearItem | null): string {
  const selected = item.key === current?.key;
  const stats = item.stats
    .map((s, i) => {
      const diff = s.value - (current?.stats[i].value ?? s.value);
      const trend = diff > 0 ? '<em class="up">▲</em>' : diff < 0 ? '<em class="down">▼</em>' : '';
      return `<span class="stat-pill">${s.label} <b>${s.format(s.value)}</b>${trend}</span>`;
    })
    .join('');
  return `
    <button class="slot-row option ${selected ? 'selected' : ''}" data-act="equip" data-arg="${item.key}" aria-pressed="${selected}">
      <span class="gear-card-icon">${item.icon}</span>
      <span class="gear-card-body">
        <b>${item.name}</b>
        <span class="stat-pills">${stats}${item.sharkReady ? '<span class="stat-pill">🦈 Hazır</span>' : ''}</span>
      </span>
      <span class="slot-row-count">${selected ? '✓ Takılı' : 'Kullan'}</span>
    </button>`;
}

function baitView(p: Profile, activeHook: number): string {
  const inUse = hooksInUse(p);
  const active = Math.min(activeHook, inUse - 1);
  const usable = Math.min(p.hookCount, rodHookCapacity(p));
  const bait = BAITS[p.baitSlots[active]];
  const price = nextHookSlotPrice(p);

  const counts = Array.from({ length: usable }, (_, i) => i + 1)
    .map((n) => `<button class="chip ${n === inUse ? 'on' : ''}" data-act="hook-count" data-arg="${n}">${n} iğne</button>`)
    .join('');
  const hooks = p.baitSlots
    .slice(0, inUse)
    .map(
      (id, i) => `
      <button class="hook-slot ${i === active ? 'selected' : ''}" data-act="hook-pick" data-arg="${i}" data-slot="${i}" aria-pressed="${i === active}">
        <span class="hook-slot-icon">${BAITS[id].icon}</span>
        <span class="hook-slot-bait">${i + 1}. iğne</span>
      </button>`,
    )
    .join('');
  const tray = BAIT_ORDER.filter((id) => p.baits[id])
    .map(
      (id) =>
        `<button class="bait-chip ${id === bait.id ? 'selected' : ''}" data-act="bait" data-arg="${id}" data-drag-bait="${id}">${BAITS[id].icon} ${BAITS[id].name}</button>`,
    )
    .join('');
  const capacityNote =
    price === null && rodHookCapacity(p) < 3
      ? `<p class="gear-hint">${RODS[p.rod].name} en fazla ${rodHookCapacity(p)} iğne taşır. Fazlası için daha güçlü olta tak.</p>`
      : '';

  return `
    <div class="row-label">Yemler · iğneyi seç, yeme dokun</div>
    <div class="bait-panel">
      ${usable > 1 ? `<div class="chips">${counts}</div>` : ''}
      <div class="rig-hooks">
        ${hooks}
        ${
          price === null
            ? ''
            : `<button class="hook-slot add" data-act="buy-hookslot" ${canBuyHookSlot(p) ? '' : 'disabled'}>
                <span class="hook-slot-icon">➕</span><span class="hook-slot-bait">${money(price)}</span>
              </button>`
        }
      </div>
      <div class="rig-tray">${tray}</div>
      <p class="gear-hint">${bait.icon} <b>${bait.name}</b> sever: ${bait.likes.map((id) => SPECIES[id].name).join(', ')}</p>
      ${capacityNote}
    </div>`;
}
