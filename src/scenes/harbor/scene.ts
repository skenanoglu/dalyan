import type { SpeciesId } from '../../app/types';
import { music } from '../../app/music';
import { vibrate } from '../../app/haptics';
import { inviteLink } from '../../app/share';
import { collect, sellFish, type Settlement } from '../../app/aquarium';
import { animateTank, aquariumView } from './aquarium';
import { deferred, onAction, type SceneFactory } from '../../app/scene';
import type { BaitId, BoatId, FishMode, HarborIn, HarborOut, HookId, LineId, RodId, TankId, TripSummary, ZoneId } from '../../app/types';
import type { Profile } from '../../app/save';
import { authErrorMessage, signIn, signInWithGoogle, signOutUser, signUp } from '../../app/cloud';
import { ZONES, ZONE_ORDER } from '../../app/zones';
import { SPECIES, SPECIES_ORDER } from '../../app/species';
import { BAITS, BAIT_ORDER, BOATS, BOAT_ORDER, HARPOONS, HOOKS, HOOK_ORDER, LINES, LINE_ORDER, RODS, ROD_ORDER, TANKS, TANK_ORDER } from '../../app/gear';
import { ACHIEVEMENTS, ACHIEVEMENT_ORDER } from '../../app/achievements';
import { claimShareBonus } from '../../app/referral';
import {
  buyBait,
  buyBoat,
  buyHarpoon,
  buyHook,
  buyHookSlot,
  buyLine,
  buyRod,
  buyTank,
  buyZone,
  canBuyBait,
  canBuyBoat,
  canBuyHarpoon,
  canBuyHook,
  canBuyHookSlot,
  canBuyLine,
  canBuyRod,
  canBuyTank,
  canBuyZone,
  canDive,
  effectiveMode,
  nextHookSlotPrice,
  rodHookCapacity,
  setBaitSlot,
  setHarpoon,
} from '../../app/progress';
import { money } from '../../app/format';
import { skylineView } from './skyline';
import { PAGE_TITLES, homeView, questsView, tripView, type Page } from './home';
import { settingsView, type Setting } from './settings';
import { sheetView } from './sheet';
import { bindSimit } from './simit';
import { dayTime } from '../../app/day-time';
import { bindBaitDrag } from './dnd';

type Panel = 'sefer' | 'gorevler' | 'ayarlar';

const PANEL_TITLES: Record<Panel, string> = {
  sefer: 'Sefer ayarları',
  gorevler: 'Günlük görevler',
  ayarlar: 'Ayarlar',
};

export const harborScene: SceneFactory<HarborIn, HarborOut> = (root, input, app) => {
  const { promise, resolve } = deferred<HarborOut>();
  let page: Page = 'liman';
  let panel: Panel | null = null;
  let shownPanel: Panel | null = null;
  let stopTank = (): void => {};
  let zone: ZoneId = app.profile.lastZone;
  let banner: TripSummary | null = input.lastTrip ?? null;
  let finished = false;
  let authMode: 'signin' | 'signup' = 'signin';
  let authBusy = false;
  let authError: string | null = null;
  let rodInfoOpen = false;
  /** Donanım alt sekmesi; seçili av şekline göre açılır, elle de değiştirilebilir. */
  let gearTab: FishMode = effectiveMode(app.profile);

  const headerView = (p: Profile): string => `
    <header class="harbor-top">
      ${
        page === 'liman'
          ? `<div><h1 class="logo">DALYAN</h1><p class="sub">Karaköy Limanı</p></div>`
          : `<button class="btn back-btn" data-act="page" data-arg="liman">‹ Liman</button>`
      }
      <div class="top-right">
        <div class="money">${money(p.money)}</div>
        <button class="icon-btn" data-act="panel-open" data-arg="ayarlar" aria-label="Ayarlar">⚙️</button>
      </div>
    </header>`;

  const pageView = (p: Profile): string => {
    switch (page) {
      case 'liman':
        return `
          ${skylineView(dayTime(new Date().getHours()))}
          ${banner ? bannerView(banner) : ''}
          ${homeView(p, zone, input.weather)}`;
      case 'donanim':
        return donanimView(p, rodInfoOpen, gearTab);
      case 'dukkan':
        return shopView(p);
      case 'defter':
        return logView(p);
      case 'akvaryum':
        return aquariumView(p.aquarium);
    }
  };

  const panelBody = (p: Profile, open: Panel): string => {
    switch (open) {
      case 'sefer':
        return tripView(p, zone, input.weather);
      case 'gorevler':
        return questsView(p);
      case 'ayarlar':
        return settingsView(p, app.user, { authMode, authBusy, authError });
    }
  };

  const render = (): void => {
    const p = app.profile;
    const scroll = root.scrollTop;
    const panelScroll = root.querySelector('.sheet .modal')?.scrollTop ?? 0;
    const entering = panel !== shownPanel;
    const body = pageView(p);
    root.innerHTML = `
      <div class="harbor">
        ${headerView(p)}
        ${page === 'liman' ? body : `<h2 class="page-title">${PAGE_TITLES[page]}</h2><div class="tab-body">${body}</div>`}
      </div>
      ${panel ? sheetView(PANEL_TITLES[panel], panelBody(p, panel), entering) : ''}`;
    root.scrollTop = scroll;
    const sheet = root.querySelector('.sheet .modal');
    if (sheet && !entering) sheet.scrollTop = panelScroll;
    shownPanel = panel;
    stopTank();
    const tank = root.querySelector<HTMLCanvasElement>('[data-el="tank"]');
    stopTank = tank ? animateTank(tank, p.aquarium) : () => {};
  };

  const commit = (next: Profile | null): boolean => {
    if (!next) return false;
    app.commit(next);
    return true;
  };

  const settle = (result: Settlement | null): void => {
    if (!result) return;
    const p = app.profile;
    app.commit({ ...p, money: p.money + result.payout, aquarium: result.aquarium });
  };

  const submitAuth = async (): Promise<void> => {
    const email = root.querySelector<HTMLInputElement>('#auth-email')?.value.trim() ?? '';
    const password = root.querySelector<HTMLInputElement>('#auth-pass')?.value ?? '';
    if (!email || !password) {
      authError = 'E-posta ve şifre gerekli.';
      render();
      return;
    }
    authBusy = true;
    authError = null;
    render();
    try {
      if (authMode === 'signin') await signIn(email, password);
      else await signUp(email, password);
    } catch (e) {
      authError = authErrorMessage(e);
    }
    authBusy = false;
    render();
  };

  const submitGoogle = async (): Promise<void> => {
    authBusy = true;
    authError = null;
    render();
    try {
      await signInWithGoogle();
    } catch (e) {
      authError = authErrorMessage(e);
    }
    authBusy = false;
    render();
  };

  const submitInvite = async (): Promise<void> => {
    const link = inviteLink(app.profile.referral.code);
    try {
      if (navigator.share) await navigator.share({ title: 'DALYAN', text: 'DALYAN balık tutma oyununa gel, birlikte oynayalım! 🎣', url: link });
      else await navigator.clipboard?.writeText(link);
    } catch {
      return; // paylaşım iptal edildi ya da desteklenmiyor
    }
    if (commit(claimShareBonus(app.profile))) render();
  };

  const offAuth = app.onAuth(() => render());
  const offSimit = bindSimit(root);

  const offDrag = bindBaitDrag(root, (slot, baitId) => {
    if (commit(setBaitSlot(app.profile, slot, baitId))) render();
  });

  const off = onAction(root, (act, arg) => {
    if (finished) return;
    const p = app.profile;
    switch (act) {
      case 'panel-open':
        panel = arg as Panel;
        authError = null;
        break;
      case 'panel-close':
        panel = null;
        break;
      case 'account-mode':
        authMode = arg as 'signin' | 'signup';
        authError = null;
        break;
      case 'account-submit':
        void submitAuth();
        return;
      case 'account-google':
        void submitGoogle();
        return;
      case 'account-signout':
        void signOutUser();
        break;
      case 'invite-share':
        void submitInvite();
        return;
      case 'page':
        page = arg as Page;
        root.scrollTop = 0;
        break;
      case 'goto-gear':
        page = 'donanim';
        panel = null;
        gearTab = effectiveMode(p);
        root.scrollTop = 0;
        break;
      case 'gear-tab':
        gearTab = arg === 'zipkin' ? 'zipkin' : 'olta';
        break;
      case 'zone':
        zone = arg as ZoneId;
        break;
      case 'use-rod':
        if (p.rods[arg as RodId]) commit({ ...p, rod: arg as RodId });
        break;
      case 'use-line':
        if (p.lines[arg as LineId]) commit({ ...p, line: arg as LineId });
        break;
      case 'use-hook':
        if (p.hooks[arg as HookId]) commit({ ...p, hook: arg as HookId });
        break;
      case 'use-boat':
        if (p.boats[arg as BoatId]) commit({ ...p, boat: arg as BoatId });
        break;
      case 'use-harpoon':
        commit(setHarpoon(p, Number(arg)));
        break;
      case 'use-tank':
        if (p.tanks[arg as TankId]) commit({ ...p, tank: arg as TankId });
        break;
      case 'mode':
        if (arg === 'olta' || canDive(p)) {
          commit({ ...p, fishMode: arg as FishMode });
          gearTab = arg as FishMode;
        }
        break;
      case 'buy-harpoon':
        commit(buyHarpoon(p));
        break;
      case 'buy-tank':
        commit(buyTank(p, arg as TankId));
        break;
      case 'night':
        commit({ ...p, night: arg === '1' });
        break;
      case 'duration':
        commit({ ...p, fishSeconds: Number(arg) });
        break;
      case 'rod-info':
        rodInfoOpen = !rodInfoOpen;
        break;
      case 'buy-zone':
        if (commit(buyZone(p, arg as ZoneId))) zone = arg as ZoneId;
        break;
      case 'buy-rod':
        commit(buyRod(p, arg as RodId));
        break;
      case 'buy-line':
        commit(buyLine(p, arg as LineId));
        break;
      case 'buy-hook':
        commit(buyHook(p, arg as HookId));
        break;
      case 'buy-boat':
        commit(buyBoat(p, arg as BoatId));
        break;
      case 'buy-bait':
        commit(buyBait(p, arg as BaitId));
        break;
      case 'buy-hookslot':
        commit(buyHookSlot(p));
        break;
      case 'play':
        finished = true;
        resolve({ zone, night: app.profile.night, mode: effectiveMode(app.profile) });
        return;
      case 'toggle-setting': {
        const key = arg as Setting;
        const settings = { ...p.settings, [key]: !p.settings[key] };
        if (key === 'music') music.setEnabled(settings.music);
        if (key === 'haptics' && settings.haptics) vibrate(120);
        commit({ ...p, settings });
        break;
      }
      case 'aquarium-collect':
        settle(collect(p.aquarium, Date.now()));
        break;
      case 'aquarium-sell':
        settle(sellFish(p.aquarium, arg as SpeciesId, Date.now()));
        break;
      case 'close-banner':
        banner = null;
        break;
      default:
        return;
    }
    render();
  });

  render();
  return {
    done: promise,
    destroy: () => {
      off();
      offAuth();
      offDrag();
      stopTank();
      offSimit();
    },
  };
};

function rodInfoView(p: Profile): string {
  const rows = ROD_ORDER.map((id) => {
    const r = RODS[id];
    const dropX = (r.drop / RODS.kamis.drop).toFixed(1);
    const owned = p.rods[id] ? '' : ` · ${money(r.price)}`;
    return `<li><b>${r.name}</b><small>iniş ×${dropX} · çekiş ×${r.reel} · ${r.hookCapacity} iğne${r.sharkReady ? ' · köpekbalığına hazır' : ''}${owned}</small></li>`;
  }).join('');
  return `<ul class="rod-info">${rows}</ul>`;
}

/** Av şekli seçici (Olta / Zıpkın); Oyna ve Donanım sekmelerinde ortak. */
function bannerView(t: TripSummary): string {
  const fresh = t.newSpecies.length > 0 ? ` · Yeni tür: ${t.newSpecies.map((id) => SPECIES[id].name).join(', ')}` : '';
  const questNote = t.questReward > 0 ? ` · 📋 +${money(t.questReward)} görev ödülü` : '';
  const badges = t.newAchievements
    .map((id) => ACHIEVEMENTS[id])
    .map((a) => `<span class="gear-badge"><span class="emoji">${a.icon}</span>${a.name}</span>`)
    .join('');
  return `
    <div class="banner">
      <div>
        <b>🎣 +${money(t.earned)}</b>
        <small>${ZONES[t.zone].name} · ${t.fish} balık${fresh}${questNote}</small>
        ${badges ? `<div class="gear-summary banner-achievements"><small class="ach-label">🏆 Yeni başarım</small>${badges}</div>` : ''}
      </div>
      <button class="icon-btn" data-act="close-banner" aria-label="Kapat">✕</button>
    </div>`;
}

function donanimView(p: Profile, rodInfoOpen: boolean, gearTab: FishMode): string {
  const rod = RODS[p.rod];
  const cap = rodHookCapacity(p);
  const rods = ROD_ORDER.filter((id) => p.rods[id])
    .map((id) => gearSelectCard(RODS[id].icon, RODS[id].name, `${RODS[id].hookCapacity} iğne`, id === p.rod, 'use-rod', id))
    .join('');
  const lines = LINE_ORDER.filter((id) => p.lines[id])
    .map((id) => gearSelectCard(LINES[id].icon, LINES[id].name, `${LINES[id].depth} m`, id === p.line, 'use-line', id))
    .join('');
  const hookTiers = HOOK_ORDER.filter((id) => p.hooks[id])
    .map((id) => gearSelectCard(HOOKS[id].icon, HOOKS[id].name, `≤ ${money(HOOKS[id].maxPrice)}`, id === p.hook, 'use-hook', id))
    .join('');
  const boats = BOAT_ORDER.filter((id) => p.boats[id])
    .map((id) => gearSelectCard(BOATS[id].icon, BOATS[id].name, `kova ${BOATS[id].capacity}`, id === p.boat, 'use-boat', id))
    .join('');
  const harpoons = HARPOONS.filter((h) => h.level <= p.harpoonLevel)
    .map((h) => gearSelectCard(h.icon, h.name, `${h.ammo} zıpkın`, h.level === p.harpoonSel, 'use-harpoon', String(h.level)))
    .join('');
  const tanks = TANK_ORDER.filter((id) => p.tanks[id])
    .map((id) => gearSelectCard(TANKS[id].icon, TANKS[id].name, `${TANKS[id].depth} m`, id === p.tank, 'use-tank', id))
    .join('');
  const slots = p.baitSlots
    .map((id, i) => {
      const rodLocked = i >= cap;
      return `
      <div class="hook-slot ${rodLocked ? 'locked rod-locked' : ''}" ${rodLocked ? '' : `data-slot="${i}"`}>
        <span class="hook-slot-icon">${rodLocked ? '🚫' : '🪝'}</span>
        <span class="hook-slot-bait">${BAITS[id].icon} ${BAITS[id].name}</span>
        ${rodLocked ? '<small>Daha güçlü olta gerek</small>' : ''}
      </div>`;
    })
    .join('');
  const nextPrice = nextHookSlotPrice(p);
  let addSlot = '';
  if (nextPrice !== null) {
    addSlot = `<button class="hook-slot locked" data-act="buy-hookslot" ${canBuyHookSlot(p) ? '' : 'disabled'}>
        <span class="hook-slot-icon">🔒</span>
        <span class="hook-slot-bait">+ İğne · ${money(nextPrice)}</span>
      </button>`;
  } else if (rod.hookCapacity < 3) {
    addSlot = `<div class="hook-slot locked rod-locked">
        <span class="hook-slot-icon">🔒</span>
        <span class="hook-slot-bait">Daha güçlü olta gerek</span>
      </div>`;
  }
  const tray = BAIT_ORDER.filter((id) => p.baits[id])
    .map((id) => `<div class="bait-chip" data-drag-bait="${id}">${BAITS[id].icon} ${BAITS[id].name}</div>`)
    .join('');
  const subtabs = `
    <nav class="tabs">
      <button class="tab ${gearTab === 'olta' ? 'on' : ''}" data-act="gear-tab" data-arg="olta">🎣 Olta</button>
      <button class="tab ${gearTab === 'zipkin' ? 'on' : ''}" data-act="gear-tab" data-arg="zipkin">🤿 Zıpkın</button>
    </nav>`;
  const boatBlock = `
    <div class="row-label">Tekne</div>
    <div class="gear-grid">${boats}</div>`;

  if (gearTab === 'zipkin') {
    return `
    ${subtabs}
    <div class="row-label">Zıpkın</div>
    ${harpoons ? `<div class="gear-grid">${harpoons}</div>` : '<p class="rig-note">Dükkândan zıpkın al.</p>'}
    <div class="row-label">Dalış tüpü</div>
    ${tanks ? `<div class="gear-grid">${tanks}</div>` : '<p class="rig-note">Dükkândan tüp al; sonra limanda sefer ayarlarından zıpkını seç.</p>'}
    ${boatBlock}`;
  }
  return `
    ${subtabs}
    <div class="row-label row-label-info">
      Olta
      <button class="icon-btn tiny" data-act="rod-info" aria-label="Olta özellikleri">ℹ️</button>
    </div>
    ${rodInfoOpen ? rodInfoView(p) : ''}
    <div class="gear-grid">${rods}</div>
    <div class="row-label">Misina</div>
    <div class="gear-grid">${lines}</div>
    <div class="row-label">İğne</div>
    <div class="gear-grid">${hookTiers}</div>
    ${boatBlock}
    <p class="rig-note">Bir yemi sürükleyip bir iğneye bırak; her iğne kendi yemiyle balık çeker. ${rod.name}: en fazla ${cap} iğne taşır.</p>
    <div class="rig-hooks">${slots}${addSlot}</div>
    <div class="row-label">Yemlerin</div>
    <div class="rig-tray">${tray}</div>`;
}

function gearSelectCard(icon: string, name: string, stat: string, selected: boolean, act: string, arg: string): string {
  return `
    <button class="gear-card ${selected ? 'owned' : ''}" data-act="${act}" data-arg="${arg}">
      <span class="gear-card-icon">${icon}</span>
      <span class="gear-card-body"><b>${name}</b><span class="stat">${stat}</span></span>
    </button>`;
}

function shopCard(icon: string, name: string, stat: string, action: string, owned: boolean): string {
  return `
    <div class="gear-card shop-card ${owned ? 'owned' : 'buy'}">
      <span class="gear-card-icon">${icon}</span>
      <span class="gear-card-body"><b>${name}</b><span class="desc">${stat}</span></span>
      <span class="gear-card-action">${action}</span>
    </div>`;
}

function shopView(p: Profile): string {
  const rods = ROD_ORDER.map((id) => {
    const r = RODS[id];
    const owned = Boolean(p.rods[id]);
    const action = owned
      ? `<span class="maxed">${p.rod === id ? 'Elinde' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-rod" data-arg="${id}" ${canBuyRod(p, id) ? '' : 'disabled'}>${money(r.price)}</button>`;
    return shopCard(r.icon, r.name, `iniş ×${(r.drop / RODS.kamis.drop).toFixed(1)} · çekiş ×${r.reel} · ${r.hookCapacity} iğne`, action, owned);
  }).join('');

  const lines = LINE_ORDER.map((id) => {
    const l = LINES[id];
    const owned = Boolean(p.lines[id]);
    const action = owned
      ? `<span class="maxed">${p.line === id ? 'Takılı' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-line" data-arg="${id}" ${canBuyLine(p, id) ? '' : 'disabled'}>${money(l.price)}</button>`;
    return shopCard(l.icon, l.name, `${l.depth} m · dayanıklılık ${l.durability}/4${l.sharkReady ? ' · köpekbalığına dayanır' : ''}`, action, owned);
  }).join('');

  const hooks = HOOK_ORDER.map((id) => {
    const h = HOOKS[id];
    const owned = Boolean(p.hooks[id]);
    const action = owned
      ? `<span class="maxed">${p.hook === id ? 'Takılı' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-hook" data-arg="${id}" ${canBuyHook(p, id) ? '' : 'disabled'}>${money(h.price)}</button>`;
    return shopCard(h.icon, h.name, h.desc, action, owned);
  }).join('');

  const baits = BAIT_ORDER.map((id) => {
    const b = BAITS[id];
    const owned = Boolean(p.baits[id]);
    const action = owned
      ? `<span class="maxed">${p.baitSlots.includes(id) ? 'Takılı' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-bait" data-arg="${id}" ${canBuyBait(p, id) ? '' : 'disabled'}>${money(b.price)}</button>`;
    return shopCard(b.icon, b.name, b.desc, action, owned);
  }).join('');

  const boats = BOAT_ORDER.map((id) => {
    const bt = BOATS[id];
    const owned = Boolean(p.boats[id]);
    const action = owned
      ? `<span class="maxed">${p.boat === id ? 'Elinde' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-boat" data-arg="${id}" ${canBuyBoat(p, id) ? '' : 'disabled'}>${money(bt.price)}</button>`;
    return shopCard(bt.icon, bt.name, `kova ${bt.capacity} balık`, action, owned);
  }).join('');

  const harpoons = HARPOONS.map((h) => {
    const owned = h.level <= p.harpoonLevel;
    const action = owned
      ? `<span class="maxed">${h.level === p.harpoonSel ? 'Elinde' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-harpoon" ${h.level === p.harpoonLevel + 1 && canBuyHarpoon(p) ? '' : 'disabled'}>${money(h.price)}</button>`;
    return shopCard(h.icon, h.name, `${h.ammo} zıpkın · ${h.desc}`, action, owned);
  }).join('');

  const tanks = TANK_ORDER.map((id) => {
    const t = TANKS[id];
    const owned = Boolean(p.tanks[id]);
    const action = owned
      ? `<span class="maxed">${p.tank === id ? 'Takılı' : 'Sende'}</span>`
      : `<button class="btn buy" data-act="buy-tank" data-arg="${id}" ${canBuyTank(p, id) ? '' : 'disabled'}>${money(t.price)}</button>`;
    return shopCard(t.icon, t.name, `${t.depth} m · hız ${t.speed}${t.sharkReady ? ' · köpekbalığı zıpkınlanır' : ''}`, action, owned);
  }).join('');

  const zones = ZONE_ORDER.slice(1)
    .map((id) => {
      const z = ZONES[id];
      const owned = Boolean(p.zones[id]);
      const action = owned
        ? '<span class="maxed">Açık</span>'
        : `<button class="btn buy" data-act="buy-zone" data-arg="${id}" ${canBuyZone(p, id) ? '' : 'disabled'}>${money(z.price)}</button>`;
      return shopCard('🗺️', z.name, `${z.depth} m · fiyat ×${z.priceMultiplier}`, action, owned);
    })
    .join('');

  return `
    <h4><span class="h4-icon">🎣</span>Oltalar</h4><div class="gear-grid">${rods}</div>
    <h4><span class="h4-icon">🧵</span>Misinalar</h4><div class="gear-grid">${lines}</div>
    <h4><span class="h4-icon">🪝</span>İğneler</h4><div class="gear-grid">${hooks}</div>
    <h4><span class="h4-icon">🪱</span>Yemler</h4><div class="gear-grid">${baits}</div>
    <h4><span class="h4-icon">🚤</span>Tekneler</h4><div class="gear-grid">${boats}</div>
    <h4><span class="h4-icon">🏹</span>Zıpkınlar</h4><div class="gear-grid">${harpoons}</div>
    <h4><span class="h4-icon">🤿</span>Dalış tüpleri</h4><div class="gear-grid">${tanks}</div>
    <h4><span class="h4-icon">🗺️</span>Bölgeler</h4><div class="gear-grid">${zones}</div>`;
}

function logView(p: Profile): string {
  const fish = SPECIES_ORDER.filter((id) => !SPECIES[id].junk);
  const found = fish.filter((id) => p.logbook[id]).length;
  const items = fish
    .map((id) => {
      const s = SPECIES[id];
      const entry = p.logbook[id];
      return entry
        ? `<li><i style="--c:${s.color}"></i><span>${s.name}<small>${money(s.price)}${p.records[id] ? ` · rekor ${p.records[id]} cm` : ''}</small></span><b>${entry.count}</b></li>`
        : `<li class="unknown"><i></i><span>???</span><b>—</b></li>`;
    })
    .join('');
  const unlockedCount = ACHIEVEMENT_ORDER.filter((id) => p.achievements[id]).length;
  const badges = ACHIEVEMENT_ORDER.map((id) => {
    const a = ACHIEVEMENTS[id];
    const unlocked = Boolean(p.achievements[id]);
    return `
      <div class="badge ${unlocked ? 'unlocked' : 'locked'}">
        <span class="badge-icon">${unlocked ? a.icon : '🔒'}</span>
        <b>${a.name}</b>
        <small>${a.desc}</small>
      </div>`;
  }).join('');
  return `
    <h4><span class="h4-icon">🏆</span>Başarımlar<small class="h4-count">${unlockedCount}/${ACHIEVEMENT_ORDER.length}</small></h4>
    <div class="badge-grid">${badges}</div>
    <h4><span class="h4-icon">📖</span>Defter<small class="h4-count">${found}/${fish.length}</small></h4>
    <p class="log-head">${p.stats.trips} av · ${p.stats.totalFish} balık</p>
    <ul class="logbook">${items}</ul>`;
}
