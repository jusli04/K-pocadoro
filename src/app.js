// The only file that touches the page. It connects timer + rewards + storage.
import * as T from './timer.js';
import { openPack, addCards, packForSession, nextPity, PITY_LIMIT, SESSIONS_PER_SET } from './rewards.js';
import { ENTRIES_NEEDED, MIN_MINUTES, addEntry, drawFansign, enterRaffle, winPercent } from './fansign.js';
import { ALL_CARDS, TIERS, VERSIONS, getCard, inSeason, loadLocalDeck } from './cards.js';
import { cardFace, esc, picture } from './portrait.js';
import { makeSand, grainOpacity, seededRandom } from './reveal.js';
import { load, save } from './storage.js';

const $ = (id) => document.getElementById(id);
const MIN = 60_000;
const NAMES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
let state = load();
let audio;
let filter = 'all'; // which card version the binder shows
let preview = false; // show every card without unlocking it

const focusMs = () => (state.length === 'demo' ? 10_000 : Number(state.length) * MIN);
const month = () => new Date().getMonth() + 1;
const newTimer = (mode) =>
  T.createTimer(mode, mode === 'focus' ? focusMs() : mode === 'short' ? 5 * MIN : 15 * MIN);
state.timer ??= newTimer('focus');

function update(patch) {
  state = { ...state, ...patch };
  save(state);
  render();
}

function chime() {
  if (!audio) return;
  [660, 880, 1320].forEach((hz, i) => {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const t = audio.currentTime + i * 0.16;
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0.15, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.4);
  });
}

function finish() {
  const { mode, durationMs, endsAt } = state.timer;
  chime();
  if (mode !== 'focus') {
    $('status').textContent = 'Break over. Ready for the next one?';
    return update({ timer: newTimer('focus') });
  }
  const finished = state.finished + 1;
  const pack = packForSession(finished);
  const minutes = Math.floor(durationMs / MIN); // demo sessions log 0
  $('status').textContent = `Session done. You earned ${pack === 'album' ? 'an album' : 'a pack'}${minutes >= MIN_MINUTES ? ` and a ${state.hobby} fansign entry` : ''}.`;
  update({
    finished,
    raffle: addEntry(state.raffle, state.hobby, minutes),
    packs: [...state.packs, pack],
    sessions: minutes ? [...state.sessions, { hobby: state.hobby, minutes, at: endsAt }] : state.sessions,
    timer: newTimer(pack === 'album' ? 'long' : 'short'),
  });
}

function equipButton(card) {
  const on = state.equipped === card.id;
  const label = `${on ? 'Unequip' : 'Equip'} ${card.member.name} ${card.version.label}`;
  return `${on ? '<strong>On timer</strong>' : ''}
    <button class="equip" data-id="${esc(card.id)}" aria-label="${esc(label)}">${on ? 'Unequip' : 'Equip'}</button>`;
}

function renderClock() {
  const t = state.timer;
  const left = T.getRemaining(t, Date.now());
  $('clock').textContent = T.formatTime(left);
  $('fill').style.transform = `scaleY(${1 - left / t.durationMs})`;
  const progress = T.getReveal(t, Date.now());
  drawSand(progress);
  setShine(progress);
  document.title = T.isRunning(t) ? `${T.formatTime(left)} ${NAMES[t.mode]}` : 'Pocadoro';
}

// A blank sheet over the card. drawSand() makes its grains see-through one by one.
const SHEET = [255, 246, 250]; // same colour as --paper in style.css
const sand = document.createElement('canvas');
sand.width = 250;
sand.height = 300;
sand.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
const pen = sand.getContext('2d');
const sheet = pen.createImageData(sand.width, sand.height);
for (let i = 0; i < sheet.data.length; i++) sheet.data[i] = SHEET[i % 4];
let sandTimes;
let sandSeed;

function drawSand(progress) {
  if (!coverId) return;
  const seed = `${coverId}:${state.finished}`; // a new pattern every session
  if (seed !== sandSeed) {
    sandTimes = makeSand(sand.width, sand.height, seededRandom(seed));
    sandSeed = seed;
  }
  sandTimes.forEach((time, i) => {
    sheet.data[i * 4 + 3] = 255 * (1 - grainOpacity(time, progress));
  });
  pen.putImageData(sheet, 0, 0);
}

// Holo shine for Epic and Legendary cards; the styles are in style.css.
// It sits under the sand, so it only glimmers where the photo has appeared.
const holo = document.createElement('div');
holo.className = 'holo-layer';
holo.innerHTML = [[14, 12], [82, 18], [24, 78], [70, 62], [90, 86], [48, 30]]
  .map(([x, y], i) => `<b style="left:${x}%;top:${y}%;animation-delay:${i * -0.45}s"></b>`).join('');
const frame = document.createElement('div');
frame.className = 'holo-frame';
$('album').append(frame);

function setShine(progress) {
  $('album').style.setProperty('--shine', progress.toFixed(3));
  $('album').classList.toggle('full', progress === 1);
}

// The card behind the timer. Null if nothing is equipped, or if that card's
// photo is no longer in the deck.
let coverId = null;
function renderCover() {
  const card = state.collection[state.equipped] ? getCard(state.equipped) : null;
  $('album').classList.toggle('equipped', Boolean(card));
  if ((card?.id ?? null) === coverId) return; // don't reload the same picture
  coverId = card?.id ?? null;
  $('cover').innerHTML = card ? picture(card) : '';
  if (card) $('cover').append(holo, sand);
  $('album').dataset.tier = card?.tier.id ?? '';
}

function render() {
  const t = state.timer;
  const running = T.isRunning(t);
  const started = running || t.remainingMs < t.durationMs;
  renderCover();
  renderClock();
  $('mode').textContent = t.mode === 'focus' ? state.hobby : NAMES[t.mode];
  $('go').textContent = running ? 'Pause' : started ? 'Resume' : 'Start';
  $('reset').textContent = t.mode === 'focus' ? 'Reset' : 'Skip break';
  $('length').value = state.length;
  $('length').disabled = $('hobby').disabled = started && t.mode === 'focus';

  const inSet = state.finished % SESSIONS_PER_SET;
  $('set').innerHTML = Array.from({ length: SESSIONS_PER_SET }, (_, i) =>
    `<li class="${i < inSet ? 'on' : ''}">${i === 3 ? 'Album' : 'Pack'}</li>`).join('');

  $('hobby').replaceChildren(...state.hobbies.map((h) => new Option(h, h, false, h === state.hobby)));
  $('open').disabled = !state.packs.length;
  $('open').textContent = !state.packs.length ? 'No packs yet'
    : `Open ${state.packs[0] === 'album' ? 'album' : 'pack'} (${state.packs.length} waiting)`;

  $('pity').textContent = `Packs until a guaranteed Legendary: ${Math.max(1, PITY_LIMIT + 1 - state.pity)}`;

  const owned = ALL_CARDS.filter((c) => state.collection[c.id]).length;
  $('preview').textContent = preview ? 'Show my cards' : 'Preview all';
  $('preview').setAttribute('aria-pressed', preview);
  $('count').textContent = `${owned} of ${ALL_CARDS.length} cards`;
  const shown = ALL_CARDS.filter((c) => filter === 'all' || c.version.id === filter);
  $('binder').innerHTML = [...new Set(shown.map((c) => c.member.group))].map((group) =>
    `<h3>${esc(group)}</h3><div class="grid">${shown.filter((c) => c.member.group === group).map((c) => {
      const n = state.collection[c.id];
      return n || preview ? `<div class="card">${cardFace(c)}${n > 1 ? `<em>x${n}</em>` : ''}${n ? equipButton(c) : ''}</div>`
        : `<div class="card empty"><b>${esc(c.member.name)}</b>${c.version.label}</div>`;
    }).join('')}</div>`).join('');

  $('raffles').replaceChildren(...state.hobbies.map((h) => {
    const n = state.raffle.entries[h] ?? 0;
    const row = document.createElement('li');
    const name = document.createElement('b');
    const info = document.createElement('span');
    const button = document.createElement('button');
    name.textContent = h;
    info.textContent = `Entries: ${n} (${ENTRIES_NEEDED} needed), ${winPercent(state.raffle.losses[h] ?? 0)}% chance`;
    button.textContent = 'Enter raffle';
    button.setAttribute('aria-label', `Enter ${h} raffle`);
    button.disabled = n < ENTRIES_NEEDED;
    button.onclick = () => runRaffle(h);
    row.append(name, info, button);
    return row;
  }));

  const since = Date.now() - 7 * 24 * 60 * MIN;
  const totals = {};
  for (const s of state.sessions) if (s.at > since) totals[s.hobby] = (totals[s.hobby] ?? 0) + s.minutes;
  const max = Math.max(1, ...Object.values(totals));
  $('week').replaceChildren(...state.hobbies.map((h) => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    const bar = document.createElement('div');
    const mins = document.createElement('b');
    name.textContent = h; // textContent, because the user typed it
    bar.style.width = `${((totals[h] ?? 0) / max) * 100}%`;
    mins.textContent = `${totals[h] ?? 0} min`;
    const track = document.createElement('div');
    track.append(bar);
    row.append(name, track, mins);
    return row;
  }));
}

$('go').onclick = () => {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound, no problem */ }
  const now = Date.now();
  const running = T.isRunning(state.timer);
  if (!running) $('status').textContent = '';
  update({ timer: running ? T.pause(state.timer, now) : T.start(state.timer, now) });
};
$('reset').onclick = () => update({ timer: newTimer('focus') });
$('length').onchange = (e) => {
  state.length = e.target.value;
  update(state.timer.mode === 'focus' ? { timer: newTimer('focus') } : {});
};
$('hobby').onchange = (e) => update({ hobby: e.target.value });
$('newhobby').value = state.draft;
$('newhobby').oninput = (e) => { state.draft = e.target.value; save(state); };
$('add').onsubmit = (e) => {
  e.preventDefault();
  const name = $('newhobby').value.trim();
  $('newhobby').value = '';
  if (!name) return;
  const locked = $('hobby').disabled;
  update({
    draft: '',
    hobbies: state.hobbies.includes(name) ? state.hobbies : [...state.hobbies, name],
    hobby: locked ? state.hobby : name,
  });
};

function reveal(title, ids, before) {
  $('pulltitle').textContent = title;
  $('pull').classList.toggle('single', ids.length === 1);
  $('pull').innerHTML = ids.map((id) =>
    `<button class="flip" aria-label="Reveal card"><span class="inner"><span class="back">poca</span>
     <span class="front">${cardFace(getCard(id))}</span></span><small>${getCard(id).tier.label}, ${before[id] ? 'duplicate' : 'new'}</small></button>`).join('');
  $('pull').querySelectorAll('.flip').forEach((b, i) => {
    b.onclick = () => {
      const c = getCard(ids[i]);
      b.classList.add('up');
      b.setAttribute('aria-label', `${c.member.name}, ${c.version.label}, ${c.tier.label}`);
    };
  });
  $('reveal').showModal();
}

$('open').onclick = () => {
  const [type, ...packs] = state.packs;
  const ids = openPack(type, ALL_CARDS, month(), Math.random, state.pity);
  const gotLegendary = ids.some((id) => getCard(id).tier.id === 'legendary');
  const before = state.collection;
  // Save the pull before the animation, so closing the tab can't lose cards.
  update({ packs, collection: addCards(before, ids), pity: nextPity(state.pity, gotLegendary) });
  reveal('Tap to reveal', ids, before);
};

function runRaffle(hobby) {
  const { won, raffle } = enterRaffle(state.raffle, hobby);
  if (!won) {
    $('result').textContent = `Not this time. You got a pack instead, and your next ${hobby} raffle has a ${winPercent(raffle.losses[hobby])}% chance.`;
    return update({ raffle, packs: [...state.packs, 'pack'] });
  }
  const before = state.collection;
  const id = drawFansign(ALL_CARDS, month());
  $('result').textContent = `You won the ${hobby} fansign!`;
  update({ raffle, collection: addCards(before, [id]) });
  reveal('You won the fansign!', [id], before);
}

// One listener for the whole binder, because its cards are redrawn often.
$('binder').onclick = (e) => {
  const button = e.target.closest('.equip');
  if (!button) return;
  const { id } = button.dataset;
  update({ equipped: state.equipped === id ? null : id });
  // Redrawing replaced the button, so give keyboard users their place back.
  [...$('binder').querySelectorAll('.equip')].find((b) => b.dataset.id === id)?.focus({ preventScroll: true });
};

$('preview').onclick = () => { preview = !preview; render(); };
$('all').onclick = () => $('pull').querySelectorAll('.flip').forEach((b) => b.click());
$('close').onclick = () => $('reveal').close();

function tick() {
  if (T.isDone(state.timer, Date.now())) finish();
  else if (T.isRunning(state.timer)) renderClock();
}
await loadLocalDeck();
const used = VERSIONS.filter((v) => ALL_CARDS.some((c) => c.version === v));
$('filter').append(...used.map((v) => new Option(v.label, v.id)));
$('filter').onchange = (e) => { filter = e.target.value; render(); };
$('odds').innerHTML = TIERS.map((t) => {
  const names = used.filter((v) => v.tier === t.id).map((v) =>
    v.label + (v.months ? (inSeason(v, month()) ? ' (in season)' : ' (out of season)') : ''));
  return `<li class="${t.id}"><b>${t.label} ${Math.round(t.chance * 100)}%</b>${names.join(', ') || 'No cards yet'}</li>`;
}).join('');
render();
tick();
setInterval(tick, 100);
document.addEventListener('visibilitychange', tick);