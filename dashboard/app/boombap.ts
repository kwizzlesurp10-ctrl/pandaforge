/** WebAudio boom-bap drop — synthesized, no samples. Mirrors extension/src/ui/boombap.ts. */
let ctx: AudioContext | null = null;
export function playBoomBap(vol = 0.3) {
  try {
    ctx ??= new AudioContext();
    const c = ctx;
    const out = c.createGain();
    out.gain.value = vol;
    out.connect(c.destination);
    const t0 = c.currentTime + 0.02;
    const s = 60 / 92 / 4;
    const noise = () => {
      const b = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate);
      const d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = c.createBufferSource();
      n.buffer = b;
      return n;
    };
    for (const i of [0, 7, 10]) {
      const o = c.createOscillator(), g = c.createGain(), t = t0 + i * s;
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      o.connect(g).connect(out);
      o.start(t);
      o.stop(t + 0.4);
    }
    for (const i of [4, 12]) {
      const n = noise(), f = c.createBiquadFilter(), g = c.createGain(), t = t0 + i * s;
      f.type = "bandpass";
      f.frequency.value = 1800;
      g.gain.setValueAtTime(0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
      n.connect(f).connect(g).connect(out);
      n.start(t);
    }
    for (let i = 0; i < 16; i += 2) {
      const n = noise(), f = c.createBiquadFilter(), g = c.createGain(), t = t0 + i * s + (i % 4 === 2 ? s * 0.12 : 0);
      f.type = "highpass";
      f.frequency.value = 7500;
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      n.connect(f).connect(g).connect(out);
      n.start(t);
    }
  } catch {
    /* autoplay policy */
  }
}
