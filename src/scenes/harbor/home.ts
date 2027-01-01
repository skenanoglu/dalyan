import { pendingIncome } from '../../app/aquarium';
import { money } from '../../app/format';
import { nextGoal } from '../../app/reward';
import { goalBar } from '../../ui/goal-bar';
import { BOATS, HARPOONS, HOOKS, LINES, RODS, TANKS } from '../../app/gear';
import { canBuyZone, canDive, effectiveMode } from '../../app/progress';
import { FISH_SECONDS_OPTIONS, type Profile } from '../../app/save';
import { SPECIES } from '../../app/species';
import type { WeatherId, ZoneId } from '../../app/types';
import { NIGHT, WEATHER } from '../../app/weather';
import { ZONES, ZONE_ORDER } from '../../app/zones';

export type Page = 'liman' | 'donanim' | 'dukkan' | 'defter' | 'akvaryum';

export const PAGE_TITLES: Record<Exclude<Page, 'liman'>, string> = {
  donanim: '🧰 Donanım',
  dukkan: '🛒 Dükkân',
  defter: '📖 Defter',
  akvaryum: '🐠 Akvaryum',
};

const DOCK: Page[] = ['donanim', 'dukkan', 'defter', 'akvaryum'];

export function homeView(p: Profile, zone: ZoneId, weatherId: WeatherId): string {
  const mode = effectiveMode(p) === 'zipkin' ? '🤿' : '🎣';
  const time = p.night ? 'Gece' : 'Gündüz';
  const done = p.daily.quests.filter((q) => q.done).length;
  const goal = nextGoal(p);
  const affordable = goal && p.money >= goal.price ? goal.place : null;
  const alerts: Partial<Record<Page, boolean>> = {
    dukkan: affordable === 'dukkan',
    akvaryum: pendingIncome(p.aquarium, Date.now()) > 0,
  };
  return `
    <section class="home">
      <button class="btn primary play-btn" data-act="play">▶ OYNA</button>
      <button class="trip-line ${affordable === 'sefer' ? 'has-dot' : ''}" data-act="panel-open" data-arg="sefer">
        ${mode} ${ZONES[zone].name} · ${time} · ${p.fishSeconds} sn · ${WEATHER[weatherId].icon} <span class="trip-line-go">›</span>
      </button>
      <button class="chip quest-badge" data-act="panel-open" data-arg="gorevler">📋 Görevler ${done}/${p.daily.quests.length} · 🔥 ${p.daily.streak}</button>
      ${goal ? goalBar(goal, p.money) : ''}
    </section>
    <nav class="dock">
      ${DOCK.map((id) => {
        const [icon, label] = PAGE_TITLES[id as keyof typeof PAGE_TITLES].split(' ');
        return `<button class="dock-btn ${alerts[id] ? 'has-dot' : ''}" data-act="page" data-arg="${id}"><span>${icon}</span>${label}</button>`;
      }).join('')}
    </nav>`;
}

export function questsView(p: Profile): string {
  const questLine = (q: Profile['daily']['quests'][number]): string => {
    const label =
      q.kind === 'species' && q.speciesId
        ? `${SPECIES[q.speciesId].name} tut`
        : q.kind === 'totalFish'
          ? 'Balık tut'
          : 'Pazardan kazan';
    const icon = q.kind === 'species' && q.speciesId ? '🎣' : q.kind === 'totalFish' ? '🐟' : '💰';
    const progressStr = q.kind === 'earnMoney' ? `${money(q.progress)}/${money(q.target)}` : `${q.progress}/${q.target}`;
    return `
      <div class="quest ${q.done ? 'done' : ''}">
        <span class="quest-icon">${q.done ? '✅' : icon}</span>
        <span class="quest-body"><b>${label}</b><small>${progressStr}</small></span>
        <span class="quest-reward">+${money(q.reward)}</span>
      </div>`;
  };
  return `
    <div class="daily-card">
      <div class="daily-head">
        <span class="streak">🔥 ${p.daily.streak} gün</span>
      </div>
      ${p.daily.quests.map(questLine).join('')}
    </div>`;
}

export function tripView(p: Profile, zone: ZoneId, weatherId: WeatherId): string {
  const weather = WEATHER[weatherId];
  const z = ZONES[zone];
  const line = LINES[p.line];
  const rod = RODS[p.rod];
  const hook = HOOKS[p.hook];
  const boat = BOATS[p.boat];
  const durations = FISH_SECONDS_OPTIONS.map(
    (s) => `<button class="chip ${s === p.fishSeconds ? 'on' : ''}" data-act="duration" data-arg="${s}">${s} sn</button>`,
  ).join('');
  const mode = effectiveMode(p);
  const tank = TANKS[p.tank];
  const harpoon = HARPOONS[Math.max(1, p.harpoonSel) - 1];
  const reach = Math.min(mode === 'zipkin' ? tank.depth : line.depth, z.depth);
  const badges = (
    mode === 'zipkin'
      ? [
          { icon: harpoon.icon, text: harpoon.name },
          { icon: '🎯', text: `${harpoon.ammo} zıpkın` },
          { icon: tank.icon, text: tank.name },
          { icon: '📏', text: `${reach} m` },
          { icon: boat.icon, text: `kova ${boat.capacity}` },
        ]
      : [
          { icon: rod.icon, text: rod.name },
          { icon: line.icon, text: `${reach} m` },
          { icon: hook.icon, text: hook.name },
          { icon: boat.icon, text: `kova ${boat.capacity}` },
        ]
  )
    .map((b) => `<span class="gear-badge"><span class="emoji">${b.icon}</span>${b.text}</span>`)
    .join('');

  return `
      ${modeRow(p)}
      <div class="row-label">Bölge</div>
      <div class="chips wrap">${zoneChips(p, zone)}</div>
      <div class="row-label">Zaman</div>
      <div class="chips">
        <button class="chip ${p.night ? '' : 'on'}" data-act="night" data-arg="0">☀️ Gündüz</button>
        <button class="chip ${p.night ? 'on' : ''}" data-act="night" data-arg="1">${NIGHT.icon} Gece</button>
      </div>
      <div class="row-label">Süre</div>
      <div class="chips">${durations}</div>
      <p class="forecast ${weather.id}">${weather.icon} Hava: <b>${weather.name}</b>. ${weather.desc}${p.night ? `<br>${NIGHT.icon} ${NIGHT.desc}` : ''}</p>
      <div class="gear-summary">${badges}<button class="link-btn" data-act="goto-gear">Donanımı düzenle</button></div>
      <button class="btn primary" data-act="panel-close">Tamam</button>`;
}

function zoneChips(p: Profile, selected: ZoneId): string {
  return ZONE_ORDER.map((id, i) => {
    const z = ZONES[id];
    if (p.zones[id]) return `<button class="chip ${id === selected ? 'on' : ''}" data-act="zone" data-arg="${id}">${z.name}</button>`;
    const prevOpen = i === 0 || p.zones[ZONE_ORDER[i - 1]];
    if (!prevOpen) return `<span class="chip locked">🔒 ${z.name}</span>`;
    return `<button class="chip buy" data-act="buy-zone" data-arg="${id}" ${canBuyZone(p, id) ? '' : 'disabled'}>🔓 ${z.name} · ${money(z.price)}</button>`;
  }).join('');
}

function modeRow(p: Profile): string {
  const mode = effectiveMode(p);
  return `
      <div class="row-label">Av şekli</div>
      <div class="chips">
        <button class="chip ${mode === 'olta' ? 'on' : ''}" data-act="mode" data-arg="olta">🎣 Olta</button>
        ${
          canDive(p)
            ? `<button class="chip ${mode === 'zipkin' ? 'on' : ''}" data-act="mode" data-arg="zipkin">🤿 Zıpkın</button>`
            : `<span class="chip locked">🔒 Zıpkın · ${p.harpoonLevel > 0 ? 'tüp al' : 'zıpkın + tüp al'}</span>`
        }
      </div>`;
}
