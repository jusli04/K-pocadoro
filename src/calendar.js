// The numbers behind the focus calendar and the monthly recap. No page access.
import { rankMembers } from './companion.js';
import { dayNumber } from './cardstats.js';

const sum = (sessions) => sessions.reduce((total, s) => total + s.minutes, 0);
const inMonth = (at, year, month) => {
  const d = new Date(at);
  return d.getFullYear() === year && d.getMonth() === month;
};
const startOfDay = (year, month, day) => new Date(year, month, day).getTime();

// Minutes per hobby, most first.
export function byHobby(sessions) {
  const totals = {};
  for (const s of sessions) totals[s.hobby] = (totals[s.hobby] ?? 0) + s.minutes;
  return Object.entries(totals).map(([hobby, minutes]) => ({ hobby, minutes })).sort((a, b) => b.minutes - a.minutes);
}

// How full a day's box looks, from 0 (nothing) to 4 (two hours or more).
export const dayLevel = (minutes) => [1, 30, 60, 120].filter((from) => minutes >= from).length;

// Every day of a month, with its sessions. `blanks` lines day 1 up with its weekday.
export function monthDays(sessions, year, month) {
  const count = new Date(year, month + 1, 0).getDate();
  const days = Array.from({ length: count }, (_, i) => ({ day: i + 1, at: startOfDay(year, month, i + 1), sessions: [], minutes: 0 }));
  for (const s of sessions) {
    if (!inMonth(s.at, year, month)) continue;
    const day = days[new Date(s.at).getDate() - 1];
    day.sessions.push(s);
    day.minutes += s.minutes;
  }
  return { blanks: new Date(year, month, 1).getDay(), days };
}

// A streak survives one missed day, then needs a week before it can rest again.
// Only days you studied are counted.
const REST_EVERY = 7;
export function streaks(times, now) {
  let run = 0;
  let best = 0;
  let last = null;
  let rested = -Infinity;
  const canRest = (day) => day - rested >= REST_EVERY;
  for (const day of [...new Set(times.map(dayNumber))].sort((a, b) => a - b)) {
    if (last !== null && day - last === 2 && canRest(day - 1)) { rested = day - 1; run++; }
    else if (last !== null && day - last === 1) run++;
    else { run = 1; rested = -Infinity; }
    best = Math.max(best, run);
    last = day;
  }
  // Still going if you studied today or yesterday, or if yesterday can be the rest day.
  const gap = last === null ? Infinity : dayNumber(now) - last;
  const alive = gap <= 1 || (gap === 2 && canRest(last + 1));
  return { current: alive ? run : 0, best, needsToday: alive && (gap === 2 || (gap === 1 && !canRest(last + 1))) };
}

// Everything on the recap card for one month.
export function monthRecap(state, year, month) {
  const { days } = monthDays(state.sessions, year, month);
  const sessions = days.flatMap((d) => d.sessions);
  const [member] = rankMembers(sessions);
  const best = days.reduce((top, d) => (d.minutes > top.minutes ? d : top), days[0]);
  return {
    minutes: sum(sessions),
    sessions: sessions.length,
    studied: days.filter((d) => d.minutes).length,
    perDay: days.map((d) => d.minutes),
    hobby: byHobby(sessions)[0] ?? null,
    member: member ? { ...member, cards: Object.entries(member.cards).sort((a, b) => b[1] - a[1]).map(([id]) => id) } : null,
    best: best.minutes ? best : null,
    streak: streaks(sessions.map((s) => s.at), startOfDay(year, month + 1, 1)).best,
    newCards: Object.values(state.pulls ?? {}).filter((p) => inMonth(p.at, year, month)).length,
    wins: Object.values(state.stage ?? {}).flatMap((m) => Object.values(m.wins)).filter((w) => inMonth(w.at, year, month)).length,
  };
}
