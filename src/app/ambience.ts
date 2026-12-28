/** Ses dosyası kullanmadan WebAudio ile deniz ambiyansı: dalga, martı, vapur. */
type Random = () => number;

const SEC = {
  wave: [3.5, 6.5],
  gulls: [4, 10],
  horn: [28, 50],
} as const;

const between = (random: Random, min: number, max: number): number => min + (max - min) * random();

function noiseBuffer(ctx: BaseAudioContext, seconds: number, random: Random): AudioBuffer {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let brown = 0;
  for (let i = 0; i < data.length; i++) {
    const white = random() * 2 - 1;
    brown = (brown + 0.02 * white) / 1.02;
    data[i] = brown * 3 + white * 0.08;
  }
  return buffer;
}

export class Ambience {
  private readonly noise: AudioBuffer;
  private readonly next: Record<keyof typeof SEC, number>;

  constructor(
    private readonly ctx: BaseAudioContext,
    private readonly random: Random = Math.random,
  ) {
    this.noise = noiseBuffer(ctx, 8, random);
    const now = ctx.currentTime;
    this.next = { wave: now, gulls: now + 1.5, horn: now + 9 };
  }

  /** Verilen ana kadar başlaması gereken sesleri kuyruğa alır. */
  scheduleUntil(until: number): void {
    const play = { wave: this.wave, gulls: this.gulls, horn: this.horn };
    for (const key of Object.keys(SEC) as (keyof typeof SEC)[]) {
      this.next[key] = Math.max(this.next[key], this.ctx.currentTime);
      while (this.next[key] < until) {
        play[key].call(this, this.next[key]);
        this.next[key] += between(this.random, SEC[key][0], SEC[key][1]);
      }
    }
  }

  /** Sürü geldiğinde: süre boyunca üst üste binen martı çığlıkları. */
  flurry(seconds: number): void {
    const end = this.ctx.currentTime + seconds;
    for (let at = this.ctx.currentTime; at < end; at += between(this.random, 0.4, 1.1)) this.gulls(at);
  }

  /** Kabarıp köpürerek çekilen tek bir dalga; üst üste binince kesintisiz duyulur. */
  private wave(at: number): void {
    const length = between(this.random, 6, 8);
    const crest = at + length * between(this.random, 0.35, 0.5);
    const source = this.ctx.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, at);
    filter.frequency.exponentialRampToValueAtTime(between(this.random, 1100, 2400), crest);
    filter.frequency.exponentialRampToValueAtTime(320, at + length);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(between(this.random, 0.12, 0.22), crest);
    gain.gain.linearRampToValueAtTime(0, at + length);
    source.connect(filter).connect(gain).connect(this.ctx.destination);
    source.start(at, between(this.random, 0, 7));
    source.stop(at + length);
  }

  /** Tek martının birkaç çığlığı; uzaklık ve perde her seferinde değişir. */
  private gulls(at: number): void {
    const pitch = between(this.random, 850, 1250);
    const loudness = between(this.random, 0.015, 0.07);
    const pan = between(this.random, -0.8, 0.8);
    const cries = Math.floor(between(this.random, 1, 6));
    let start = at;
    for (let i = 0; i < cries; i++) {
      const length = i === 0 ? between(this.random, 0.45, 0.7) : between(this.random, 0.18, 0.32);
      this.cry(start, length, pitch * between(this.random, 0.95, 1.05), loudness * 0.88 ** i, pan);
      start += length + between(this.random, 0.04, 0.16);
    }
  }

  private cry(at: number, length: number, pitch: number, loudness: number, pan: number): void {
    const voice = this.ctx.createOscillator();
    voice.type = 'sawtooth';
    voice.frequency.setValueAtTime(pitch, at);
    voice.frequency.exponentialRampToValueAtTime(pitch * 1.55, at + length * 0.25);
    voice.frequency.exponentialRampToValueAtTime(pitch * 0.9, at + length);

    const rasp = this.ctx.createOscillator();
    rasp.frequency.value = between(this.random, 28, 45);
    const depth = this.ctx.createGain();
    depth.gain.value = pitch * 0.05;
    rasp.connect(depth).connect(voice.frequency);

    const throat = this.ctx.createBiquadFilter();
    throat.type = 'bandpass';
    throat.frequency.value = pitch * 2.2;
    throat.Q.value = 2.5;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(loudness, at + 0.04);
    gain.gain.setValueAtTime(loudness, at + length * 0.6);
    gain.gain.linearRampToValueAtTime(0, at + length);
    const position = this.ctx.createStereoPanner();
    position.pan.value = pan;

    voice.connect(throat).connect(gain).connect(position).connect(this.ctx.destination);
    for (const node of [voice, rasp]) {
      node.start(at);
      node.stop(at + length);
    }
  }

  private horn(at: number): void {
    const length = between(this.random, 1.4, 2.2);
    const muffle = this.ctx.createBiquadFilter();
    muffle.type = 'lowpass';
    muffle.frequency.value = 520;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.035, at + 0.25);
    gain.gain.setValueAtTime(0.035, at + length - 0.4);
    gain.gain.linearRampToValueAtTime(0, at + length);
    muffle.connect(gain).connect(this.ctx.destination);
    for (const frequency of [146.8, 185]) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = frequency;
      osc.connect(muffle);
      osc.start(at);
      osc.stop(at + length);
    }
  }
}
