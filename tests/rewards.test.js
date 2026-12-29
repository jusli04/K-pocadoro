import test from 'node:test';
import assert from 'node:assert/strict';
import { drawFairly, packForSession, rollTier, drawCard, openPack, addCards, nextPity } from '../src/rewards.js';
import { ALL_CARDS, TIERS, getCard } from '../src/cards.js';

const DEC = 12;
const APR = 4;

test('every 4th session earns an album', () => {
  assert.deepEqual([1, 2, 3, 4, 8].map(packForSession), ['pack', 'pack', 'pack', 'album', 'album']);
});

test('tier chances add up to 1 and rolls follow them', () => {
  assert.ok(Math.abs(TIERS.reduce((s, t) => s + t.chance, 0) - 1) < 1e-9);
  assert.deepEqual([0.69, 0.8, 0.95, 0.99].map((n) => TIERS[rollTier(() => n)].id),
    ['common', 'rare', 'epic', 'legendary']);
});

test('winter cards drop in December but not in April', () => {
  assert.equal(getCard(drawCard(ALL_CARDS, () => 0.95, DEC)).version.id, 'winter');
  assert.equal(getCard(drawCard(ALL_CARDS, () => 0.95, APR)).tier.id, 'rare');
});

test('a deck with one kind of photo still works', () => {
  const onlyFansigns = ALL_CARDS.filter((c) => c.version.id === 'fansign');
  assert.match(drawCard(onlyFansigns, () => 0, APR), /fansign/);
  const onlyWinter = ALL_CARDS.filter((c) => c.version.id === 'winter');
  assert.match(drawCard(onlyWinter, () => 0, APR), /winter/);
});

test('the last album card is never common', () => {
  assert.equal(getCard(openPack('album', ALL_CARDS, DEC, () => 0).at(-1)).tier.id, 'rare');
  assert.equal(getCard(openPack('pack', ALL_CARDS, DEC, () => 0).at(-1)).tier.id, 'common');
});

// A small and a big group, like the start of a new collection.
const lopsided = ALL_CARDS.filter((c) => c.member.group === 'Velvet Orbit'
  || (c.member.id === 'rion' && ['album', 'selfie'].includes(c.version.id)));

test('a small group drops as often as a big one', () => {
  let small = 0;
  for (let i = 0; i < 1000; i++) {
    let first = true; // the first roll picks the group, spread evenly here
    const rng = () => { if (first) { first = false; return i / 1000; } return 0.3; };
    if (drawFairly(lopsided, rng, DEC).startsWith('rion')) small++;
  }
  assert.equal(small, 500);
});

test('pity still gives a Legendary when some groups have none', () => {
  for (const roll of [0, 0.5, 0.99])
    assert.equal(getCard(openPack('pack', lopsided, DEC, () => roll, 10).at(-1)).tier.id, 'legendary');
});

test('addCards counts duplicates without changing the original', () => {
  const before = { 'haru-pet': 1 };
  assert.deepEqual(addCards(before, ['haru-pet', 'rion-fansign']), { 'haru-pet': 2, 'rion-fansign': 1 });
  assert.deepEqual(before, { 'haru-pet': 1 });
});

// Your first feature. Turn this into a real test, watch it fail, then build it.
test('pity goes up each pack and resets on a Legendary', () => {
  assert.equal(nextPity(0, false), 1);
  assert.equal(nextPity(9, false), 10);
  assert.equal(nextPity(9, true), 0);
});
test('10 dry packs guarantee a Legendary in the next one', () => {
  const lastTier = (pity) => getCard(openPack('pack', ALL_CARDS, DEC, () => 0, pity).at(-1)).tier.id;
  assert.equal(lastTier(9), 'common');
  assert.equal(lastTier(10), 'legendary');
});
