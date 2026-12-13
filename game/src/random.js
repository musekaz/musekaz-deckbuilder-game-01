// TIDEBOUND — deterministic random numbers.
// A tiny mulberry32 generator plus the helpers the game needs (shuffle,
// pick, integer range). Combat and map generation take their rng from here
// so a fixed seed replays the same run, which is what the screenshot
// states and the self-test rely on.

export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

export function shuffle(rng, arr) {
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

// A card id is "baseId" or "baseId+" when upgraded. The base part is
// everything before a trailing "+".
export function baseIdOf(cardId) {
  return cardId.endsWith('+') ? cardId.slice(0, -1) : cardId;
}

export function isUpgraded(cardId) {
  return cardId.endsWith('+');
}
