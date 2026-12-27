/** Ses dosyası kullanmadan WebAudio ile çalınan sakin arka plan ezgisi (La hicaz). */
const MELODY = [440, 466.16, 554.37, 587.33, 659.25, 587.33, 554.37, 466.16, 440, 0, 659.25, 698.46, 659.25, 554.37, 466.16, 0];
const BASS = [110, 146.83, 110, 116.54];
const STEP_SEC = 0.45;
const BASS_EVERY = 4;
const LOOKAHEAD_SEC = 1;
const TICK_MS = 250;

export class Music {
  private ctx: AudioContext | null = null;
  private timer: number | undefined;
  private enabled = true;
  private unlocked = false;
  private step = 0;
  private nextAt = 0;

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

  private play(): void {
    if (typeof AudioContext === 'undefined') return;
    this.ctx ??= new AudioContext();
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    if (this.timer !== undefined) return;
    this.nextAt = this.ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    this.schedule();
  }

  private pause(): void {
    window.clearInterval(this.timer);
    this.timer = undefined;
    void this.ctx?.suspend();
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    this.nextAt = Math.max(this.nextAt, ctx.currentTime);
    while (this.nextAt < ctx.currentTime + LOOKAHEAD_SEC) {
      const note = MELODY[this.step % MELODY.length];
      if (note) this.note(ctx, note, STEP_SEC * 1.8, 0.035);
      if (this.step % BASS_EVERY === 0) {
        this.note(ctx, BASS[(this.step / BASS_EVERY) % BASS.length], STEP_SEC * BASS_EVERY, 0.05);
      }
      this.step++;
      this.nextAt += STEP_SEC;
    }
  }

  private note(ctx: AudioContext, freq: number, dur: number, volume: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, this.nextAt);
    gain.gain.exponentialRampToValueAtTime(volume, this.nextAt + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, this.nextAt + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(this.nextAt);
    osc.stop(this.nextAt + dur);
  }
}

export const music = new Music();
