// Animation lab: open localhost:3000/#lab to replay and tune the frame
// animations. Nothing done here is saved. Remove #lab to go back to the app.
import { createTimer } from './timer.js';
import { esc } from './portrait.js';

const SLIDERS = [
  // id, label, min, max, step, unit
  ['speed', 'Playback speed', 0.1, 2, 0.05, 'x'],
  ['reveal', 'Sand reveal', 0, 100, 1, '%'],
  ['length', 'Ceremony length', 400, 5000, 100, 'ms'],
  ['pixels', 'Number of pixels', 20, 300, 10, ''],
  ['size', 'Pixel size', 6, 32, 1, 'px'],
  ['burst', 'Divine glow: share of the ceremony', 0.15, 1, 0.05, ''],
  ['clear', 'White fade at the end', 200, 2000, 50, 'ms'],
  ['shineTime', 'Shine: time per sweep', 2, 20, 0.5, 's'],
  ['shineStrength', 'Shine: strength', 0, 1, 0.02, ''],
  ['glow', 'Angelic light behind the card', 0, 1, 0.05, ''],
  ['gleamTime', 'Angelic gleam: every', 2, 15, 0.5, 's'],
];

export function startLab({ album, cards, equipped, collection, update, ceremony, CEREMONY, shows, perform, playCrown }) {
  const start = cards.find((c) => c.id === equipped) ?? cards.find((c) => c.member.frame) ?? cards[0];
  let card = start;
  let stage = 2;
  let paused = false;
  const values = { speed: 1, reveal: 100, shineTime: 9, shineStrength: 0.44, glow: 0.65, gleamTime: 6 };
  const tuning = () => (stage === 2 ? CEREMONY.final : CEREMONY.pixel);

  const home = (id) => (id in values ? values : ['burst', 'clear'].includes(id) ? CEREMONY.final : tuning());

  const panel = document.createElement('aside');
  panel.id = 'lab';
  panel.setAttribute('aria-label', 'Animation lab');
  panel.innerHTML = `<style>
    #lab{position:fixed;z-index:20;right:16px;top:16px;width:300px;max-height:calc(100vh - 32px);overflow:auto;padding:16px;border-radius:14px;background:#1d1a22;color:#f4eff7;font-size:15px;box-shadow:0 8px 30px #0008}
    #lab h2{font-size:20px;margin-bottom:4px}#lab label{display:block;margin-top:10px}#lab output{float:right;font-weight:700}
    #lab input[type=range]{width:100%;min-height:26px;padding:0;border:0;background:none;accent-color:#ff5fa8}#lab select{width:100%}
    #lab button{min-height:44px;padding:6px 10px;background:#38313f;color:#fff;border-color:#75687f;font-size:15px}#lab .play{background:#c4124a}
    #lab .row{flex-wrap:wrap;margin-top:12px;gap:8px}#lab .row button{flex:1 1 45%}
    #lab .check{display:flex;gap:8px;align-items:center}#lab .check input{min-height:0;width:20px;height:20px}
    #lab pre{white-space:pre-wrap;user-select:all;background:#0006;padding:10px;border-radius:8px;font-size:13px}
    #lab :focus-visible{outline-color:#fff}
    .no-holo .holo-layer{display:none!important}
  </style>
  <h2>Animation lab</h2><p>Nothing here is saved.</p>
  <label for="lab-card">Card</label><select id="lab-card"></select>
  <div class="row"><button class="play" data-play="1">Play pixel frame</button><button class="play" data-play="2">Play final frame</button>
  </div><label for="lab-show">Music show</label><select id="lab-show">${shows.map((s) => `<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')}</select>
  <div class="row"><button class="play" id="lab-wear">Try the frame on</button><button class="play" id="lab-perform">Practice the chant</button><button class="play" id="lab-crown">Play the Triple Crown</button></div>
  <div class="row"><button id="lab-pause">Pause</button><button id="lab-reset">Reset sliders</button></div>
  ${SLIDERS.map(([id, label, min, max, step]) => `<label for="lab-${id}">${label} <output id="out-${id}"></output></label>
    <input type="range" id="lab-${id}" min="${min}" max="${max}" step="${step}">`).join('')}
  <label class="check"><input type="checkbox" id="lab-holo" checked> Moving shine on the photo</label>
  <p style="margin-top:12px">Settings to copy:</p><pre id="lab-copy"></pre>
  <a href="#" style="color:#ffb3d3">Leave the lab</a>`;
  document.body.append(panel);
  const $ = (id) => panel.querySelector(`#lab-${id}`);
  $('card').append(...cards.map((c) => new Option(`${c.member.name}, ${c.id.slice(c.member.id.length + 1)}`, c.id, false, c === card)));

  const defaults = structuredClone({ CEREMONY, values });

  function show() {
    for (const [id, , , , , unit] of SLIDERS) {
      const value = home(id)[id];
      $(id).value = value;
      panel.querySelector(`#out-${id}`).textContent = `${value}${unit}`;
    }
    album.style.setProperty('--shine-time', `${values.shineTime}s`);
    album.style.setProperty('--shine-strength', values.shineStrength);
    album.style.setProperty('--gleam-time', `${values.gleamTime}s`);
    album.parentElement.style.setProperty('--glow', values.glow);
    $('pause').textContent = paused ? 'Resume' : 'Pause';
    const line = (c) => `length ${c.length}, pixels ${c.pixels}, size ${c.size}`;
    $('copy').textContent = `pixel frame: ${line(CEREMONY.pixel)}\nfinal frame: ${line(CEREMONY.final)}, glow ${CEREMONY.final.burst}, white fade ${CEREMONY.final.clear}\nshine: ${values.shineTime}s, strength ${values.shineStrength}\nangelic: light ${values.glow}, gleam ${values.gleamTime}s`;
  }

  // Puts the card on the timer with the frame for this stage.
  function pose(shown) {
    const timer = values.reveal === 100 ? createTimer('short', 300_000)
      : { ...createTimer('focus', 1_500_000), remainingMs: 1_500_000 * (1 - values.reveal / 100) };
    update({
      equipped: card.id, collection: { ...collection, [card.id]: 1 }, sessions: [],
      ascended: { [card.id]: shown }, frameChoice: {}, covered: false, timer,
    });
  }

  // Dresses the card in a music show frame, dated today.
  function wear(crowned = false) {
    pose(1);
    const id = $('show').value;
    // The chosen show, plus two more for the crown
    const won = crowned ? [id, ...shows.map((s) => s.id).filter((other) => other !== id).slice(0, 2)] : [id];
    const wins = Object.fromEntries(won.map((show) => [show, { at: Date.now(), score: 0 }]));
    update({ stage: { [card.member.id]: { tries: 0, wins } }, frameChoice: { [card.id]: id } });
    return { at: Date.now(), shows: won };
  }

  function play(next) {
    stage = next;
    paused = false;
    pose(stage - 1);
    ceremony(card, stage === 2);
    pose(stage);
    show();
  }

  panel.addEventListener('click', (e) => {
    const { play: next } = e.target.dataset;
    if (next) play(Number(next));
    if (e.target === $('wear')) wear();
    if (e.target === $('crown')) playCrown(card, wear(true));
    if (e.target === $('perform')) perform(card, shows.find((s) => s.id === $('show').value));
    if (e.target === $('pause')) { paused = !paused; show(); }
    if (e.target === $('reset')) {
      Object.assign(values, defaults.values);
      Object.assign(CEREMONY.pixel, defaults.CEREMONY.pixel);
      Object.assign(CEREMONY.final, defaults.CEREMONY.final);
      pose(stage);
      show();
    }
  });
  panel.addEventListener('input', (e) => {
    if (e.target === $('card')) { card = cards.find((c) => c.id === e.target.value); pose(stage); }
    if (e.target === $('holo')) album.classList.toggle('no-holo', !e.target.checked);
    const id = e.target.id.replace('lab-', '');
    if (e.target.type === 'range') {
      home(id)[id] = Number(e.target.value);
      if (id === 'reveal') pose(stage);
    }
    show();
  });

  // Every animation on the card follows the speed slider, new ones included.
  (function follow() {
    const rate = paused ? 0 : values.speed;
    for (const a of album.parentElement.getAnimations({ subtree: true })) if (a.playbackRate !== rate) a.playbackRate = rate;
    requestAnimationFrame(follow);
  }());

  pose(stage);
  show();
}
