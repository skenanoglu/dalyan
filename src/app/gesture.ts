/** Tarayıcının "kullanıcı etkileşimi" saydığı olaylar; dokunmatikte `pointerdown` sayılmaz (ses açılmaz). */
const ACTIVATION_EVENTS = ['pointerup', 'touchend', 'click', 'keydown'] as const;

export function onUserGesture(target: EventTarget, handler: () => void): () => void {
  for (const type of ACTIVATION_EVENTS) target.addEventListener(type, handler, { capture: true });
  return () => {
    for (const type of ACTIVATION_EVENTS) target.removeEventListener(type, handler, { capture: true });
  };
}
