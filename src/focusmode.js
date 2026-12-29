// Focus mode: during a focus session, only the card and the clock stay on the
// page. Optional, and off until you tick the box. Styles are under .focusing.
import { isRunning } from './timer.js';

const HIDE_AFTER = 2500; // ms without moving before the buttons fade out

// Breaks always use the normal page. `left` means you pressed Exit this session.
export const wantsFocus = ({ on, timer, left }) =>
  Boolean(on && !left && timer.mode === 'focus' && (isRunning(timer) || timer.remainingMs < timer.durationMs));

// app: { state(), set(on), toggle() }. Returns { sync, started }.
export function startFocusMode(app) {
  const $ = (id) => document.getElementById(id);
  let active = false;
  let left = false;
  let timer;

  const option = document.createElement('label');
  option.className = 'focusoption';
  option.innerHTML = '<input type="checkbox" id="focusmode"><span>Focus mode <small>Hide everything but the card</small></span>';
  $('go').parentElement.after(option);

  const bar = document.createElement('div');
  bar.id = 'focusbar';
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Focus mode');
  bar.innerHTML = `<button class="main" id="f-pause">Pause</button>${document.fullscreenEnabled ? '<button id="f-full">Full screen</button>' : ''}<button id="f-exit">Exit focus mode</button>`;
  document.body.append(bar);

  // Swaps the page over. Browsers with view transitions slide the card across.
  function change(next) {
    if (next === active) return;
    active = next;
    const swap = () => {
      document.body.classList.toggle('focusing', active);
      window.scrollTo(0, 0);
    };
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (document.startViewTransition && !calm && !document.hidden) {
      const move = document.startViewTransition(swap);
      for (const step of [move.ready, move.finished]) step.catch(() => {}); // skipped, for example by switching tabs
      move.updateCallbackDone.then(settle, settle);
    } else { swap(); settle(); }
    if (!active && document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  function settle() {
    if (document.querySelector('dialog[open]')) return;
    (active ? $('f-pause') : $('go')).focus({ preventScroll: true });
    if (active) wake();
  }

  // The buttons show while you move, and stay while the timer is paused.
  function wake() {
    if (!active) return;
    document.body.classList.remove('idle');
    clearTimeout(timer);
    if (isRunning(app.state().timer)) timer = setTimeout(() => document.body.classList.add('idle'), HIDE_AFTER);
  }

  function sync() {
    const { focusMode, timer: t } = app.state();
    $('focusmode').checked = Boolean(focusMode);
    if ($('f-pause').textContent !== (isRunning(t) ? 'Pause' : 'Resume')) {
      $('f-pause').textContent = isRunning(t) ? 'Pause' : 'Resume';
      wake();
    }
    change(wantsFocus({ on: focusMode, timer: t, left }));
  }
  function exit() { left = true; sync(); }

  $('focusmode').onchange = (e) => { left = false; app.set(e.target.checked); };
  $('f-pause').onclick = app.toggle;
  $('f-exit').onclick = exit;
  if ($('f-full')) {
    $('f-full').onclick = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
    document.addEventListener('fullscreenchange', () => { $('f-full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
  }
  for (const event of ['pointermove', 'pointerdown', 'keydown']) document.addEventListener(event, wake);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active && !document.querySelector('dialog[open]')) exit();
  });
  return { sync, started: () => { left = false; } }; // pressing Start or Resume opens it again
}
