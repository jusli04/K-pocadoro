// Every idol and group here is invented. Add your own to MEMBERS and the
// binder grows by itself.

import { useShows } from './shows.js';

// TIERS set the odds. Chances should add up to 1.
export const TIERS = [
  { id: 'common', label: 'Common', chance: 0.7 },
  { id: 'rare', label: 'Rare', chance: 0.2 },
  { id: 'epic', label: 'Epic', chance: 0.08 },
  { id: 'legendary', label: 'Legendary', chance: 0.02 },
];

// VERSIONS are the kinds of photocard. To add a theme, add a line here.
//   words:  photo file names that count as this version
//   months: optional. The card only drops in these months (1 = January).
export const VERSIONS = [
  { id: 'album', label: 'Album', tier: 'common', words: ['album', 'standard', 'normal'] },
  { id: 'selfie', label: 'Selfie', tier: 'rare', words: ['selfie', 'instagram', 'insta', 'ig', 'holo'] },
  { id: 'pet', label: 'Plushie', tier: 'rare', words: ['pet', 'plushie', 'plush'] },
  { id: 'concept', label: 'Concept', tier: 'rare', words: ['concept', 'rare'] },
  { id: 'winter', label: 'Winter', tier: 'epic', months: [12, 1, 2], words: ['winter', 'christmas', 'xmas', 'holiday'] },
  { id: 'summer', label: 'Summer', tier: 'epic', months: [6, 7, 8], words: ['summer', 'beach'] },
  { id: 'fansign', label: 'Fansign', tier: 'legendary', words: ['fansign', 'signed'] },
];

export const inSeason = (version, month) => !version.months || version.months.includes(month);

export let MEMBERS = [
  { id: 'haru', name: 'Haru', group: 'Velvet Orbit', bg: '#ffd84a', hair: '#3a2430', skin: '#f6cfb4', top: '#e4235f', style: 'bob' },
  { id: 'jisol', name: 'Jisol', group: 'Velvet Orbit', bg: '#9ad8f5', hair: '#e86a8f', skin: '#fbdcc6', top: '#ffffff', style: 'long' },
  { id: 'minae', name: 'Minae', group: 'Velvet Orbit', bg: '#ffb3a0', hair: '#5b2c1c', skin: '#e3ab86', top: '#235a9c', style: 'buns' },
  { id: 'doyun', name: 'Doyun', group: 'Velvet Orbit', bg: '#c9b8f2', hair: '#1f1b2e', skin: '#f3c9a8', top: '#ffd84a', style: 'short' },
  { id: 'rion', name: 'Rion', group: 'Static Bloom', bg: '#ff7f6b', hair: '#f4ead2', skin: '#f8d3ba', top: '#1f1b2e', style: 'short' },
  { id: 'seha', name: 'Seha', group: 'Static Bloom', bg: '#a7e3d0', hair: '#22315c', skin: '#f2c6a6', top: '#ff7fb6', style: 'long' },
  { id: 'yebin', name: 'Yebin', group: 'Static Bloom', bg: '#f7c3dd', hair: '#b3402e', skin: '#fcdfcb', top: '#1f8a83', style: 'buns' },
  { id: 'taeo', name: 'Taeo', group: 'Static Bloom', bg: '#8fb4ff', hair: '#6b4632', skin: '#d99c74', top: '#ffffff', style: 'bob' },
];

// The default deck has one drawn card per version. A private deck has one card
// per photo, so a member can have three album cards and no fansign.
const toCards = (members) => members.flatMap((member) =>
  (member.photos ?? VERSIONS.map((v) => ({ id: v.id, version: v.id }))).map((p) => {
    const version = VERSIONS.find((v) => v.id === p.version) ?? VERSIONS[0];
    return {
      id: `${member.id}-${p.id}`,
      member,
      version,
      tier: TIERS.find((t) => t.id === version.tier),
      url: p.url,
    };
  }));

export let ALL_CARDS = toCards(MEMBERS);

export const getCard = (id) => ALL_CARDS.find((c) => c.id === id);

// Uses your private deck if cards/local/deck.json exists (see that folder's
// README). It is git-ignored, so a clone or live demo keeps the deck above.
export async function loadLocalDeck() {
  try {
    const res = await fetch('cards/local/deck.json', { cache: 'no-store' });
    if (!res.ok) return;
    const { members, shows } = await res.json();
    if (!members?.length || !members.every((m) => Array.isArray(m.photos))) return;
    MEMBERS = members;
    ALL_CARDS = toCards(members);
    if (shows?.length) useShows(shows);
  } catch {
    // No private deck: keep the default one.
  }
}
