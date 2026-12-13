// Synthesised sound: no audio files, just oscillators shaped into bells,
// ticks and soft thuds. The context opens on the first key or click, as
// browsers require, and M mutes everything.

let context = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const Factory = window.AudioContext || window.webkitAudioContext;
  if (!Factory) return;
  context = new Factory();
  master = context.createGain();
  master.gain.value = 0.5;
  master.connect(context.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ freq, end, type = 'sine', seconds = 0.18, gain = 0.16, delay = 0 }) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(30, end), start + seconds);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

function noiseBurst({ seconds = 0.12, gain = 0.1, delay = 0, low = 900 }) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const frames = Math.max(1, Math.floor(context.sampleRate * seconds));
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = low;
  const amp = context.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(master);
  source.start(start);
}

export const sfx = {
  step() { noiseBurst({ seconds: 0.05, gain: 0.025, low: 1400 }); },
  bump() { tone({ freq: 140, end: 90, type: 'triangle', seconds: 0.09, gain: 0.07 }); },
  seed(count) {
    const base = 660 * Math.pow(1.122, count);
    tone({ freq: base, seconds: 0.22, gain: 0.14 });
    tone({ freq: base * 1.5, seconds: 0.3, gain: 0.1, delay: 0.07 });
  },
  tool() {
    tone({ freq: 523, seconds: 0.16, gain: 0.11, type: 'triangle' });
    tone({ freq: 784, seconds: 0.24, gain: 0.11, type: 'triangle', delay: 0.08 });
  },
  unlock() {
    [392, 523, 659, 784].forEach((freq, i) => tone({ freq, seconds: 0.34, gain: 0.12, delay: i * 0.09 }));
    noiseBurst({ seconds: 0.3, gain: 0.04, low: 3200, delay: 0.1 });
  },
  hurt() {
    tone({ freq: 300, end: 120, type: 'sawtooth', seconds: 0.24, gain: 0.09 });
    noiseBurst({ seconds: 0.16, gain: 0.08, low: 700 });
  },
  gate() { tone({ freq: 196, end: 147, type: 'square', seconds: 0.14, gain: 0.035 }); },
  tick() { tone({ freq: 1175, seconds: 0.05, gain: 0.05 }); },
  clear() {
    [523, 659, 784, 1047].forEach((freq, i) => tone({ freq, seconds: 0.42, gain: 0.13, delay: i * 0.11 }));
  },
  over() {
    [392, 330, 262, 196].forEach((freq, i) => tone({ freq, seconds: 0.5, gain: 0.11, delay: i * 0.16, type: 'triangle' }));
  },
  dawn() {
    [262, 392, 523, 659, 784, 1047].forEach((freq, i) => tone({ freq, seconds: 0.7, gain: 0.12, delay: i * 0.13 }));
  },
};
