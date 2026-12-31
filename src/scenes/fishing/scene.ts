import './fishing.css';
import { deferred, onAction, type SceneFactory } from '../../app/scene';
import type { FishingIn, FishingOut, SpeciesId } from '../../app/types';
import { BOATS, HOOKS, LINES, RODS, TANKS, harpoonAmmo, unionBaitLikes } from '../../app/gear';
import { NIGHT, WEATHER } from '../../app/weather';
import { catchCount } from '../../app/catch';
import { catchListHtml } from '../../ui/catch-list';
import { SPECIES } from '../../app/species';
import { Controls } from './controls';
import { DragPointer, steer } from './steer';
import { FishingRenderer } from './draw';
import { FishingSfx } from './sfx';
import { tutorialHint } from './tutorial';
import { FLOCK_SECONDS, FishingWorld, SURFACE, type Input } from './world';
import { portraitHeight, viewport } from './viewport';
import { music } from '../../app/music';
import { onUserGesture } from '../../app/gesture';
import { vibrate } from '../../app/haptics';

/** Seçilen bölgede olta: tutulanlar kovaya girer, süre bitince kova pazara gider. */
export const fishingScene: SceneFactory<FishingIn, FishingOut> = (root, input, app) => {
  const { promise, resolve } = deferred<FishingOut>();
  const settings = app.profile.settings;
  let drag = settings.drag;
  root.classList.add('fixed', 'bleed', 'sea');
  root.innerHTML = `
    <div class="fishing">
      <canvas></canvas>
      <header class="f-hud" data-el="hud">
        <div class="f-chip" data-el="timeChip"><b data-el="time"></b><small>SN</small></div>
        <div class="f-zone"><b data-el="zone"></b><em data-el="weather"></em><small data-el="depth"></small></div>
        <button class="f-chip" data-el="bucketChip" data-act="bucket" aria-label="Kovayı aç"><b data-el="bucket">0</b><small>KOVA</small></button>
        <button class="f-btn-pause" data-act="control" data-el="control"></button>
        <button class="f-btn-pause" data-act="pause" aria-label="Duraklat">⏸</button>
      </header>
      <p class="f-hint" data-el="hint">▼ ile oltayı indir</p>
      <b class="f-count" data-el="count" hidden></b>
      <p class="f-banner" data-el="banner" hidden></p>
      <div class="f-full" data-el="full" hidden>
        <button class="btn primary f-full-finish" data-act="finish">🪣 Kova doldu!<strong>BİTİR ▶</strong></button>
        <button class="btn f-full-release" data-act="bucket">Balık bırak, yer aç</button>
      </div>
      <div class="f-tension" data-el="tensionWrap" hidden>
        <small>GERGİNLİK</small>
        <div class="f-tension-track"><div class="f-tension-fill" data-el="tensionFill"></div></div>
      </div>
      <div class="f-pad" data-el="pad">
        <div class="f-group" data-move>
          <button class="f-btn" data-key="left" aria-label="Sola">◀</button>
          <button class="f-btn" data-key="right" aria-label="Sağa">▶</button>
        </div>
        <div class="f-group" data-el="fireGroup" hidden>
          <button class="f-btn f-btn-fire" data-key="fire" aria-label="Zıpkın at">🏹<small data-el="ammo"></small></button>
        </div>
        <div class="f-group" data-move>
          <button class="f-btn" data-key="down" aria-label="İndir">▼</button>
          <button class="f-btn" data-key="up" aria-label="Çek">▲</button>
        </div>
      </div>
      <div class="f-overlay" data-el="overlay" hidden>
        <div class="f-panel" data-panel="pause" hidden>
          <h3>Duraklatıldı</h3>
          <button class="btn primary" data-act="resume">Devam</button>
          <button class="btn" data-act="stop">İstediğim Zaman: Şimdi Bitir</button>
        </div>
        <div class="f-panel" data-panel="bucket" hidden>
          <h3>Kova</h3>
          <div data-el="bucketList"></div>
          <button class="btn primary" data-act="resume">Ava dön</button>
        </div>
        <div class="f-panel" data-panel="summary" hidden>
          <h3>Av bitti</h3>
          <p data-el="sumHead"></p>
          <div data-el="sumList"></div>
          <button class="btn primary" data-act="finish">Kovayı Pazara Götür</button>
        </div>
      </div>
    </div>`;

  const el = (name: string): HTMLElement => root.querySelector(`[data-el="${name}"]`) as HTMLElement;
  const canvas = root.querySelector('canvas')!;
  const ctx = canvas.getContext('2d')!;
  const hud = {
    time: el('time'),
    timeChip: el('timeChip'),
    bucket: el('bucket'),
    bucketChip: el('bucketChip'),
    depth: el('depth'),
    hint: el('hint'),
    tensionWrap: el('tensionWrap'),
    tensionFill: el('tensionFill'),
    ammo: el('ammo'),
    full: el('full'),
    count: el('count'),
  };
  el('zone').textContent = '';

  const sfx = new FishingSfx();
  sfx.enabled = settings.sound;
  const renderer = new FishingRenderer();

  let cssW = Math.max(1, canvas.clientWidth);
  let cssH = Math.max(1, canvas.clientHeight);
  const rod = RODS[input.rod];
  const line = LINES[input.line ?? 'ince'];
  const hook = HOOKS[input.hook ?? 'adi'];
  const boat = BOATS[input.boat ?? 'sandal'];
  const diving = input.mode === 'zipkin';
  const tank = TANKS[input.tank ?? 'mini'];
  const world = new FishingWorld({
    zone: input.zone,
    viewWidth: viewport(cssW, cssH).width,
    viewHeight: viewport(cssW, cssH).height,
    depthHeight: portraitHeight(cssW, cssH),
    misinaM: line.depth,
    inisHizi: rod.drop,
    makara: rod.reel,
    hookCount: diving ? 1 : input.baitSlots.length,
    duration: input.duration ?? 90,
    baitLikes: diving ? [] : unionBaitLikes(input.baitSlots),
    baitSlots: input.baitSlots,
    // Dalışta iğne tavanı yok: ulaşılan türleri tüpün derinliği belirler.
    hookMaxPrice: diving ? Infinity : hook.maxPrice,
    lineDurability: line.durability,
    diver: diving ? { depthM: tank.depth, speed: tank.speed, durability: tank.durability, ammo: harpoonAmmo(input.harpoonLevel ?? 1) } : undefined,
    sharkReady: diving ? Boolean(tank.sharkReady) : Boolean(rod.sharkReady && line.sharkReady),
    bucketCap: boat.capacity,
    records: app.profile.records,
    calmGulls: app.profile.stats.trips === 0,
    boatId: input.boat ?? 'sandal',
    weather: input.weather,
    night: input.night,
  });
  el('zone').textContent = world.zoneName;
  const tutorial = !diving && app.profile.stats.trips === 0;
  if (diving) {
    el('fireGroup').hidden = false;
  }
  const weather = WEATHER[input.weather];
  el('weather').textContent = `${weather.icon} ${weather.name}${input.night ? ` · ${NIGHT.icon} Gece` : ''}`;
  const bannerText = [
    input.weather === 'firtina' ? '⛈️ Fırtına! Tekne sürüklenir, olta savrulur, nadir balıklar daha sık çıkar.' : '',
    input.weather === 'yagmur' ? '🌧️ Yağmur: balıklar hareketli, su bulanık.' : '',
    input.night ? `${NIGHT.icon} Gece: fener sadece yakını aydınlatır.` : '',
  ].filter(Boolean);

  let scale = 1;
  let topInset = 0;
  let lowQuality = false;
  let paused = false;
  let alive = true;
  let summaryShown = false;
  let finished = false;
  let raf = 0;
  const timers: number[] = [];

  const haptic = (ms: number): void => {
    if (settings.haptics) vibrate(ms);
  };

  const controls = new Controls(el('pad'), () => sfx.resume());
  const pointer = new DragPointer(canvas);

  const idleHint = (): string => {
    if (diving) return drag ? 'Sürükleyerek yüz, 🏹 ile zıpkın at' : '◀ ▶ ▲ ▼ ile yüz, 🏹 ile zıpkın at';
    return drag ? 'Parmağını sürükle, olta takip etsin' : '▼ ile oltayı indir';
  };

  const applyControlMode = (): void => {
    el('pad').querySelectorAll<HTMLElement>('[data-move]').forEach((g) => (g.hidden = drag));
    el('control').textContent = drag ? '☝️' : '🎮';
    el('control').setAttribute('aria-label', drag ? 'Düğmeli kontrole geç' : 'Sürükleyerek kontrole geç');
    hud.hint.textContent = idleHint();
    pointer.release();
  };
  applyControlMode();

  const toggleControlMode = (): void => {
    drag = !drag;
    app.commit({ ...app.profile, settings: { ...app.profile.settings, drag } });
    controls.releaseAll();
    applyControlMode();
    world.popup(world.width / 2, world.camY + SURFACE + 60, drag ? 'Sürükleyerek oyna' : 'Düğmelerle oyna', '#ffffff', 20);
  };

  const readInput = (): Input => {
    if (!drag || !pointer.position) return controls.input;
    const toWorld = world.width / cssW;
    return steer(controls.input, { x: pointer.position.x * toWorld, y: pointer.position.y * toWorld + world.camY }, world.focus());
  };

  const resize = (): void => {
    cssW = Math.max(1, canvas.clientWidth);
    cssH = Math.max(1, canvas.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, lowQuality ? 1 : 2);
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    const view = viewport(cssW, cssH);
    scale = canvas.width / view.width;
    world.setViewSize(view.width, view.height);
    topInset = (el('hud').getBoundingClientRect().height * view.width) / cssW;
  };
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  const showPanel = (name: 'pause' | 'bucket' | 'summary' | null): void => {
    el('overlay').hidden = name === null;
    root.querySelectorAll<HTMLElement>('[data-panel]').forEach((p) => {
      p.hidden = p.dataset.panel !== name;
    });
  };

  const renderBucket = (): void => {
    el('bucketList').innerHTML = catchListHtml(world.catch, (id) =>
      SPECIES[id].junk ? '' : `<button class="btn f-release" data-act="release" data-arg="${id}">Bırak</button>`,
    );
  };

  const pause = (panel: 'pause' | 'bucket'): void => {
    paused = true;
    controls.releaseAll();
    pointer.release();
    showPanel(panel);
  };

  const showSummary = (): void => {
    const fish = catchCount(world.catch);
    const junk = catchCount(world.catch, true) - fish;
    el('sumHead').textContent =
      fish + junk === 0 ? 'Kova boş kaldı.' : `${fish} balık${junk > 0 ? ` · ${junk} çöp` : ''}`;
    el('sumList').innerHTML = catchListHtml(world.catch);
    showPanel('summary');
  };

  const onVisibility = (): void => {
    if (document.hidden && !world.over && !paused) pause('pause');
  };
  document.addEventListener('visibilitychange', onVisibility);

  const offAction = onAction(root, (act, arg) => {
    if (act === 'resume') {
      paused = false;
      showPanel(null);
      sfx.resume();
    } else if (act === 'pause' && !paused && !world.over) {
      pause('pause');
    } else if (act === 'control' && !paused && !world.over) {
      toggleControlMode();
    } else if (act === 'bucket' && !paused && !world.over) {
      renderBucket();
      pause('bucket');
    } else if (act === 'release') {
      if (world.release(arg as SpeciesId)) renderBucket();
    } else if (act === 'stop') {
      paused = false;
      showPanel(null);
      world.end();
    } else if (act === 'finish' && !finished) {
      finished = true;
      resolve({ catch: { ...world.catch }, sizes: { ...world.sizes } });
    }
  });

  const onCanvasTouch = (e: PointerEvent): void => {
    if (paused || world.over) return;
    const toWorld = world.width / cssW;
    world.scareGull(e.offsetX * toWorld, e.offsetY * toWorld + world.camY);
  };
  canvas.addEventListener('pointerdown', onCanvasTouch);

  const offGesture = onUserGesture(root, () => sfx.resume());

  let lastTime = -1;
  let lastBucket = -1;
  let lastDepth = '';
  const updateHud = (): void => {
    const t = Math.max(0, Math.ceil(world.timeLeft));
    if (t !== lastTime) {
      lastTime = t;
      hud.time.textContent = String(t);
      hud.timeChip.classList.toggle('low', t <= 10 && !world.over);
      const counting = t > 0 && t <= 10 && !world.over;
      hud.count.hidden = !counting;
      if (counting) {
        hud.count.textContent = String(t);
        hud.count.animate([{ scale: 1.8, opacity: 0 }, { scale: 1, opacity: 0.85, offset: 0.25 }, { scale: 0.9, opacity: 0.25 }], { duration: 950, fill: 'forwards' });
      }
    }
    const bucket = catchCount(world.catch, true);
    if (bucket !== lastBucket) {
      lastBucket = bucket;
      hud.bucket.textContent = Number.isFinite(world.bucketCap) ? `${bucket}/${world.bucketCap}` : String(bucket);
      hud.bucketChip.classList.toggle('full', bucket >= world.bucketCap);
    }
    let depth = '';
    const focusY = world.focus().y;
    if (focusY > SURFACE + (diving ? 12 : 0)) {
      const m = Math.max(0, Math.round((focusY - SURFACE) / world.pxMetre));
      depth = `${m} m${focusY >= world.reachFloor() - 1 ? (diving ? ' · tüp sınırı' : ' · misina bitti') : ''}`;
    }
    if (depth !== lastDepth) {
      lastDepth = depth;
      hud.depth.textContent = depth;
    }
    const step = tutorial
      ? tutorialHint({
          hookInWater: world.hookHasEntered,
          fishOnHook: world.hooks.some((h) => h.fish),
          caught: catchCount(world.catch, true),
        }, drag)
      : null;
    if (step && hud.hint.textContent !== step) hud.hint.textContent = step;
    const full = !world.over && bucket >= world.bucketCap;
    hud.full.hidden = !full;
    hud.hint.hidden = full || !el('banner').hidden || world.over || (!step && world.hookHasEntered);
    if (diving) {
      hud.ammo.textContent = String(world.ammo);
      hud.ammo.classList.toggle('empty', world.ammo === 0);
    }
    const rareHooked = !diving && world.hooks.some((h) => h.fish?.t.rare);
    hud.tensionWrap.hidden = !rareHooked;
    if (rareHooked) {
      const pct = Math.round(world.tension * 100);
      hud.tensionFill.style.width = `${pct}%`;
      hud.tensionFill.classList.toggle('danger', world.tension > 0.7);
    }
  };

  // Akıcı değilse bir kez kaliteyi düşür (Balık Avı'ndaki kaliteOlc).
  let measureStart = 0;
  let measureFrames = 0;
  const measure = (now: number): void => {
    if (lowQuality || paused || world.over || document.hidden) {
      measureStart = 0;
      return;
    }
    if (!measureStart) {
      measureStart = now;
      measureFrames = 0;
      return;
    }
    measureFrames++;
    const elapsed = now - measureStart;
    if (elapsed < 2000) return;
    if ((measureFrames * 1000) / elapsed < 45) {
      lowQuality = true;
      resize();
    }
    measureStart = now;
    measureFrames = 0;
  };

  let last = performance.now();
  const frame = (now: number): void => {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!paused) world.update(dt, readInput());
    for (const e of world.events) {
      sfx.play(e);
      if (e === 'flock') music.gullFlurry(FLOCK_SECONDS);
      if (e === 'catch') haptic(40);
      else if (e === 'bad' || e === 'zap' || e === 'escape') haptic(90);
      else if (e === 'rare') haptic(100);
      else if (e === 'gold') haptic(140);
      else if (e === 'thunder') haptic(160);
      else if (e === 'spear') haptic(45);
    }
    world.events.length = 0;
    updateHud();
    renderer.draw(ctx, world, { scale, lowQuality, topInset });
    measure(now);
    if (world.over && !summaryShown) {
      summaryShown = true;
      controls.releaseAll();
      timers.push(window.setTimeout(showSummary, 1200));
    }
    raf = requestAnimationFrame(frame);
  };

  world.start();
  raf = requestAnimationFrame(frame);

  if (bannerText.length > 0) {
    const banner = el('banner');
    banner.innerHTML = bannerText.join('<br>');
    banner.hidden = false;
    timers.push(window.setTimeout(() => (banner.hidden = true), 3600));
  }

  if (import.meta.env.DEV) {
    (window as unknown as { __fishing?: object }).__fishing = { world, controls };
  }

  return {
    done: promise,
    destroy: () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      controls.dispose();
      pointer.dispose();
      canvas.removeEventListener('pointerdown', onCanvasTouch);
      offAction();
      document.removeEventListener('visibilitychange', onVisibility);
      offGesture();
      for (const t of timers) window.clearTimeout(t);
      sfx.dispose();
      root.classList.remove('fixed', 'bleed', 'sea');
    },
  };
};
