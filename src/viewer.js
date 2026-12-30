// The big card view: tilt, flip, stats, notes, and arrow keys to browse.
import { cardFace, esc } from './portrait.js';
import { cardStats } from './cardstats.js';
import { formatMinutes } from './companion.js';
import { SHOWS, winDate } from './shows.js';
import { titleTag } from './titles.js';

const TILT = 13; // degrees at the edge of the card
const NOTE_LENGTH = 90;
const SOURCES = { pack: 'a pack', album: 'an album', pity: 'the pity guarantee', raffle: 'a fansign raffle' };
const date = (at) => new Date(at).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });

// app: { state(), cards(), owned(), month(), frame(card), wins(card), equip(id), pin(id), togglePin(id), saveNote(id, text), toTimer() }
export function createViewer(app) {
  const dialog = document.createElement('dialog');
  dialog.id = 'viewer';
  dialog.innerHTML = `<div class="show"><div class="tilt"><div class="turn"><div class="side big"></div><div class="side rear"></div></div></div>
      <div class="row"><button id="v-prev" aria-label="Previous card">&larr;</button><button id="v-flip">Flip</button><button id="v-next" aria-label="Next card">&rarr;</button></div>
      <div class="row actions"></div></div>
    <div class="facts" tabindex="-1"></div><button id="v-close" aria-label="Close">&times;</button>`;
  document.body.append(dialog);
  const $ = (q) => dialog.querySelector(q);
  const [tilt, turn, front, rear, facts] = ['.tilt', '.turn', '.big', '.rear', '.facts'].map($);
  let card;
  let order = [];
  let flipped = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  function flip(to) {
    flipped = to;
    turn.classList.toggle('flipped', flipped);
    rear.inert = !flipped; // so Tab can't land on the hidden note
    front.setAttribute('aria-hidden', flipped);
    $('#v-flip').textContent = flipped ? 'Flip back' : 'Flip';
  }

  function meter(title, level, progress, left) {
    return `<div class="level"><p><b>${title}</b> <span>Lv ${level}</span></p><div class="meter"><div style="width:${progress * 100}%"></div></div>
      <small>${left ? `${formatMinutes(left)} to Lv ${level + 1}` : 'Highest level'}</small></div>`;
  }

  function renderFacts() {
    const state = app.state();
    const s = cardStats(card, state, app.cards(), app.month());
    const name = esc(card.member.name);
    const rows = [
      ['Time together', s.minutes ? formatMinutes(s.minutes) : 'None yet'],
      ['Sessions', s.sessions],
      s.hobbies.length && ['Mostly for', `${esc(s.hobbies[0].hobby)}, ${formatMinutes(s.hobbies[0].minutes)}`],
      s.first && ['First session', date(s.first)],
      s.latest && ['Latest session', date(s.latest)],
      s.streak > 1 && ['Longest streak', `${s.streak} days`],
      ['Copies', s.copies],
      ['Pull chance', s.odds ? `1 in ${Math.round(1 / s.odds).toLocaleString()} cards` : 'Out of season'],
      ['First pulled', s.pull ? `${date(s.pull.at)}, from ${SOURCES[s.pull.from]}` : 'Before pulls were tracked'],
      s.pull && ['Pull number', `#${s.pull.number}`],
    ].filter(Boolean);
    const on = state.equipped === card.id;
    const pin = app.pin(card.id);
    facts.innerHTML = `<h2 class="named">${name}${s.worn ? ` ${titleTag(s.worn)}` : ''}</h2><p>${esc(card.member.group)}, ${card.version.label}, <b>${card.tier.label}</b></p>
      ${meter('This card', s.cardLevel.number, s.cardLevel.progress, s.cardLevel.minutesLeft)}
      ${meter(`${name}, all cards`, s.memberLevel.number, s.memberLevel.progress, s.memberLevel.minutesLeft)}
      <dl>${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
      ${app.wins(card).length ? `<p><b>Music show wins</b> ${app.wins(card).length} of ${SHOWS.length}</p>
      <ul class="titles">${app.wins(card).map(({ show, at }) => `<li>${esc(show.name)} <small>${winDate(at)}</small></li>`).join('')}</ul>` : ''}
      <p><b>Titles</b> ${s.titles.length} of ${s.titleCount}${s.titles.length ? '. Press one to wear it.' : ''}</p>
      ${s.titles.length ? `<div class="wardrobe">${s.titles.map((t) => `<button data-title="${t.name}" title="${t.how}" aria-pressed="${t.name === s.worn}">${titleTag(t.name)}</button>`).join('')}</div>` : ''}
      ${s.nextTitle ? `<small>Next: ${s.nextTitle.name}. ${s.nextTitle.how}.</small>` : ''}`;
    $('.actions').innerHTML = `<button class="main" id="v-equip">${on ? 'Take off timer' : 'Equip on timer'}</button>
      ${app.canAscend(card) ? '<button id="v-ascend">Go and ascend</button>' : ''}
      <button id="v-pin" ${pin === 'full' ? 'disabled' : ''}>${{ pinned: 'Unpin', free: 'Pin', full: 'Pins are full' }[pin]}</button>`;
    $('#v-pin').onclick = () => { app.togglePin(card.id); renderFacts(); $('#v-pin').focus(); };
    $('#v-equip').onclick = () => { app.equip(on ? null : card.id); renderFacts(); $('#v-equip').focus(); };
    if ($('#v-ascend')) $('#v-ascend').onclick = () => { app.equip(card.id); dialog.close(); app.toTimer(); };
  }

  function show(id) {
    card = order.find((c) => c.id === id);
    const { html, stage } = app.frame(card);
    front.dataset.tier = card.tier.id;
    front.dataset.stage = stage;
    front.innerHTML = `${cardFace(card)}<span class="glare"></span>${html}`;
    rear.innerHTML = `<label for="v-note">Memory note</label>
      <textarea id="v-note" maxlength="${NOTE_LENGTH}" placeholder="Pulled this the night before finals..."></textarea>
      <p>${esc(card.member.name)}<br><small>${esc(card.member.group)}, ${card.version.label}</small></p>`;
    $('#v-note').value = app.state().notes?.[card.id] ?? '';
    $('#v-note').oninput = (e) => app.saveNote(card.id, e.target.value);
    dialog.setAttribute('aria-label', `${card.member.name} ${card.version.label}`);
    flip(false);
    renderFacts();
    dialog.scrollTop = 0;
    $('#v-prev').disabled = $('#v-next').disabled = order.length < 2;
  }

  function step(by) {
    if (order.length < 2) return;
    const at = order.indexOf(card);
    show(order[(at + by + order.length) % order.length].id);
    if (!dialog.contains(document.activeElement)) facts.focus({ preventScroll: true }); // the button in use was redrawn
    if (!still.matches) tilt.animate([{ transform: `translateX(${by * 60}px)`, opacity: 0 }, {}], { duration: 220, easing: 'ease-out' });
  }

  // x and y go from 0 to 1 across the card. The shine reads the same numbers.
  function lean(x, y) {
    if (still.matches) return;
    turn.style.setProperty('--ry', `${(x - 0.5) * 2 * TILT}deg`);
    turn.style.setProperty('--rx', `${(0.5 - y) * 2 * TILT}deg`);
    front.style.setProperty('--mx', `${x * 100}%`);
    front.style.setProperty('--my', `${y * 100}%`);
  }
  tilt.addEventListener('pointermove', (e) => {
    const box = tilt.getBoundingClientRect(); // the outer box never tilts, so this stays steady
    turn.classList.add('held');
    lean(Math.min(1, Math.max(0, (e.clientX - box.left) / box.width)), Math.min(1, Math.max(0, (e.clientY - box.top) / box.height)));
  });
  for (const end of ['pointerleave', 'pointercancel']) tilt.addEventListener(end, () => { turn.classList.remove('held'); lean(0.5, 0.5); });

  // Press a title to wear it, and again to take it off
  facts.onclick = (e) => {
    const button = e.target.closest('[data-title]');
    if (!button) return;
    const { title } = button.dataset;
    app.wearTitle(card.id, button.getAttribute('aria-pressed') === 'true' ? '' : title);
    renderFacts();
    facts.querySelector(`[data-title="${title}"]`).focus({ preventScroll: true });
    if (!still.matches) facts.querySelector('.named .tag')?.animate([{ transform: 'skewX(-12deg) translateX(-14px)', opacity: 0 }, {}], { duration: 240, easing: 'ease-out' });
  };
  tilt.onclick = (e) => { if (!e.target.closest('textarea, label')) flip(!flipped); };
  $('#v-flip').onclick = () => flip(!flipped);
  $('#v-prev').onclick = () => step(-1);
  $('#v-next').onclick = () => step(1);
  $('#v-close').onclick = () => dialog.close();
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); }); // the dark area around it
  dialog.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'TEXTAREA') return;
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });
  dialog.addEventListener('close', () => app.closed(card.id));

  return (id) => {
    order = app.owned(id);
    show(id);
    lean(0.5, 0.5);
    dialog.showModal();
    $('.facts').focus({ preventScroll: true });
  };
}
