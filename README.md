# Pocadoro

**A focus timer that pays you in photocards.** Finish a study session, tear open
a pack, and fill a K-pop style binder. The more you study with a card, the
stronger your bond gets.

### [Try it live](https://jusli04.github.io/K-pocadoro/)

No sign-up. To see everything in a minute, set the session length to
**Demo, 10 seconds**, press Start, then open your pack.

| Tear open a pack | Ascend your favorite |
| :---: | :---: |
| ![A foil pack being torn open, then three cards flipped one by one](docs/pack.gif) | ![A photocard's old frame bursting into pixels and becoming a new one in golden light](docs/ascension.gif) |

![The timer, with a photocard filling in like sand beside the current card and companion stats](docs/timer.png)

## What it does

- **Reveals as you focus.** Equip a card and it fills in grain by grain, like
  sand, until the timer hits zero. The whole page takes its colors from the card.
- **Rewards every session.** Each one earns a pack, and every fourth earns an
  album. There are four rarities, seasonal cards, and a pity system so bad luck
  runs out.
- **Fansign raffles.** Sessions on the same hobby earn raffle entries. The
  result arrives in a sealed envelope, and winners get their card signed.
- **Music shows.** After a card's first ascension, focus sessions earn tries at a fanchant round on your break: type each word, then shout it on the fourth beat. Hours of focus count as fan votes, and a win gives the member a dated trophy frame. Three wins earn the Triple Crown.
- **Companions.** Time with a member raises their level from New friend to Ult
  bias. At levels 5 and 10, a spare copy lets a card ascend and earn a new frame.
- **Focus mode.** Hides everything but the card and the clock while a session runs, with optional full screen.
- **Focus calendar.** See each day's hobbies and members, keep a streak that allows a rest day, and save a recap card for the month.
- **Backups.** Save your progress to a file and restore it on another computer. You see both side by side first, and you can undo it.
- **A binder worth looking through.** Fold away groups you aren't looking at. Pin your top five, tilt cards to catch the
  light, earn 17 titles to wear beside her name, and write a memory note on the back.

| Binder | Card stats |
| :---: | :---: |
| ![The binder, with five pinned cards and a row for each group](docs/binder.png) | ![A tilted card beside its levels, stats and titles](docs/card.png) |

<img src="docs/recap.png" width="300" alt="An example monthly recap card, with focus time, top hobby, most-studied member and a bar for each day">

## How it's built

Plain HTML, CSS and JavaScript modules. No framework, no build step and no
runtime dependencies.

- **An accurate timer.** It stores when a session ends instead of counting down,
  so slowed background tabs and refreshes don't throw it off.
- **Testable luck.** Game rules are pure functions that take the random source
  as an input. The pull chance shown on each card is calculated exactly and
  checked against 40,000 simulated pulls.
- **Colors from a photo.** K-means clustering in the OKLab color space finds a
  card's main colors, then text colors are chosen to meet the WCAG 4.5:1
  contrast ratio.
- **Signatures drawn live.** Names are written stroke by stroke on a canvas from
  a single-line font, with slant and flourish seeded by the name.
- **Typing in time with music.** The backing track is scheduled on the Web Audio clock, and every key press is judged against that same clock, so the words can't drift from the beat.
- **Sound without files.** Chimes and tearing foil are made with the Web Audio
  API.
- **Accessible by default.** It works with a keyboard and turns off motion for
  people who prefer that.

The [animation lab](https://jusli04.github.io/K-pocadoro/#lab) is the tool used
to tune the ascension animations. It has playback speed, pause and live sliders.

## Run it yourself

You need [Node.js](https://nodejs.org) 20 or newer.

```
git clone https://github.com/jusli04/K-pocadoro.git
cd K-pocadoro
npm start
npm test
```

Open the address `npm start` prints. Opening `index.html` directly won't work,
because browsers block JavaScript modules on `file://` pages.

### Use your own photocards

Put photos in `cards/local/Group/Member/album/` and restart. Git ignores that
folder, so your photos stay on your computer. See
[the guide](cards/local/README.md) for the card types.

## Where things are

| File | Job |
| --- | --- |
| `src/timer.js` | Timer logic |
| `src/rewards.js`, `src/fansign.js` | Pack odds, pity and raffles |
| `src/companion.js`, `src/ascension.js` | Levels, companions and frames |
| `src/shows.js`, `src/stage.js` | Music show rules and frames, and the fanchant round |
| `src/cardstats.js`, `src/pins.js` | Card stats, titles and pinned cards |
| `src/palette.js`, `src/reveal.js`, `src/signature.js` | Color themes, sand effect and signatures |
| `src/cards.js`, `src/portrait.js` | Card list and drawn portraits |
| `src/unboxing.js`, `src/viewer.js`, `src/lab.js` | Pack opening, big card view and animation lab |
| `src/focusmode.js` | Focus mode |
| `src/calendar.js`, `src/recap.js` | Streaks and monthly numbers, the calendar and the recap card |
| `src/storage.js`, `src/backup.js` | Saving progress in the browser, and backup files |
| `src/app.js` | Connects everything to the page |
| `scripts/build-deck.js` | Turns photo folders into a private deck |

## What's next

- Shared study rooms and card trading

## Credits

All idols and groups in this project are fictional. Signature letter shapes are
from Hershey Script Simplex, by Dr. A. V. Hershey of the U.S. National Bureau of
Standards.
