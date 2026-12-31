import type { Input } from './world';

export interface Point {
  x: number;
  y: number;
}

const DEAD_X = 18;
const DEAD_Y = 10;

/** Parmağın gösterdiği hedefe götürecek yön tuşlarını üretir; düğme/klavye girişi korunur. */
export function steer(input: Input, target: Point, at: Point): Input {
  return {
    ...input,
    left: input.left || target.x < at.x - DEAD_X,
    right: input.right || target.x > at.x + DEAD_X,
    up: input.up || target.y < at.y - DEAD_Y,
    down: input.down || target.y > at.y + DEAD_Y,
  };
}

/** Tuvaldeki tek parmağı (ya da fareyi) izler; koordinatlar CSS pikselidir. */
export class DragPointer {
  position: Point | null = null;
  private id: number | null = null;
  private readonly offs: (() => void)[] = [];

  constructor(element: HTMLElement) {
    const on = (type: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointercancel', handler: (e: PointerEvent) => void): void => {
      element.addEventListener(type, handler);
      this.offs.push(() => element.removeEventListener(type, handler));
    };
    const end = (e: PointerEvent): void => {
      if (e.pointerId === this.id) this.release();
    };
    on('pointerdown', (e) => {
      if (this.id !== null) return;
      this.id = e.pointerId;
      element.setPointerCapture(e.pointerId);
      this.position = { x: e.offsetX, y: e.offsetY };
    });
    on('pointermove', (e) => {
      if (e.pointerId === this.id) this.position = { x: e.offsetX, y: e.offsetY };
    });
    on('pointerup', end);
    on('pointercancel', end);
  }

  release(): void {
    this.id = null;
    this.position = null;
  }

  dispose(): void {
    for (const off of this.offs) off();
  }
}
