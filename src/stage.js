// The fanchant round: a word per bar. Type it, then shout it with Space on the
// fourth beat. The rules and scoring are in shows.js.
//
// Everything is timed against the audio clock, not setTimeout, so the words
// stay locked to the beat even when the page is busy.
import { cardFace, esc } from './portrait.js';
import { CROWN, getShow, judge, LIVE_MAX, liveScore, makeChant, showArt, winDate, wordCount } from './shows.js';

const COUNT_IN = ['5', '6', '7', '8'];
const LATEST = 0.28; // seconds after the beat that a shout still counts

const dialog = document.createElement('dialog');
dialog.id = 'show';
document.body.append(dialog);
const $ = (q) => dialog.querySelector(q);
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

let round = 0; // goes up whenever a round ends, so old loops stop themselves
let hush = () => {};
dialog.addEventListener('close', () => { round++; hush(); });

// ---- The backing track, made from scratch: drums, bass, chords and a crowd ----
const CHORDS = [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]]; // semitones from the key
function playTrack(audio, bpm, bars, from, step) {
  const master = audio.createGain();
  master.gain.value = 0.5;
  master.connect(audio.destination);
  const beat = 60 / bpm;
  const root = 220 * 2 ** (step / 12); // each show is in a higher key
  const hz = (semitones) => root * 2 ** (semitones / 12);
  const noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
  noise.getChannelData(0).forEach((_, i, data) => { data[i] = Math.random() * 2 - 1; });

  function tone(type, start, length, frequency, volume, cutoff = 4000, drop) {
    const osc = audio.createOscillator();
    const level = audio.createGain();
    const soften = audio.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, start);
    if (drop) osc.frequency.exponentialRampToValueAtTime(drop, start + length * 0.6);
    soften.frequency.value = cutoff;
    level.gain.setValueAtTime(0.0001, start);
    level.gain.exponentialRampToValueAtTime(volume, start + 0.006);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(soften).connect(level).connect(master);
    osc.start(start);
    osc.stop(start + length + 0.02);
  }
  function hiss(start, length, volume, frequency, type = 'highpass') {
    const source = audio.createBufferSource();
    const level = audio.createGain();
    const shape = audio.createBiquadFilter();
    source.buffer = noise;
    shape.type = type;
    shape.frequency.value = frequency;
    level.gain.setValueAtTime(volume, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + length);
    source.connect(shape).connect(level).connect(master);
    source.start(start, Math.random() * 0.5, length);
  }

  for (let i = 0; i < 4; i++) tone('square', from + i * beat, 0.08, hz(i === 3 ? 24 : 12), 0.08); // count-in
  for (let bar = 0; bar < bars; bar++) {
    const chord = CHORDS[bar % 4];
    const start = from + (4 + bar * 4) * beat;
    for (const n of chord) tone('triangle', start, beat * 3.6, hz(n), 0.07, 1400);
    for (let i = 0; i < 8; i++) {
      const at = start + (i * beat) / 2;
      hiss(at, 0.04, i % 2 ? 0.09 : 0.05, 8000);
      tone('sawtooth', at, beat * 0.42, hz(chord[0] - 24), 0.14, 420);
      tone('square', at, 0.12, hz(chord[(i * 2) % 3] + 12), 0.022, 2600);
    }
    for (const i of [0, 2]) tone('sine', start + i * beat, 0.28, 150, 0.6, 4000, 42);
    hiss(start + beat, 0.16, 0.24, 1800);
    hiss(start + 3 * beat, 0.34, 0.34, 1100, 'bandpass'); // the crowd shouts on beat 4
    hiss(start + 3 * beat, 0.16, 0.24, 1800);
  }
  return () => {
    master.gain.setTargetAtTime(0, audio.currentTime, 0.05);
    setTimeout(() => master.disconnect(), 400);
  };
}

// A small sound for a shout that landed, in the key of the song: two bright
// notes for Perfect, one for Great, and a soft tap for Good.
const HITS = { Perfect: { notes: [24, 31], volume: 0.13 }, Great: { notes: [24], volume: 0.09 }, Good: { notes: [12], volume: 0.06 } };
function hitSound(audio, step, kind) {
  const { notes, volume } = HITS[kind];
  notes.forEach((note, i) => {
    const osc = audio.createOscillator();
    const level = audio.createGain();
    const at = audio.currentTime + i * 0.045;
    osc.type = 'triangle';
    osc.frequency.value = 220 * 2 ** ((step + note) / 12);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(volume, at + 0.004);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.28);
    osc.connect(level).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 0.3);
  });
}

const WIN = [523.25, 659.25, 783.99, 1046.5];
const CROWNED = [392, 523.25, 659.25, 783.99, 659.25, 783.99, 1046.5, 1318.5, 1568];
function fanfare(audio, notes = WIN) {
  if (!audio) return;
  notes.forEach((hz, i) => {
    const osc = audio.createOscillator();
    const level = audio.createGain();
    const at = audio.currentTime + i * 0.11;
    osc.type = 'triangle';
    osc.frequency.value = hz;
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(0.16, at + 0.01);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 1.3);
    osc.connect(level).connect(audio.destination);
    osc.start(at);
    osc.stop(at + 1.4);
  });
}

// ---- The round ----

// { card, show, votes, step, group, audio, practice, done(live) -> { won, score, at } }
export function openStage(options) {
  const { card, show, votes, group } = options;
  const { name } = card.member;
  const words = makeChant({ name, group: card.member.group, members: group }, wordCount(show.bpm));
  const share = (score) => `${Math.min(100, (score / show.target) * 100)}%`;
  dialog.setAttribute('aria-label', `${show.name}, ${name}'s stage`);
  dialog.innerHTML = `<header><span class="live">LIVE</span><h2>${esc(show.name)}</h2><button id="s-close" aria-label="Leave the stage">&times;</button></header>
    <div class="score"><div class="bar"><i style="width:${share(votes)}"></i><i class="now"></i></div>
      <p><span><b>${votes.toLocaleString()}</b> fan votes</span><span><b id="s-live">0</b> live score</span><span>Needs <b>${show.target.toLocaleString()}</b></span></p></div>
    <div id="s-main"><h3>${esc(name)}'s fanchant</h3>
      <ol><li>Type the word on screen.</li><li>Press <kbd>Space</kbd> on the <b>4th beat</b> to shout it.</li></ol>
      <p>${words.length} words at ${show.bpm} BPM, about 30 seconds. Capital letters don't matter, and you can start typing early.</p>
      ${options.practice ? '<p>Practice only. Nothing is saved.</p>' : '<p>Leaving before the end keeps your try.</p>'}
      <button class="main" id="s-go">Start</button></div>`;
  $('#s-close').onclick = () => dialog.close();
  $('#s-go').onclick = () => play(options, words, share);
  if (!dialog.open) dialog.showModal();
  $('#s-go').focus();
}

async function play(options, words, share) {
  const { show, votes, audio, step } = options;
  const me = ++round;
  const beat = 60 / show.bpm;
  const useAudio = audio?.state === 'running';
  // What you hear now left the computer a moment ago, so allow for that delay.
  const clock = () => (useAudio ? audio.currentTime - (audio.outputLatency || 0) : performance.now() / 1000);
  const from = (useAudio ? audio.currentTime : clock()) + 0.35;
  hush();
  hush = useAudio ? playTrack(audio, show.bpm, words.length, from, step) : () => {};

  $('#s-main').innerHTML = `<p id="s-word" aria-live="off"></p><p id="s-next"></p>
    <div class="beats"><i></i><i></i><i></i><i>Space</i></div>
    <p id="s-judge" aria-hidden="true"></p>
    <input id="s-type" aria-label="Type the chant, then press Space on beat four" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false">`;
  const input = $('#s-type');
  const lights = [...dialog.querySelectorAll('.beats i')];
  const results = words.map((w) => ({ typed: 0, length: w.length, timing: 0 }));
  let at = 0;
  const shoutTime = (i) => from + (4 + i * 4 + 3) * beat;

  function draw() {
    const word = words[at] ?? '';
    const { typed } = results[at] ?? { typed: 0 };
    $('#s-word').innerHTML = `<b>${word.slice(0, typed)}</b>${word.slice(typed)}`;
    $('#s-word').classList.toggle('ready', typed === word.length);
    $('#s-next').textContent = words[at + 1] ? `Next: ${words[at + 1]}` : 'Last one!';
    // Words still to come count as zero, so the score only ever goes up.
    const live = liveScore(results);
    $('#s-live').textContent = live.toLocaleString();
    $('.now').style.width = `calc(${share(votes + live)} - ${share(votes)})`;
  }
  function say(text, kind) {
    const line = $('#s-judge');
    line.textContent = text;
    line.className = kind;
    if (!calm()) line.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
  }
  // The Space button gives a little and sends out a ring, and the word lifts off.
  function celebrate(kind) {
    if (useAudio) hitSound(audio, step, kind);
    const button = lights[3];
    button.dataset.hit = kind.toLowerCase(); // colours the button, also with reduced motion
    clearTimeout(button.timer);
    button.timer = setTimeout(() => delete button.dataset.hit, 260);
    if (calm()) return;
    const size = { Perfect: 1.7, Great: 1.4, Good: 1.2 }[kind];
    button.animate([{ transform: 'scale(.92)' }, { transform: `scale(${1 + (size - 1) / 6})` }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    const ring = document.createElement('span');
    ring.className = `ring ${kind.toLowerCase()}`;
    button.append(ring);
    ring.animate([{ transform: 'none', opacity: 0.9 }, { transform: `scale(${size}, ${size * 1.25})`, opacity: 0 }], { duration: 420, easing: 'ease-out' }).finished
      .then(() => ring.remove(), () => {});
    const word = $('#s-word');
    const ghost = document.createElement('span');
    ghost.className = `ghost ${kind.toLowerCase()}`;
    ghost.textContent = words[at];
    ghost.setAttribute('aria-hidden', 'true');
    ghost.style.top = `${word.offsetTop}px`;
    word.after(ghost);
    ghost.animate([{ transform: 'none', opacity: 0.8 }, { transform: `translateY(-34px) scale(${1 + (size - 1) / 5})`, opacity: 0 }], { duration: 380, easing: 'ease-out' }).finished
      .then(() => ghost.remove(), () => {});
  }
  function next() {
    at++;
    draw();
  }
  function shout() {
    const r = results[at];
    if (!r) return;
    const off = clock() - shoutTime(at);
    if (off < -LATEST) return; // far too early: let them try again
    if (r.typed < r.length) return say('Finish the word!', 'miss');
    const timing = judge(off);
    r.timing = timing?.points ?? 0;
    say(timing ? `${timing.name}!` : 'Late', timing ? timing.name.toLowerCase() : 'miss');
    if (timing) celebrate(timing.name);
    next();
  }
  input.oninput = () => {
    for (const key of input.value.toLowerCase()) {
      const r = results[at];
      if (!r) break;
      if (key === ' ') shout();
      else if (key === words[at][r.typed]) { r.typed++; draw(); }
      else if (!calm()) $('#s-word').animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, {}], { duration: 120 });
    }
    input.value = '';
  };
  input.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); shout(); } };
  dialog.onclick = () => { if (me === round) input.focus(); }; // clicking around must not lose the keyboard
  input.focus();
  draw();

  await new Promise((finished) => {
    (function frame() {
      if (me !== round) return;
      const now = clock();
      const count = Math.floor((now - from) / beat); // beats since the count-in began
      lights.forEach((light, i) => light.classList.toggle('on', count >= 0 && count % 4 === i));
      if (count < 4) {
        $('#s-judge').textContent = COUNT_IN[count] ?? '';
      } else if ($('#s-judge').textContent === '8') $('#s-judge').textContent = '';
      if (at < words.length && now > shoutTime(at) + LATEST) { say('Missed the beat', 'miss'); next(); }
      if (now > shoutTime(words.length - 1) + 1.4 * beat) return finished();
      requestAnimationFrame(frame);
    }());
  });
  if (me !== round) return;
  dialog.onclick = null;
  round++;
  finish(options, liveScore(results), results);
}

// ---- The result ----

async function finish(options, live, results) {
  const { card, show, votes, audio, done } = options;
  const { name } = card.member;
  const { won, score, at, tries, crown } = done(live); // saved first, so closing now loses nothing
  const mine = round;
  const perfect = results.filter((r) => r.timing === 1).length;
  $('#s-main').innerHTML = `<h3>And this week's winner is...</h3><p class="total" id="s-total">0</p>`;
  if (!calm()) {
    const start = performance.now();
    await new Promise((finished) => {
      (function count(now) {
        if (mine !== round) return;
        const p = Math.max(0, Math.min(1, (now - start) / 1700));
        $('#s-total').textContent = Math.round(score * (1 - (1 - p) ** 3)).toLocaleString();
        if (p < 1) requestAnimationFrame(count); else finished();
      }(start));
    });
    await pause(500);
    if (mine !== round) return;
  }
  const detail = `<p>${votes.toLocaleString()} fan votes + ${live.toLocaleString()} of ${LIVE_MAX.toLocaleString()} live. ${perfect} of ${results.length} shouts were perfect.</p>`;
  if (won) {
    fanfare(audio);
    $('#s-main').innerHTML = `<div class="winner"><div class="card">${cardFace(card)}<div class="show-frame">${showArt(show, name, at, crown?.at)}</div></div>
        <div><h3>${esc(name)} wins ${esc(show.name)}!</h3><p class="total">${score.toLocaleString()}</p>${detail}
        <p>${options.practice ? 'This was practice, so the frame is just for show.' : `The frame works on all of ${esc(name)}'s cards. Switch it any time in the Frame menu.`}</p>
        <button class="main" id="s-done">${options.practice ? 'Close' : crown ? 'Claim the Triple Crown' : 'Take the trophy home'}</button></div></div>`;
    if (!calm()) confetti();
  } else {
    $('#s-main').innerHTML = `<h3>${show.target - score < 1000 ? 'So close' : 'Not this week'}, ${esc(name)}!</h3><p class="total">${score.toLocaleString()}</p>
      <p>${(show.target - score).toLocaleString()} short of the win.</p>${detail}
      <p>${options.practice ? '' : `You lost nothing but the try. ${tries ? `${tries} left.` : 'Your next focus session together earns another.'}`} Every hour together adds 200 fan votes.</p>
      <div class="row">${options.practice || tries ? '<button id="s-again">Try again</button>' : ''}<button class="main" id="s-done">Close</button></div>`;
    if ($('#s-again')) $('#s-again').onclick = () => openStage(options);
  }
  $('#s-done').onclick = () => (crown ? showCrown({ card, crown, audio }) : dialog.close());
  $('#s-done').focus();
}

// ---- The Triple Crown ----

const CUP = `<svg viewBox="-50 -60 100 120" aria-hidden="true"><path fill="none" stroke="#d9930a" stroke-width="8" d="M-26-40H-42Q-44-8-18-4M26-40H42Q44-8 18-4"/>
  <path fill="#ffc933" d="M-28-50H28Q28 0 6 12V26H-6V12Q-28 0-28-50Z"/><path fill="#ffe58a" d="M-28-50H-10Q-10-6-3 12H-6Q-28 0-28-50Z"/><path fill="#d9930a" d="M-20 26H20V36H-20Z"/><path fill="#6b3f00" d="M-28 36H28V52H-28Z"/></svg>`;

// Three trophies fly together and become the crown. crown: { at, shows: [ids] }
export async function showCrown({ card, crown, audio, practice }) {
  const mine = ++round;
  const { name } = card.member;
  dialog.setAttribute('aria-label', `${name}'s Triple Crown`);
  dialog.innerHTML = `<header><span class="live">LIVE</span><h2>Triple Crown</h2><button id="s-close" aria-label="Close">&times;</button></header>
    <div id="s-main" class="crowning"><div class="cups" aria-hidden="true">${crown.shows.map((id) => `<div>${CUP}<span>${esc(getShow(id)?.name ?? 'Music show')}</span></div>`).join('')}</div>
      <i class="crownflash"></i><svg class="crown" viewBox="-75 -100 150 105" aria-hidden="true">${CROWN}</svg>
      <div class="crowntext"><h3>${esc(name)} did it!</h3><p>Three shows, one crown. ${winDate(crown.at)}</p>
      <p>${practice ? 'This is a preview, so nothing is saved.' : `Every music show frame on ${esc(name)}'s cards now wears it.`}</p>
      <button class="main" id="s-done">${practice ? 'Close' : 'Take the crown home'}</button></div></div>`;
  $('#s-close').onclick = $('#s-done').onclick = () => dialog.close();
  if (!dialog.open) dialog.showModal();
  const cups = [...dialog.querySelectorAll('.cups>div')];
  const [flash, gold, words] = ['.crownflash', '.crown', '.crowntext'].map($);
  if (calm()) {
    $('.cups').remove();
    fanfare(audio, CROWNED);
    return $('#s-done').focus();
  }
  // Everything after the trophies stays hidden until its turn.
  for (const part of [gold, words]) part.style.visibility = 'hidden';
  $('#s-close').focus();
  cups.forEach((cup, i) => {
    cup.animate([{ transform: 'translateY(70px) scale(.4)', opacity: 0 }, { transform: 'translateY(-14px) scale(1.12)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }],
      { duration: 520, delay: 250 + i * 520, easing: 'ease-out', fill: 'both' });
    setTimeout(() => { if (mine === round) fanfare(audio, [WIN[i]]); }, 250 + i * 520);
  });
  await pause(2500);
  if (mine !== round) return;
  const centre = $('.cups').getBoundingClientRect();
  await Promise.all(cups.map((cup) => {
    const box = cup.getBoundingClientRect();
    const x = centre.left + centre.width / 2 - box.left - box.width / 2;
    cup.querySelector('span').style.visibility = 'hidden';
    return cup.animate([{ transform: 'none' }, { transform: `translateX(${-x * 0.12}px) scale(1.06)`, offset: 0.35 }, { transform: `translateX(${x}px) scale(.5)` }],
      { duration: 720, easing: 'cubic-bezier(.6,0,.9,.4)', fill: 'forwards' }).finished.catch(() => {});
  }));
  if (mine !== round) return;
  $('.cups').style.visibility = 'hidden';
  gold.style.visibility = words.style.visibility = '';
  fanfare(audio, CROWNED);
  confetti(['#ffc933', '#ffe58a', '#fff3c4', '#d9930a', '#ffffff'], 150);
  flash.animate([{ transform: 'scale(.1)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { duration: 900, easing: 'ease-out' });
  gold.animate([{ transform: 'scale(.2) rotate(-14deg)' }, { transform: 'scale(1.25) rotate(5deg)', offset: 0.55 }, { transform: 'scale(.95)', offset: 0.8 }, { transform: 'none' }], { duration: 800, easing: 'ease-out' });
  words.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, delay: 350, fill: 'backwards', easing: 'ease-out' });
  $('#s-done').focus();
}

function confetti(colors = ['#ff5fa8', '#ffe45c', '#7df9ff', '#a98bff', '#ffffff'], count = 90) {
  const box = document.createElement('div');
  box.className = 'confetti';
  dialog.append(box);
  for (let i = 0; i < count; i++) {
    const bit = document.createElement('i');
    bit.style.cssText = `left:${Math.random() * 100}%;background:${colors[i % 5]}`;
    box.append(bit);
    bit.animate([
      { transform: 'translateY(-30px)', opacity: 1 },
      { transform: `translate(${Math.random() * 160 - 80}px,760px) rotate(${Math.random() * 1400 - 700}deg)`, opacity: 0.9 },
    ], { duration: 2400 + Math.random() * 2200, delay: Math.random() * 900, easing: 'cubic-bezier(.3,.1,.7,1)', fill: 'both' });
  }
  setTimeout(() => box.remove(), 5600);
}
