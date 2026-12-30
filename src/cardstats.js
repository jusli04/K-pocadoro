// Everything the big card view shows about one card. Pure logic, no page access.
import { tripleCrown } from './shows.js';
import { getLevel, rankMembers } from './companion.js';
import { inSeason } from './cards.js';
import { tierChances } from './rewards.js';

// A card's own level, from minutes on the timer. Quicker than the member's.
export const CARD_LEVELS = [0, 25, 60, 120, 240, 420, 660, 960, 1320, 1800];

export function getCardLevel(minutes) {
  const index = CARD_LEVELS.findLastIndex((from) => minutes >= from);
  const next = CARD_LEVELS[index + 1];
  return {
    number: index + 1,
    minutesLeft: next === undefined ? 0 : next - minutes,
    progress: next === undefined ? 1 : (minutes - CARD_LEVELS[index]) / (next - CARD_LEVELS[index]),
  };
}

// Remembers when, where and as which number a card was FIRST pulled.
// sources: 'pack' | 'album' | 'pity' | 'raffle', one per card
export function recordPulls(state, ids, sources, now) {
  // Saves from before this feature start counting from the cards already owned.
  let pulled = state.pulled ?? Object.values(state.collection).reduce((a, b) => a + b, 0);
  const pulls = { ...state.pulls };
  ids.forEach((id, i) => {
    pulled++;
    if (!state.collection[id] && !pulls[id]) pulls[id] = { at: now, from: sources[i], number: pulled };
  });
  return { pulls, pulled };
}

export const dayNumber = (at) => { // counts local days, safe across clock changes
  const d = new Date(at);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
};

// The most days between one session and the next.
export function longestBreak(times) {
  const days = times.map(dayNumber).sort((a, b) => a - b);
  return Math.max(0, ...days.slice(1).map((day, i) => day - days[i]));
}

export function longestStreak(times) {
  let best = 0;
  let run = 0;
  let last = null;
  for (const day of [...new Set(times.map(dayNumber))].sort((a, b) => a - b)) {
    run = day - 1 === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = day;
  }
  return best;
}

const HOLIDAYS = ['12-25', '1-1']; // month-day. Add your own, like a birthday
// These depend on a first time, so they're never suggested as the next goal.
const FIRST_TIME_ONLY = ['Lucky Win', 'Pity Princess'];

// Each title: what it's called, how to get it, and the check.
export const TITLES = [
  ['Day One', 'The first card you ever studied with', (x) => x.isFirst],
  ['Study Partner', 'Finish 10 sessions together', (x) => x.sessions.length >= 10],
  ['Deep Focus', 'Finish five 50-minute sessions together', (x) => x.sessions.filter((s) => s.minutes >= 50).length >= 5],
  ['Night Owl', 'Finish a session between midnight and 5 AM', (x) => x.hours.some((h) => h < 5)],
  ['Early Bird', 'Finish a session between 5 and 8 AM', (x) => x.hours.some((h) => h >= 5 && h < 8)],
  ['Marathon', 'Finish 4 sessions in one day', (x) => x.busiestDay >= 4],
  ['Loyal', 'Study together 5 days in a row', (x) => x.streak >= 5],
  ['All-Rounder', 'Use this card for 3 different hobbies', (x) => x.hobbies.length >= 3],
  ['Fan Favorite', 'Own 10 copies', (x) => x.copies >= 10],
  ['Soulmate', 'Reach card Lv 10', (x) => x.level === 10],
  ['Holiday Bias', "Study on Christmas or New Year's Day", (x) => x.dates.some((d) => HOLIDAYS.includes(d))],
  ['Comeback', 'Use this card again after 2 weeks away', (x) => x.longestBreak >= 14],
  ['Lucky Win', 'Win it from a fansign raffle', (x) => x.pull?.from === 'raffle'],
  ['Pity Princess', 'Get your first copy from the pity guarantee', (x) => x.pull?.from === 'pity'],
  ['Ascended', 'Ascend this card', (x) => x.stage >= 1],
  ['Divine', 'Reach the final ascension', (x) => x.stage >= 2],
  ['Triple Crown', 'Win three music shows with this member', (x) => x.crowned],
];

// The chance that any single card you pull is exactly this one.
export function cardOdds(card, cards, month) {
  if (!inSeason(card.version, month)) return 0;
  const available = cards.filter((c) => inSeason(c.version, month));
  const groups = new Set(available.map((c) => c.member.group)).size;
  const group = available.filter((c) => c.member.group === card.member.group);
  const sameTier = group.filter((c) => c.tier === card.tier).length;
  return tierChances(group)[card.tier.id] / groups / sameTier;
}

export function cardStats(card, state, cards, month) {
  const { sessions: all, collection, ascended = {}, pulls = {} } = state;
  const sessions = all.filter((s) => s.card === card.id);
  const minutes = sessions.reduce((sum, s) => sum + s.minutes, 0);
  const memberMinutes = rankMembers(all).find((m) => m.id === card.member.id)?.minutes ?? 0;
  const times = sessions.map((s) => s.at);

  const perHobby = {};
  for (const s of sessions) perHobby[s.hobby] = (perHobby[s.hobby] ?? 0) + s.minutes;
  const hobbies = Object.entries(perHobby).sort((a, b) => b[1] - a[1])
    .map(([hobby, mins]) => ({ hobby, minutes: mins }));
  const perDay = {};
  for (const at of times) perDay[dayNumber(at)] = (perDay[dayNumber(at)] ?? 0) + 1;

  const facts = {
    sessions, hobbies,
    copies: collection[card.id] ?? 0,
    crowned: Boolean(tripleCrown(state.stage, card.member.id)),
    stage: Number(ascended[card.id] ?? 0),
    pull: pulls[card.id] ?? null,
    streak: longestStreak(times),
    level: getCardLevel(minutes).number,
    dates: times.map((at) => `${new Date(at).getMonth() + 1}-${new Date(at).getDate()}`),
    longestBreak: longestBreak(times),
    hours: times.map((at) => new Date(at).getHours()),
    busiestDay: Math.max(0, ...Object.values(perDay)),
    isFirst: sessions.length > 0 && all.find((s) => s.card)?.card === card.id,
  };
  const titles = TITLES.map(([name, how, check]) => ({ name, how, earned: Boolean(check(facts)) }));
  const wanted = state.titleChoice?.[card.id];
  return {
    ...facts,
    worn: titles.find((t) => t.earned && t.name === wanted)?.name ?? null, // the title this card wears
    sessions: sessions.length,
    minutes,
    cardLevel: getCardLevel(minutes),
    memberMinutes,
    memberLevel: getLevel(memberMinutes),
    first: times.length ? Math.min(...times) : null,
    latest: times.length ? Math.max(...times) : null,
    titles: titles.filter((t) => t.earned),
    nextTitle: titles.find((t) => !t.earned && !FIRST_TIME_ONLY.includes(t.name)
      && !(t.name === 'Day One' && all.some((s) => s.card))) ?? null,
    titleCount: titles.length,
    odds: cardOdds(card, cards, month),
  };
}
