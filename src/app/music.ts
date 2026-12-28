import { Ambience } from './ambience';

const LOOKAHEAD_SEC = 2;
const TICK_MS = 250;

export class Music {
  private ctx: AudioContext | null = null;
  private timer: number | undefined;
  private enabled = true;
  private unlocked = false;
  private ambience: Ambience | null = null;

  setEnabled(on: boolean): void {
    this.enabled = on;
    this.sync();
  }

  /** Tarayıcılar sesi yalnızca kullanıcı dokunuşuyla başlatır. */
  unlock(): void {
    this.unlocked = true;
    this.sync();
  }

  sync(): void {
    if (this.enabled && this.unlocked && !document.hidden) this.play();
    else this.pause();
  }

  gullFlurry(seconds: number): void {
    if (this.timer !== undefined) this.ambience?.flurry(seconds);
  }

  private play(): void {
    if (typeof AudioContext === 'undefined') return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.timer !== undefined) return;
    this.ambience ??= new Ambience(this.ctx);
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  private pause(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
    void this.ctx?.suspend();
  }

  private schedule(): void {
    if (this.ctx) this.ambience?.scheduleUntil(this.ctx.currentTime + LOOKAHEAD_SEC);
  }
}

export const music = new Music();
