import './shop-page.css';
import { BAITS, BAIT_ORDER } from '../../app/gear';
import { SLOTS, equippedItem, type SlotId } from '../../app/loadout';
import { statPills } from '../../ui/stat-pills';
import { activeBaitSlots, canBuyBait, canBuyZone } from '../../app/progress';
import { money } from '../../app/format';
import { ZONES, ZONE_ORDER } from '../../app/zones';
import type { Profile } from '../../app/save';

export type ShopTab = 'olta' | 'zipkin' | 'tekne' | 'bolge';

const TABS: Record<ShopTab, { label: string; slots: SlotId[] }> = {
  olta: { label: '🎣 Olta', slots: ['rod', 'line', 'hook'] },
  zipkin: { label: '🤿 Zıpkın', slots: ['harpoon', 'tank'] },
  tekne: { label: '🚤 Tekne', slots: ['boat'] },
  bolge: { label: '🗺️ Bölge', slots: [] },
};

const TAB_ORDER = Object.keys(TABS) as ShopTab[];

export const shopTabOf = (slot: SlotId): ShopTab => TAB_ORDER.find((tab) => TABS[tab].slots.includes(slot)) ?? 'olta';

export function shopPageView(p: Profile, active: ShopTab): string {
  const tabs = TAB_ORDER.map(
    (tab) =>
      `<button class="tab ${tab === active ? 'on' : ''} ${hasAffordable(p, tab) ? 'has-dot' : ''}" data-act="shop-tab" data-arg="${tab}" aria-pressed="${tab === active}">${TABS[tab].label}</button>`,
  ).join('');
  const sections = TABS[active].slots.map((id) => slotSection(p, id)).join('');
  return `
    <nav class="tabs">${tabs}</nav>
    ${sections}
    ${active === 'olta' ? baitSection(p) : ''}
    ${active === 'bolge' ? zoneSection(p) : ''}`;
}

function hasAffordable(p: Profile, tab: ShopTab): boolean {
  if (tab === 'bolge') return ZONE_ORDER.some((id) => canBuyZone(p, id));
  const gear = TABS[tab].slots.some((id) => SLOTS[id].items.some((item) => SLOTS[id].canBuy(p, item.key)));
  return gear || (tab === 'olta' && BAIT_ORDER.some((id) => canBuyBait(p, id)));
}

interface Rung {
  icon: string;
  name: string;
  price: number;
  owned: boolean;
  canBuy: boolean;
  buy: [act: string, arg: string];
  /** Sahip olunan basamağın düğmesi ya da durumu. */
  ownedAction: string;
  equipped?: boolean;
  details: string;
}

const equippedMark = '<span class="maxed">✓ Takılı</span>';

/** Basamaklar sırayla alınır: sahip olunanlar, sıradaki, ardından kilitliler. */
function ladder(title: string, balance: number, rungs: Rung[]): string {
  const next = rungs.findIndex((r) => !r.owned);
  const owned = rungs.filter((r) => r.owned).length;
  return `
    <section class="ladder">
      <header><h3>${title}</h3><small>${owned}/${rungs.length} sende</small></header>
      <ol>${rungs.map((r, i) => rungView(r, balance, i === next)).join('')}</ol>
    </section>`;
}

function rungView(r: Rung, balance: number, isNext: boolean): string {
  const state = r.owned ? (r.equipped ? 'owned equipped' : 'owned') : isNext ? 'next' : 'locked';
  const [act, arg] = r.buy;
  const action = r.owned
    ? r.ownedAction
    : isNext
      ? `<button class="btn buy" data-act="${act}" data-arg="${arg}" ${r.canBuy ? '' : 'disabled'}>${money(r.price)}</button>`
      : `<span class="rung-price">🔒 ${money(r.price)}</span>`;
  const saving =
    isNext && balance < r.price
      ? `<span class="meter"><i style="width:${Math.round((balance / r.price) * 100)}%"></i></span><small>${money(r.price - balance)} daha biriktir</small>`
      : '';
  return `
    <li class="rung ${state}">
      <span class="rung-node">${r.icon}</span>
      <div class="rung-body"><b>${r.name}</b>${r.details}${saving}</div>
      <div class="rung-action">${action}</div>
    </li>`;
}

const note = (text: string): string => `<small>${text}</small>`;

function slotSection(p: Profile, id: SlotId): string {
  const slot = SLOTS[id];
  const equipped = equippedItem(p, slot)?.key;
  return ladder(
    slot.label,
    p.money,
    slot.items.map((item) => {
      const arg = `${id}:${item.key}`;
      const isEquipped = item.key === equipped;
      return {
        icon: item.icon,
        name: item.name,
        price: item.price,
        owned: slot.owns(p, item.key),
        equipped: isEquipped,
        canBuy: slot.canBuy(p, item.key),
        buy: ['buy', arg],
        ownedAction: isEquipped ? equippedMark : `<button class="btn" data-act="equip" data-arg="${arg}">Kullan</button>`,
        details: `${statPills(item)}${item.desc ? note(item.desc) : ''}`,
      };
    }),
  );
}

function baitSection(p: Profile): string {
  const active = activeBaitSlots(p);
  return ladder(
    'Yem',
    p.money,
    BAIT_ORDER.map((id) => {
      const bait = BAITS[id];
      const equipped = active.includes(id);
      return {
        icon: bait.icon,
        name: bait.name,
        price: bait.price,
        owned: p.baits[id],
        equipped,
        canBuy: canBuyBait(p, id),
        buy: ['buy-bait', id],
        ownedAction: equipped ? equippedMark : '<button class="btn" data-act="page" data-arg="donanim">Tak</button>',
        details: note(bait.desc),
      };
    }),
  );
}

function zoneSection(p: Profile): string {
  return ladder(
    'Bölgeler',
    p.money,
    ZONE_ORDER.slice(1).map((id) => {
      const zone = ZONES[id];
      return {
        icon: '🗺️',
        name: zone.name,
        price: zone.price,
        owned: p.zones[id],
        canBuy: canBuyZone(p, id),
        buy: ['buy-zone', id],
        ownedAction: '<span class="maxed">✓ Açık</span>',
        details: note(`${zone.depth} m derinlik, satış fiyatı ×${zone.priceMultiplier}`),
      };
    }),
  );
}
