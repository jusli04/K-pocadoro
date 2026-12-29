// Works out your companion from finished sessions. Pure logic, no page access.
// A session looks like { hobby, minutes, at, card, member, name }. Sessions
// from before this feature, or with nothing equipped, have no `member`.

// `from` is minutes together. Lv 5 is where a card can ascend.
export const LEVELS = [
  { name: 'New friend', from: 0 },
  { name: 'Study buddy', from: 60 },
  { name: 'Good friend', from: 180 },
  { name: 'Close friend', from: 360 },
  { name: 'Bestie', from: 600 }, // 10 hours
  { name: 'Fan club member', from: 900 },
  { name: 'Front row', from: 1200 },
  { name: 'Bias', from: 1800 },
  { name: 'Bias for life', from: 2400 },
  { name: 'Ult bias', from: 3000 }, // 50 hours
];

// How each hobby is worded. Anything else becomes "Most Guitar time with".
const PHRASES = {
  study: 'You studied most with', studying: 'You studied most with',
  coding: 'You coded most with', drawing: 'You drew most with',
  reading: 'You read most with', writing: 'You wrote most with',
  dance: 'You danced most with', dancing: 'You danced most with',
  music: 'You played most with', art: 'You made the most art with',
};
export const phrase = (hobby) => PHRASES[hobby.toLowerCase()] ?? `Most ${hobby} time with`;

// Adds up minutes per member, most first.
export function rankMembers(sessions) {
  const totals = new Map();
  for (const s of sessions) {
    if (!s.member) continue;
    const t = totals.get(s.member) ?? { id: s.member, name: s.name, minutes: 0, cards: {} };
    t.minutes += s.minutes;
    t.cards[s.card] = (t.cards[s.card] ?? 0) + s.minutes;
    totals.set(s.member, t);
  }
  return [...totals.values()].sort((a, b) => b.minutes - a.minutes);
}

export function getLevel(minutes) {
  const index = LEVELS.findLastIndex((l) => minutes >= l.from);
  const next = LEVELS[index + 1];
  const from = LEVELS[index].from;
  return {
    number: index + 1,
    name: LEVELS[index].name,
    next: next?.name ?? null,
    minutesLeft: next ? next.from - minutes : 0,
    progress: next ? (minutes - from) / (next.from - from) : 1,
  };
}

// Your companion, their favourite card, and the top member for each hobby.
export function getCompanion(sessions) {
  const [top] = rankMembers(sessions);
  if (!top) return null;
  const hobbies = [...new Set(sessions.filter((s) => s.member).map((s) => s.hobby))];
  return {
    ...top,
    card: Object.entries(top.cards).sort((a, b) => b[1] - a[1])[0][0],
    level: getLevel(top.minutes),
    most: hobbies.map((hobby) => {
      const [best] = rankMembers(sessions.filter((s) => s.hobby === hobby));
      return { hobby, name: best.name, minutes: best.minutes };
    }).sort((a, b) => b.minutes - a.minutes),
  };
}

export const formatMinutes = (m) =>
  m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
