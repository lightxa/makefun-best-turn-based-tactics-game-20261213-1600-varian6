// audio.js — tiny WebAudio synth: plucked strings, lantern whooshes, tile clatter.
let ctx = null;
let muted = false;

export function toggleMute() { muted = !muted; return muted; }

function ac() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  try {
    const a = ac(), t = a.currentTime + delay;
    const o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(a.destination);
    o.start(t); o.stop(t + dur + 0.02);
  } catch { /* sound is decoration; never break the game for it */ }
}

function noise(dur, gain = 0.1, delay = 0, freq = 900) {
  if (muted) return;
  try {
    const a = ac(), t = a.currentTime + delay;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource(); src.buffer = buf;
    const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = a.createGain(); g.gain.value = gain;
    src.connect(f).connect(g).connect(a.destination);
    src.start(t);
  } catch { /* ignore */ }
}

export const sfx = {
  select: () => tone(660, 0.09, 'triangle', 0.07),
  move: () => { tone(392, 0.1, 'triangle', 0.06); tone(523, 0.12, 'triangle', 0.06, null, 0.07); },
  cut: () => { noise(0.16, 0.14, 0, 2400); tone(1180, 0.14, 'sawtooth', 0.04, 420); },
  shot: () => { noise(0.3, 0.08, 0, 700); tone(880, 0.3, 'sine', 0.07, 1320); },
  lob: () => { tone(300, 0.22, 'sine', 0.08, 620); noise(0.12, 0.12, 0.2, 1600); },
  gust: () => { noise(0.55, 0.16, 0, 480); noise(0.4, 0.1, 0.12, 820); },
  hit: () => { noise(0.14, 0.15, 0, 1100); tone(196, 0.16, 'square', 0.05, 130); },
  miss: () => tone(740, 0.18, 'sine', 0.05, 980),
  heal: () => { tone(659, 0.16, 'sine', 0.07); tone(988, 0.22, 'sine', 0.07, null, 0.1); },
  anchor: () => tone(262, 0.2, 'triangle', 0.09),
  crash: () => { noise(0.25, 0.18, 0, 600); tone(110, 0.25, 'square', 0.07, 70); },
  down: () => tone(520, 0.5, 'triangle', 0.09, 130),
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.34, 'triangle', 0.1, null, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.09, null, i * 0.16)),
  turn: () => tone(784, 0.1, 'triangle', 0.05),
};
