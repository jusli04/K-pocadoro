// The only file that touches the page. It connects timer + rewards + storage.
import * as T from './timer.js';
import { openPack, addCards, packForSession, nextPity, PITY_LIMIT, SESSIONS_PER_SET } from './rewards.js';
import { ENTRIES_NEEDED, MIN_MINUTES, addEntry, drawFansign, enterRaffle, winPercent } from './fansign.js';
import { ALL_CARDS, TIERS, VERSIONS, getCard, inSeason, loadLocalDeck } from './cards.js';
import { getCompanion, getLevel, phrase, formatMinutes } from './companion.js';
import { COPIES_NEEDED, ascend, ascensionStatus, frameArt, frameColors, groupColors } from './ascension.js';
import { addTry, getShow, hoursLeft, LIVE_MAX, CROWN_WINS, recordRound, showArt, SHOWS, stageStatus, tripleCrown, winDate } from './shows.js';
import { openStage, showCrown } from './stage.js';
import { cardStats, recordPulls } from './cardstats.js';
import { SLOTS, emptyPins, highlights, setPin, togglePin } from './pins.js';
import { createViewer } from './viewer.js';
import { bell, unbox } from './unboxing.js';
import { cardFace, esc, picture } from './portrait.js';
import { makeSand, grainOpacity, seededRandom } from './reveal.js';
import { extractColors, buildTheme } from './palette.js';
import { keep, kept, load, save as store } from './storage.js';
import { startCalendar } from './recap.js';
import { titleTag } from './titles.js';
import { startFocusMode } from './focusmode.js';
import { backupName, makeBackup, readBackup, summarize } from './backup.js';

const $ = (id) => document.getElementById(id);
const MIN = 60_000;
const NAMES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
// The animation lab changes cards and frames freely, so it never saves.
const LAB = location.hash === '#lab';
let focusMode; // set up once the deck has loaded
const save = LAB ? () => {} : store;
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

// Saved with each session, so stats survive even if the photo is removed later.
function equippedMember() {
  const card = state.collection[state.equipped] ? getCard(state.equipped) : null;
  return card ? { card: card.id, member: card.member.id, name: card.member.name } : {};
}

// Sound is a bonus: if it ever fails, the session must still be saved.
function ring(up, times) {
  try { if (audio) bell(audio, up, times); } catch (error) { console.warn('No chime:', error); }
}

function finish() {
  const { mode, durationMs, endsAt } = state.timer;
  ring(mode === 'focus', 2);
  if (mode !== 'focus') {
    $('status').textContent = 'Break over. Ready for the next one?';
    return update({ timer: newTimer('focus') });
  }
  const finished = state.finished + 1;
  const pack = packForSession(finished);
  const minutes = Math.floor(durationMs / MIN); // demo sessions log 0
  // A session with a member whose card has ascended also earns a music show try.
  const partner = minutes ? equippedMember().member : null;
  const stageOpen = partner && stageStatus({ id: partner }, ALL_CARDS, state);
  const earnsTry = Boolean(stageOpen?.open && stageOpen.next);
  const earned = [pack === 'album' ? 'an album' : 'a pack', minutes >= MIN_MINUTES && `a ${state.hobby} fansign entry`, earnsTry && 'a music show try'].filter(Boolean);
  $('status').textContent = `Session done. You earned ${earned.length > 1 ? `${earned.slice(0, -1).join(', ')} and ${earned.at(-1)}` : earned[0]}.`;
  update({
    finished,
    raffle: addEntry(state.raffle, state.hobby, minutes),
    packs: [...state.packs, pack],
    ...(earnsTry && { stage: addTry(state.stage, partner) }),
    sessions: minutes ? [...state.sessions, { hobby: state.hobby, minutes, at: endsAt, ...equippedMember() }] : state.sessions,
    timer: newTimer(pack === 'album' ? 'long' : 'short'),
  });
}

function equipButton(card) {
  const on = state.equipped === card.id;
  const label = `${on ? 'Unequip' : 'Equip'} ${card.member.name} ${card.version.label}`;
  return `${on ? '<strong>On timer</strong>' : ''}
    <button class="view" data-id="${esc(card.id)}" aria-label="${esc(`View ${card.member.name} ${card.version.label}`)}"></button>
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
  document.title = T.isRunning(t) ? `${T.formatTime(left)} ${t.mode === 'focus' ? state.hobby : NAMES[t.mode]}` : 'Pocadoro';
}

// A blank sheet over the card. drawSand() makes its grains see-through one by one.
const SHEET = [255, 246, 250]; // the default --paper in style.css
const sand = document.createElement('canvas');
sand.width = 250;
sand.height = 300;
sand.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
const pen = sand.getContext('2d');
const sheet = pen.createImageData(sand.width, sand.height);
function colorSheet(rgb) {
  for (let i = 0; i < sheet.data.length; i++) if (i % 4 < 3) sheet.data[i] = rgb[i % 4];
}
colorSheet(SHEET);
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

// Page colours taken from the equipped card. The maths is in palette.js.
const VARS = { bg: '--pink', accent: '--cherry', pop: '--butter', ink: '--ink', paper: '--paper', onBg: '--on-bg', onAccent: '--on-cherry', onPop: '--on-butter' };
let cardColors = [];
const swatches = document.createElement('div');
swatches.id = 'swatches';
$('open').before(swatches);

async function readColors(card) {
  const img = new Image();
  img.src = card.url ?? `data:image/svg+xml,${encodeURIComponent(
    picture(card).trim().replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg" width="110" height="160"'))}`;
  await img.decode();
  // A tiny copy is enough to find the colours, and keeps this fast.
  const small = document.createElement('canvas');
  small.width = 48;
  small.height = 64;
  const ctx = small.getContext('2d');
  ctx.drawImage(img, 0, 0, small.width, small.height);
  return extractColors(ctx.getImageData(0, 0, small.width, small.height).data);
}

async function loadColors(card) {
  cardColors = [];
  try {
    const colors = card ? await readColors(card) : [];
    if ((card?.id ?? null) !== coverId) return; // another card was equipped meanwhile
    cardColors = colors;
  } catch { /* unreadable picture: keep the default colours */ }
  applyTheme();
}

function applyTheme() {
  const on = state.matchColors !== false && cardColors.length > 0;
  const chosen = state.mainColor?.[coverId] ?? 0;
  const theme = on ? buildTheme(cardColors, chosen) : null;
  for (const [job, name] of Object.entries(VARS)) {
    if (theme) document.documentElement.style.setProperty(name, `rgb(${theme[job].join(' ')})`);
    else document.documentElement.style.removeProperty(name);
  }
  colorSheet(theme?.paper ?? SHEET);
  swatches.innerHTML = cardColors.length ? `<label><input type="checkbox" id="match" ${on ? 'checked' : ''}> Match card colors</label>
    ${on ? cardColors.map((c, i) => `<button type="button" data-i="${i}" aria-pressed="${i === chosen}" aria-label="Use color ${i + 1} as the background" style="background:rgb(${c.rgb.join(' ')})"></button>`).join('') : ''}` : '';
  renderClock();
}

swatches.onchange = (e) => {
  update({ matchColors: e.target.checked });
  applyTheme();
  $('match').focus();
};
swatches.onclick = (e) => {
  const { i } = e.target.dataset;
  if (i === undefined) return;
  update({ mainColor: { ...state.mainColor, [coverId]: Number(i) } });
  applyTheme();
  swatches.querySelector(`[data-i="${i}"]`).focus();
};

// Holo shine for Epic and Legendary cards; the styles are in style.css.
// It sits under the sand, so it only glimmers where the photo has appeared.
const holo = document.createElement('div');
holo.className = 'holo-layer';
holo.innerHTML = [[14, 12], [82, 18], [24, 78], [70, 62], [90, 86], [48, 30]]
  .map(([x, y], i) => `<b style="left:${x}%;top:${y}%;animation-delay:${i * -0.45}s"></b>`).join('');
// The angelic look for a final-ascension card: rays behind it, then a pearly
// gleam, feathers and specks of light on the photo. Styles are in style.css,
// which also turns the same pieces into the dark version for cyber groups.
const FEATHER = '<svg viewBox="0 0 24 60"><path d="M12 58C10 44 2 36 4 20 5 10 9 4 14 1c6 8 7 20 4 31-1 6-4 11-5 16Z" fill="#fffdf6"/><path d="M12.500 58C12 42 11 24 14 5" fill="none" stroke="#e8d6a8" stroke-width="1.200"/><path d="M5 30l7 6M4 21l8 7M18 28l-6 6M19 18l-6 7" stroke="#efe3c4" stroke-width="1"/></svg>';
const angel = document.createElement('div');
angel.className = 'angel';
angel.innerHTML = `<span class="gleam"></span>${Array.from({ length: 14 }, (_, i) =>
  `<i style="left:${(i * 37 + 6) % 100}%;--size:${4 + (i % 4) * 2}px;--sway:${i % 2 ? 14 : -14}px;animation-duration:${6 + (i % 5)}s;animation-delay:${i * -1.300}s"></i>`).join('')}
  ${[12, 46, 80].map((x, i) => `<em style="left:${x}%;--sway:${i % 2 ? -46 : 46}px;animation-duration:${11 + i * 2}s;animation-delay:${i * -4.500}s">${FEATHER}</em>`).join('')}`;
const aura = document.createElement('div');
aura.className = 'aura';
aura.innerHTML = '<span class="halo"></span><span class="beams"></span><span class="beams slow"></span>';
$('album').before(aura);
const bloom = document.createElement('div');
bloom.className = 'bloom';
$('album').after(bloom);
const followCard = new ResizeObserver(() => { // the card hides anything outside it, so the rays sit behind it
  const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = $('album');
  aura.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
  bloom.style.cssText = `left:${x + w / 2}px;top:${y + h / 2}px`;
  document.querySelector('.stage').style.setProperty('--card-top', `${y}px`); // the companion lines up with it
});
followCard.observe($('album'));
followCard.observe(document.querySelector('.stage')); // it also moves when the window changes height

const frame = document.createElement('div');
frame.className = 'holo-frame';
$('album').append(frame);

// Click the clock to slide a sheet up over the photo, and again to drop it.
const veil = document.createElement('div');
veil.className = 'veil';
$('cover').after(veil);
const coverButton = document.createElement('button');
coverButton.id = 'coverbutton';
coverButton.onclick = () => update({ covered: !state.covered });
$('album').append(coverButton);

function setShine(progress) {
  document.querySelector('.stage').style.setProperty('--shine', progress.toFixed(3));
  $('album').classList.toggle('full', progress === 1);
}

// The card behind the timer. Null if nothing is equipped, or if that card's
// photo is no longer in the deck.
let coverId = null;
function renderCover() {
  const card = state.collection[state.equipped] ? getCard(state.equipped) : null;
  $('album').classList.toggle('equipped', Boolean(card));
  $('album').classList.toggle('covered', Boolean(card && state.covered));
  coverButton.setAttribute('aria-label', state.covered ? 'Show the photocard' : 'Cover the photocard');
  coverButton.title = coverButton.getAttribute('aria-label');
  $('album').classList.toggle('ascended', Boolean(card && shownFrame(card)));
  $('album').classList.toggle('art', Boolean(card && usesArt(card)));
  $('album').classList.toggle('final', Boolean(card && shownFrame(card) === 2));
  $('album').classList.toggle('cyber', Boolean(card?.member.look === 'cyber' && shownFrame(card)));
  pixelFrame.style.cssText = card ? frameStyle(card) : '';
  const trophy = card && showWin(card);
  $('album').classList.toggle('onair', Boolean(trophy));
  const crown = trophy && tripleCrown(state.stage, card.member.id);
  $('album').classList.toggle('crowned', Boolean(crown));
  const art = trophy ? showArt(trophy.show, card.member.name, trophy.at, crown?.at) : '';
  if (art !== showFrame.shown) showFrame.innerHTML = showFrame.shown = art; // only redraw when it changes
  $('album').style.setProperty('--neon', card ? groupColors(card.member).main : '');
  if ((card?.id ?? null) === coverId) return; // don't reload the same picture
  coverId = card?.id ?? null;
  $('cover').innerHTML = card ? picture(card) : '';
  if (card) $('cover').append(holo, angel, sand);
  $('album').dataset.tier = card?.tier.id ?? '';
  loadColors(card);
}

// The companion panel beside the timer. The stats come from companion.js.
const companion = document.createElement('aside');
companion.id = 'companion';
companion.tabIndex = 0; // so keyboard users can bring it to full opacity too
companion.setAttribute('aria-label', 'Current card and companion');
document.querySelector('.stage').append(companion);

// Sits on the photo itself, so you're looking at the card when it ascends.
const ascendButton = document.createElement('button');
ascendButton.id = 'ascend';
ascendButton.textContent = 'Ascend';
ascendButton.hidden = true;
$('album').append(ascendButton);

// One person in the panel: photo, member level and progress. The current card
// and the companion both use it, so they carry the same weight.
function personHtml(title, name, minutes, card, worn) {
  const level = getLevel(minutes);
  return `<h2><small>${title}</small> <span class="named">${esc(name)}${worn ? ` ${titleTag(worn)}` : ''}</span></h2>
    <div class="who">${card ? `<span>${picture(card)}</span>` : ''}<p><b>Lv ${level.number}, ${level.name}</b>${formatMinutes(minutes)} together</p></div>
    <div class="meter"><div style="width:${level.progress * 100}%"></div></div>
    <p>${level.next ? `${formatMinutes(level.minutesLeft)} until Lv ${level.number + 1}, ${level.next}` : 'Highest level reached'}</p>`;
}

function renderCompanion() {
  const c = getCompanion(state.sessions);
  const equipped = state.collection[state.equipped] ? getCard(state.equipped) : null;
  const status = equipped && ascensionStatus(equipped, state);
  const same = Boolean(c && equipped && c.id === equipped.member.id);
  let html = '';
  let canPerform = false;

  if (status) {
    const { cardLevel, titles, worn } = cardStats(equipped, state, ALL_CARDS, month());
    const shown = shownFrame(equipped);
    const shows = stageStatus(equipped.member, ALL_CARDS, state);
    const trophy = showWin(equipped);
    canPerform = shows.open && Boolean(shows.next) && shows.tries > 0 && state.timer.mode !== 'focus';
    html += `<div class="part">${personHtml(same ? 'With your companion' : 'Now with', equipped.member.name, status.minutes, equipped, worn)}
      <div class="ascend"><b>${equipped.version.label} card, Lv ${cardLevel.number}</b>
      ${status.needs === null ? '<p>Fully ascended</p>' : `<p>${status.stage ? 'Final ascension' : 'Ascends'} at member Lv ${status.needs}${status.level >= status.needs ? ', reached' : ''}</p>
      <p>${status.copies >= COPIES_NEEDED ? `Spare copy ready (you have ${status.copies})` : 'Needs 1 spare copy of this card'}</p>
      ${status.ready ? `<p><b>${T.isRunning(state.timer) ? 'Ready when this session ends' : 'Press Ascend on the card'}</b> (${status.copies} copies to ${status.copies - 1})</p>` : ''}`}
      ${status.stage || shows.won.length ? `<label for="framepick">Frame</label><select id="framepick">${['No frame', 'Pixel frame', 'Final frame'].slice(0, status.stage + 1)
        .map((label, i) => `<option value="${i}" ${!trophy && i === shown ? 'selected' : ''}>${label}</option>`).join('')}
        ${shows.won.map(({ show, at }) => `<option value="${esc(show.id)}" ${trophy?.show === show ? 'selected' : ''}>${esc(show.name)}, ${winDate(at)}</option>`).join('')}</select>` : ''}
      ${titles.length ? `<label for="titlepick">Title</label><select id="titlepick"><option value="">No title</option>${titles.map((t) => `<option ${t.name === worn ? 'selected' : ''}>${t.name}</option>`).join('')}</select>` : ''}</div></div>
      ${shows.open ? stageHtml(shows) : ''}`;
  }
  if (c) {
    html += `<div class="part">${same ? '' : personHtml('Companion', c.name, c.minutes, getCard(c.card))}
      <ul>${c.most.slice(0, 4).map((m) => `<li>${esc(phrase(m.hobby))} <b>${esc(m.name)}</b> <small>${formatMinutes(m.minutes)}</small></li>`).join('')}</ul></div>`;
  } else {
    html += `<div class="part"><h2><small>Companion</small></h2><p>${equipped ? 'Finish' : 'Equip a card and finish'} a session of 15 minutes or more to meet yours.</p></div>`;
  }
  companion.innerHTML = html;
  companion.classList.toggle('ready', Boolean(status?.ready || canPerform));
  // Waits until the timer stops, so it never distracts you mid-session.
  ascendButton.hidden = !status?.ready || T.isRunning(state.timer);
}

// The group's pixel frame around the timer, for ascended cards.
const pixelFrame = document.createElement('div');
pixelFrame.className = 'pixel-frame';
$('album').append(pixelFrame);
const showFrame = document.createElement('div');
showFrame.className = 'show-frame';
$('album').append(showFrame);

// Which frame a card shows: 0 none, 1 pixel, 2 final. Newest unless you chose.
// A music show frame replaces both: showWin() finds it, and this returns 0.
const shownFrame = (card) => {
  const stage = Number(state.ascended?.[card.id] ?? 0);
  return showWin(card) ? 0 : Math.min(stage, Number(state.frameChoice?.[card.id] ?? stage) || 0);
};
const showWin = (card) => {
  const show = getShow(state.frameChoice?.[card.id]);
  const win = show && state.stage?.[card.member.id]?.wins[show.id];
  return win ? { show, at: win.at } : null;
};
const trophyHtml = (c, { show, at }) => `<div class="show-frame">${showArt(show, c.member.name, at, tripleCrown(state.stage, c.member.id)?.at)}</div>`;
const frameHtml = (c) => (showWin(c) ? trophyHtml(c, showWin(c)) : shownFrame(c)
  ? `<div class="pixel-frame${usesArt(c) ? ' art-frame' : ''}${shownFrame(c) === 2 ? ' final-frame' : ''}${c.member.look === 'cyber' ? `${usesArt(c) ? '' : ' cyber-frame'}${shownFrame(c) === 2 ? ' cyber-end' : ''}` : ''}" style="${frameStyle(c)}"></div>` : '');
const usesArt = (card) => shownFrame(card) === 2 && Boolean(card.member.frame);
const frameStyle = (card) => (usesArt(card)
  ? `--art:url('${encodeURI(decodeURI(card.member.frame)).replace(/'/g, '%27')}')`
  : `border-image-source:url('${frameArt(card.member, shownFrame(card) === 2)}')`);

companion.onchange = (e) => {
  if (e.target.id === 'titlepick') { wearTitle(state.equipped, e.target.value); $('titlepick').focus(); }
  if (e.target.id !== 'framepick') return;
  update({ frameChoice: { ...state.frameChoice, [state.equipped]: getShow(e.target.value) ? e.target.value : Number(e.target.value) } });
  $('framepick').focus();
};

// Each card remembers its own title. An empty name takes it off.
const wearTitle = (id, name) => update({ titleChoice: { ...state.titleChoice, [id]: name } });

// The music show part of the panel: the next show, and when you can perform.
function stageHtml({ next, votes, tries, won }) {
  if (!next) return `<div class="part"><h2><small>Music shows</small></h2><p>All ${won.length} shows won. That's a sweep!</p></div>`;
  const ready = tries > 0 && state.timer.mode !== 'focus';
  const sure = votes >= next.target;
  const help = ready ? `<button id="perform" class="main">Go on stage (${tries} ${tries === 1 ? 'try' : 'tries'})</button>`
    : `<p>${tries ? 'Perform on your next break.' : 'Your next focus session together earns a try.'}</p>`;
  return `<div class="part"><h2><small>Next music show</small> ${esc(next.name)}</h2>
    <div class="meter"><div style="width:${Math.min(100, (votes / next.target) * 100)}%"></div></div>
    <p>${votes.toLocaleString()} fan votes of ${next.target.toLocaleString()}</p>
    ${sure ? '<p>Your votes already cover it. Go and collect your win!</p>' : next.target - votes > LIVE_MAX ? `<p>${hoursLeft(votes, next)} more together until it's winnable</p>` : ''}
    ${won.length && won.length < CROWN_WINS ? `<p>${won.length} of ${CROWN_WINS} wins toward the Triple Crown</p>` : ''}
    ${help}</div>`;
}

// The lab uses this to replay the Triple Crown ending.
function playCrown(card, crown) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound, no problem */ }
  showCrown({ card, crown, audio, practice: true });
}

companion.onclick = (e) => { if (e.target.id === 'perform') perform(getCard(state.equipped)); };

function perform(card, practice) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound, no problem */ }
  const { next, votes } = stageStatus(card.member, ALL_CARDS, state);
  const show = practice ?? next;
  if (!show) return;
  openStage({
    card, show, audio, practice: Boolean(practice), step: SHOWS.indexOf(show),
    votes: practice ? Math.round(show.target - LIVE_MAX * 0.7) : votes,
    group: [...new Set(ALL_CARDS.filter((c) => c.member.group === card.member.group).map((c) => c.member.name))],
    done(live) {
      const at = Date.now();
      if (practice) {
        const score = Math.round(show.target - LIVE_MAX * 0.7) + live;
        return { won: score >= show.target, score, at, tries: 0 };
      }
      const result = recordRound(state.stage, card.member.id, show, votes, live, at);
      update({ stage: result.stage, ...(result.won && { covered: false, frameChoice: { ...state.frameChoice, [card.id]: show.id } }) });
      $('status').textContent = result.won ? `${card.member.name} won ${show.name}!` : '';
      const wins = Object.keys(result.stage[card.member.id].wins).length;
      return { ...result, at, tries: result.stage[card.member.id].tries, crown: result.won && wins === CROWN_WINS ? tripleCrown(result.stage, card.member.id) : null };
    },
  });
}

ascendButton.onclick = () => {
  const card = getCard(state.equipped);
  const changes = ascend(card, state); // saved first, so closing the tab loses nothing
  const final = changes.ascended[card.id] === 2;
  const firstTime = !stageStatus(card.member, ALL_CARDS, state).open; // opens the music shows, with a try to start
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) ceremony(card, final);
  update({ ...changes, ...(firstTime && { stage: addTry(state.stage, card.member.id) }), covered: false, frameChoice: { ...state.frameChoice, [card.id]: changes.ascended[card.id] } });
  $('status').textContent = `${card.member.name} ${card.version.label} ${final ? 'reached the final ascension' : 'ascended'}!`;
  ring(true, 1);
};

// Pixels fly in from all over, settle around the edge, then become the frame.
// For the final ascension, the old frame shatters into them first.
// Try other numbers live at localhost:3000/#lab
const CEREMONY = {
  pixel: { length: 1300, pixels: 90, size: 16 },
  final: { length: 2100, pixels: 150, size: 16, burst: 0.45, clear: 700 }, // burst: share of the ceremony the glow takes
};
let ceremonyRun = 0;
async function ceremony(card, final) {
  const me = ++ceremonyRun;
  const album = $('album');
  const { length, pixels: count, size } = final ? CEREMONY.final : CEREMONY.pixel;
  const colors = [...frameColors(card.member), ...(final ? (card.member.look === 'cyber' ? ['#0a0614', '#5b1fb8', '#d9a6ff'] : ['#fff3d6', '#ffc9dc', '#cfc6ff']) : [])];
  album.querySelectorAll('.pixel').forEach((p) => p.remove());
  album.classList.remove('ascended-now');
  album.classList.add('ascending');
  [bloom, aura, angel, album].forEach((el) => el.getAnimations().forEach((a) => a.cancel())); // if replayed early
  await null; // let the new frame's layout settle, then measure the card
  const { offsetWidth: w, offsetHeight: h } = album;
  const flights = Array.from({ length: count }, (_, i) => {
    let d = (i / count) * 2 * (w + h); // distance walked around the edge
    let spot;
    if (d < w) spot = [d, 0];
    else if ((d -= w) < h) spot = [w - size, d];
    else if ((d -= h) < w) spot = [w - d, h - size];
    else spot = [0, h - (d - w)];
    const pixel = document.createElement('i');
    pixel.className = 'pixel';
    pixel.style.cssText = `background:${colors[i % colors.length]};left:${spot[0]}px;top:${spot[1]}px;width:${size}px;height:${size}px`;
    album.append(pixel);
    const from = `translate(${Math.random() * w - spot[0]}px,${Math.random() * h - spot[1]}px)`;
    return pixel.animate([
      final ? { transform: 'none', opacity: 1 } : { transform: `${from} scale(0)`, opacity: 0 },
      { transform: `${from} scale(1.5) rotate(${final ? 180 : 0}deg)`, opacity: 1, offset: final ? 0.45 : 0.3 },
      { transform: 'none', opacity: 1 },
    ], { duration: length, delay: final ? 0 : i * 9, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both' }).finished;
  });
  if (final) { // the glow bursts from the centre and blows the old frame apart
    const burst = { duration: length * CEREMONY.final.burst, easing: 'cubic-bezier(.2,.7,.3,1)' };
    bloom.animate([
      { transform: 'scale(0)', opacity: 1 },
      { transform: 'scale(.5)', opacity: 0.9, offset: 0.45 },
      { transform: 'scale(.95)', opacity: 0 },
    ], burst);
    aura.animate([{ transform: 'scale(0)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: 'scale(1.08)', offset: 0.75 }, { transform: 'none' }], burst);
    album.animate([{ boxShadow: '10px 10px 0 var(--ink)', borderColor: 'var(--ink)' }, {}], burst);
    angel.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, {}], { duration: length });
  }
  // Waiting for the animations themselves, not a timer, keeps slow motion in step.
  await Promise.allSettled(flights);
  if (me !== ceremonyRun) return;

  // Swap the pixels for the frame, behind a white flash.
  album.style.setProperty('--flash', `${final ? CEREMONY.final.clear : 1100}ms`);
  album.querySelectorAll('.pixel').forEach((p) => p.remove());
  album.classList.remove('ascending');
  album.classList.add('ascended-now');
  const ending = album.getAnimations({ subtree: true })
    .filter((a) => ['snap', 'whiteout'].includes(a.animationName)).map((a) => a.finished);
  await Promise.allSettled(ending);
  if (me === ceremonyRun) album.classList.remove('ascended-now');
}

// The binder: five pinned cards on top, then one of three views below.
// 'compact' has a row of five per group, 'all' has everything, 'pins' has
// just the pins.
const VIEWS = { pins: 'Pins only', compact: 'Compact', all: 'Everything' };
let picking = null; // the pin slot being filled, or null
const pinned = document.createElement('div');
pinned.id = 'pins';
$('binder').before(pinned);
const viewPicker = document.createElement('div');
viewPicker.id = 'views';
viewPicker.setAttribute('role', 'group');
viewPicker.setAttribute('aria-label', 'Binder view');
viewPicker.innerHTML = Object.entries(VIEWS).map(([id, label]) => `<button data-view="${id}">${label}</button>`).join('');
$('filter').before(viewPicker);

function binderCard(c) {
  const n = state.collection[c.id];
  return `<div class="card">${cardFace(c)}${n > 1 ? `<em>x${n}</em>` : ''}${n ? frameHtml(c) : ''}${n ? equipButton(c) : ''}</div>`;
}

// A pin whose photo was removed from the deck shows as an empty slot.
const pinIds = () => state.pins ?? emptyPins();
const pinCards = () => pinIds().map((id) => (id && state.collection[id] ? getCard(id) ?? null : null));

function renderBinder() {
  const view = picking !== null || preview ? 'all' : state.binderView ?? 'compact';
  viewPicker.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.view === (state.binderView ?? 'compact')));
  $('filter').hidden = view === 'pins';

  pinned.innerHTML = `<h3>Pinned</h3><div class="five">${pinCards().map((c, i) => `<div class="slot${i === picking ? ' picking' : ''}">
    ${c ? binderCard(c) : `<button class="add" data-slot="${i}" aria-label="Pin a card in slot ${i + 1}"><b>+</b>Pin a card</button>`}
    ${c ? `<button class="change" data-slot="${i}" aria-label="Change ${esc(c.member.name)} in slot ${i + 1}">Change</button>` : ''}</div>`).join('')}</div>
    ${picking === null ? '' : `<p class="picker" role="status">Choose a card below for slot ${picking + 1} <button data-cancel>Cancel</button></p>`}`;

  if (view === 'pins') { $('binder').innerHTML = ''; return; }
  // Only cards you own, unless Preview all is on.
  const shown = ALL_CARDS.filter((c) => (filter === 'all' || c.version.id === filter)
    && (state.collection[c.id] || (preview && picking === null)));
  const groups = [...new Set(shown.map((c) => c.member.group))];
  const folding = view === 'all'; // here a group folds down to just its heading
  const anyOpen = groups.some((g) => !state.closedGroups?.[g]);
  $('binder').innerHTML = (folding && groups.length > 1 ? `<div class="foldall"><button data-foldall="${anyOpen}">${anyOpen ? 'Collapse all groups' : 'Open all groups'}</button></div>` : '') + (groups.map((group) => {
    const cards = shown.filter((c) => c.member.group === group);
    const open = folding ? !state.closedGroups?.[group] : Boolean(state.openGroups?.[group]);
    const owned = cards.filter((c) => state.collection[c.id]).length;
    const count = `${owned < cards.length ? `${owned} of ` : ''}${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`;
    const canFold = view === 'compact' && cards.length > SLOTS;
    if (folding) {
      return `<div class="foldable"><h3 class="group"><button class="fold" data-group="${esc(group)}" aria-expanded="${open}"><i aria-hidden="true"></i>${esc(group)} <small>${count}</small></button></h3>
        ${open ? `<div class="grid">${cards.map(binderCard).join('')}</div>` : ''}</div>`;
    }
    return `<div class="group"><h3>${esc(group)}</h3><span>${count}</span>
      ${canFold ? `<button class="fold" data-group="${esc(group)}" aria-expanded="${open}">${open ? 'Show less' : `Show all ${cards.length}`}</button>` : ''}</div>
      <div class="${open ? 'grid' : 'five'}">${(open ? cards : highlights(cards, state)).map(binderCard).join('')}</div>`;
  }).join('') || `<p class="none">${Object.values(state.collection).some(Boolean) ? 'No cards of this type yet.' : 'Your binder is empty. Finish a focus session and open a pack to get your first cards.'}</p>`);
}

function render() {
  const t = state.timer;
  const running = T.isRunning(t);
  const started = running || t.remainingMs < t.durationMs;
  renderCover();
  renderCompanion();
  renderClock();
  $('mode').textContent = t.mode === 'focus' ? state.hobby : NAMES[t.mode];
  $('go').textContent = running ? 'Pause' : started ? 'Resume' : 'Start';
  document.body.classList.toggle('insession', running && t.mode === 'focus'); // dims the options, see style.css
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
  renderBinder();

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
  focusMode?.sync();
  renderBackup();
  drawCalendar();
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

function toggleTimer() {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound, no problem */ }
  const now = Date.now();
  const running = T.isRunning(state.timer);
  if (!running) { $('status').textContent = ''; focusMode?.started(); }
  update({ timer: running ? T.pause(state.timer, now) : T.start(state.timer, now) });
}
$('go').onclick = toggleTimer;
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

function reveal(title, type, ids, before, letter) {
  try { audio ??= new AudioContext(); audio.resume(); } catch { /* no sound, no problem */ }
  unbox({ title, type, cards: ids.map(getCard), isNew: (c) => !before[c.id], audio, letter });
}

$('open').onclick = () => {
  const [type, ...packs] = state.packs;
  const ids = openPack(type, ALL_CARDS, month(), Math.random, state.pity);
  const gotLegendary = ids.some((id) => getCard(id).tier.id === 'legendary');
  const before = state.collection;
  // Save the pull before the animation, so closing the tab can't lose cards.
  const sources = ids.map((id, i) => (state.pity >= PITY_LIMIT && i === ids.length - 1 ? 'pity' : type));
  update({
    packs, collection: addCards(before, ids), pity: nextPity(state.pity, gotLegendary),
    ...recordPulls(state, ids, sources, Date.now()),
  });
  reveal(type === 'album' ? 'New album' : 'New pack', type, ids, before);
};

function runRaffle(hobby) {
  const { won, raffle } = enterRaffle(state.raffle, hobby);
  const chance = winPercent(raffle.losses[hobby]);
  const before = state.collection;
  const ids = won ? [drawFansign(ALL_CARDS, month())] : [];
  // Saved before the envelope opens, so closing it early loses nothing.
  if (won) update({ raffle, collection: addCards(before, ids), ...recordPulls(state, ids, ['raffle'], Date.now()) });
  else update({ raffle, packs: [...state.packs, 'pack'] });
  $('result').textContent = '';
  // Don't spoil it: the page only says what happened once the envelope is closed.
  $('reveal').addEventListener('close', () => {
    $('result').textContent = won ? `You won the ${hobby} fansign!`
      : `Not this time. You got a pack instead, and your next ${hobby} raffle has a ${chance}% chance.`;
  }, { once: true });
  reveal('You won the fansign!', null, ids, before, { hobby, won, chance });
}

// One listener for the whole binder, because its cards are redrawn often.
const shelf = document.querySelector('.shelf');
shelf.addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const { id, slot, view, group, foldall } = button.dataset;
  if (view) { picking = null; preview = false; return update({ binderView: view }); }
  if (foldall !== undefined) {
    const every = Object.fromEntries(ALL_CARDS.map((c) => [c.member.group, foldall === 'true']));
    update({ closedGroups: every });
    return shelf.querySelector('[data-foldall]')?.focus({ preventScroll: true });
  }
  if (group !== undefined) {
    const box = button.closest('.foldable');
    const past = box?.getBoundingClientRect().top < 0; // you had scrolled into this group
    const which = box ? 'closedGroups' : 'openGroups';
    update({ [which]: { ...state[which], [group]: !state[which]?.[group] } });
    const again = [...shelf.querySelectorAll('.fold')].find((b) => b.dataset.group === group);
    if (past) again?.closest('.foldable').scrollIntoView({ block: 'start' });
    return again?.focus({ preventScroll: true });
  }
  if (slot !== undefined) {
    picking = Number(slot);
    render();
    return pinned.querySelector('[data-cancel]').focus({ preventScroll: true });
  }
  if ('cancel' in button.dataset) return stopPicking();
  if (!id) return;
  if (picking !== null) { // any click on a card fills the slot
    const chosen = picking;
    state.pins = setPin(pinIds(), chosen, id);
    save(state);
    return stopPicking(chosen);
  }
  if (button.matches('.view')) return openViewer(id);
  update({ equipped: state.equipped === id ? null : id });
  focusCard('.equip', id);
});
addEventListener('keydown', (e) => { if (e.key === 'Escape' && picking !== null) stopPicking(); });

function stopPicking(slot = picking) {
  picking = null;
  render();
  pinned.scrollIntoView({ block: 'nearest' });
  pinned.querySelector(`[data-slot="${slot}"]`)?.focus({ preventScroll: true });
}

// Redrawing the binder replaces its buttons, so give keyboard users their place back.
function focusCard(kind, id) {
  [...shelf.querySelectorAll(kind)].find((b) => b.dataset.id === id)?.focus({ preventScroll: true });
}

const openViewer = createViewer({
  state: () => state,
  cards: () => ALL_CARDS,
  // What the arrow keys go through: your pins in that view, or else every card
  // you own of the type you're looking at, even in groups showing just a row.
  owned: (id) => {
    const pins = pinCards().filter(Boolean);
    if (state.binderView === 'pins' && !preview) return pins;
    const cards = ALL_CARDS.filter((c) => state.collection[c.id] && (filter === 'all' || c.version.id === filter));
    return cards.some((c) => c.id === id) ? cards : pins;
  },
  pin: (id) => (pinIds().includes(id) ? 'pinned' : togglePin(pinIds(), id) ? 'free' : 'full'),
  togglePin: (id) => { const pins = togglePin(pinIds(), id); if (pins) update({ pins }); },
  month,
  frame: (c) => ({ html: frameHtml(c), stage: shownFrame(c) }),
  wins: (c) => stageStatus(c.member, ALL_CARDS, state).won,
  canAscend: (c) => ascensionStatus(c, state).ready,
  equip: (id) => update({ equipped: id }),
  wearTitle: (id, name) => wearTitle(id, name),
  saveNote: (id, text) => { state.notes = { ...state.notes, [id]: text }; save(state); },
  toTimer: () => $('album').scrollIntoView({ block: 'center' }),
  closed: (id) => focusCard('.view', id),
});

$('preview').onclick = () => { preview = !preview; picking = null; render(); };
$('close').onclick = () => $('reveal').close();

function tick() {
  if (T.isDone(state.timer, Date.now())) finish();
  else if (T.isRunning(state.timer)) renderClock();
}
await loadLocalDeck();

if (!LAB) focusMode = startFocusMode({ state: () => state, set: (on) => update({ focusMode: on }), toggle: toggleTimer });
const drawCalendar = LAB ? () => {} : startCalendar($('week'), { state: () => state, card: getCard });

// ---- Backup and restore. Hidden in the lab, where the progress isn't real. ----
const day = (at) => new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
const backupBox = document.createElement('div');
backupBox.className = 'backup';
backupBox.innerHTML = `<h2>Your progress</h2><p id="backupinfo"></p>
  <div class="row"><button id="backup" class="main">Save backup</button><button id="restore">Restore from a file</button><button id="undo">Undo last restore</button></div>
  <input type="file" id="backupfile" accept=".json,application/json" hidden><p id="backupstatus" role="status"></p>`;
const restoreBox = document.createElement('dialog');
restoreBox.id = 'restorebox';
restoreBox.setAttribute('aria-label', 'Restore your progress');
if (!LAB) {
  document.querySelector('.weekly').append(backupBox);
  document.body.append(restoreBox);
  $('undo').hidden = !kept('before-restore');
  $('backup').onclick = () => {
    const now = Date.now();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([makeBackup(state, now)], { type: 'application/json' }));
    link.download = backupName(now);
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    keep('last-backup', { at: now, sessions: state.sessions.length });
    $('backupstatus').textContent = `Saved ${link.download} to your downloads. Keep a copy somewhere safe, like a cloud drive.`;
    renderBackup();
  };
  $('restore').onclick = () => $('backupfile').click();
  $('backupfile').onchange = async (e) => {
    const [file] = e.target.files;
    e.target.value = ''; // so the same file can be picked twice
    if (!file) return;
    try {
      const { savedAt, state: saved } = readBackup(await file.text());
      askRestore(saved, savedAt ? `Backup, ${day(savedAt)}` : 'Backup');
    } catch (error) { $('backupstatus').textContent = error.message; }
  };
  $('undo').onclick = () => {
    const old = kept('before-restore');
    if (old) askRestore(readBackup(JSON.stringify(old)).state, 'Before the restore');
  };
}

function renderBackup() {
  if (LAB) return;
  const last = kept('last-backup');
  const since = last ? state.sessions.length - last.sessions : 0;
  $('backupinfo').textContent = !last ? 'Everything you earn is saved in this browser only. A backup file keeps it safe, and moves it to another computer.'
    : `Last backup: ${day(last.at)}${since > 0 ? `, ${since} ${since === 1 ? 'session' : 'sessions'} ago` : ''}. Photos aren't included, only your progress.`;
}

// Shows both sets of progress side by side before anything is replaced.
function askRestore(saved, label) {
  const mine = summarize(state);
  const theirs = summarize(saved);
  const missing = Object.keys(saved.collection).filter((id) => !getCard(id)).length;
  const row = (name, show) => `<tr><th scope="row">${name}</th><td>${show(mine)}</td><td>${show(theirs)}</td></tr>`;
  restoreBox.innerHTML = `<h2>Replace your progress?</h2>
    <table><thead><tr><td></td><th scope="col">This browser</th><th scope="col">${esc(label)}</th></tr></thead><tbody>
    ${row('Focus time', (s) => formatMinutes(s.minutes))}${row('Sessions', (s) => s.sessions)}${row('Different cards', (s) => s.cards)}
    ${row('Music show wins', (s) => s.wins)}${row('Latest session', (s) => (s.latest ? day(s.latest) : 'None yet'))}</tbody></table>
    ${theirs.minutes < mine.minutes ? `<p class="warn"><b>This one has less focus time.</b> You would go back by ${formatMinutes(mine.minutes - theirs.minutes)}.</p>` : ''}
    ${missing ? `<p>${missing} of its cards ${missing === 1 ? "has no photo" : "have no photos"} on this computer. They stay in your progress and show up once the photos are added.</p>` : ''}
    ${T.isRunning(state.timer) ? '<p>Your running timer will be reset.</p>' : ''}
    <p>Your current progress is kept, so you can undo this.</p>
    <div class="row"><button id="norestore">Cancel</button><button id="dorestore" class="main">Replace my progress</button></div>`;
  $('norestore').onclick = () => restoreBox.close();
  $('dorestore').onclick = () => {
    if (!keep('before-restore', JSON.parse(makeBackup(state, Date.now())))) {
      restoreBox.close();
      $('backupstatus').textContent = "This browser couldn't keep a copy of your current progress, so nothing was replaced.";
      return;
    }
    state = { ...saved, timer: null };
    save(state);
    location.reload();
  };
  restoreBox.showModal();
  $('norestore').focus();
}
const used = VERSIONS.filter((v) => ALL_CARDS.some((c) => c.version === v));
$('filter').append(...used.map((v) => new Option(v.label, v.id)));
$('filter').onchange = (e) => { filter = e.target.value; render(); };
const oddsBox = document.createElement('details');
oddsBox.innerHTML = '<summary>Pack odds</summary>';
$('binder').after(oddsBox);
oddsBox.append($('odds'));
$('odds').innerHTML = TIERS.map((t) => {
  const names = used.filter((v) => v.tier === t.id).map((v) =>
    v.label + (v.months ? (inSeason(v, month()) ? ' (in season)' : ' (out of season)') : ''));
  return `<li class="${t.id}"><b>${t.label} ${Math.round(t.chance * 100)}%</b>${names.join(', ') || 'No cards yet'}</li>`;
}).join('');
render();
tick();
setInterval(tick, 100);
document.addEventListener('visibilitychange', tick);
addEventListener('hashchange', () => { if (LAB || location.hash === '#lab') location.reload(); });
if (LAB) {
  const { startLab } = await import('./lab.js');
  startLab({ album: $('album'), cards: ALL_CARDS, equipped: state.equipped, collection: state.collection, update, ceremony, CEREMONY, shows: SHOWS, perform, playCrown });
}
