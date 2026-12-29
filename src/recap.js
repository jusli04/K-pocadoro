// The focus calendar on the page, and the recap card it can make for a month.
// The numbers come from calendar.js. The card is drawn on a canvas, so it can
// be saved as one picture.
import { byHobby, dayLevel, monthDays, monthRecap, streaks } from './calendar.js';
import { formatMinutes, rankMembers } from './companion.js';
import { esc, picture } from './portrait.js';

const monthName = (year, month) => new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long' });
const longDay = (at) => new Date(at).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// app: { state(), card(id) }. Returns a function that redraws the calendar.
export function startCalendar(after, app) {
  const box = document.createElement('div');
  box.className = 'calendar';
  after.after(box);
  const today = () => new Date();
  let shown = { year: today().getFullYear(), month: today().getMonth() };
  let picked = today().getDate();

  const isNow = () => shown.year === today().getFullYear() && shown.month === today().getMonth();
  function move(by) {
    const d = new Date(shown.year, shown.month + by, 1);
    shown = { year: d.getFullYear(), month: d.getMonth() };
    picked = isNow() ? today().getDate() : 1;
    draw();
  }

  function draw() {
    const { sessions, pulls, stage } = app.state();
    const { blanks, days } = monthDays(sessions, shown.year, shown.month);
    const { current, best, needsToday } = streaks(sessions.map((s) => s.at), Date.now());
    const name = monthName(shown.year, shown.month);
    const total = days.reduce((n, d) => n + d.minutes, 0);
    const week = Array.from({ length: 7 }, (_, i) => new Date(2026, 1, 1 + i).toLocaleDateString(undefined, { weekday: 'short' })); // 1 Feb 2026 is a Sunday
    const day = days[picked - 1];
    const sameDay = (at) => new Date(at).toDateString() === new Date(day.at).toDateString();
    const newCards = Object.values(pulls ?? {}).filter((p) => sameDay(p.at)).length;
    const wins = Object.values(stage ?? {}).flatMap((m) => Object.values(m.wins)).filter((w) => sameDay(w.at)).length;
    box.innerHTML = `<h2>Focus calendar</h2>
      <p class="streak">${current ? `<b>${plural(current, 'day')}</b> in a row` : 'No streak right now'}${best ? `, best ${best}` : ''}. ${needsToday ? '<b>Study today to keep it going.</b>' : 'One missed day a week is fine.'}</p>
      <div class="calgrid"><div>
        <div class="calhead"><button data-move="-1" aria-label="Month before">&larr;</button><h3>${name} ${shown.year}</h3><button data-move="1" aria-label="Month after" ${isNow() ? 'disabled' : ''}>&rarr;</button></div>
        <div class="days" role="group" aria-label="${name}">${week.map((w) => `<span aria-hidden="true">${w}</span>`).join('')}${'<span></span>'.repeat(blanks)}
        ${days.map((d) => {
          const future = d.at > Date.now();
          return `<button data-day="${d.day}" class="l${dayLevel(d.minutes)}" ${future ? 'disabled' : ''} tabindex="${d.day === picked ? 0 : -1}" aria-pressed="${d.day === picked}"
            aria-label="${esc(longDay(d.at))}, ${d.minutes ? formatMinutes(d.minutes) : 'no sessions'}">${d.day}<i></i></button>`;
        }).join('')}</div></div>
      <div class="daybox" aria-live="polite"><h3>${esc(longDay(day.at))}</h3>
        ${day.minutes ? `<p><b>${formatMinutes(day.minutes)}</b> in ${plural(day.sessions.length, 'session')}</p>
          <ul>${byHobby(day.sessions).map((h) => `<li><span>${esc(h.hobby)}</span><b>${formatMinutes(h.minutes)}</b></li>`).join('')}</ul>
          ${rankMembers(day.sessions).length ? `<p>With ${rankMembers(day.sessions).map((m) => `${esc(m.name)} (${formatMinutes(m.minutes)})`).join(', ')}</p>` : ''}` : '<p>No focus sessions.</p>'}
        ${newCards ? `<p>${plural(newCards, 'new card')}</p>` : ''}${wins ? `<p>${plural(wins, 'music show win')}</p>` : ''}
        <button class="main" id="makerecap" ${total ? '' : 'disabled'}>${name} recap${isNow() ? ' so far' : ''}</button></div></div>`;
  }

  box.onclick = (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.move) {
      const by = button.dataset.move;
      move(Number(by));
      (box.querySelector(`[data-move="${by}"]:not(:disabled)`) ?? box.querySelector('[data-move="-1"]')).focus();
    } else if (button.dataset.day) pick(Number(button.dataset.day));
    else if (button.id === 'makerecap') openRecap(shown.year, shown.month, isNow(), app);
  };
  function pick(day) {
    picked = day;
    draw();
    box.querySelector(`[data-day="${day}"]`).focus();
  }
  box.onkeydown = (e) => { // arrow keys move around the days
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!by || !e.target.dataset.day) return;
    e.preventDefault();
    if (box.querySelector(`[data-day="${picked + by}"]:not(:disabled)`)) pick(picked + by);
  };
  return draw;
}

// ---- The recap card ----

const dialog = document.createElement('dialog');
dialog.id = 'recap';
document.body.append(dialog);

async function openRecap(year, month, unfinished, app) {
  const r = monthRecap(app.state(), year, month);
  const name = monthName(year, month);
  const card = r.member?.cards.map(app.card).find(Boolean) ?? null;
  const facts = [
    ['Focus time', formatMinutes(r.minutes)], ['Sessions', r.sessions], ['Days studied', r.studied], ['Top hobby', `${r.hobby.hobby}, ${formatMinutes(r.hobby.minutes)}`],
    ...(r.member ? [['Most studied with', `${r.member.name}, ${formatMinutes(r.member.minutes)}`]] : []),
    ['Best day', `${new Date(r.best.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}, ${formatMinutes(r.best.minutes)}`],
    ['Longest streak', plural(r.streak, 'day')], ['New cards', r.newCards], ['Music show wins', r.wins],
  ];
  dialog.setAttribute('aria-label', `${name} recap`);
  dialog.innerHTML = `<div class="recapgrid"><canvas width="1100" height="1700" role="img" aria-label="Recap card for ${name} ${year}. The same numbers are listed beside it."></canvas>
    <div><h2>${name} recap</h2>${unfinished ? "<p>The month isn't over, so this will keep growing.</p>" : ''}
    <dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    ${card?.url ? '<p>This has one of your own photos on it, so keep it out of your GitHub project.</p>' : ''}
    <div class="row"><button id="r-close">Close</button><button class="main" id="r-save" disabled>Save as image</button></div><p role="status" id="r-status"></p></div></div>`;
  const $ = (q) => dialog.querySelector(q);
  const canvas = $('canvas');
  $('#r-close').onclick = () => dialog.close();
  dialog.showModal();
  $('#r-close').focus();
  await drawCard(canvas, { ...r, title: name, year, card });
  if (!canvas.isConnected) return;
  $('#r-save').disabled = false;
  $('#r-save').onclick = () => canvas.toBlob((blob) => {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `pocadoro-recap-${year}-${String(month + 1).padStart(2, '0')}.png`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    $('#r-status').textContent = `Saved ${link.download} to your downloads.`;
  });
}

async function loadPicture(card) {
  const image = new Image();
  let address = card.url;
  if (!address) { // a drawn idol: turn the SVG into a picture
    const svg = picture(card).trim().replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1600" ');
    address = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  }
  image.src = address;
  try { await image.decode(); return image; } catch { return null; } finally { if (!card.url) URL.revokeObjectURL(address); }
}

async function drawCard(canvas, r) {
  const c = canvas.getContext('2d');
  const style = getComputedStyle(document.body);
  const color = (name) => style.getPropertyValue(`--${name}`).trim();
  const [cherry, onCherry, paper, ink] = ['cherry', 'on-cherry', 'paper', 'ink'].map(color);
  const BIG = '"Dela Gothic One", Impact, sans-serif';
  const TEXT = 'Outfit, system-ui, sans-serif';
  const [image] = await Promise.all([r.card ? loadPicture(r.card) : null,
    document.fonts.load(`40px ${BIG}`), document.fonts.load(`700 40px ${TEXT}`), document.fonts.load(`600 40px ${TEXT}`)].map((p) => Promise.resolve(p).catch(() => null)));
  const box = (x, y, w, h, radius, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, radius); c.fill(); };
  // Writes text, shrinking it until it fits the space.
  const write = (text, x, y, { size, font = TEXT, weight = 700, fill = ink, room = 960, align = 'left' }) => {
    c.textAlign = align;
    c.fillStyle = fill;
    let s = size;
    do c.font = `${weight} ${s}px ${font}`; while (c.measureText(text).width > room && (s -= 2) > 14);
    c.fillText(text, x, y);
  };
  const label = (text, x, y, room) => write(text, x, y, { size: 30, weight: 600, room });

  box(0, 0, 1100, 1700, 0, cherry);
  write(r.title, 64, 168, { size: 118, font: BIG, weight: 400, fill: onCherry, room: 740 });
  write(String(r.year), 1036, 118, { size: 58, font: BIG, weight: 400, fill: onCherry, align: 'right' });
  write('Pocadoro recap', 1036, 166, { size: 32, weight: 600, fill: onCherry, align: 'right' });
  box(44, 220, 1012, 1436, 46, paper);

  // The month's most-studied card, tilted like it was just put down
  c.save();
  c.translate(300, 580);
  c.rotate(-0.05);
  c.shadowColor = '#0005';
  c.shadowBlur = 34;
  c.shadowOffsetY = 12;
  box(-196, -298, 392, 596, 30, '#ffffff');
  c.shadowColor = 'transparent';
  c.beginPath();
  c.roundRect(-182, -284, 364, 568, 20);
  c.clip();
  if (image) {
    const scale = Math.max(364 / image.naturalWidth, 568 / image.naturalHeight);
    c.drawImage(image, (-image.naturalWidth * scale) / 2, (-image.naturalHeight * scale) / 2, image.naturalWidth * scale, image.naturalHeight * scale);
  } else {
    box(-182, -284, 364, 568, 0, cherry);
    write('poca', 0, 22, { size: 84, font: BIG, weight: 400, fill: onCherry, align: 'center' });
  }
  c.restore();

  const right = 560;
  const room = 440;
  label('Focus time', right, 330, room);
  write(formatMinutes(r.minutes), right, 412, { size: 78, font: BIG, weight: 400, room });
  write(`${plural(r.sessions, 'session')} on ${plural(r.studied, 'day')}`, right, 462, { size: 32, weight: 600, room });
  label('Top hobby', right, 566, room);
  write(r.hobby.hobby, right, 626, { size: 56, room });
  write(formatMinutes(r.hobby.minutes), right, 668, { size: 32, weight: 600, room });
  if (r.member) {
    label('Most studied with', right, 772, room);
    write(r.member.name, right, 832, { size: 56, room });
    write(formatMinutes(r.member.minutes), right, 874, { size: 32, weight: 600, room });
  }

  const facts = [['Best day', new Date(r.best.at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })], ['Best streak', plural(r.streak, 'day')], ['New cards', String(r.newCards)], ['Show wins', String(r.wins)]];
  facts.forEach(([k, v], i) => {
    const x = 92 + i * 233;
    box(x, 960, 217, 156, 24, cherry);
    write(v, x + 108, 1036, { size: 50, fill: onCherry, room: 190, align: 'center' });
    write(k, x + 108, 1084, { size: 28, weight: 600, fill: onCherry, room: 190, align: 'center' });
  });

  // One bar per day
  label('Day by day', 92, 1204, 600);
  const most = Math.max(...r.perDay);
  const step = 916 / r.perDay.length;
  r.perDay.forEach((minutes, i) => {
    const h = minutes ? Math.max(14, (minutes / most) * 290) : 6;
    c.globalAlpha = minutes ? 1 : 0.3;
    box(92 + i * step, 1540 - h, step - 7, h, Math.min(8, h / 2), cherry);
    c.globalAlpha = 1;
    if (i === 0 || (i + 1) % 5 === 0) write(String(i + 1), 92 + i * step + (step - 7) / 2, 1584, { size: 26, weight: 600, align: 'center' });
  });
}
