'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const S = require('../srs.js');

const NOW = new Date(2026, 2, 10, 9, 30).getTime(); // 10 March 2026, 09:30 local
const { AGAIN, HARD, GOOD, EASY, MINUTE, DAY } = S;

function card(extra) {
  return Object.assign(S.newCard({ deckId: 'd1', front: ' Bonjour ', back: 'Hello' }, NOW), extra || {});
}

test('newCard trims text and starts as new with default ease', () => {
  const c = card();
  assert.equal(c.front, 'Bonjour');
  assert.equal(c.state, 'new');
  assert.equal(c.ease, 2.5);
  assert.equal(c.interval, 0);
  assert.ok(c.id);
});

test('ids are unique', () => {
  const ids = new Set();
  for (let i = 0; i < 2000; i++) ids.add(S.makeId(NOW));
  assert.equal(ids.size, 2000);
});

test('schedule does not mutate its input', () => {
  const c = card();
  const copy = JSON.stringify(c);
  S.schedule(c, GOOD, NOW);
  assert.equal(JSON.stringify(c), copy);
});

test('a new card walks the learning steps then graduates to one day', () => {
  let c = S.schedule(card(), GOOD, NOW);
  assert.equal(c.state, 'learning');
  assert.equal(c.step, 1);
  assert.equal(c.due, NOW + 10 * MINUTE);

  c = S.schedule(c, GOOD, NOW + 10 * MINUTE);
  assert.equal(c.state, 'review');
  assert.equal(c.interval, 1);
  assert.equal(c.due, new Date(2026, 2, 11).getTime());
  assert.equal(c.reps, 2);
});

test('Again on a new card restarts the first step', () => {
  const c = S.schedule(card(), AGAIN, NOW);
  assert.equal(c.state, 'learning');
  assert.equal(c.step, 0);
  assert.equal(c.due, NOW + MINUTE);
});

test('Hard on the first step waits halfway between the first two steps', () => {
  const c = S.schedule(card(), HARD, NOW);
  assert.equal(c.due, NOW + 6 * MINUTE); // (1 + 10) / 2 rounded
  assert.equal(c.step, 0);
});

test('Easy on a new card graduates straight to four days', () => {
  const c = S.schedule(card(), EASY, NOW);
  assert.equal(c.state, 'review');
  assert.equal(c.interval, 4);
  assert.equal(S.daysBetween(NOW, c.due), 4);
});

test('review intervals grow with ease and keep Hard < Good < Easy', () => {
  const c = card({ state: 'review', interval: 10, ease: 2.5, due: NOW });
  const [, hard, good, easy] = [AGAIN, HARD, GOOD, EASY].map(g => S.schedule(c, g, NOW));
  assert.equal(hard.interval, 12);
  assert.equal(good.interval, 25);
  assert.ok(easy.interval > good.interval);
  assert.ok(hard.ease < 2.5);
  assert.equal(good.ease, 2.5);
  assert.ok(easy.ease > 2.5);
});

test('Good always adds at least one day, even with low ease', () => {
  const c = card({ state: 'review', interval: 1, ease: 1.3, due: NOW });
  const hard = S.schedule(c, HARD, NOW);
  const good = S.schedule(c, GOOD, NOW);
  assert.ok(hard.interval >= 2);
  assert.ok(good.interval > hard.interval);
});

test('forgetting a review card costs ease, halves the interval and relearns', () => {
  const c = card({ state: 'review', interval: 20, ease: 2.5, due: NOW });
  const lapsed = S.schedule(c, AGAIN, NOW);
  assert.equal(lapsed.state, 'relearning');
  assert.equal(lapsed.lapses, 1);
  assert.equal(lapsed.ease, 2.3);
  assert.equal(lapsed.interval, 10);
  assert.equal(lapsed.due, NOW + 10 * MINUTE);

  const back = S.schedule(lapsed, GOOD, NOW + 10 * MINUTE);
  assert.equal(back.state, 'review');
  assert.equal(back.interval, 10);
  assert.equal(S.daysBetween(NOW, back.due), 10);
});

test('ease never drops below the minimum', () => {
  let c = card({ state: 'review', interval: 5, ease: 1.35, due: NOW });
  for (let i = 0; i < 5; i++) {
    c = S.schedule(c, AGAIN, NOW);
    c = S.schedule(c, GOOD, NOW);
  }
  assert.equal(c.ease, 1.3);
});

test('intervals are capped at one hundred years', () => {
  const c = card({ state: 'review', interval: 30000, ease: 3, due: NOW });
  assert.equal(S.schedule(c, EASY, NOW).interval, 36500);
});

test('schedule rejects unknown grades', () => {
  assert.throws(() => S.schedule(card(), 4, NOW), RangeError);
});

test('preview gives one duration per grade, in increasing order', () => {
  const p = S.preview(card(), NOW);
  assert.deepEqual(p, [MINUTE, 6 * MINUTE, 10 * MINUTE, 4 * DAY]);
  const r = S.preview(card({ state: 'review', interval: 10, ease: 2.5, due: NOW }), NOW);
  assert.ok(r[0] < r[1] && r[1] < r[2] && r[2] < r[3]);
});

test('humanize picks a sensible unit', () => {
  assert.deepEqual(S.humanize(30 * 1000), { n: 1, unit: 'm' });
  assert.deepEqual(S.humanize(10 * MINUTE), { n: 10, unit: 'm' });
  assert.deepEqual(S.humanize(3 * 3600 * 1000), { n: 3, unit: 'h' });
  assert.deepEqual(S.humanize(4 * DAY), { n: 4, unit: 'd' });
  assert.deepEqual(S.humanize(91 * DAY), { n: 3, unit: 'mo' });
  assert.deepEqual(S.humanize(730 * DAY), { n: 2, unit: 'y' });
});

test('addDays and daysBetween survive daylight-saving changes', () => {
  // Europe moves clocks in late March; whatever the local zone, calendar maths must hold.
  const start = new Date(2026, 2, 25, 23, 0).getTime();
  const later = S.addDays(start, 10);
  assert.equal(new Date(later).getDate(), 4);
  assert.equal(new Date(later).getHours(), 0);
  assert.equal(S.daysBetween(start, later), 10);
});

test('nextCard order: due learning, then reviews, then new, then learn-ahead', () => {
  const fresh = card({ id: 'n1', created: NOW - 1000 });
  const review = card({ id: 'r1', state: 'review', interval: 3, due: NOW - DAY });
  const learning = card({ id: 'l1', state: 'learning', due: NOW - MINUTE });
  const soon = card({ id: 's1', state: 'learning', due: NOW + 5 * MINUTE });
  const later = card({ id: 'x1', state: 'review', interval: 3, due: NOW + 2 * DAY });

  assert.equal(S.nextCard([fresh, review, learning, soon, later], NOW).id, 'l1');
  assert.equal(S.nextCard([fresh, review, soon, later], NOW).id, 'r1');
  assert.equal(S.nextCard([fresh, soon, later], NOW).id, 'n1');
  assert.equal(S.nextCard([soon, later], NOW).id, 's1');
  assert.equal(S.nextCard([later], NOW), null);
});

test('nextCard respects the daily limit of new cards', () => {
  const cards = [card({ id: 'a' }), card({ id: 'b' })];
  const log = [{ c: 'z1', d: 'd1', t: NOW - 1000, g: 2, s: 'new' }, { c: 'z2', d: 'd1', t: NOW - 2000, g: 2, s: 'new' }];
  assert.equal(S.nextCard(cards, NOW, { log, newPerDay: 2 }), null);
  assert.ok(S.nextCard(cards, NOW, { log, newPerDay: 3 }));
  // Yesterday's new cards do not count.
  const old = log.map(e => Object.assign({}, e, { t: NOW - 2 * DAY }));
  assert.ok(S.nextCard(cards, NOW, { log: old, newPerDay: 2 }));
});

test('nextCard can be limited to one deck', () => {
  const a = card({ id: 'a', deckId: 'd1' });
  const b = card({ id: 'b', deckId: 'd2', created: NOW - 5000 });
  assert.equal(S.nextCard([a, b], NOW).id, 'b');
  assert.equal(S.nextCard([a, b], NOW, { deckId: 'd1' }).id, 'a');
});

test('counts splits cards into new, learning and review', () => {
  const cards = [
    card({ id: 'n1' }), card({ id: 'n2' }), card({ id: 'n3' }),
    card({ id: 'l1', state: 'learning', due: NOW + 5 * MINUTE }),
    card({ id: 'r1', state: 'review', interval: 2, due: NOW - DAY }),
    card({ id: 'r2', state: 'review', interval: 2, due: NOW + DAY }),
  ];
  assert.deepEqual(S.counts(cards, NOW, { newPerDay: 2 }), { new: 2, learning: 1, review: 1 });
  assert.deepEqual(S.counts(cards, NOW, { deckId: 'other' }), { new: 0, learning: 0, review: 0 });
});

test('a full study day drains the queue and leaves no card due', () => {
  let cards = [];
  for (let i = 0; i < 5; i++) cards.push(card({ id: 'c' + i, created: NOW + i }));
  const log = [];
  let t = NOW, guard = 0, c;
  while ((c = S.nextCard(cards, t, { log, newPerDay: 20 })) && guard++ < 100) {
    log.push({ c: c.id, d: c.deckId, t, g: GOOD, s: c.state });
    const next = S.schedule(c, GOOD, t);
    cards = cards.map(x => (x.id === c.id ? next : x));
    t += 30 * 1000;
    if (c.due > t) t = c.due;
  }
  assert.ok(guard < 100);
  assert.ok(cards.every(x => x.state === 'review' && x.interval === 1));
  assert.equal(S.newSeenToday(log, t), 5);
});
