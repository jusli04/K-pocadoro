// Sand reveal: pure maths, no page access.
// Every grain gets a number from 0 to 1, saying when in the session it appears.
// Grains near a cluster's centre go first, so the clusters grow and merge.

export const CLUSTERS = 14; // more = more, smaller patches
export const GRAIN = 0.16; // higher = more scattered, lower = smoother edges
export const SETTLE = 0.25; // higher = fills from the bottom more, like falling sand
export const FADE = 0.12; // how slowly each grain fades in

// Random numbers that repeat for the same text, so refreshing the page
// mid-session keeps the same pattern.
export function seededRandom(text) {
  let a = 0;
  for (const ch of text) a = (Math.imul(a, 31) + ch.codePointAt(0)) | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeSand(width, height, rng) {
  const centres = Array.from({ length: CLUSTERS }, () => ({
    x: rng(), y: rng(), delay: rng() * 0.3,
  }));
  const score = new Float32Array(width * height);
  for (let i = 0; i < score.length; i++) {
    const x = (i % width) / width;
    const y = Math.floor(i / width) / height;
    let nearest = Infinity;
    for (const c of centres) nearest = Math.min(nearest, Math.hypot(x - c.x, y - c.y) + c.delay);
    score[i] = nearest + rng() * GRAIN + (1 - y) * SETTLE;
  }
  // Turn scores into evenly spaced times, so half the session = half the picture.
  const order = Array.from(score.keys()).sort((a, b) => score[a] - score[b]);
  const times = new Float32Array(score.length);
  order.forEach((grain, place) => { times[grain] = place / score.length; });
  return times;
}

// How visible one grain is (0 to 1) when `progress` of the session is done.
export const grainOpacity = (time, progress) =>
  Math.min(1, Math.max(0, (progress * (1 + FADE) - time) / FADE));
