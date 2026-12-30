// Generated WebAudio sounds — no audio files. Everything is synthesized:
// stone rumble, granite clacks, brush swishes and a soft score chime.

let ctx = null;
let master = null;
let rumble = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  return ctx;
}

function noiseBuffer(seconds) {
  const buf = ctx.createBuffer(1, Math.max(1, ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

export function playClack(strength, muted) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.09);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 2100 + Math.random() * 700;
  bp.Q.value = 7;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.12 + strength * 0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  src.connect(bp).connect(g).connect(master);
  src.start(t);

  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(1180 + strength * 500, t);
  osc.frequency.exponentialRampToValueAtTime(720, t + 0.07);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.05 + strength * 0.16, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(og).connect(master);
  osc.start(t);
  osc.stop(t + 0.1);
}

export function playRelease(muted) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.35);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(900, t);
  lp.frequency.exponentialRampToValueAtTime(240, t + 0.32);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.16, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
  src.connect(lp).connect(g).connect(master);
  src.start(t);
}

// Looping rumble whose gain follows the sliding stone's speed.
export function setRumble(speed, sweeping, muted) {
  if (muted || speed <= 0) {
    if (rumble) {
      try { rumble.src.stop(); } catch { /* already stopped */ }
      rumble = null;
    }
    return;
  }
  if (!ensureAudio()) return;
  if (!rumble) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(1.6);
    src.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0;
    src.connect(lp).connect(g).connect(master);
    src.start();
    rumble = { src, g, lp };
  }
  const level = Math.min(0.22, speed / 2400) * (sweeping ? 1.5 : 1);
  rumble.g.gain.setTargetAtTime(level, ctx.currentTime, 0.08);
  rumble.lp.frequency.setTargetAtTime(sweeping ? 950 : 420, ctx.currentTime, 0.1);
}

export function playChime(muted, happy = true) {
  if (muted || !ensureAudio()) return;
  const notes = happy ? [659.25, 783.99, 1046.5] : [523.25, 440, 349.23];
  notes.forEach((freq, i) => {
    const t = ctx.currentTime + i * 0.13;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
    osc.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + 0.6);
  });
}

export function playClick(muted) {
  if (muted || !ensureAudio()) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = 880;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
  osc.connect(g).connect(master);
  osc.start(t);
  osc.stop(t + 0.09);
}
