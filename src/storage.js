const KEY = 'pocadoro-v1';

export const DEFAULT_STATE = {
  length: '25', // focus minutes, or 'demo'
  timer: null,
  finished: 0, // focus sessions completed
  packs: ['pack'], // one welcome pack
  pity: 0, // packs opened in a row without a Legendary
  raffle: { entries: {}, losses: {} }, // fansign raffles, per hobby
  collection: {},
  equipped: null, // id of the card shown behind the timer
  sessions: [], // { hobby, minutes, at }
  stage: {}, // music shows, per member: { tries, wins: { show: { at, score } } }
  hobbies: ['Study', 'Coding', 'Drawing'],
  hobby: 'Study',
  draft: '',
};

// Early saves used standard / holo / signed. Rename them so no cards are lost.
const RENAMED = { standard: 'album', holo: 'selfie', signed: 'fansign' };
export function migrate(state) {
  const collection = {};
  for (const [id, n] of Object.entries(state.collection)) {
    const next = id.replace(/-(standard|holo|signed)$/, (_, old) => `-${RENAMED[old]}`);
    collection[next] = (collection[next] ?? 0) + n;
  }
  return { ...state, collection };
}

export function load() {
  try {
    return migrate({ ...DEFAULT_STATE, ...JSON.parse(localStorage.getItem(KEY)) });
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function save(state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage blocked (private mode): the app still works for this visit.
  }
}
