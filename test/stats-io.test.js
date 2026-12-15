'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../srs.js');
const St = require('../stats.js');
const IO = require('../io.js');

const NOW = new Date(2026, 5, 15, 14, 0).getTime();
const { DAY, MINUTE } = S;
const at = (daysAgo, hour) => new Date(2026, 5, 15 - daysAgo, hour || 10).getTime();

function card(extra) {
  return Object.assign(S.newCard({ deckId: 'd1', front: 'q', back: 'a' }, NOW), extra);
}

test('forecast buckets due cards by day, overdue and learning count today', () => {
  const cards = [
    card({ state: 'review', interval: 3, due: NOW - 2 * DAY }),
    card({ state: 'learning', due: NOW + 10 * MINUTE }),
    card({ state: 'review', interval: 3, due: S.addDays(NOW, 1) }),
    card({ state: 'review', interval: 9, due: S.addDays(NOW, 6) }),
    card({ state: 'review', interval: 90, due: S.addDays(NOW, 40) }),
    card({}),
  ];
  const f = St.forecast(cards, NOW, 7);
  assert.equal(f.length, 7);
  assert.deepEqual(f.map(x => x.count), [2, 1, 0, 0, 0, 0, 1]);
  assert.equal(f[0].day, S.startOfDay(NOW));
});

test('maturity splits new, learning, young and mature', () => {
  const m = St.maturity([
    card({}), card({}),
    card({ state: 'relearning', interval: 30 }),
    card({ state: 'review', interval: 5 }),
    card({ state: 'review', interval: 21 }),
    card({ state: 'review', interval: 200 }),
  ]);
  assert.deepEqual(m, { new: 2, learning: 1, young: 1, mature: 2 });
});

test('activity counts reviews per day, today last', () => {
  const log = [{ t: at(0) }, { t: at(0, 8) }, { t: at(1) }, { t: at(6) }, { t: at(200) }];
  const a = St.activity(log, NOW, 7);
  assert.deepEqual(a, [1, 0, 0, 0, 0, 1, 2]);
});

test('streak counts back from today, or from yesterday when today is still empty', () => {
  assert.equal(St.streak([], NOW), 0);
  assert.equal(St.streak([{ t: at(0) }, { t: at(1) }, { t: at(2) }, { t: at(4) }], NOW), 3);
  assert.equal(St.streak([{ t: at(1) }, { t: at(2) }], NOW), 2);
  assert.equal(St.streak([{ t: at(2) }], NOW), 0);
});

test('retention looks at review answers only, within the window', () => {
  const log = [
    { t: at(1), g: 2, s: 'review' }, { t: at(2), g: 0, s: 'review' },
    { t: at(3), g: 3, s: 'review' }, { t: at(3), g: 1, s: 'review' },
    { t: at(1), g: 0, s: 'new' }, { t: at(60), g: 0, s: 'review' },
  ];
  const r = St.retention(log, NOW, 30);
  assert.equal(r.total, 4);
  assert.equal(r.rate, 0.75);
  assert.deepEqual(St.retention([], NOW), { total: 0, rate: null });
});

test('reviewsToday ignores yesterday', () => {
  assert.equal(St.reviewsToday([{ t: at(0) }, { t: at(0, 9) }, { t: at(1, 23) }], NOW), 2);
});

test('parseLines accepts tabs, semicolons and pipes, and skips junk', () => {
  const r = IO.parseLines([
    'chat\tcat',
    'dog ; chien',
    'Paris | France',
    '# a comment',
    '',
    'no separator here',
    ';missing front',
    'H2O\twater; the molecule',
  ].join('\r\n'));
  assert.deepEqual(r.cards, [
    { front: 'chat', back: 'cat' },
    { front: 'dog', back: 'chien' },
    { front: 'Paris', back: 'France' },
    { front: 'H2O', back: 'water; the molecule' },
  ]);
  assert.equal(r.skipped, 2);
});

test('toTSV flattens tabs and newlines and round-trips through parseLines', () => {
  const tsv = IO.toTSV([{ front: 'a\tb', back: 'line1\nline2' }, { front: 'x', back: 'y' }]);
  assert.equal(tsv, 'a b\tline1 line2\nx\ty\n');
  assert.deepEqual(IO.parseLines(tsv).cards, [{ front: 'a b', back: 'line1 line2' }, { front: 'x', back: 'y' }]);
});

test('backup then restore keeps decks, progress and history with fresh ids', () => {
  const deck = { id: 'd1', name: 'Verbs', color: '#e4572e', created: NOW, newPerDay: 15 };
  const c1 = card({ id: 'c1', state: 'review', interval: 12, ease: 2.2, due: NOW + 3 * DAY, reps: 5, lapses: 1 });
  const c2 = card({ id: 'c2' });
  const db = { decks: [deck], cards: [c1, c2], log: [{ c: 'c1', d: 'd1', t: NOW - DAY, g: 2, s: 'review' }] };
  const file = JSON.parse(JSON.stringify(IO.backup(db, NOW)));
  assert.equal(file.app, 'memora');

  const r = IO.restore(file, NOW);
  assert.equal(r.decks.length, 1);
  assert.notEqual(r.decks[0].id, 'd1');
  assert.equal(r.decks[0].name, 'Verbs');
  assert.equal(r.decks[0].newPerDay, 15);
  assert.equal(r.cards.length, 2);
  const restored = r.cards.find(c => c.state === 'review');
  assert.equal(restored.deckId, r.decks[0].id);
  assert.equal(restored.interval, 12);
  assert.equal(restored.ease, 2.2);
  assert.equal(restored.lapses, 1);
  assert.equal(r.log.length, 1);
  assert.equal(r.log[0].c, restored.id);

  // Restoring twice gives a second, independent copy.
  const again = IO.restore(file, NOW);
  assert.notEqual(again.decks[0].id, r.decks[0].id);
});

test('restore refuses files that are not Memora backups', () => {
  assert.throws(() => IO.restore({ decks: [] }, NOW), /not-memora/);
  assert.throws(() => IO.restore(null, NOW), /not-memora/);
  assert.throws(() => IO.restore({ app: 'memora', decks: 'x', cards: [] }, NOW), /not-memora/);
});

test('restore cleans bad values instead of trusting them', () => {
  const r = IO.restore({
    app: 'memora',
    decks: [{ id: 'd', name: '  Good  ', color: 'red;background:url(x)', newPerDay: 9999 }, { id: 'e', name: '' }, 'junk'],
    cards: [
      { id: 'a', deckId: 'd', front: 'q', back: 'a', state: 'review', interval: -5, ease: 99, due: 'soon' },
      { id: 'b', deckId: 'd', front: '', back: 'a' },
      { id: 'c', deckId: 'missing', front: 'q', back: 'a' },
      { id: 'd2', deckId: 'd', front: 'q2', back: 'a2', state: 'weird' },
    ],
    log: [{ c: 'a', d: 'd', t: NOW, g: 7 }, { c: 'zz', d: 'd', t: NOW, g: 1 }],
  }, NOW);
  assert.equal(r.decks.length, 1);
  assert.equal(r.decks[0].name, 'Good');
  assert.equal(r.decks[0].color, '#4338ca');
  assert.equal(r.decks[0].newPerDay, 500);
  assert.equal(r.cards.length, 2);
  const a = r.cards.find(c => c.front === 'q');
  assert.equal(a.interval, 1);
  assert.equal(a.ease, 5);
  assert.equal(a.due, NOW);
  assert.equal(r.cards.find(c => c.front === 'q2').state, 'new');
  assert.equal(r.log.length, 0);
});
