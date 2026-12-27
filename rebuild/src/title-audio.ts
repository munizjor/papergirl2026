// Original short arcade jingle synthesized at runtime (no samples or external music).
// Muted by default. AudioContext begins only from a deliberate player gesture.
export class TitleAudio {
  enabled = false;
  private context?: AudioContext;
  private bus?: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private beat = 0;
  private epoch = 0;
  async toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      try { await this.start(); } catch { this.enabled = false; this.stop(); }
    } else this.stop();
    return this.enabled;
  }
  private tone(note: number, time: number, duration: number, volume: number, type: OscillatorType, output: AudioNode) {
    const ctx = this.context!;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = 440 * 2 ** ((note - 69) / 12);
    gain.gain.setValueAtTime(volume, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    osc.connect(gain).connect(output); osc.start(time); osc.stop(time + duration + .02);
  }
  async start() {
    if (!this.enabled || this.timer !== undefined) return;
    const epoch = ++this.epoch;
    this.context ??= new AudioContext();
    const ctx = this.context;
    await ctx.resume();
    if (!this.enabled || epoch !== this.epoch) return;
    const bus = ctx.createGain();
    bus.gain.value = .14; bus.connect(ctx.destination); this.bus = bus;
    const lead = [72, 76, 79, 74, 77, 0, 81, 79, 69, 72, 76, 74, 77, 81, 74, 0, 67, 71, 74, 76, 79, 76, 74, 71, 72, 77, 81, 79, 76, 74, 72, 0];
    const bass = [48, 53, 45, 50, 43, 47, 53, 48];
    let next = ctx.currentTime + .02;
    this.beat = 0;
    const queue = () => {
      if (!this.enabled || ctx.state !== "running") return;
      if (next < ctx.currentTime) next = ctx.currentTime + .02;
      while (next < ctx.currentTime + .15) {
        const i = this.beat++ % lead.length;
        if (lead[i]) this.tone(lead[i], next, .13, .22, "square", bus);
        if (i % 2 === 0) this.tone(bass[Math.floor(i / 4)] + (i % 4 ? 12 : 0), next, .20, .3, "triangle", bus);
        if (i % 2 === 1) this.tone(i % 4 === 1 ? 94 : 84, next, .025, .07, "square", bus);
        next += .145;
      }
    };
    queue(); this.timer = setInterval(queue, 50);
  }
  stop() {
    this.epoch++;
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    const bus = this.bus, ctx = this.context;
    if (bus && ctx) {
      bus.gain.setTargetAtTime(.0001, ctx.currentTime, .08);
      setTimeout(() => bus.disconnect(), 450);
    }
    this.bus = undefined;
  }
  horn() {
    if (!this.enabled || this.context?.state !== "running") return;
    this.tone(51, this.context.currentTime, .12, .025, "triangle", this.context.destination);
    this.tone(58, this.context.currentTime, .12, .02, "square", this.context.destination);
  }
}
