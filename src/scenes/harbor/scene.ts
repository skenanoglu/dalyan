import type { SpeciesId } from '../../app/types';
import { music } from '../../app/music';
import { vibrate } from '../../app/haptics';
import { inviteLink } from '../../app/share';
import { collect, sellFish, type Settlement } from '../../app/aquarium';
import { animateTank, aquariumView } from './aquarium';
import { deferred, onAction, type SceneFactory } from '../../app/scene';
import type { BaitId, FishMode, HarborIn, HarborOut, TripSummary, ZoneId } from '../../app/types';
import type { Profile } from '../../app/save';
import { authErrorMessage, signIn, signInWithGoogle, signOutUser, signUp } from '../../app/cloud';
import { ZONES } from '../../app/zones';
import { SPECIES, SPECIES_ORDER } from '../../app/species';
import { SLOTS, type SlotId } from '../../app/loadout';
import { gearPageView, slotPickerView } from './gear-page';
import { shopPageView, shopTabOf, type ShopTab } from './shop-page';
import { ACHIEVEMENTS, ACHIEVEMENT_ORDER } from '../../app/achievements';
import { claimShareBonus } from '../../app/referral';
import {
  buyBait,
  buyHookSlot,
  buyZone,
  canDive,
  effectiveMode,
  hooksInUse,
  setBaitSlot,
  setHookCount,
} from '../../app/progress';
import { money } from '../../app/format';
import { skylineView } from './skyline';
import { PAGE_TITLES, homeView, questsView, tripView, type Page } from './home';
import { settingsView, type Setting } from './settings';
import { sheetView } from './sheet';
import { bindSimit } from './simit';
import { dayTime } from '../../app/day-time';
import { bindBaitDrag } from './dnd';

type Panel = 'sefer' | 'gorevler' | 'ayarlar' | 'parca';

const PANEL_TITLES: Record<Exclude<Panel, 'parca'>, string> = {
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
  let pickerSlot: SlotId = 'rod';
  let activeHook = 0;
  let shopTab: ShopTab = 'olta';
  /** Dalışa hazır olmayan oyuncu da zıpkın donanımına bakabilsin diye av şeklinden ayrı tutulur. */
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
        return gearPageView(p, gearTab, activeHook);
      case 'dukkan':
        return shopPageView(p, shopTab);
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
      case 'parca':
        return slotPickerView(p, pickerSlot);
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
      ${panel ? sheetView(panel === 'parca' ? SLOTS[pickerSlot].label : PANEL_TITLES[panel], panelBody(p, panel), entering) : ''}`;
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
    activeHook = slot;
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
        if (panel === 'parca') shopTab = shopTabOf(pickerSlot);
        page = arg as Page;
        panel = null;
        gearTab = effectiveMode(p);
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
        if (gearTab === 'olta' || canDive(p)) commit({ ...p, fishMode: gearTab });
        break;
      case 'slot-open':
        pickerSlot = arg as SlotId;
        panel = 'parca';
        break;
      case 'equip':
      case 'buy': {
        const [slotId, key] = arg.split(':') as [SlotId, string];
        commit(SLOTS[slotId][act](p, key));
        panel = null;
        break;
      }
      case 'shop-tab':
        shopTab = arg as ShopTab;
        break;
      case 'hook-pick':
        activeHook = Number(arg);
        break;
      case 'hook-count':
        commit(setHookCount(p, Number(arg)));
        break;
      case 'bait':
        commit(setBaitSlot(p, Math.min(activeHook, hooksInUse(p) - 1), arg as BaitId));
        break;
      case 'zone':
        zone = arg as ZoneId;
        break;
      case 'mode':
        if (arg === 'olta' || canDive(p)) {
          commit({ ...p, fishMode: arg as FishMode });
          gearTab = arg as FishMode;
        }
        break;
      case 'night':
        commit({ ...p, night: arg === '1' });
        break;
      case 'duration':
        commit({ ...p, fishSeconds: Number(arg) });
        break;
      case 'buy-zone':
        if (commit(buyZone(p, arg as ZoneId))) zone = arg as ZoneId;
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
