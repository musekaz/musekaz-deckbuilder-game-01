// TIDEBOUND — tiny generated sound.
// Every effect is a short WebAudio oscillator blip, built at run time: no
// audio files, no network. M toggles it. If the browser blocks audio
// before the first gesture, the calls simply do nothing.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ac() {
  if (muted) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function blip(freq, dur, type, vol, slideTo) {
  const audio = ac();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
  gain.gain.setValueAtTime(vol, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + dur);
}

export const sfx = {
  play: () => blip(520, 0.09, 'triangle', 0.12, 780),
  hit: () => blip(180, 0.12, 'sawtooth', 0.14, 90),
  block: () => blip(320, 0.08, 'sine', 0.1, 420),
  draw: () => blip(700, 0.05, 'sine', 0.06, 900),
  endTurn: () => blip(240, 0.14, 'triangle', 0.1, 160),
  win: () => { blip(523, 0.12, 'triangle', 0.12); setTimeout(() => blip(659, 0.12, 'triangle', 0.12), 110); setTimeout(() => blip(784, 0.2, 'triangle', 0.12), 220); },
  lose: () => blip(220, 0.4, 'sawtooth', 0.1, 70),
  pick: () => blip(880, 0.07, 'sine', 0.1, 1100),
};
