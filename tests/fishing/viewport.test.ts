import { describe, expect, it } from 'vitest';
import { portraitHeight, viewport } from '../../src/scenes/fishing/viewport';
import { FishingWorld } from '../../src/scenes/fishing/world';

describe('viewport', () => {
  it('dikeyde genişliği, yatayda yüksekliği sabit tutar', () => {
    expect(viewport(390, 844).width).toBe(540);
    expect(viewport(844, 390)).toEqual({ width: (640 * 844) / 390, height: 640 });
  });

  it('su derinliği ekran yönünden bağımsızdır', () => {
    expect(portraitHeight(844, 390)).toBe(portraitHeight(390, 844));
  });

  it('ekran dönünce tekne ve süslemeler yeni genişliğe uyar', () => {
    const w = new FishingWorld({ zone: 'kiyi', viewWidth: 1300, viewHeight: 640, misinaM: 12, inisHizi: 200, makara: 1, duration: 90, baitLikes: [], random: () => 0.99 });
    w.boat.x = 1200;
    w.setViewSize(540, 1170);
    expect(w.width).toBe(540);
    expect(w.boat.x).toBeLessThanOrEqual(450);
    expect(w.rocks.every((r) => r.x <= 540)).toBe(true);
  });
});
