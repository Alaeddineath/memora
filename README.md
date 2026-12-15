<p align="center"><img src="docs/banner.svg" alt="Memora: spaced-repetition flashcards" width="100%"></p>

# Memora

Spaced-repetition flashcards that live in your browser. Make decks for a language, an exam, a hobby or anything you want to keep, and Memora shows each card again just before you would forget it. No account, no server, no tracking: everything stays on your device and the app works offline.

## Why

Reading something once is the fastest way to forget it. Reviewing it at growing intervals (a minute, ten minutes, a day, four days, two weeks…) is one of the best-tested ways to remember things for years, and it takes only a few minutes a day. Memora brings that method to a single page you can open anywhere.

## Features

- **Smart scheduling.** An SM-2 style scheduler, close to Anki's defaults: learning steps for new cards, intervals that grow with each card's ease, and a short relearning step when you forget.
- **Four answers.** Again, Hard, Good and Easy, each showing when the card will come back.
- **Flip-card study.** A 3D card flip, a progress bar, a session summary, and full keyboard control.
- **Decks.** Colour-coded, with search, editing and a daily limit on new cards for each deck.
- **Stats.** Reviews today, day streak, 30-day recall rate, mature cards, a two-week forecast, cards by stage and a 17-week activity grid.
- **Import and export.** Paste cards straight from a spreadsheet (tab, `;` or `|` between front and back), load a text file, export a deck to TSV, and back up or restore everything as JSON.
- **Three languages.** English, Français and العربية, with a full right-to-left layout for Arabic and correct plural forms.
- **Light and dark.** Warm paper by day, ink by night, following your system or your choice.
- **Private.** Data is kept in `localStorage`. Nothing leaves your browser.
- **Accessible and calm.** Keyboard-first, visible focus, labelled controls, and reduced motion when your system asks for it.

## Use it

Open `index.html` in a browser. That's it: no build step and no dependencies.

To serve it locally (some browsers limit `localStorage` on `file://` pages):

```bash
npm start            # python3 -m http.server 8000
# then open http://localhost:8000
```

It's a static site, so GitHub Pages can host it as is.

### Keyboard

| Key | Action |
| --- | --- |
| <kbd>Space</kbd> / <kbd>Enter</kbd> | Show the answer |
| <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> | Again, Hard, Good, Easy |
| <kbd>Space</kbd> on the answer | Good |
| <kbd>U</kbd> | Undo the last answer |
| <kbd>Ctrl</kbd> + <kbd>Enter</kbd> | Add the card you're typing |

### Importing cards

Paste one card per line in a deck's **Import** dialog:

```text
bonjour	hello
merci ; thank you
au revoir | goodbye
```

Lines starting with `#` are ignored. A two-column copy from Excel, Google Sheets or LibreOffice works as is.

## How the scheduler works

| Card | Again | Hard | Good | Easy |
| --- | --- | --- | --- | --- |
| New or learning | back to 1 min | ~6 min | next step (1 min → 10 min → 1 day) | 4 days |
| Review (interval *i*, ease *e*) | relearn in 10 min, *i* halved, *e* − 0.2 | *i* × 1.2, *e* − 0.15 | *i* × *e* | *i* × *e* × 1.3, *e* + 0.15 |

Ease starts at 2.5 and never drops below 1.3. Good always adds at least a day more than Hard. The code is in [`srs.js`](srs.js) and has its own test suite.

## Project layout

```text
index.html   page shell
styles.css   design: tokens, light and dark themes, motion, RTL
app.js       interface: decks, study session, stats, import and export
srs.js       scheduling engine (pure functions)
stats.js     forecast, streak, recall rate, activity
io.js        text import, TSV export, JSON backup and restore
i18n.js      English, French and Arabic strings with plural rules
test/        node:test suites
```

## Tests

```bash
npm test
```

39 tests cover the scheduler, stats, import and export validation, and the translations (every key, placeholder and plural form). They need Node 18 or newer and nothing else.

## Licence

[MIT](LICENSE) © 2026 ATAMNA Alaeddine
