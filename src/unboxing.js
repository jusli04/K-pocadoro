// The pack opening: tear the foil, flip the cards one by one, see the full pull.
// Cards are already saved before this starts, so closing it early loses nothing.
import { cardFace } from './portrait.js';
import { TIERS } from './cards.js';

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

// Short noise burst for the tear, soft notes for the flips.
function sound(audio, kind) {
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
  const notes = { common: [520], rare: [520, 660], epic: [520, 660, 880], legendary: [520, 660, 880, 1040, 1320] }[kind];
  gain.gain.value = 0.09;
  notes.forEach((hz, i) => {
    const osc = audio.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = hz;
    osc.connect(gain);
    osc.start(now + i * 0.09);
    osc.stop(now + i * 0.09 + 0.16);
  });
}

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
      if (rank(card) >= 2) {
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

  if (!type) return deal(0);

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