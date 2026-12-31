export interface TutorialState {
  hookInWater: boolean;
  fishOnHook: boolean;
  caught: number;
}

/** İlk seferde sıradaki adımı anlatır; ilk av kovaya girince null döner. */
export function tutorialHint({ hookInWater, fishOnHook, caught }: TutorialState, drag = false): string | null {
  if (caught > 0) return null;
  if (fishOnHook) return drag ? '3/3 · Parmağını tekneye çek' : '3/3 · ▲ ile balığı tekneye çek';
  if (hookInWater) return drag ? '2/3 · Sürükleyip iğneyi balığa değdir' : '2/3 · ◀ ▶ ▲ ▼ ile iğneyi balığa değdir';
  return drag ? '1/3 · Parmağını suya sürükle' : '1/3 · ▼ ile oltayı suya indir';
}
