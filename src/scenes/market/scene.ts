import './market.css';
import { deferred, onAction, type SceneFactory } from '../../app/scene';
import type { Catch, MarketIn, MarketOut, MarketResult, SpeciesId } from '../../app/types';
import { SPECIES } from '../../app/species';
import { ZONES } from '../../app/zones';
import { sellCatch } from '../../app/progress';
import { keepFish } from '../../app/aquarium';
import { money } from '../../app/format';
import { bestCatch } from '../../app/best-catch';
import { claimShareBonus } from '../../app/referral';
import { inviteLink, shareImage } from '../../app/share';
import { renderCatchCard } from '../../ui/catch-card';
import { paintSpeciesIcon } from '../../ui/species-icon';
import { starRating } from '../../app/reward';
import { FishingSfx } from '../fishing/sfx';
import { confetti, flyCoins } from './effects';
import { saleView } from './view';

/** Kedinin gelme olasılığı ve hedefe varma süresi. */
const CAT_CHANCE = 0.7;
const CAT_WALK_MS = 2600;
/** Tezgâhta iki satış arasındaki süre. */
const SELL_MS = 420;
const FIRST_SELL_MS = 500;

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
export const marketScene: SceneFactory<MarketIn, MarketResult> = (root, input, app) => {
  const { promise, resolve } = deferred<MarketResult>();
  const where = `Olta · ${ZONES[input.zone].name}`;
  let caught: Catch = { ...input.catch };
  let sale = sellCatch(caught, input.zone);
  const timers: number[] = [];
  const best = bestCatch(input.sizes ?? {});
  let raf = 0;
  let catState: 'none' | 'walking' | 'gone' = 'none';

  const records = new Set(
    (Object.keys(input.sizes ?? {}) as SpeciesId[]).filter((sp) => {
      const previous = app.profile.records[sp] ?? 0;
      return previous > 0 && (input.sizes?.[sp] ?? 0) > previous;
    }),
  );
  const sfx = new FishingSfx();
  sfx.enabled = app.profile.settings.sound;
  sfx.resume();

  root.innerHTML = `
    <div class="bazaar">
      <div class="bz-awning" aria-hidden="true"></div>
      <header class="bz-head">
        <div>
          <h2>Balık Pazarı</h2>
          <p>${where}</p>
        </div>
        <div class="money" data-el="wallet">${money(app.profile.money)}</div>
      </header>
      <div class="bz-body" data-el="body">${saleView(sale, app.profile, records)}</div>
      <footer class="bz-actions">
        <p class="bz-cat-note" data-el="note" hidden></p>
        <div class="bz-buttons">
          ${best ? `<button class="btn bz-share" data-act="share" aria-label="${best.cm} cm ${SPECIES[best.sp].name} av kartını paylaş">📸 ${best.cm} cm</button>` : ''}
          <button class="btn bz-done" data-act="done">Liman</button>
          <button class="btn primary bz-again" data-act="again">▶ Tekrar Oyna</button>
        </div>
      </footer>
      <button class="bz-cat" data-act="shoo" aria-label="Kediyi kovala" hidden>🐈</button>
    </div>`;

  const el = (name: string): HTMLElement => root.querySelector(`[data-el="${name}"]`) as HTMLElement;
  const paintIcons = (): void =>
    root.querySelectorAll<HTMLCanvasElement>('canvas[data-icon]').forEach((c) => paintSpeciesIcon(c, c.dataset.icon as SpeciesId));
  paintIcons();
  const leaveButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-act="done"], [data-act="again"]')];
  const lockLeave = (locked: boolean): void => leaveButtons.forEach((b) => (b.disabled = locked));
  const cat = root.querySelector('.bz-cat') as HTMLButtonElement;

  const box = root.querySelector('.bazaar') as HTMLElement;
  let revealing = true;
  let catPending = catTarget(sale) !== null && Math.random() < CAT_CHANCE;

  /** Gösterilen kazancı ve kasayı hedef değere doğru sayar. */
  let shown = 0;
  const showEarned = (to: number): void => {
    const from = shown;
    const startAt = performance.now();
    cancelAnimationFrame(raf);
    const step = (now: number): void => {
      const k = Math.min(1, (now - startAt) / 350);
      shown = from + (to - from) * k;
      el('earned').textContent = money(shown);
      el('wallet').textContent = money(app.profile.money + shown);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };

  const finishReveal = (): void => {
    if (!revealing) return;
    revealing = false;
    el('body').classList.add('done');
    el('body').querySelectorAll('li').forEach((li) => li.classList.add('sold'));
    showEarned(sale.earned);
    if (starRating(sale) === 3 || records.size > 0) confetti(box, el('earned'));
    if (sale.earned > 0) sfx.play('gold');
    if (catPending) timers.push(window.setTimeout(startCat, 700));
    catPending = false;
  };

  /** Balıkları tek tek satar: damga, ses, uçan paralar. */
  const reveal = (): void => {
    let running = 0;
    const cards = [...el('body').querySelectorAll<HTMLElement>('li')];
    cards.forEach((card, i) => {
      timers.push(
        window.setTimeout(() => {
          if (!revealing) return;
          const total = Number(card.dataset.total);
          card.classList.add('sold');
          sfx.play(total < 0 ? 'bad' : 'catch');
          if (total > 0) flyCoins(box, card, el('wallet'));
          running = Math.max(0, running + total);
          showEarned(running);
        }, FIRST_SELL_MS + i * SELL_MS),
      );
    });
    timers.push(window.setTimeout(finishReveal, FIRST_SELL_MS + cards.length * SELL_MS + 200));
  };

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) finishReveal();
  else {
    el('earned').textContent = money(0);
    reveal();
  }

  const note = (text: string): void => {
    const n = el('note');
    n.textContent = text;
    n.hidden = false;
  };

  /** Kovadan bir balık eksiltip tezgâhı yeniden kurar. */
  const removeFish = (sp: SpeciesId): void => {
    caught = afterTheft(caught, sp);
    sale = sellCatch(caught, input.zone);
    el('body').innerHTML = saleView(sale, app.profile, records);
    el('body').querySelectorAll('li').forEach((li) => li.classList.add('sold'));
    paintIcons();
    shown = sale.earned;
    el('wallet').textContent = money(app.profile.money + shown);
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
    lockLeave(true);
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
        lockLeave(false);
        timers.push(window.setTimeout(() => (cat.hidden = true), 700));
      }, CAT_WALK_MS),
    );
  };
  /** Satış sürerken ekrana dokunmak animasyonu atlar. */
  const skip = (e: Event): void => {
    if (revealing && !(e.target as HTMLElement).closest('[data-act]')) finishReveal();
  };
  box.addEventListener('click', skip);

  let done = false;
  const off = onAction(root, (act, arg) => {
    if (revealing) {
      finishReveal();
      if (act !== 'done' && act !== 'again') return;
    }
    if (act === 'shoo' && catState === 'walking') {
      catState = 'gone';
      const left = cat.getBoundingClientRect().left - (root.querySelector('.bazaar') as HTMLElement).getBoundingClientRect().left;
      cat.style.transition = 'none';
      cat.style.left = `${left}px`;
      cat.classList.add('shoo');
      note('Kediyi kovaladın, balıklar güvende!');
      lockLeave(false);
      timers.push(window.setTimeout(() => (cat.hidden = true), 600));
    } else if (act === 'share') {
      void share();
    } else if (act === 'keep' && catState !== 'walking') {
      keep(arg as SpeciesId);
    } else if ((act === 'done' || act === 'again') && !done && catState !== 'walking') {
      done = true;
      resolve({ ...sale, again: act === 'again' });
    }
  });

  return {
    done: promise,
    destroy: () => {
      cancelAnimationFrame(raf);
      for (const t of timers) window.clearTimeout(t);
      off();
      box.removeEventListener('click', skip);
      sfx.dispose();
    },
  };
};
