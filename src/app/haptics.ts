/** iOS tarayıcıları titreşimi desteklemez. */
export const canVibrate = (): boolean => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

export function vibrate(ms: number): void {
  if (canVibrate()) navigator.vibrate(ms);
}
