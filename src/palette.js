// Turns a photo's pixels into a colour theme. Pure maths, no page access.
// Colours are compared in OKLab, where distance matches what the eye sees:
// L = lightness (0 to 1), a and b = colour. Far from a=0, b=0 means vivid.

const toLinear = (v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
const toByte = (v) => Math.round(255 * Math.min(1, Math.max(0,
  v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));

export function rgbToLab(rgb) {
  const [r, g, b] = rgb.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function labToRgb([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(toByte);
}

const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const chroma = ([, a, b]) => Math.hypot(a, b);

// k-means: put every pixel with its nearest group, move each group to the
// average of its pixels, and repeat. Returns [{ rgb, share }], biggest first.
export function extractColors(data, groups = 8, rounds = 10) {
  const pixels = [];
  for (let i = 0; i < data.length; i += 4)
    if (data[i + 3] > 127) pixels.push(rgbToLab([data[i], data[i + 1], data[i + 2]]));
  if (!pixels.length) return [];

  // Start from colours that are far apart, so small bright details get a group.
  const centres = [pixels[0]];
  while (centres.length < groups) {
    let best = pixels[0];
    let bestGap = -1;
    for (const p of pixels) {
      const gap = Math.min(...centres.map((c) => distance(p, c)));
      if (gap > bestGap) { best = p; bestGap = gap; }
    }
    centres.push(best);
  }

  let counts;
  for (let round = 0; round < rounds; round++) {
    const sums = centres.map(() => [0, 0, 0]);
    counts = centres.map(() => 0);
    for (const p of pixels) {
      let nearest = 0;
      for (let c = 1; c < centres.length; c++)
        if (distance(p, centres[c]) < distance(p, centres[nearest])) nearest = c;
      counts[nearest]++;
      for (let i = 0; i < 3; i++) sums[nearest][i] += p[i];
    }
    sums.forEach((sum, c) => { if (counts[c]) centres[c] = sum.map((v) => v / counts[c]); });
  }

  // Drop tiny groups and join near-identical ones.
  const found = [];
  const sorted = centres.map((lab, c) => ({ lab, share: counts[c] / pixels.length }))
    .sort((x, y) => y.share - x.share);
  for (const group of sorted) {
    if (group.share < 0.015) continue;
    const twin = found.find((f) => distance(f.lab, group.lab) < 0.07);
    if (twin) twin.share += group.share;
    else found.push(group);
  }
  return found.sort((x, y) => y.share - x.share).slice(0, 6)
    .map(({ lab, share }) => ({ rgb: labToRgb(lab), share }));
}

// WCAG contrast: 1 = invisible, 21 = black on white. Text needs 4.5.
export function contrast(a, b) {
  const [x, y] = [a, b].map((c) => {
    const [r, g, bl] = c.map(toLinear);
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl + 0.05;
  });
  return Math.max(x, y) / Math.min(x, y);
}

const mostReadable = (bg, options) =>
  options.reduce((best, c) => (contrast(bg, c) > contrast(bg, best) ? c : best));

// Gives each colour a job. `main` is the index of the background colour.
export function buildTheme(colors, main = 0) {
  const labs = colors.map((c) => rgbToLab(c.rgb));
  const bg = labs[main] ?? labs[0];
  const left = colors.map((c, i) => ({ lab: labs[i], share: c.share })).filter((c) => c.lab !== bg);

  // Vivid colours win, then common ones. Skip any too close to a used colour.
  const pick = (used, fallback) => left
    .filter((c) => used.every((u) => distance(u, c.lab) > 0.14))
    .sort((x, y) => (chroma(y.lab) + 0.03) * y.share ** 0.25 - (chroma(x.lab) + 0.03) * x.share ** 0.25)[0]?.lab ?? fallback;
  const accent = pick([bg], [bg[0] > 0.55 ? bg[0] - 0.3 : bg[0] + 0.3, bg[1], bg[2]]);
  const pop = pick([bg, accent], [bg[0] > 0.8 ? 0.7 : 0.9, accent[1] * 0.6, accent[2] * 0.6]);

  // Panels and text keep a hint of the background's hue.
  const tint = (L, amount) => {
    const scale = amount / Math.max(chroma(bg), 0.02);
    return labToRgb([L, bg[1] * scale, bg[2] * scale]);
  };
  const ink = tint(0.23, 0.035);
  const paper = tint(0.975, 0.01);
  const textOn = (rgb) => {
    const soft = mostReadable(rgb, [ink, paper]);
    return contrast(rgb, soft) >= 4.5 ? soft : mostReadable(rgb, [[0, 0, 0], [255, 255, 255]]);
  };
  const [bgRgb, accentRgb, popRgb] = [bg, accent, pop].map(labToRgb);
  return {
    bg: bgRgb, accent: accentRgb, pop: popRgb, ink, paper,
    onBg: textOn(bgRgb), onAccent: textOn(accentRgb), onPop: textOn(popRgb),
  };
}
