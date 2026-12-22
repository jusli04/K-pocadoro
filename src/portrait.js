// Draws a photocard from member data, so new members need no image files.
const HAIR_BACK = {
  bob: '<path d="M22 84C18 34 34 20 55 20s37 14 33 64c-1 12-9 16-16 14H38c-7 2-15-2-16-14Z"/>',
  long: '<path d="M22 72C20 32 36 18 55 18s35 14 33 54l6 70H16Z"/>',
  buns: '<circle cx="28" cy="27" r="14"/><circle cx="82" cy="27" r="14"/><path d="M25 74C22 34 38 21 55 21s33 13 30 53l-4 12H29Z"/>',
  short: '<path d="M26 66C20 30 38 17 58 18c22 1 30 20 26 48Z"/>',
};
const FRINGE = {
  bob: '<path d="M28 62c0-22 10-32 27-32s27 10 27 32c-16-6-38-6-54 0Z"/>',
  long: '<path d="M27 72c0-26 9-40 30-42-4 16-14 28-30 42Zm56 0c0-26-9-40-26-42 2 16 10 30 26 42Z"/>',
  buns: '<path d="M28 60c2-20 12-29 27-29s25 9 27 29c-6-4-9-9-11-14-3 6-7 9-12 11-2-3-3-6-3-9-5 7-16 11-28 12Z"/>',
  short: '<path d="M27 62c-2-24 12-34 31-33 17 1 27 12 25 33-5-4-8-9-9-15-10 7-24 8-34 4-4 3-9 6-13 11Z"/>',
};

// Extras drawn behind and in front of the member for each version.
const snow = [[12, 20], [30, 8], [52, 14], [88, 12], [100, 34], [8, 58], [97, 74], [14, 96], [92, 104]]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.4"/>`).join('');
const flower = (x, y, c) => `<g fill="${c}">${[[0, -4], [4, -1], [2.500, 4], [-2.500, 4], [-4, -1]]
  .map(([a, b]) => `<circle cx="${x + a}" cy="${y + b}" r="3.6"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="2.6" fill="#ffe45c"/>`;
const THEMES = {
  selfie: {
    pose: 'rotate(-7 55 80) translate(-10 -9) scale(1.18)',
    front: '<rect x="8" y="10" width="32" height="22" rx="9" fill="#fff"/><path d="M18 31l-2 8 9-8Z" fill="#fff"/><path d="M24 27c-9-6-7-12-3-12 2 0 3 2 3 3 0-1 1-3 3-3 4 0 6 6-3 12Z" fill="#e4235f"/>',
  },
  pet: {
    front: `<g fill="#fff" stroke="#3d0a22" stroke-width="1.600"><ellipse cx="45" cy="99" rx="5" ry="14" transform="rotate(-10 45 99)"/><ellipse cx="65" cy="99" rx="5" ry="14" transform="rotate(10 65 99)"/><ellipse cx="55" cy="142" rx="20" ry="17"/><circle cx="55" cy="119" r="16"/></g>
      <g fill="#3d0a22"><circle cx="49" cy="118" r="2"/><circle cx="61" cy="118" r="2"/><path d="M53 122h4l-2 3Z"/></g><g fill="#ff9cc8"><circle cx="44" cy="123" r="2.800"/><circle cx="66" cy="123" r="2.800"/></g>`,
  },
  winter: {
    bg: '#27467f',
    back: `<g fill="#fff">${snow}</g>`,
    front: `<path d="M22 47C22 16 38 8 55 8s33 8 33 39Z" fill="#d92b45"/><rect x="19" y="40" width="72" height="13" rx="6.500" fill="#fff"/><circle cx="55" cy="8" r="8" fill="#fff"/>
      <path d="M30 101q25 14 50 0l3 13q-28 16-56 0Z" fill="#d92b45"/><path d="M62 112l14-3 5 30-14 2Z" fill="#b71f38"/>`,
  },
  summer: {
    bg: '#7fdcf0',
    back: '<circle cx="90" cy="20" r="15" fill="#ffe45c"/><path d="M0 92q14-7 28 0t28 0 28 0 28 0v68H0Z" fill="#1c9cc4"/><path d="M0 122h110v38H0Z" fill="#f7dfa4"/>',
    front: '<g fill="#2b1720"><rect x="33" y="62" width="20" height="14" rx="6"/><rect x="57" y="62" width="20" height="14" rx="6"/><path d="M50 65h10v3H50Z"/></g><path d="M37 66l5-1M61 66l5-1" stroke="#fff" stroke-width="2" stroke-linecap="round"/>',
  },
  fansign: {
    front: flower(30, 40, '#ff7fb6') + flower(42, 31, '#fff') + flower(55, 28, '#ff7fb6') + flower(68, 31, '#fff') + flower(80, 40, '#ff7fb6'),
  },
};

export const portrait = (m, version, theme = THEMES[version] ?? {}) => `
<svg viewBox="0 0 110 160" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="110" height="160" fill="${theme.bg ?? m.bg}"/>
  <circle cx="82" cy="46" r="50" fill="#fff" opacity=".28"/>${theme.back ?? ''}
  <g transform="${theme.pose ?? ''}">
  <g fill="${m.hair}">${HAIR_BACK[m.style]}</g>
  <path d="M46 92h18v24H46Z" fill="${m.skin}"/><path d="M46 98q9 9 18 0v6q-9 8-18 0Z" opacity=".14"/>
  <path d="M8 160c0-32 16-42 38-46 5 7 13 7 18 0 22 4 38 14 38 46Z" fill="${m.top}"/>
  <path d="M74 117c18 5 28 17 28 43H84c1-18-3-32-10-43Z" opacity=".12"/>
  <path d="M30 60c0-20 10-28 25-28s25 8 25 28c0 24-13 40-25 40S30 84 30 60Z" fill="${m.skin}"/>
  <g fill="${m.hair}">${FRINGE[m.style]}</g>
  <g fill="#2b1720"><ellipse cx="44" cy="70" rx="3.6" ry="4.8"/><ellipse cx="66" cy="70" rx="3.6" ry="4.8"/></g>
  <g fill="#fff"><circle cx="45.4" cy="68" r="1.4"/><circle cx="67.4" cy="68" r="1.4"/></g>
  <g fill="#f0567f" opacity=".35"><ellipse cx="38" cy="79" rx="5" ry="3"/><ellipse cx="72" cy="79" rx="5" ry="3"/></g>
  <path d="M50 85q5 4.500 10 0" fill="none" stroke="#a8324f" stroke-width="2.200" stroke-linecap="round"/>
  </g>${theme.front ?? ''}
</svg>`;

// Names can come from your folder names, so escape them before using as HTML.
export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export const picture = ({ member, version, url }) => (url
  ? `<img src="${esc(url)}" alt="" loading="lazy">`
  : portrait(member, version.id));

// Only drawn cards get a handwritten name. A real photo keeps its own look.
export const cardFace = (card) => `
<div class="face ${card.tier.id}">${picture(card)}
  ${card.version.id === 'fansign' && !card.url ? `<i>${esc(card.member.name)}</i>` : ''}
  <p><b>${esc(card.member.name)}</b><span>${card.version.label}</span></p></div>`;
