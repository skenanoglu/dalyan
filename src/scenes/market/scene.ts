import './market.css';
import { deferred, onAction, type SceneFactory } from '../../app/scene';
import type { Catch, MarketIn, MarketOut, SaleLine, SpeciesId } from '../../app/types';
import { SPECIES } from '../../app/species';
import { ZONES } from '../../app/zones';
import { VARIETY_MAX, sellCatch, varietyMultiplier } from '../../app/progress';
import { canKeep, keepFish } from '../../app/aquarium';
import { money, signedMoney } from '../../app/format';
import { bestCatch } from '../../app/best-catch';
import { claimShareBonus } from '../../app/referral';
import { inviteLink, shareImage } from '../../app/share';
import { renderCatchCard } from '../../ui/catch-card';
import { paintSpeciesIcon } from '../../ui/species-icon';

const times = (v: number): string => `×${v.toFixed(1)}`;

/** Kedinin gelme olasılığı ve hedefe varma süresi. */
const CAT_CHANCE = 0.7;
const CAT_WALK_MS = 2600;

/** Kedinin hedefi: en değerli balık satırı. */
export function catTarget(sale: MarketOut): SpeciesId | null {
  const fish = sale.lines.filter((l) => l.total > 0);
  if (fish.length === 0) return null;
  return fish.reduce((a, b) => (b.price > a.price ? b : a)).sp;
}

/** Kedi bir balık çalınca kalan kova. */
export function afterTheft(c: Catch, sp: SpeciesId): Catch {
  const next = { ...c };
  const n = (next[sp] ?? 0) - 1;
  if (n > 0) next[sp] = n;
  else delete next[sp];
  return next;
}

/** Karaköy Balık Pazarı: kova türlerine göre satılır, çeşit arttıkça kazanç çarpanı büyür. Kedi fırsat kollar. */
export const marketScene: SceneFactory<MarketIn, MarketOut> = (root, input, app) => {
  const { promise, resolve } = deferred<MarketOut>();
  const where = `Olta · ${ZONES[input.zone].name}`;
  let caught: Catch = { ...input.catch };
  let sale = sellCatch(caught, input.zone);
  const timers: number[] = [];
  const best = bestCatch(input.sizes ?? {});
  let raf = 0;
  let catState: 'none' | 'walking' | 'gone' = 'none';

  const stallCard = (line: SaleLine, order: number): string => {
    const { name } = SPECIES[line.sp];
    return `
      <li class="${line.total < 0 ? 'junk' : ''}" data-sp="${line.sp}" style="--i:${order}">
        <span class="bz-count">×${line.count}</span>
        ${canKeep(app.profile.aquarium, line.sp) ? `<button class="bz-keep" data-act="keep" data-arg="${line.sp}" aria-label="${name} akvaryuma koy">🐠</button>` : ''}
        <canvas data-icon="${line.sp}" aria-hidden="true"></canvas>
        <span class="bz-name">${name}<small>tanesi ${money(Math.abs(line.price))}</small></span>
        <b>${signedMoney(line.total)}</b>
      </li>`;
  };

  const varietyTip = (): string => {
    if (sale.varieties === 0) return 'Kova boş kaldı. Bir dahaki sefere!';
    if (sale.multiplier >= VARIETY_MAX) return 'En yüksek çeşit bonusu! Tebrikler.';
    return `Bir çeşit daha getirseydin çarpan ${times(varietyMultiplier(sale.varieties + 1))} olurdu.`;
  };

  const receipt = (animate: boolean): string => {
    const cards = sale.lines.map((line, i) => stallCard(line, animate ? i : 0)).join('');
    const fill = Math.round(((sale.multiplier - 1) / (VARIETY_MAX - 1)) * 100);
    return `
      <section class="bz-hero">
        <small>KAZANÇ</small>
        <strong data-el="earned">${money(animate ? 0 : sale.earned)}</strong>
        <div class="bz-sums">
          <span>Balıklar <b>${money(sale.base)}</b></span>
          <span class="pos">Bonus <b>+${money(sale.bonus)}</b></span>
          ${sale.penalty > 0 ? `<span class="neg">Çöp <b>−${money(sale.penalty)}</b></span>` : ''}
        </div>
        <div class="bz-variety">
          <span>${sale.varieties} tür</span>
          <div class="bz-meter"><i style="width:${fill}%"></i></div>
          <b>${times(sale.multiplier)}</b>
        </div>
        <p class="bz-tip">${varietyTip()}</p>
      </section>
      ${cards ? `<ul class="bz-stall">${cards}</ul>` : '<p class="bz-empty">Tezgâh boş.</p>'}`;
  };

  root.innerHTML = `
    <div class="bazaar">
      <header class="bz-head">
        <h2>Karaköy Balık Pazarı</h2>
        <p>${where}</p>
      </header>
      <div class="bz-body" data-el="body">${receipt(true)}</div>
      <footer class="bz-actions">
        <p class="bz-cat-note" data-el="note" hidden></p>
        <div class="bz-buttons">
          ${best ? `<button class="btn bz-share" data-act="share" aria-label="${best.cm} cm ${SPECIES[best.sp].name} av kartını paylaş">📸 ${best.cm} cm</button>` : ''}
          <button class="btn primary bz-done" data-act="done">Limana Dön</button>
        </div>
      </footer>
      <button class="bz-cat" data-act="shoo" aria-label="Kediyi kovala" hidden>🐈</button>
    </div>`;

  const el = (name: string): HTMLElement => root.querySelector(`[data-el="${name}"]`) as HTMLElement;
  const paintIcons = (): void =>
    root.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach((c) => paintSpeciesIcon(c, c.dataset.icon as SpeciesId));
  paintIcons();
  const doneBtn = root.querySelector('[data-act="done"]') as HTMLButtonElement;
  const cat = root.querySelector('.bz-cat') as HTMLButtonElement;

  const countUp = (from: number, delay: number): void => {
    const earnedEl = el('earned');
    const startAt = performance.now() + delay;
    cancelAnimationFrame(raf);
    const step = (now: number): void => {
      const k = Math.max(0, Math.min(1, (now - startAt) / 900));
      earnedEl.textContent = money(from + (sale.earned - from) * (1 - (1 - k) ** 3));
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  countUp(0, sale.lines.length * 90 + 250);

  const note = (text: string): void => {
    const n = el('note');
    n.textContent = text;
    n.hidden = false;
  };

  /** Kovadan bir balık eksiltip fişi yeniden hesaplar. */
  const removeFish = (sp: SpeciesId): void => {
    caught = afterTheft(caught, sp);
    const before = sale.earned;
    sale = sellCatch(caught, input.zone);
    el('body').classList.add('still');
    el('body').innerHTML = receipt(false);
    paintIcons();
    countUp(before, 0);
  };

  const keep = (sp: SpeciesId): void => {
    const kept = keepFish(app.profile.aquarium, sp, Date.now());
    if (!kept) return;
    app.commit({ ...app.profile, money: app.profile.money + kept.payout, aquarium: kept.aquarium });
    removeFish(sp);
    note(`🐠 ${SPECIES[sp].name} akvaryuma kondu.`);
  };

  const share = async (): Promise<void> => {
    if (!best) return;
    const { code } = app.profile.referral;
    const card = await renderCatchCard(best, code);
    if (!card) return;
    const outcome = await shareImage(card, `${best.cm} cm ${SPECIES[best.sp].name} tuttum! 🎣 ${inviteLink(code)}`);
    if (outcome === 'cancelled') return;
    const rewarded = outcome === 'shared' ? claimShareBonus(app.profile) : null;
    if (rewarded) app.commit(rewarded);
    if (outcome === 'downloaded') note('Av kartı indirildi.');
  };

  // ---------- Kedi ----------
  let target: SpeciesId | null = null;
  const startCat = (): void => {
    target = catTarget(sale);
    if (!target) return;
    const prey = target;
    const row = root.querySelector<HTMLElement>(`li[data-sp="${target}"]`);
    if (!row) return;
    catState = 'walking';
    doneBtn.disabled = true;
    row.scrollIntoView({ block: 'center' });
    const rowTop = row.offsetTop + row.offsetHeight / 2 - 22;
    const rowMiddle = row.offsetLeft + row.offsetWidth / 2 - 24;
    cat.style.top = `${rowTop}px`;
    cat.style.left = '-56px';
    cat.hidden = false;
    note(`🐈 Bir kedi ${SPECIES[prey].name} kokusunu aldı! Dokun, kovala!`);
    // Bir kare sonra hedefe yürümeye başlasın ki geçiş animasyonu çalışsın.
    requestAnimationFrame(() => {
      cat.style.transition = `left ${CAT_WALK_MS}ms linear`;
      cat.style.left = `${rowMiddle}px`;
    });
    timers.push(
      window.setTimeout(() => {
        if (catState !== 'walking') return;
        catState = 'gone';
        removeFish(prey);
        cat.classList.add('run');
        note(`Kedi 1 ${SPECIES[prey].name} kaptı ve kaçtı!`);
        doneBtn.disabled = false;
        timers.push(window.setTimeout(() => (cat.hidden = true), 700));
      }, CAT_WALK_MS),
    );
  };
  if (catTarget(sale) && Math.random() < CAT_CHANCE) {
    timers.push(window.setTimeout(startCat, sale.lines.length * 90 + 900));
  }

  let done = false;
  const off = onAction(root, (act, arg) => {
    if (act === 'shoo' && catState === 'walking') {
      catState = 'gone';
      const left = cat.getBoundingClientRect().left - (root.querySelector('.bazaar') as HTMLElement).getBoundingClientRect().left;
      cat.style.transition = 'none';
      cat.style.left = `${left}px`;
      cat.classList.add('shoo');
      note('Kediyi kovaladın, balıklar güvende!');
      doneBtn.disabled = false;
      timers.push(window.setTimeout(() => (cat.hidden = true), 600));
    } else if (act === 'share') {
      void share();
    } else if (act === 'keep' && catState !== 'walking') {
      keep(arg as SpeciesId);
    } else if (act === 'done' && !done && catState !== 'walking') {
      done = true;
      resolve(sale);
    }
  });

  return {
    done: promise,
    destroy: () => {
      cancelAnimationFrame(raf);
      for (const t of timers) window.clearTimeout(t);
      off();
    },
  };
};
