# Your private deck

Git ignores everything in this folder except this file. Add photos like this:

    cards/local/
      Group Name/
        Member Name/
          album-1.jpg
          album-2.jpg
          selfie.jpg
          pet.jpg
          winter.jpg
          fansign.jpg

Or skip the renaming: make folders named after the types and drop photos in
with any names, like `Member Name/fansign/IMG_4432.jpg`.

Then run `npm start`. The deck is rebuilt each time it starts.

Every photo becomes its own card. The first word of the file name sets the kind:

| File name starts with | Card | Tier |
| --- | --- | --- |
| album, standard, normal | Album | Common |
| selfie, instagram, insta, ig, holo | Selfie | Rare |
| pet, plushie, plush | Plushie | Rare |
| concept, rare | Concept | Rare |
| winter, christmas, xmas, holiday | Winter (Dec to Feb) | Epic |
| summer, beach | Summer (Jun to Aug) | Epic |
| fansign, signed | Fansign | Legendary |

- Any other name counts as Album.
- Members don't need every kind.
- Keep file names the same once you've collected cards. New photos of the same
  kind should sort last (album-3 after album-2), or saved cards may swap photos.
- Use jpg, png, webp or gif. Browsers mostly can't show iPhone .heic files.
- To add a theme, add a line to VERSIONS in `src/cards.js`.
- `color.txt` in a group's folder sets its Lv 5 pixel frame. Write one hex color,
  like `#7a5cff`, or two: blocks, then highlights. Without it, the group gets a
  color from its name. Add the word `cyber` for the chrome look with stars.
- `_shows/` holds your own music show frames, 800 x 1310 with a see-through
  middle. `shows.json` lists up to six in the order you win them, with the
  spots for the name and date.
- `frame.webp` or `frame.png` in a member's folder is their Lv 10 frame. In the
  group's folder, it is shared by every member. Use a see-through middle.
