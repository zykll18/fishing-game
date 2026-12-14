// Tiny synthesized sound effects — no audio files, all WebAudio.
// Everything is created lazily on the first user gesture so the browser
// autoplay policy never blocks the game.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', gain = 0.16, slideTo = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const g = ac.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  toggleMute() { muted = !muted; return muted; },
  get muted() { return muted; },
  cast() { noise(0.28, { gain: 0.07, freq: 1600 }); tone(520, 0.22, { slideTo: 180, gain: 0.05 }); },
  splash() { noise(0.3, { gain: 0.16, freq: 700 }); },
  plip() { tone(880, 0.09, { slideTo: 420, gain: 0.07 }); },
  bite() { tone(1180, 0.12, { type: 'triangle', gain: 0.2 }); tone(1560, 0.16, { type: 'triangle', gain: 0.2, delay: 0.1 }); },
  hook() { noise(0.18, { gain: 0.14, freq: 1100 }); tone(300, 0.18, { slideTo: 640, gain: 0.1 }); },
  reelTick() { tone(1900, 0.03, { type: 'square', gain: 0.025 }); },
  snap() { noise(0.12, { gain: 0.2, freq: 2600 }); tone(1400, 0.25, { slideTo: 220, gain: 0.1 }); },
  escape() { tone(520, 0.35, { slideTo: 240, gain: 0.1 }); noise(0.3, { gain: 0.1, freq: 600, delay: 0.05 }); },
  caught(rare) {
    const notes = rare ? [659, 784, 988, 1319, 1568] : [659, 784, 988];
    notes.forEach((f, i) => tone(f, 0.22, { type: 'triangle', gain: 0.16, delay: i * 0.09 }));
  },
  coin() { tone(1568, 0.1, { type: 'square', gain: 0.06 }); tone(2093, 0.18, { type: 'square', gain: 0.06, delay: 0.07 }); },
  buy() { sfx.coin(); tone(1047, 0.2, { type: 'triangle', gain: 0.12, delay: 0.14 }); },
  denied() { tone(220, 0.18, { type: 'square', gain: 0.08 }); },
  dayEnd(won) {
    (won ? [523, 659, 784, 1047] : [392, 349, 311]).forEach((f, i) =>
      tone(f, 0.4, { type: 'triangle', gain: 0.14, delay: i * 0.16 }));
  },
};
