// Pure timer logic: no DOM, no Date.now(). The caller passes `now` in,
// which is what makes this file easy to test.
//
// While running we store WHEN the timer ends, not a number we count down.
// Browsers slow setInterval in background tabs, so counting ticks drifts.

export const createTimer = (mode, durationMs) => ({
  mode, // 'focus' | 'short' | 'long'
  durationMs,
  remainingMs: durationMs,
  endsAt: null, // null = not running
});

export const isRunning = (t) => t.endsAt !== null;

export const getRemaining = (t, now) =>
  isRunning(t) ? Math.max(0, t.endsAt - now) : t.remainingMs;

// How much of the equipped card to show, from 0 (blank) to 1 (all of it).
// Breaks return 1, so the finished card stays up as your reward.
export const getReveal = (t, now) =>
  t.mode === 'focus' ? 1 - getRemaining(t, now) / t.durationMs : 1;

export const start = (t, now) =>
  isRunning(t) ? t : { ...t, endsAt: now + t.remainingMs };

export const pause = (t, now) => ({
  ...t,
  remainingMs: getRemaining(t, now),
  endsAt: null,
});

export const isDone = (t, now) => isRunning(t) && getRemaining(t, now) === 0;

export function formatTime(ms) {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}
