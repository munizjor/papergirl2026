// Original arcade themes synthesized at runtime (no samples or external music).
// Muted by default. AudioContext begins only from a deliberate player gesture.
export type MusicCue = "title" | "route" | "pursuit" | "sad";

type Theme = {
  lead: number[];
  bass: number[];
  step: number;
  volume: number;
  leadTime: number;
  bassTime: number;
  percussion: boolean;
  leadWave: OscillatorType;
};
const THEMES: Record<MusicCue, Theme> = {
  title: {
    lead: [72, 76, 79, 74, 77, 0, 81, 79, 69, 72, 76, 74, 77, 81, 74, 0, 67, 71, 74, 76, 79, 76, 74, 71, 72, 77, 81, 79, 76, 74, 72, 0],
    bass: [48, 53, 45, 50, 43, 47, 53, 48],
    step: .145, volume: .14, leadTime: .13, bassTime: .20,
    percussion: true, leadWave: "square",
  },
  route: {
    // A lilting, syncopated major-key delivery loop with rests and soft bass.
    lead: [74, 0, 78, 81, 76, 0, 78, 0, 71, 74, 0, 78, 76, 74, 0, 69,
      76, 0, 81, 83, 81, 78, 0, 76, 73, 76, 0, 78, 74, 0, 69, 0],
    bass: [50, 50, 47, 47, 55, 55, 45, 50],
    step: .172, volume: .082, leadTime: .118, bassTime: .22,
    percussion: true, leadWave: "square",
  },
  pursuit: {
    // A tense arcade ostinato; no sampled siren or real-world tune.
    lead: [67, 70, 74, 70, 68, 71, 75, 71, 67, 70, 74, 77, 75, 71, 68, 0,
      67, 67, 74, 70, 68, 68, 75, 71, 65, 68, 72, 68, 62, 65, 69, 0],
    bass: [43, 44, 43, 44, 43, 44, 41, 38],
    step: .115, volume: .125, leadTime: .095, bassTime: .135,
    percussion: true, leadWave: "square",
  },
  sad: {
    // A sparse descending minor-key lament in a gentle triangle voice.
    lead: [69, 0, 67, 0, 64, 0, 0, 0, 65, 0, 64, 0, 60, 0, 0, 0,
      62, 0, 65, 0, 64, 0, 0, 0, 59, 0, 60, 0, 57, 0, 0, 0],
    bass: [45, 45, 41, 41, 38, 38, 40, 45],
    step: .235, volume: .105, leadTime: .40, bassTime: .42,
    percussion: false, leadWave: "triangle",
  },
};

export class TitleAudio {
  enabled = false;
  private context?: AudioContext;
  private bus?: GainNode;
  private timer?: ReturnType<typeof setInterval>;
  private cue?: MusicCue;
  private epoch = 0;

  private readonly createContext: () => AudioContext;
  constructor(createContext: () => AudioContext = () => new AudioContext()) {
    this.createContext = createContext;
  }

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
    // Brief attack and tapered release avoid clicks at each note.
    gain.gain.setValueAtTime(.0001, time);
    gain.gain.exponentialRampToValueAtTime(volume, time + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
    osc.connect(gain).connect(output);
    osc.start(time);
    osc.stop(time + duration + .02);
    osc.onended = () => { osc.disconnect(); gain.disconnect(); };
  }

  async start(cue: MusicCue = "title") {
    if (!this.enabled || this.cue === cue) return;
    this.stop();
    const epoch = ++this.epoch;
    this.cue = cue;
    try {
      this.context ??= this.createContext();
      const ctx = this.context;
      await ctx.resume();
      if (!this.enabled || epoch !== this.epoch) return;
      const theme = THEMES[cue];
      const bus = ctx.createGain();
      bus.gain.value = theme.volume;
      bus.connect(ctx.destination);
      this.bus = bus;
      let next = ctx.currentTime + .02;
      let beat = 0;
      const queue = () => {
        if (!this.enabled || epoch !== this.epoch || ctx.state !== "running") return;
        if (next < ctx.currentTime) next = ctx.currentTime + .02;
        while (next < ctx.currentTime + .15) {
          const i = beat++ % theme.lead.length;
          if (theme.lead[i]) this.tone(theme.lead[i], next, theme.leadTime, cue === "sad" ? .26 : .22, theme.leadWave, bus);
          if (i % 2 === 0) this.tone(theme.bass[Math.floor(i / 4)] + (i % 4 && cue !== "sad" ? 12 : 0), next, theme.bassTime, .3, "triangle", bus);
          if (theme.percussion && i % 2 === 1) this.tone(i % 4 === 1 ? 94 : 84, next, .025, .055, "square", bus);
          next += theme.step;
        }
      };
      queue();
      this.timer = setInterval(queue, 50);
    } catch (error) {
      if (epoch === this.epoch) this.stop();
      throw error;
    }
  }

  stop(immediate=false) {
    this.epoch++;
    this.cue = undefined;
    if (this.timer !== undefined) clearInterval(this.timer);
    this.timer = undefined;
    const bus = this.bus, ctx = this.context;
    if (bus && ctx) {
      if(immediate){bus.gain.value=0;bus.disconnect();}
      else{bus.gain.setTargetAtTime(.0001, ctx.currentTime, .08);setTimeout(() => bus.disconnect(), 450);}
    }
    this.bus = undefined;
  }

  horn() {
    if (!this.enabled || this.context?.state !== "running") return;
    this.tone(51, this.context.currentTime, .12, .025, "triangle", this.context.destination);
    this.tone(58, this.context.currentTime, .12, .02, "square", this.context.destination);
  }
}
