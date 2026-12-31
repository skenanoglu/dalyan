import type { App } from './app';
import type { HarborOut, TripSummary, WeatherId } from './types';
import { ZONES } from './zones';
import { activeBaitSlots, applyTrip } from './progress';
import { randomSeed } from './rng';
import { rollWeather } from './weather';
import { ensureDaily } from './quests';
import { harborScene } from '../scenes/harbor/scene';
import { fishingScene } from '../scenes/fishing/scene';
import { marketScene } from '../scenes/market/scene';

/** Ana döngü: Liman → Olta → Pazar → Liman … */
export async function runGame(app: App): Promise<void> {
  let lastTrip: TripSummary | undefined;
  let weather = rollWeather();
  let choice: HarborOut | null = null;
  for (;;) {
    const rolled = ensureDaily(app.profile);
    if (rolled !== app.profile) app.commit(rolled);
    choice ??= await app.show(harborScene, { lastTrip, weather }, 'Karaköy Limanı');
    const trip = await runTrip(app, choice, weather);
    lastTrip = trip.summary;
    if (!trip.again) choice = null;
    weather = rollWeather();
  }
}

export async function runTrip(app: App, choice: HarborOut, weather: WeatherId): Promise<{ summary: TripSummary; again: boolean }> {
  const seed = randomSeed();
  const { rod, line, hook, boat, fishSeconds, tank, harpoonSel: harpoonLevel } = app.profile;
  const baitSlots = activeBaitSlots(app.profile);
  const out = await app.show(
    fishingScene,
    { zone: choice.zone, rod, baitSlots, line, hook, boat, mode: choice.mode, tank, harpoonLevel, duration: fishSeconds, weather, night: choice.night, seed },
    `${choice.mode === 'zipkin' ? 'Dalış' : 'Olta'} · ${ZONES[choice.zone].name}`,
  );

  const market = await app.show(marketScene, { catch: out.catch, sizes: out.sizes, zone: choice.zone }, 'Karaköy Balık Pazarı');
  const { profile, summary } = applyTrip(app.profile, { zone: choice.zone, catch: out.catch, sizes: out.sizes, market });
  app.commit(profile);
  return { summary, again: market.again };
}
