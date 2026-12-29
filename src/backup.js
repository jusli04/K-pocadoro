// Backups: turns your progress into a file, and checks a file before it is
// trusted. No page access; the buttons and dialog are in app.js.
import { DEFAULT_STATE, migrate } from './storage.js';

const APP = 'pocadoro';
const FORMAT = 1; // goes up if the file layout ever changes

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const count = (v) => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
// Keeps the entries of an object that hold a real number above zero.
const counts = (v) => Object.fromEntries(Object.entries(isObject(v) ? v : {}).filter(([, n]) => count(n)).map(([k, n]) => [k, count(n)]));
const texts = (v) => (Array.isArray(v) ? v.filter((t) => typeof t === 'string' && t) : []);

// The timer is left out. Otherwise a session that was running when you made
// the backup would "finish" on restore and pay out a second time.
export const makeBackup = ({ timer, draft, ...state }, now) =>
  JSON.stringify({ app: APP, format: FORMAT, savedAt: now, state }, null, 2);

export const backupName = (now) => {
  const d = new Date(now);
  const two = (n) => String(n).padStart(2, '0');
  return `pocadoro-backup-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
};

// Returns { savedAt, state }, or throws an Error whose message is for the user.
export function readBackup(text) {
  let file;
  try { file = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new Error("That file isn't a Pocadoro backup."); }
  if (!isObject(file) || file.app !== APP || !isObject(file.state)) throw new Error("That file isn't a Pocadoro backup.");
  if (file.format > FORMAT) throw new Error('This backup is from a newer version of Pocadoro. Update the app on this computer first.');
  const s = file.state;
  // Files can be damaged or edited by hand, so rebuild the parts the app counts on.
  const hobbies = texts(s.hobbies);
  const state = migrate({
    ...DEFAULT_STATE,
    ...s,
    timer: null,
    draft: '',
    finished: count(s.finished),
    pity: count(s.pity),
    packs: texts(s.packs).filter((p) => p === 'pack' || p === 'album'),
    collection: counts(s.collection),
    ascended: counts(s.ascended),
    raffle: { entries: counts(s.raffle?.entries), losses: counts(s.raffle?.losses) },
    sessions: (Array.isArray(s.sessions) ? s.sessions : []).filter((x) => isObject(x) && typeof x.hobby === 'string' && count(x.minutes) && Number.isFinite(x.at)),
    stage: Object.fromEntries(Object.entries(isObject(s.stage) ? s.stage : {}).filter(([, m]) => isObject(m)).map(([id, m]) => [id, {
      tries: count(m.tries),
      wins: Object.fromEntries(Object.entries(isObject(m.wins) ? m.wins : {}).filter(([, w]) => Number.isFinite(w?.at)).map(([show, w]) => [show, { at: w.at, score: count(w.score) }])),
    }])),
    hobbies: hobbies.length ? hobbies : DEFAULT_STATE.hobbies,
    length: ['15', '25', '50', 'demo'].includes(s.length) ? s.length : DEFAULT_STATE.length,
    equipped: typeof s.equipped === 'string' ? s.equipped : null,
  });
  if (!state.hobbies.includes(state.hobby)) state.hobby = state.hobbies[0];
  return { savedAt: Number.isFinite(file.savedAt) ? file.savedAt : null, state };
}

// The numbers shown side by side before you restore.
export const summarize = (state) => ({
  minutes: state.sessions.reduce((sum, s) => sum + s.minutes, 0),
  sessions: state.sessions.length,
  cards: Object.values(state.collection).filter((n) => n > 0).length,
  wins: Object.values(state.stage ?? {}).reduce((sum, m) => sum + Object.keys(m.wins).length, 0),
  latest: state.sessions.reduce((last, s) => Math.max(last, s.at ?? 0), 0) || null,
});
