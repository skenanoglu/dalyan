import { W } from './world';

/** Yatay ekranda görünen dünya yüksekliği: tekne ve suyun yeterince sığdığı en küçük değer. */
const LANDSCAPE_HEIGHT = 640;

/** Ekran boyutunu dünya birimine çevirir: dikeyde genişlik, yatayda yükseklik sabittir. */
export function viewport(cssW: number, cssH: number): { width: number; height: number } {
  return cssW > cssH
    ? { width: (LANDSCAPE_HEIGHT * cssW) / cssH, height: LANDSCAPE_HEIGHT }
    : { width: W, height: (cssH * W) / cssW };
}

/** Aynı ekran dik tutulsaydı görünecek yükseklik; su derinliği yöne göre değişmesin diye. */
export const portraitHeight = (cssW: number, cssH: number): number => (Math.max(cssW, cssH) * W) / Math.min(cssW, cssH);
