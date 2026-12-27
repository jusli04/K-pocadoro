// The pack opening: tear the foil, flip the cards one by one, see the full pull.
// Cards are already saved before this starts, so closing it early loses nothing.
import { cardFace } from './portrait.js';
import { TIERS } from './cards.js';
import { signature } from './signature.js';

const TEETH = 14; // zigzags along the torn edge
const STRIP = 15; // height of the tear-off strip, in % of the pack
const $ = (id) => document.getElementById(id);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rank = (card) => TIERS.indexOf(card.tier);

// Rarest last, like a real pack.
export const revealOrder = (cards) => [...cards].sort((a, b) => rank(a) - rank(b));

const zigzag = Array.from({ length: TEETH * 2 + 1 }, (_, i) => [(i / (TEETH * 2)) * 100, i % 2]);
const bodyEdge = `polygon(${zigzag.map(([x, up]) => `${x}% ${STRIP + (up ? 1.6 : 0)}%`).join(',')},100% 100%,0 100%)`;
const stripEdge = `polygon(0 0,100% 0,${zigzag.toReversed().map(([x, up]) => `${x}% ${STRIP + (up ? 1.6 : 0)}%`).join(',')})`;

const foil = (type) => `<span class="foil"><span class="crimp"></span>
  <svg viewBox="0 0 200 290" aria-hidden="true">
    <g class="rays">${Array.from({ length: 12 }, (_, i) => `<path d="M100 150L88 -40h24Z" transform="rotate(${i * 30} 100 150)"/>`).join('')}</g>
    <path d="M89 176h22l-4 72q-7 5-14 0Z" fill="#fff"/><path d="M90 192h20l-.7 9H90.700Z" class="band"/>
    <circle cx="100" cy="142" r="42" fill="#fff" opacity=".45"/><circle cx="100" cy="142" r="36" fill="#fff"/>
    <path d="M100 163c-26-17-21-36-9-36 5 0 8 4 9 7 1-3 4-7 9-7 12 0 17 19-9 36Z" class="band"/>
    <path d="M82 124q6-10 16-12" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".8"/>
  </svg>
  <strong>Pocadoro</strong><small>${type === 'album' ? 'Album: Rare or better inside' : '3 photocards'}</small>
  <span class="glint"></span><span class="crimp low"></span></span>`;

// Notes for each tier, all from one chord so any mix sounds good together.
const CHIMES = {
  common: [392, 587.33],
  rare: [392, 493.88, 587.33],
  epic: [392, 493.88, 587.33, 783.99],
  legendary: [392, 493.88, 587.33, 783.99, 987.77, 1174.66],
};

// One soft note, like a kalimba: a warm tone, a quiet overtone that fades
// quickly, and a fingertip tap on the first note.
function pluck(audio, out, hz, at, tap) {
  const soften = audio.createBiquadFilter();
  soften.type = 'lowpass';
  soften.frequency.value = 2400;
  soften.connect(out);
  for (const [ratio, volume, ring] of [[1, 0.11, 1.1], [2, 0.018, 0.45], [5.4, 0.012, 0.09]]) {
    const osc = audio.createOscillator();
    const level = audio.createGain();
    osc.frequency.value = hz * ratio;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(volume, at + 0.008); // no click at the start
    level.gain.exponentialRampToValueAtTime(0.0001, at + ring);
    osc.connect(level).connect(soften);
    osc.start(at);
    osc.stop(at + ring + 0.02);
  }
  if (!tap) return;
  const buffer = audio.createBuffer(1, audio.sampleRate * 0.04, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 3;
  const noise = audio.createBufferSource();
  const thud = audio.createBiquadFilter();
  const level = audio.createGain();
  thud.type = 'bandpass';
  thud.frequency.value = 480;
  level.gain.value = 0.14;
  noise.buffer = buffer;
  noise.connect(thud).connect(level).connect(out);
  noise.start(at);
}

// Noise for the foil tearing, chimes for the flips. Exported so it can be tested.
export function sound(audio, kind) {
  if (!audio) return;
  const now = audio.currentTime;
  const gain = audio.createGain();
  gain.connect(audio.destination);
  if (kind === 'tear') {
    const buffer = audio.createBuffer(1, audio.sampleRate * 0.35, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (Math.random() < 0.4 ? 1 : 0.25);
    const noise = audio.createBufferSource();
    const filter = audio.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2200;
    noise.buffer = buffer;
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    noise.connect(filter).connect(gain);
    noise.start(now);
    return;
  }
  gain.gain.value = 1;
  CHIMES[kind].forEach((hz, i) => pluck(audio, gain, hz, now + i * 0.095, i === 0));
}

// Draws a name onto a canvas stroke by stroke. Returns a function: call it with
// 0 to 1 to draw up to that point, and it tells you where the pen tip is.
function signer(canvas, name) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  const ink = '#ffe27a';
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.strokeStyle = ctx.fillStyle = ink;
  const sig = signature(name);

  if (!sig) { // other alphabets: uncover handwritten text from left to right
    let size = h * 0.3;
    const font = () => { ctx.font = `700 ${size}px Caveat, cursive`; };
    font();
    size *= Math.min(1, (w * 0.8) / ctx.measureText(name).width);
    font();
    const wide = ctx.measureText(name).width;
    const left = (w - wide) / 2;
    return (t) => {
      const x = left + wide * t;
      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, x, h);
      ctx.clip();
      ctx.fillText(name, left, h * 0.68);
      ctx.restore();
      return { x, y: h * 0.6 + Math.sin(t * 45) * size * 0.22, down: true };
    };
  }

  const scale = Math.min((w * 0.86) / sig.width, (h * 0.42) / sig.height);
  const left = (w - sig.width * scale) / 2;
  const top = h * 0.66 - (sig.height * scale) / 2;
  // One long list of steps. Hopping between strokes takes a moment too.
  const steps = [];
  let total = 0;
  let last = null;
  for (const stroke of sig.strokes) {
    stroke.forEach(([px, py], i) => {
      const p = [left + px * scale, top + py * scale];
      const far = last ? Math.hypot(p[0] - last[0], p[1] - last[1]) : 0;
      total += i ? far : far * 0.35 + w * 0.05;
      steps.push({ p, from: last, down: i > 0, end: total });
      last = p;
    });
  }
  let next = 0;
  return (t) => {
    while (next < steps.length && steps[next].end <= t * total + 1e-6) {
      const { p, from, down } = steps[next++];
      if (!down) continue;
      const slope = (p[1] - from[1]) / (Math.hypot(p[0] - from[0], p[1] - from[1]) || 1);
      ctx.lineWidth = w * (0.0095 + 0.008 * Math.max(0, slope)); // presses harder going down
      ctx.beginPath();
      ctx.moveTo(...from);
      ctx.lineTo(...p);
      ctx.stroke();
    }
    const s = steps[Math.min(next, steps.length - 1)];
    return { x: s.p[0], y: s.p[1], down: s.down };
  };
}

const PEN = `<svg class="pen" viewBox="0 0 60 200" aria-hidden="true"><path d="M30 200l-7-22h14Z" fill="#ffe27a"/><path d="M20 158h20l-3 21H23Z" fill="#e9e4ee"/>
  <rect x="14" y="30" width="32" height="130" rx="6" fill="#2b1a33"/><rect x="14" y="120" width="32" height="12" fill="#ffe27a"/><rect x="14" y="14" width="32" height="26" rx="9" fill="#ffe27a"/><rect x="20" y="42" width="6" height="74" rx="3" fill="#fff" opacity=".35"/></svg>`;

let run = 0; // goes up each opening, so an old animation knows to stop
let stage;

// type: 'pack', 'album', or null for a raffle prize with no pack to tear.
export function unbox({ title, type, cards, isNew, audio }) {
  const me = ++run;
  const active = () => me === run && $('reveal').open;
  const deck = revealOrder(cards);
  const note = (c) => `${c.tier.label}, ${isNew(c) ? 'new' : 'duplicate'}`;
  const say = (text) => { $('hint').textContent = text; };

  if (!stage) {
    stage = document.createElement('div');
    stage.id = 'stage';
    const hint = document.createElement('p');
    hint.id = 'hint';
    hint.setAttribute('role', 'status');
    $('pull').before(stage, hint);
  }

  function summary() {
    if (me !== run) return;
    run++;
    stage.hidden = true;
    $('all').hidden = true;
    $('close').hidden = $('pull').hidden = false;
    $('pulltitle').textContent = type ? 'Your pull' : title;
    say('');
    $('pull').classList.toggle('single', deck.length === 1);
    $('pull').innerHTML = deck.map((c, i) =>
      `<div class="got" style="animation-delay:${i * 90}ms"><div class="card">${cardFace(c)}</div><small>${note(c)}</small></div>`).join('');
    $('close').focus();
  }

  $('pulltitle').textContent = title;
  $('pull').hidden = $('close').hidden = true;
  stage.hidden = $('all').hidden = false;
  $('all').textContent = 'Skip';
  $('all').onclick = summary;
  $('reveal').showModal();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return summary();

  stage.className = type ? 'sealed' : 'dealt';
  stage.innerHTML = `<span class="flash"></span><div class="stack">${deck.map((c, i) => `
    <button class="flip" data-tier="${c.tier.id}" style="--i:${i};z-index:${deck.length - i}" inert aria-label="Flip card ${i + 1}">
      <span class="inner"><span class="back">poca</span>
      <span class="front full" data-tier="${c.tier.id}" style="--shine:1">${cardFace(c)}<span class="holo-layer"></span></span></span>
    </button>`).join('')}</div>
    ${type ? `<button class="booster ${type}-foil" aria-label="Tear the pack open">
      <span class="body" style="clip-path:${bodyEdge}">${foil(type)}</span>
      <span class="strip torn"><span style="clip-path:${stripEdge}">${foil(type)}</span></span>
      <span class="strip held"><span style="clip-path:${stripEdge}">${foil(type)}</span></span></button>` : ''}`;

  function deal(index) {
    const flips = [...stage.querySelectorAll('.flip')];
    const card = deck[index];
    const button = flips[index];
    stage.classList.remove('burst');
    button.inert = false;
    button.focus({ preventScroll: true });
    say(rank(card) >= 2 ? 'Something is glowing...' : 'Tap to flip');
    button.onclick = () => {
      button.onclick = null;
      button.classList.add('up');
      sound(audio, card.tier.id);
      if (rank(card) >= 1) {
        stage.dataset.burst = card.tier.id;
        stage.classList.remove('burst');
        void stage.offsetWidth; // restarts the animation
        stage.classList.add('burst');
      }
      say(`${card.member.name} ${card.version.label}: ${note(card)}`);
      button.setAttribute('aria-label', index < deck.length - 1 ? 'Next card' : 'See your pull');
      setTimeout(() => {
        button.onclick = () => {
          if (index === deck.length - 1) return summary();
          button.classList.add('gone');
          button.inert = true;
          deal(index + 1);
        };
      }, 450); // so a double tap doesn't skip past the card
    };
  }

  // A raffle win: the member signs a sealed card, then it opens under the ink.
  async function sign() {
    const card = deck[0];
    const button = stage.querySelector('.flip');
    button.classList.add('up', 'signing');
    button.setAttribute('aria-label', 'Your card is being signed');
    button.insertAdjacentHTML('beforeend', `<span class="sheet"><small>Fansign winner</small></span><canvas class="ink"></canvas>${PEN}`);
    const canvas = button.querySelector('.ink');
    const pen = button.querySelector('.pen');
    canvas.width = button.offsetWidth * 3;
    canvas.height = button.offsetHeight * 3;
    say('Someone is signing your card...');
    await document.fonts?.load('700 40px Caveat', card.member.name).catch(() => {});
    await wait(500);
    if (!active()) return;
    const draw = signer(canvas, card.member.name);
    const length = 3000;
    const start = performance.now();
    let t = 0;
    while (t < 1) {
      await new Promise(requestAnimationFrame);
      if (!active()) return;
      t = Math.min(1, (performance.now() - start) / length);
      const tip = draw(t);
      pen.style.opacity = 1;
      pen.style.transform = `translate(${tip.x / 3}px,${tip.y / 3 - (tip.down ? 0 : 7)}px) rotate(${32 + Math.sin(t * 40) * 4}deg)`;
    }
    pen.classList.add('away');
    await wait(550);
    if (!active()) return;
    sound(audio, card.tier.id);
    stage.dataset.burst = card.tier.id;
    stage.classList.add('burst');
    button.classList.add('signed-open');
    say(`${card.member.name} ${card.version.label}: ${note(card)}`);
    await wait(900);
    if (!active()) return;
    button.inert = false;
    button.setAttribute('aria-label', 'See your card');
    button.focus({ preventScroll: true });
    button.onclick = summary;
  }

  if (!type) return sign();

  const pack = stage.querySelector('.booster');
  const [torn, held] = [stage.querySelector('.torn'), stage.querySelector('.held')];
  let tear = 0;
  let from = null;
  let dragged = false;
  let opened = false;
  say('Swipe across the top to tear it open, or tap');
  setTear(0);
  pack.focus({ preventScroll: true });

  // 0 = sealed, 1 = torn all the way across.
  function setTear(value) {
    tear = value;
    held.style.clipPath = `inset(-20% -20% 0 ${tear * 100}%)`;
    torn.style.clipPath = `inset(-20% ${(1 - tear) * 100}% 0 -20%)`;
    torn.style.transformOrigin = `${tear * 100}% ${STRIP}%`;
    torn.style.transform = `rotate(${tear * 16}deg)`;
  }

  async function open() {
    if (opened) return;
    opened = true;
    sound(audio, 'tear');
    const start = performance.now();
    const begin = tear;
    while (tear < 1 && active()) {
      await new Promise(requestAnimationFrame);
      setTear(Math.min(1, begin + (performance.now() - start) / 320));
    }
    if (!active()) return;
    say('');
    stage.classList.add('opening');
    await wait(1150);
    if (!active()) return;
    stage.className = 'dealt';
    pack.remove();
    deal(0);
  }

  pack.onpointerdown = (e) => { from = e.clientX - tear * pack.offsetWidth; dragged = false; pack.setPointerCapture(e.pointerId); };
  pack.onpointermove = (e) => {
    if (from === null || opened) return;
    const next = (e.clientX - from) / pack.offsetWidth;
    if (Math.abs(next - tear) * pack.offsetWidth > 6) dragged = true;
    if (dragged && next > tear) setTear(Math.min(1, next)); // foil can't un-tear
    if (tear > 0.7) open();
  };
  pack.onpointerup = pack.onpointercancel = () => { from = null; };
  pack.onclick = () => { if (!dragged) open(); dragged = false; };
}