/*
 * Memora statistics. Pure functions over the cards and the review log.
 * Log entries look like { c: cardId, d: deckId, t: timestamp, g: grade, s: stateBefore }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./srs.js'));
  else root.MemoraStats = factory(root.MemoraSRS);
})(typeof self !== 'undefined' ? self : this, function (S) {
  'use strict';

  const MATURE = 21; // days, the usual line between young and mature cards

  /** Cards coming due on each of the next `days` days. Day 0 includes overdue and learning cards. */
  function forecast(cards, now, days) {
    days = days || 14;
    const out = [];
    for (let i = 0; i < days; i++) out.push({ day: S.addDays(now, i), count: 0 });
    const end = S.addDays(now, days);
    for (const c of cards) {
      if (c.state === 'new' || c.due >= end) continue;
      const i = Math.max(0, S.daysBetween(now, c.due));
      if (i < days) out[i].count++;
    }
    return out;
  }

  /** How many cards sit in each stage. */
  function maturity(cards) {
    const m = { new: 0, learning: 0, young: 0, mature: 0 };
    for (const c of cards) {
      if (c.state === 'new') m.new++;
      else if (S.isLearning(c)) m.learning++;
      else if ((c.interval || 0) >= MATURE) m.mature++;
      else m.young++;
    }
    return m;
  }

  /** Reviews per calendar day for the last `days` days, oldest first, today last. */
  function activity(log, now, days) {
    days = days || 119;
    const counts = new Array(days).fill(0);
    for (const e of log) {
      const back = S.daysBetween(e.t, now);
      if (back >= 0 && back < days) counts[days - 1 - back]++;
    }
    return counts;
  }

  /** Consecutive days with at least one review. Today may still be empty without breaking the streak. */
  function streak(log, now) {
    const days = new Set();
    for (const e of log) days.add(S.daysBetween(e.t, now));
    let n = 0;
    let i = days.has(0) ? 0 : 1;
    while (days.has(i)) { n++; i++; }
    return n;
  }

  /**
   * Share of review-stage answers that were not Again over the last `days` days.
   * Learning steps are left out: they measure first contact, not memory.
   */
  function retention(log, now, days) {
    days = days || 30;
    let total = 0, kept = 0;
    for (const e of log) {
      if (e.s !== 'review') continue;
      const back = S.daysBetween(e.t, now);
      if (back < 0 || back >= days) continue;
      total++;
      if (e.g > 0) kept++;
    }
    return { total: total, rate: total ? kept / total : null };
  }

  function reviewsToday(log, now) {
    const start = S.startOfDay(now);
    let n = 0;
    for (const e of log) if (e.t >= start && e.t < S.addDays(now, 1)) n++;
    return n;
  }

  return { MATURE: MATURE, forecast: forecast, maturity: maturity, activity: activity, streak: streak, retention: retention, reviewsToday: reviewsToday };
});
