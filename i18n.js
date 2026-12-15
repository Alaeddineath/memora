/*
 * Memora interface strings.
 * A value is either a string or an object of plural forms keyed by
 * Intl.PluralRules categories (zero, one, two, few, many, other).
 * {name} placeholders are filled from the vars object.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MemoraI18n = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STRINGS = {
    en: {
      'nav.decks': 'Decks',
      'nav.stats': 'Stats',
      'theme.dark': 'Switch to dark theme',
      'theme.light': 'Switch to light theme',
      'home.eyebrow': '{date}',
      'home.due': { one: '<em>{n}</em> card to review today', other: '<em>{n}</em> cards to review today' },
      'home.clear': 'All caught up. <em>Nice.</em>',
      'home.dueBody': 'A few focused minutes now, and these stay with you for months.',
      'home.clearBody': 'Nothing is due. Add new cards, or come back tomorrow for the next batch.',
      'home.studyAll': 'Study now',
      'home.yourDecks': 'Your decks',
      'home.newDeck': 'New deck',
      'deck.cards': { one: '{n} card', other: '{n} cards' },
      'deck.learned': '{p}% learned',
      'deck.study': 'Study',
      'deck.open': 'Open',
      'count.new': 'New',
      'count.learning': 'Learning',
      'count.due': 'Due',
      'empty.title': 'Your shelf is empty',
      'empty.body': 'Make a deck and add a few cards, or start with a sample deck to see how review works.',
      'empty.create': 'Create a deck',
      'empty.sample': 'Try a sample deck',
      'deckForm.newTitle': 'New deck',
      'deckForm.editTitle': 'Rename deck',
      'deckForm.name': 'Name',
      'deckForm.placeholder': 'e.g. Spanish verbs',
      'deckForm.color': 'Colour',
      'deckForm.limit': 'New cards per day',
      'action.create': 'Create',
      'action.save': 'Save',
      'action.cancel': 'Cancel',
      'action.delete': 'Delete',
      'action.edit': 'Edit',
      'action.back': 'All decks',
      'action.undo': 'Undo',
      'deck.rename': 'Rename deck',
      'deck.delete': 'Delete deck',
      'deck.deleteTitle': 'Delete this deck?',
      'deck.deleteBody': { one: '“{name}” and its {n} card will be removed for good.', other: '“{name}” and its {n} cards will be removed for good.' },
      'deck.deleted': 'Deck deleted',
      'deck.created': 'Deck created',
      'card.addTitle': 'Add a card',
      'card.editTitle': 'Edit card',
      'card.front': 'Front',
      'card.back': 'Back',
      'card.frontPh': 'A question, a word, a formula…',
      'card.backPh': 'The answer',
      'card.add': 'Add card',
      'card.added': 'Card added',
      'card.saved': 'Card saved',
      'card.deleted': 'Card deleted',
      'card.deleteTitle': 'Delete this card?',
      'card.deleteBody': 'Its review history goes with it.',
      'card.search': 'Search cards',
      'card.none': 'No cards yet. Add the first one on the left.',
      'card.noMatch': 'No card matches “{q}”.',
      'card.tipShortcut': 'Tip: Ctrl + Enter adds the card.',
      'state.new': 'New',
      'state.learning': 'Learning',
      'state.review': 'In {when}',
      'state.dueNow': 'Due',
      'study.title': 'Study',
      'study.left': { one: '{n} left', other: '{n} left' },
      'study.front': 'Question',
      'study.back': 'Answer',
      'study.show': 'Show answer',
      'study.again': 'Again',
      'study.hard': 'Hard',
      'study.good': 'Good',
      'study.easy': 'Easy',
      'study.hint': '<kbd>Space</kbd> flips the card · <kbd>1</kbd>–<kbd>4</kbd> answer · <kbd>U</kbd> undoes',
      'study.end': 'End session',
      'study.doneTitle': 'Session complete',
      'study.doneBody': { one: 'You reviewed {n} card. Your next batch will be ready when it is due.', other: 'You reviewed {n} cards. Your next batch will be ready when it is due.' },
      'study.nothingTitle': 'Nothing to study right now',
      'study.nothingBody': 'Every card here is scheduled for later. Add new cards or come back tomorrow.',
      'study.home': 'Back to decks',
      'study.undone': 'Last answer undone',
      'unit.m': '{n} min',
      'unit.h': '{n} h',
      'unit.d': { one: '{n} day', other: '{n} days' },
      'unit.mo': '{n} mo',
      'unit.y': '{n} yr',
      'foot.local': 'Your cards stay on this device. Nothing is sent anywhere.',
      'stats.title': 'Your progress',
      'stats.today': 'Reviews today',
      'stats.streak': { one: 'Day streak', other: 'Day streak' },
      'stats.retention': 'Recall, last 30 days',
      'stats.retentionNote': { one: 'From {n} review', other: 'From {n} reviews' },
      'stats.retentionNone': 'Shows up after your first reviews',
      'stats.mature': 'Mature cards',
      'stats.matureNote': 'Interval of three weeks or more',
      'stats.forecast': 'Due in the next two weeks',
      'stats.stages': 'Cards by stage',
      'stats.activity': 'Activity',
      'stats.reviews': { one: '{n} review', other: '{n} reviews' },
      'stats.less': 'Less',
      'stats.more': 'More',
      'stats.emptyTitle': 'No numbers yet',
      'stats.emptyBody': 'Add a deck and study a little. Your streak, recall rate and forecast will show up here.',
      'stage.new': 'New',
      'stage.learning': 'Learning',
      'stage.young': 'Young',
      'stage.mature': 'Mature',
      'io.import': 'Import',
      'io.export': 'Export',
      'io.importTitle': 'Import cards',
      'io.importHelp': 'Paste one card per line, with the front and back separated by a tab, a semicolon or a vertical bar. A spreadsheet copy works as is.',
      'io.pastePh': 'bonjour\thello\nmerci ; thank you',
      'io.preview': { one: '{n} card ready.', other: '{n} cards ready.' },
      'io.skipped': { one: '{n} line skipped.', other: '{n} lines skipped.' },
      'io.importBtn': 'Import',
      'io.fromFile': 'From a file',
      'io.imported': { one: '{n} card imported', other: '{n} cards imported' },
      'io.backup': 'Back up everything',
      'io.restore': 'Restore a backup',
      'io.backedUp': 'Backup downloaded',
      'io.restoreTitle': 'Restore this backup?',
      'io.restoreBody': 'It adds {decks} and {cards} next to what you already have. Nothing is overwritten.',
      'io.decks': { one: '{n} deck', other: '{n} decks' },
      'io.restoreBtn': 'Restore',
      'io.restored': 'Backup restored',
      'io.notBackup': 'That file is not a Memora backup.',
      'io.tooBig': 'That file is too large.',
      'io.readError': 'The file could not be read.',
      'sample.name': 'World capitals',
      'sample.cards': [
        ['Capital of Japan', 'Tokyo'], ['Capital of Canada', 'Ottawa'], ['Capital of Australia', 'Canberra'],
        ['Capital of Brazil', 'Brasília'], ['Capital of Egypt', 'Cairo'], ['Capital of Kenya', 'Nairobi'],
        ['Capital of Norway', 'Oslo'], ['Capital of Peru', 'Lima'], ['Capital of Vietnam', 'Hanoi'],
        ['Capital of Morocco', 'Rabat'], ['Capital of Turkey', 'Ankara'], ['Capital of New Zealand', 'Wellington'],
      ],
    },
  };

  const LANGS = [
    { code: 'en', name: 'English', dir: 'ltr' },
  ];

  let lang = 'en';

  function setLang(code) {
    if (STRINGS[code]) lang = code;
    return lang;
  }
  function getLang() { return lang; }
  function dir() {
    const l = LANGS.find(function (x) { return x.code === lang; });
    return l ? l.dir : 'ltr';
  }

  function pluralForm(code, n) {
    try { return new Intl.PluralRules(code).select(n); } catch (e) { return n === 1 ? 'one' : 'other'; }
  }

  function fill(str, vars) {
    return str.replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? String(vars[k]) : m;
    });
  }

  function lookup(code, key) {
    const table = STRINGS[code] || {};
    return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  }

  /** Translate key; falls back to English, then to the key itself. */
  function t(key, vars) {
    let value = lookup(lang, key);
    let code = lang;
    if (value === undefined) { value = lookup('en', key); code = 'en'; }
    if (value === undefined) return key;
    if (Array.isArray(value)) return value;
    if (typeof value === 'object') {
      const n = vars && typeof vars.n === 'number' ? vars.n : 0;
      value = value[pluralForm(code, n)] || value.other;
    }
    return fill(value, Object.assign({}, vars, vars && typeof vars.n === 'number' ? { n: formatNumber(vars.n) } : {}));
  }

  function formatNumber(n) {
    try { return new Intl.NumberFormat(lang === 'ar' ? 'ar-DZ' : lang).format(n); } catch (e) { return String(n); }
  }

  function locale() { return lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-GB'; }

  return { STRINGS: STRINGS, LANGS: LANGS, t: t, setLang: setLang, getLang: getLang, dir: dir, locale: locale, formatNumber: formatNumber };
});
