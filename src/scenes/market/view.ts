import { canKeep } from '../../app/aquarium';
import { money, signedMoney } from '../../app/format';
import { VARIETY_MAX, varietyMultiplier } from '../../app/progress';
import { nextGoal, starRating } from '../../app/reward';
import type { Profile } from '../../app/save';
import { SPECIES } from '../../app/species';
import type { MarketOut, SaleLine, SpeciesId } from '../../app/types';
import { goalBar } from '../../ui/goal-bar';

const times = (v: number): string => `×${v.toFixed(1)}`;

function stallCard(line: SaleLine, order: number, profile: Profile, records: ReadonlySet<SpeciesId>): string {
  const { name } = SPECIES[line.sp];
  return `
    <li class="${line.total < 0 ? 'junk' : ''}" data-sp="${line.sp}" data-total="${line.total}" style="--i:${order}">
      <span class="bz-count">×${line.count}</span>
      ${canKeep(profile.aquarium, line.sp) ? `<button class="bz-keep" data-act="keep" data-arg="${line.sp}" aria-label="${name} akvaryuma koy">🐠</button>` : ''}
      <canvas data-icon="${line.sp}" aria-hidden="true"></canvas>
      <span class="bz-name">${name}<small>tanesi ${money(Math.abs(line.price))}</small></span>
      <b>${signedMoney(line.total)}</b>
      ${records.has(line.sp) ? '<span class="bz-record">🏆 REKOR</span>' : ''}
      <span class="bz-stamp">${line.total < 0 ? 'CEZA' : 'SATILDI'}</span>
    </li>`;
}

function varietyTip(sale: MarketOut): string {
  if (sale.varieties === 0) return 'Kova boş kaldı. Bir dahaki sefere!';
  if (sale.multiplier >= VARIETY_MAX) return 'En yüksek çeşit bonusu! Tebrikler.';
  return `Bir çeşit daha getirseydin çarpan ${times(varietyMultiplier(sale.varieties + 1))} olurdu.`;
}

/** Satış ekranının gövdesi: yıldızlar, kazanç, tezgâh ve sıradaki hedef. */
export function saleView(sale: MarketOut, profile: Profile, records: ReadonlySet<SpeciesId>): string {
  const stars = starRating(sale);
  const goal = nextGoal(profile);
  const fill = Math.round(((sale.multiplier - 1) / (VARIETY_MAX - 1)) * 100);
  const cards = sale.lines.map((line, i) => stallCard(line, i, profile, records)).join('');
  return `
    <section class="bz-hero">
      <div class="bz-stars" aria-label="${stars} yıldız">${[1, 2, 3].map((n) => `<i class="${n <= stars ? 'on' : ''}" style="--n:${n}">★</i>`).join('')}</div>
      <strong data-el="earned">${money(sale.earned)}</strong>
      <div class="bz-sums">
        <span>Balıklar <b>${money(sale.base)}</b></span>
        <span class="pos">Bonus <b>+${money(sale.bonus)}</b></span>
        ${sale.penalty > 0 ? `<span class="neg">Çöp <b>−${money(sale.penalty)}</b></span>` : ''}
      </div>
      <div class="bz-variety">
        <span>${sale.varieties} tür</span>
        <div class="meter"><i style="width:${fill}%"></i></div>
        <b>${times(sale.multiplier)}</b>
      </div>
      <p class="bz-tip">${varietyTip(sale)}</p>
    </section>
    ${cards ? `<ul class="bz-stall">${cards}</ul>` : '<p class="bz-empty">Tezgâh boş.</p>'}
    ${goal ? goalBar(goal, profile.money + sale.earned) : ''}`;
}
