// Browsers can't list a folder, so this script does it and writes
// cards/local/deck.json for the app to load.
import { readdirSync, readFileSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, parse } from 'node:path';
import { pathToFileURL } from 'node:url';
import { VERSIONS } from '../src/cards.js';

// A file called frame.webp (or .png) is that member's Lv 10 frame, not a card.
// Put it in the group's folder instead to share it with every member.
const isFrame = (file) => parse(file).name.toLowerCase() === 'frame';
const IMAGE = /\.(jpe?g|png|webp|gif)$/i;

const folders = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith('.')).map((d) => d.name).sort();
const slug = (s) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-');

// "winter-2.jpg" -> winter. Names it doesn't know count as album photos.
export const versionOf = (file) => {
  const word = parse(file).name.toLowerCase().match(/^[a-z]+/)?.[0];
  return (VERSIONS.find((v) => v.words.includes(word)) ?? VERSIONS[0]).id;
};

// color.txt in a group's folder sets its pixel frame: "#7a5cff", or two colours
// for the blocks and the highlights. The word cyber switches to the chrome look.
// Notepad may save null bytes, so drop them.
const frameLook = (dir) => {
  const file = join(dir, 'color.txt');
  if (!existsSync(file)) return {};
  const text = readFileSync(file, 'utf8').replaceAll('\0', '');
  const colors = (text.match(/#[0-9a-f]{6}\b/gi) ?? []).slice(0, 2);
  return { ...(colors.length && { colors }), ...(/\bcyber\b/i.test(text) && { look: 'cyber' }) };
};

// Your own music show frames live in _shows, listed in order in shows.json.
const SHOWS = '_shows';
export function readShows(root, urlBase = 'cards/local') {
  const list = join(root, SHOWS, 'shows.json');
  if (!existsSync(list)) return [];
  return JSON.parse(readFileSync(list, 'utf8').replace(/^\uFEFF/, '')).filter((show) => existsSync(join(root, SHOWS, show.file)))
    .map(({ file, ...show }) => ({ ...show, url: `${urlBase}/${SHOWS}/${encodeURIComponent(file)}` }));
}

export function buildDeck(root, urlBase = 'cards/local') {
  const members = [];
  const skipped = [];
  for (const group of folders(root).filter((name) => name !== SHOWS)) {
    const look = frameLook(join(root, group));
    for (const name of folders(join(root, group))) {
      const images = readdirSync(join(root, group, name)).filter((f) => IMAGE.test(f)).sort();
      const files = images.filter((f) => !isFrame(f));
      // Photos inside a type folder (Wonhee/fansign/anything.jpg) keep any name.
      // Their id comes from the file name, so adding more never mixes up cards.
      const sorted = folders(join(root, group, name)).flatMap((type) =>
        readdirSync(join(root, group, name, type)).filter((f) => IMAGE.test(f) && !f.startsWith('.')).sort()
          .map((f) => ({
            id: `${versionOf(type)}-${slug(f)}`,
            version: versionOf(type),
            url: [urlBase, ...[group, name, type, f].map(encodeURIComponent)].join('/'),
          })));
      if (!files.length && !sorted.length) { skipped.push(`${group}/${name}`); continue; }
      const url = (f) => [urlBase, ...[group, name, f].map(encodeURIComponent)].join('/');
      const counts = {};
      const photos = files.map((f) => {
        const version = versionOf(f);
        const n = (counts[version] = (counts[version] ?? 0) + 1);
        return { id: n === 1 ? version : `${version}-${n}`, version, url: url(f) };
      });
      photos.push(...sorted);
      const ownFrame = images.find(isFrame);
      const groupFrame = readdirSync(join(root, group)).find((f) => IMAGE.test(f) && isFrame(f));
      const frame = ownFrame ? url(ownFrame)
        : groupFrame && [urlBase, group, groupFrame].map((p, i) => (i ? encodeURIComponent(p) : p)).join('/');
      members.push({ id: slug(`${group}-${name}`), name, group, photos, ...(frame && { frame }), ...look });
    }
  }
  return { members, skipped };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const root = 'cards/local';
  const out = join(root, 'deck.json');
  const { members, skipped } = existsSync(root) ? buildDeck(root) : { members: [], skipped: [] };
  for (const s of skipped) console.log(`Skipped ${s}: no jpg, png, webp or gif inside`);
  if (members.length) {
    const shows = readShows(root);
    writeFileSync(out, JSON.stringify({ members, ...(shows.length && { shows }) }, null, 2));
    if (shows.length) console.log(`Music shows: ${shows.map((s) => s.name).join(', ')}`);
    console.log(`Private deck: ${members.length} members, ${members.reduce((n, m) => n + m.photos.length, 0)} cards`);
  } else {
    rmSync(out, { force: true });
    console.log('No private photos found, using the default deck');
  }
}
