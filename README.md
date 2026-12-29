# Pocadoro

A Pomodoro timer that pays you in photocards. Finish a focus session, earn a
pack, open it, fill your binder. Every 4th session earns an album with a
guaranteed Rare or better. All idols are fictional.

## Run it

    npm start     # serves the folder; open the address it prints
    npm test      # needs Node 20 or newer

Opening index.html by double-clicking won't work: browsers block JavaScript
modules on file:// pages.

## Use your own photos

Put them in `cards/local/` and run `npm start`. That folder is git-ignored, so
the photos stay on your computer. See `cards/local/README.md` for the layout.

## How it's organised

| File | Job |
| --- | --- |
| src/timer.js | Timer logic, no page access |
| src/rewards.js | Pack odds and collection, no page access |
| src/fansign.js | Raffle entries and win chance, no page access |
| src/signature.js | Turns a name into pen strokes |
| src/pins.js | Pinned cards and the short binder rows |
| src/cardstats.js, src/viewer.js | Stats and the big card view |
| src/cards.js | Members, tiers and card versions |
| scripts/build-deck.js | Turns your photo folders into a private deck |
| src/portrait.js | Draws cards as SVG |
| src/storage.js | Saves to localStorage |
| src/app.js | Connects everything to the page |

## Roadmap

- [x] Pity system: 10 packs without a Legendary guarantees one
- [x] Fansign raffles: focus sessions earn entries per hobby
- [ ] Trade duplicates for a card you choose
- [ ] Streaks and a focus calendar
- [ ] Accounts, a database, and trading with friends

## Credits

Signature letter shapes: Hershey Script Simplex, by Dr. A. V. Hershey of the
U.S. National Bureau of Standards.