/**
 * 🥁 Synthesized boom-bap drop — 100% WebAudio, zero samples, zero copyright.
 * Kick = pitched sine sweep, snare = filtered noise + body tone, hats = high-passed noise ticks, plus a sub "808" tail.
 */
let ctx: AudioContext | null = null;

function ac() {
  ctx ??= new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function noiseBuffer(c: AudioContext, seconds = 0.5) {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function kick(c: AudioContext, t: number, out: AudioNode) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(1, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.4);
}

function snare(c: AudioContext, t: number, out: AudioNode) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, 0.25);
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  const g = c.createGain();
  g.gain.setValueAtTime(0.7, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  n.connect(bp).connect(g).connect(out);
  n.start(t);
  const body = c.createOscillator();
  const bg = c.createGain();
  body.type = "triangle";
  body.frequency.setValueAtTime(190, t);
  bg.gain.setValueAtTime(0.4, t);
  bg.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  body.connect(bg).connect(out);
  body.start(t);
  body.stop(t + 0.12);
}

function hat(c: AudioContext, t: number, out: AudioNode, open = false) {
  const n = c.createBufferSource();
  n.buffer = noiseBuffer(c, 0.3);
  const hp = c.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 7500;
  const g = c.createGain();
  g.gain.setValueAtTime(0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + (open ? 0.22 : 0.05));
  n.connect(hp).connect(g).connect(out);
  n.start(t);
}

function sub808(c: AudioContext, t: number, out: AudioNode, freq = 55) {
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.setValueAtTime(freq * 1.6, t);
  o.frequency.exponentialRampToValueAtTime(freq, t + 0.05);
  g.gain.setValueAtTime(0.6, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 1);
}

/** One-bar drop at ~92 BPM with a swung hat. `intensity` 0..1 scales volume. */
export function playBoomBap(intensity = 0.6) {
  try {
    const c = ac();
    const master = c.createGain();
    master.gain.value = 0.35 * intensity;
    const comp = c.createDynamicsCompressor();
    master.connect(comp).connect(c.destination);
    const t0 = c.currentTime + 0.02;
    const s = 60 / 92 / 4; // 16th note
    const swing = s * 0.12;
    [0, 7, 10].forEach((i) => kick(c, t0 + i * s, master));
    [4, 12].forEach((i) => snare(c, t0 + i * s, master));
    for (let i = 0; i < 16; i += 2) hat(c, t0 + i * s + (i % 4 === 2 ? swing : 0), master, i === 14);
    sub808(c, t0 + 10 * s, master, 49);
  } catch {
    /* no audio context available (autoplay policy) */
  }
}

/** Short error "record scratch". */
export function playScratch() {
  try {
    const c = ac();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = "sawtooth";
    const t = c.currentTime;
    o.frequency.setValueAtTime(900, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 0.18);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + 0.22);
  } catch {
    /* ignore */
  }
}
