// How each title looks when a card wears it: two colours for the tag's
// gradient, and one for its text and edge. Earning them is in cardstats.js.
export const TITLE_LOOKS = {
  'Day One': ['#ffd1e3', '#ff8fbd', '#4a0d2a'],
  'Study Partner': ['#bfe3ff', '#6db7ff', '#06284a'],
  'Deep Focus': ['#0f4c81', '#0a2a5e', '#d5ecff'],
  'Night Owl': ['#4a36a0', '#1a1245', '#ffe9a8'],
  'Early Bird': ['#ffe08f', '#ff9f5a', '#4a1c00'],
  'Marathon': ['#d0301b', '#9c1414', '#fff1e0'],
  'Loyal': ['#1c7348', '#0d4a2c', '#dfffec'],
  'All-Rounder': ['#ffd35c', '#7be0c3', '#1d2b2a'],
  'Fan Favorite': ['#c2185b', '#7d0f3c', '#ffeaf3'],
  'Soulmate': ['#ffb3c7', '#e58bff', '#3a0a3f'],
  'Holiday Bias': ['#b3202c', '#0f5a34', '#fff6e0'],
  'Comeback': ['#5be0e6', '#3fa9f5', '#04263a'],
  'Lucky Win': ['#8fe36b', '#ffe45c', '#1f3300'],
  'Pity Princess': ['#f7c8ff', '#c9a2ff', '#33104f'],
  'Ascended': ['#6a3df0', '#3b1aa8', '#f3edff'],
  'Divine': ['#fffaf0', '#ffd98a', '#5a3a00'],
  'Triple Crown': ['#ffe58a', '#f0ab1e', '#3a2200'],
};

// The slanted tag shown beside a name.
export function titleTag(name) {
  const [from, to, text] = TITLE_LOOKS[name];
  return `<span class="tag" style="--from:${from};--to:${to};--text:${text}"><span>${name}</span></span>`;
}
