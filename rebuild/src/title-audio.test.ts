import assert from "node:assert/strict";
import { test } from "node:test";
import { TitleAudio } from "./title-audio.ts";

function fakeAudio() {
  const notes: number[] = [];
  const buses: { faded: boolean; disconnected: boolean }[] = [];
  const ctx = {
    currentTime: 0,
    state: "running",
    destination: {},
    resume: async () => {},
    createGain: () => {
      const info = { faded: false, disconnected: false };
      buses.push(info);
      const gain = {
        gain: {
          value: 0,
          setValueAtTime() {},
          exponentialRampToValueAtTime() {},
          setTargetAtTime() { info.faded = true; },
        },
        connect() { return gain; },
        disconnect() { info.disconnected = true; },
      };
      return gain;
    },
    createOscillator: () => ({
      type: "square", frequency: { value: 0 },
      connect(node: unknown) { return node; },
      start() { notes.push(this.frequency.value); },
      stop() {},
    }),
  };
  return { ctx, notes, buses };
}

test("music is silent until opted in, changes themes, and does not restart an unchanged cue", async () => {
  const fake = fakeAudio();
  let contexts = 0;
  const audio = new TitleAudio(() => { contexts++; return fake.ctx as unknown as AudioContext; });
  try {
    await audio.start("route");
    assert.equal(contexts, 0);
    assert.equal(fake.notes.length, 0);
    assert.equal(await audio.toggle(), true);
    const title = fake.notes[0];
    const beforeRoute = fake.notes.length;
    await audio.start("route");
    assert.ok(fake.notes.length > beforeRoute);
    assert.notEqual(fake.notes[beforeRoute], title);
    assert.equal(fake.buses[0].faded, true);
    const beforeSame = fake.notes.length;
    await audio.start("route");
    assert.equal(fake.notes.length, beforeSame);
    await audio.start("pursuit");
    assert.notEqual(fake.notes[beforeSame], fake.notes[beforeRoute]);
    const beforeSad = fake.notes.length;
    await audio.start("sad");
    assert.notEqual(fake.notes[beforeSad], fake.notes[beforeSame]);
    assert.equal(contexts, 1);
    audio.stop();
    assert.equal(audio.enabled, true);
    assert.equal(await audio.toggle(), false);
    const beforeMute = fake.notes.length;
    await audio.start("route");
    assert.equal(fake.notes.length, beforeMute);
  } finally { audio.stop(); }
});

test("stop invalidates a pending resume without starting a stale cue", async () => {
  const fake = fakeAudio();
  let resume!: () => void;
  fake.ctx.resume = () => new Promise<void>(resolve => { resume = resolve; });
  const audio = new TitleAudio(() => fake.ctx as unknown as AudioContext);
  const starting = audio.toggle();
  audio.stop();
  resume();
  await starting;
  assert.deepEqual(fake.notes, []);
  assert.equal(audio.enabled, true);
});
