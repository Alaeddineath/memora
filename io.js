/*
 * Memora import and export.
 *  - parseLines: turn pasted text ("front<TAB>back" per line, or ; or |) into cards
 *  - toTSV: one deck as tab-separated text, easy to open in a spreadsheet
 *  - backup / restore: the whole collection as JSON. Restoring merges with
 *    fresh ids, so importing the same file twice never corrupts anything.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./srs.js'));
  else root.MemoraIO = factory(root.MemoraSRS);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';

  const SEPARATORS = ['\t', ';', '|'];
  const STATES = ['new', 'learning', 'review', 'relearning'];
  const MAX_TEXT = 4000;

  function parseLines(text) {
    const cards = [];
    let skipped = 0;
    String(text || '').split(/\r?\n/).forEach(function (raw) {
      const line = raw.trim();
      if (!line || line[0] === '#') return;
      const sep = SEPARATORS.find(function (s) { return line.indexOf(s) > 0; });
      if (!sep) { skipped++; return; }
      const at = line.indexOf(sep);
      const front = line.slice(0, at).trim();
      const back = line.slice(at + sep.length).trim();
      if (!front || !back) { skipped++; return; }
      cards.push({ front: front.slice(0, MAX_TEXT), back: back.slice(0, MAX_TEXT) });
    });
    return { cards: cards, skipped: skipped };
  }

  function clean(s) { return String(s).replace(/[\t\r\n]+/g, ' ').trim(); }

  function toTSV(cards) {
    return cards.map(function (c) { return clean(c.front) + '\t' + clean(c.back); }).join('\n') + '\n';
  }

  function backup(db, now) {
    return {
      app: 'memora',
      version: 1,
      exported: new Date(now == null ? Date.now() : now).toISOString(),
      decks: db.decks,
      cards: db.cards,
      log: db.log,
    };
  }

  const num = function (v, fallback) { return typeof v === 'number' && isFinite(v) ? v : fallback; };
  const text = function (v) { return typeof v === 'string' ? v.trim().slice(0, MAX_TEXT) : ''; };
  const color = function (v) { return typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : '#4338ca'; };

  /**
   * Validate a backup object and return new decks, cards and log entries
   * with fresh ids. Throws Error('not-memora') when the file is not ours.
   */
  function restore(data, now) {
    now = now == null ? Date.now() : now;
    if (!data || data.app !== 'memora' || !Array.isArray(data.decks) || !Array.isArray(data.cards)) {
      throw new Error('not-memora');
    }
    const deckIds = new Map();
    const decks = [];
    data.decks.forEach(function (d) {
      if (!d || typeof d.id !== 'string') return;
      const name = text(d.name).slice(0, 80);
      if (!name || deckIds.has(d.id)) return;
      const id = S.makeId(now);
      deckIds.set(d.id, id);
      decks.push({
        id: id, name: name, color: color(d.color), created: num(d.created, now),
        newPerDay: Math.max(0, Math.min(500, Math.round(num(d.newPerDay, S.CONFIG.newPerDay)))),
      });
    });

    const cardIds = new Map();
    const cards = [];
    data.cards.forEach(function (c) {
      if (!c || !deckIds.has(c.deckId) || typeof c.id !== 'string' || cardIds.has(c.id)) return;
      const front = text(c.front), back = text(c.back);
      if (!front || !back) return;
      const card = S.newCard({ deckId: deckIds.get(c.deckId), front: front, back: back }, num(c.created, now));
      if (STATES.indexOf(c.state) !== -1 && c.state !== 'new') {
        card.state = c.state;
        card.step = Math.max(0, Math.round(num(c.step, 0)));
        card.due = num(c.due, now);
        card.interval = Math.max(0, Math.min(S.CONFIG.maxInterval, Math.round(num(c.interval, 1))));
        card.ease = Math.max(S.CONFIG.minEase, Math.min(5, num(c.ease, S.CONFIG.startEase)));
        card.reps = Math.max(0, Math.round(num(c.reps, 0)));
        card.lapses = Math.max(0, Math.round(num(c.lapses, 0)));
        if (card.state === 'review' && card.interval < 1) card.interval = 1;
      }
      cardIds.set(c.id, card.id);
      cards.push(card);
    });

    const log = (Array.isArray(data.log) ? data.log : []).filter(function (e) {
      return e && cardIds.has(e.c) && deckIds.has(e.d) && num(e.t, null) !== null && [0, 1, 2, 3].indexOf(e.g) !== -1;
    }).map(function (e) {
      return { c: cardIds.get(e.c), d: deckIds.get(e.d), t: e.t, g: e.g, s: STATES.indexOf(e.s) !== -1 ? e.s : 'review' };
    });

    return { decks: decks, cards: cards, log: log };
  }

  return { parseLines: parseLines, toTSV: toTSV, backup: backup, restore: restore };
});
