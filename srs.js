/*
 * Memora scheduling engine.
 *
 * A small SM-2 style scheduler, close to what Anki does by default:
 *   - new cards go through short learning steps (1 min, 10 min) before
 *     they "graduate" to a review interval measured in days;
 *   - review cards grow by their ease factor each time you answer Good;
 *   - forgetting a card (Again) costs ease, halves the interval and sends
 *     the card through a short relearning step.
 *
 * Everything here is pure: functions take a card and the current time and
 * return a new card. Nothing touches the DOM or storage, so it runs in
 * Node for the tests and in the browser as window.MemoraSRS.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MemoraSRS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const MINUTE = 60 * 1000;
  const HOUR = 60 * MINUTE;
  const DAY = 24 * HOUR;

  const AGAIN = 0, HARD = 1, GOOD = 2, EASY = 3;
  const GRADES = [AGAIN, HARD, GOOD, EASY];

  const CONFIG = Object.freeze({
    learnSteps: [1, 10],      // minutes
    relearnSteps: [10],       // minutes
    graduatingInterval: 1,    // days
    easyInterval: 4,          // days
    startEase: 2.5,
    minEase: 1.3,
    hardFactor: 1.2,
    easyBonus: 1.3,
    lapseFactor: 0.5,
    maxInterval: 36500,       // days
    learnAhead: 20 * MINUTE,  // show learning cards this early when nothing else is due
    newPerDay: 20,
  });

  let seq = 0;
  function makeId(now) {
    seq = (seq + 1) % 1e6;
    return (now || Date.now()).toString(36) + '-' + seq.toString(36) + '-' +
      Math.floor(Math.random() * 1e9).toString(36);
  }

  function startOfDay(t) {
    const d = new Date(t);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }

  // Calendar arithmetic, safe across daylight-saving changes.
  function addDays(t, n) {
    const d = new Date(startOfDay(t));
    d.setDate(d.getDate() + n);
    return d.getTime();
  }

  // Whole calendar days between two instants (b - a), in local time.
  function daysBetween(a, b) {
    const da = new Date(startOfDay(a)), db = new Date(startOfDay(b));
    const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate());
    const ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate());
    return Math.round((ub - ua) / DAY);
  }

  function newCard(fields, now) {
    now = now == null ? Date.now() : now;
    return {
      id: fields.id || makeId(now),
      deckId: fields.deckId,
      front: String(fields.front || '').trim(),
      back: String(fields.back || '').trim(),
      created: now,
      state: 'new',      // new | learning | review | relearning
      step: 0,
      due: now,
      interval: 0,       // days, meaningful once the card has graduated
      ease: CONFIG.startEase,
      reps: 0,
      lapses: 0,
    };
  }

  function clampInterval(n) {
    return Math.min(CONFIG.maxInterval, Math.max(1, Math.round(n)));
  }

  function graduate(card, interval, now) {
    card.state = 'review';
    card.step = 0;
    card.interval = clampInterval(interval);
    card.due = addDays(now, card.interval);
    return card;
  }

  function learningStep(card, steps, grade, now) {
    if (grade === AGAIN) {
      card.step = 0;
      card.due = now + steps[0] * MINUTE;
      return card;
    }
    if (grade === HARD) {
      const here = steps[card.step] != null ? steps[card.step] : steps[steps.length - 1];
      // On the first step, Hard sits halfway between the first two steps.
      const delay = card.step === 0 && steps.length > 1
        ? (steps[0] + steps[1]) / 2
        : here * 1.5;
      card.due = now + Math.round(delay) * MINUTE;
      return card;
    }
    return null; // Good and Easy are handled by the caller
  }

  /**
   * Answer a card. Returns a new card object; the input is not modified.
   * grade: 0 Again, 1 Hard, 2 Good, 3 Easy.
   */
  function schedule(input, grade, now) {
    if (GRADES.indexOf(grade) === -1) throw new RangeError('grade must be 0, 1, 2 or 3');
    now = now == null ? Date.now() : now;
    const card = Object.assign({}, input);
    card.reps = (card.reps || 0) + 1;
    card.lastReview = now;

    if (card.state === 'new' || card.state === 'learning') {
      const steps = CONFIG.learnSteps;
      card.state = 'learning';
      if (learningStep(card, steps, grade, now)) return card;
      if (grade === EASY) return graduate(card, CONFIG.easyInterval, now);
      if (card.step + 1 < steps.length) {
        card.step += 1;
        card.due = now + steps[card.step] * MINUTE;
        return card;
      }
      return graduate(card, CONFIG.graduatingInterval, now);
    }

    if (card.state === 'relearning') {
      const steps = CONFIG.relearnSteps;
      if (learningStep(card, steps, grade, now)) return card;
      if (grade === EASY) return graduate(card, card.interval + 1, now);
      if (card.step + 1 < steps.length) {
        card.step += 1;
        card.due = now + steps[card.step] * MINUTE;
        return card;
      }
      return graduate(card, card.interval, now);
    }

    // review
    const ivl = Math.max(1, card.interval || 1);
    if (grade === AGAIN) {
      card.lapses = (card.lapses || 0) + 1;
      card.ease = Math.max(CONFIG.minEase, card.ease - 0.2);
      card.interval = clampInterval(ivl * CONFIG.lapseFactor);
      card.state = 'relearning';
      card.step = 0;
      card.due = now + CONFIG.relearnSteps[0] * MINUTE;
      return card;
    }
    const hardIvl = Math.max(ivl + 1, Math.round(ivl * CONFIG.hardFactor));
    const goodIvl = Math.max(hardIvl + 1, Math.round(ivl * card.ease));
    if (grade === HARD) {
      card.ease = Math.max(CONFIG.minEase, card.ease - 0.15);
      return graduate(card, hardIvl, now);
    }
    if (grade === GOOD) return graduate(card, goodIvl, now);
    card.ease = card.ease + 0.15;
    return graduate(card, Math.max(goodIvl + 1, Math.round(ivl * card.ease * CONFIG.easyBonus)), now);
  }

  /** How long until the card would come back, for each grade (milliseconds). */
  function preview(card, now) {
    now = now == null ? Date.now() : now;
    return GRADES.map(function (g) {
      const next = schedule(card, g, now);
      return next.state === 'review'
        ? daysBetween(now, next.due) * DAY
        : next.due - now;
    });
  }

  /**
   * Turn a duration into { n, unit } so the UI can localise it.
   * unit is one of 'm' (minutes), 'h', 'd', 'mo', 'y'.
   */
  function humanize(ms) {
    if (ms < HOUR) return { n: Math.max(1, Math.round(ms / MINUTE)), unit: 'm' };
    if (ms < DAY) return { n: Math.round(ms / HOUR), unit: 'h' };
    const days = Math.round(ms / DAY);
    if (days < 30) return { n: days, unit: 'd' };
    if (days < 365) return { n: Math.round(days / 30.4 * 10) / 10, unit: 'mo' };
    return { n: Math.round(days / 365 * 10) / 10, unit: 'y' };
  }

  function isLearning(card) {
    return card.state === 'learning' || card.state === 'relearning';
  }

  /** Cards in a deck that were seen for the first time today, from the review log. */
  function newSeenToday(log, now, deckId) {
    const seen = new Set();
    const today = startOfDay(now);
    for (const e of log || []) {
      if (e.t >= today && e.s === 'new' && (deckId == null || e.d === deckId)) seen.add(e.c);
    }
    return seen.size;
  }

  /**
   * Counts for the study screen: new cards still allowed today, cards in
   * learning that are due, and review cards due today.
   */
  function counts(cards, now, opts) {
    opts = opts || {};
    const limit = opts.newPerDay == null ? CONFIG.newPerDay : opts.newPerDay;
    const deckId = opts.deckId;
    let fresh = 0, learning = 0, review = 0;
    const endOfToday = addDays(now, 1);
    for (const c of cards) {
      if (deckId != null && c.deckId !== deckId) continue;
      if (c.state === 'new') fresh++;
      else if (isLearning(c)) { if (c.due < endOfToday) learning++; }
      else if (c.due <= now) review++;
    }
    const left = Math.max(0, limit - newSeenToday(opts.log, now, deckId));
    return { new: Math.min(fresh, left), learning: learning, review: review };
  }

  /**
   * Pick the next card to show, or null when the session is over.
   * Order: learning cards that are due, then reviews (most overdue first),
   * then new cards (oldest first, within today's limit), then learning
   * cards that will be due within the next few minutes.
   */
  function nextCard(cards, now, opts) {
    opts = opts || {};
    const deckId = opts.deckId;
    const limit = opts.newPerDay == null ? CONFIG.newPerDay : opts.newPerDay;
    const pool = deckId == null ? cards : cards.filter(function (c) { return c.deckId === deckId; });

    const by = function (key) { return function (a, b) { return a[key] - b[key]; }; };
    const learningDue = pool.filter(function (c) { return isLearning(c) && c.due <= now; }).sort(by('due'));
    if (learningDue.length) return learningDue[0];

    const reviews = pool.filter(function (c) { return c.state === 'review' && c.due <= now; }).sort(by('due'));
    if (reviews.length) return reviews[0];

    if (newSeenToday(opts.log, now, deckId) < limit) {
      const fresh = pool.filter(function (c) { return c.state === 'new'; }).sort(by('created'));
      if (fresh.length) return fresh[0];
    }

    const ahead = pool.filter(function (c) { return isLearning(c) && c.due <= now + CONFIG.learnAhead; }).sort(by('due'));
    return ahead.length ? ahead[0] : null;
  }

  return {
    AGAIN: AGAIN, HARD: HARD, GOOD: GOOD, EASY: EASY,
    MINUTE: MINUTE, HOUR: HOUR, DAY: DAY,
    CONFIG: CONFIG,
    makeId: makeId,
    startOfDay: startOfDay,
    addDays: addDays,
    daysBetween: daysBetween,
    newCard: newCard,
    schedule: schedule,
    preview: preview,
    humanize: humanize,
    isLearning: isLearning,
    newSeenToday: newSeenToday,
    counts: counts,
    nextCard: nextCard,
  };
});
