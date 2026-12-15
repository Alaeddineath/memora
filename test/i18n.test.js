'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const I = require('../i18n.js');

const placeholders = (s) => (String(s).match(/\{\w+\}/g) || []).sort();
const tags = (s) => (String(s).match(/<\/?[a-z]+>/g) || []);

test('every language has every English key, with the same shape', () => {
  const en = I.STRINGS.en;
  for (const code of ['fr', 'ar']) {
    const table = I.STRINGS[code];
    for (const key of Object.keys(en)) {
      assert.ok(key in table, code + ' is missing ' + key);
      assert.equal(Array.isArray(table[key]), Array.isArray(en[key]), code + ' ' + key + ' list vs text');
      if (typeof en[key] === 'object' && !Array.isArray(en[key])) {
        assert.equal(typeof table[key], 'object', code + ' ' + key + ' should have plural forms');
        assert.ok('other' in table[key], code + ' ' + key + ' needs an other form');
      }
    }
    for (const key of Object.keys(table)) assert.ok(key in en, code + ' has an extra key ' + key);
  }
});

test('translations keep placeholders and markup', () => {
  const en = I.STRINGS.en;
  for (const code of ['fr', 'ar']) {
    for (const [key, value] of Object.entries(en)) {
      if (Array.isArray(value)) continue;
      const enOther = typeof value === 'object' ? value.other : value;
      const theirs = I.STRINGS[code][key];
      const other = typeof theirs === 'object' ? theirs.other : theirs;
      assert.deepEqual(placeholders(other), placeholders(enOther), code + ' ' + key + ' placeholders');
      assert.deepEqual(tags(other), tags(enOther), code + ' ' + key + ' markup');
    }
  }
});

test('sample decks have the same number of cards in every language', () => {
  for (const code of ['fr', 'ar']) {
    assert.equal(I.STRINGS[code]['sample.cards'].length, I.STRINGS.en['sample.cards'].length);
    for (const pair of I.STRINGS[code]['sample.cards']) assert.equal(pair.length, 2);
  }
});

test('English and French plurals', () => {
  I.setLang('en');
  assert.equal(I.t('deck.cards', { n: 1 }), '1 card');
  assert.equal(I.t('deck.cards', { n: 1200 }), '1,200 cards');
  I.setLang('fr');
  assert.equal(I.t('deck.cards', { n: 0 }), '0 carte');
  assert.equal(I.t('deck.cards', { n: 1 }), '1 carte');
  assert.equal(I.t('deck.cards', { n: 2 }), '2 cartes');
  assert.equal(I.t('unit.d', { n: 4 }), '4 jours');
});

test('Arabic uses all six plural forms and right-to-left', () => {
  I.setLang('ar');
  assert.equal(I.dir(), 'rtl');
  assert.equal(I.t('deck.cards', { n: 0 }), 'لا بطاقات');
  assert.equal(I.t('deck.cards', { n: 1 }), 'بطاقة واحدة');
  assert.equal(I.t('deck.cards', { n: 2 }), 'بطاقتان');
  assert.equal(I.t('deck.cards', { n: 5 }), '5 بطاقات');
  assert.equal(I.t('deck.cards', { n: 15 }), '15 بطاقة');
  assert.equal(I.t('deck.cards', { n: 100 }), '100 بطاقة');
  assert.equal(I.t('unit.d', { n: 4 }), '4 أيام');
});

test('unknown keys fall back to English, then to the key', () => {
  I.setLang('ar');
  I.STRINGS.en['test.only'] = 'only in English';
  assert.equal(I.t('test.only'), 'only in English');
  delete I.STRINGS.en['test.only'];
  assert.equal(I.t('no.such.key'), 'no.such.key');
});

test('setLang ignores unknown languages and detect picks the browser language', () => {
  I.setLang('en');
  assert.equal(I.setLang('xx'), 'en');
  assert.equal(I.dir(), 'ltr');
  assert.equal(I.detect(['de-DE', 'fr-CA', 'en']), 'fr');
  assert.equal(I.detect(['ar-DZ']), 'ar');
  assert.equal(I.detect(['ja']), 'en');
  assert.equal(I.detect([]), 'en');
});
