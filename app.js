/* Memora — the interface. Plain DOM, no framework, no network. */
(function () {
  'use strict';

  const S = window.MemoraSRS;
  const I = window.MemoraI18n;
  const St = window.MemoraStats;
  const IO = window.MemoraIO;
  const t = I.t;
  const KEY = 'memora.v1';
  const COLORS = ['#4338ca', '#e4572e', '#0f9d8a', '#d99a00', '#9b4dca', '#3a7d44', '#d63a6a', '#2f6fde'];

  /* ---------------- state & storage ---------------- */

  function emptyState() {
    return { v: 1, decks: [], cards: [], log: [], settings: {} };
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (raw && Array.isArray(raw.decks) && Array.isArray(raw.cards)) {
        return Object.assign(emptyState(), raw, { log: Array.isArray(raw.log) ? raw.log : [], settings: raw.settings || {} });
      }
    } catch (e) { /* fall through to a fresh state */ }
    return emptyState();
  }

  let db = load();

  function applyLang(code) {
    const lang = I.setLang(code);
    document.documentElement.lang = lang;
    document.documentElement.dir = I.dir();
    return lang;
  }
  applyLang(db.settings.lang || I.detect(navigator.languages || [navigator.language]));

  function save() {
    // Keep the review log from growing forever: a year is plenty for stats.
    const cutoff = Date.now() - 400 * S.DAY;
    if (db.log.length > 5000) db.log = db.log.filter(function (e) { return e.t >= cutoff; });
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { toast(e.message); }
  }

  const deckById = function (id) { return db.decks.find(function (d) { return d.id === id; }); };
  const cardsOf = function (id) { return db.cards.filter(function (c) { return c.deckId === id; }); };
  const limitOf = function (deck) { return deck && deck.newPerDay != null ? deck.newPerDay : S.CONFIG.newPerDay; };

  function deckCounts(deck, now) {
    return S.counts(db.cards, now, { deckId: deck.id, log: db.log, newPerDay: limitOf(deck) });
  }
  function totalCounts(now) {
    return db.decks.reduce(function (acc, d) {
      const c = deckCounts(d, now);
      acc.new += c.new; acc.learning += c.learning; acc.review += c.review;
      return acc;
    }, { new: 0, learning: 0, review: 0 });
  }
  const sum = function (c) { return c.new + c.learning + c.review; };

  /* ---------------- DOM helpers ---------------- */

  function h(tag, attrs) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'html') el.innerHTML = v; // only ever our own strings, never user text
        else if (k === 'style') { for (const p in v) el.style.setProperty(p, v[p]); }
        else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (let i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, kid) {
    if (kid == null || kid === false) return;
    if (Array.isArray(kid)) { kid.forEach(function (k) { append(el, k); }); return; }
    el.appendChild(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }

  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    play: '<path d="M7 5l11 7-11 7z" fill="currentColor" stroke="none"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    undo: '<path d="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M5 20h14"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M5 20h14"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
  };
  function icon(name, cls) {
    const span = document.createElement('span');
    span.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"' +
      (cls ? ' class="' + cls + '"' : '') + '>' + ICONS[name] + '</svg>';
    return span.firstChild;
  }

  let toastTimer;
  function toast(message, action) {
    const el = document.getElementById('toast');
    el.textContent = '';
    append(el, h('span', { text: message }));
    if (action) append(el, h('button', { type: 'button', text: action.label, onclick: function () { action.run(); hideToast(); } }));
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 5000 : 2400);
  }
  function hideToast() { document.getElementById('toast').classList.remove('show'); }

  function when(ms) {
    const x = S.humanize(ms);
    return t('unit.' + x.unit, { n: x.n });
  }

  function download(name, content, type) {
    const blob = new Blob([content], { type: type });
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: name });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  const safeName = function (s) { return String(s).replace(/[\\/:*?"<>|]+/g, '-').trim() || 'memora'; };
  const isoDay = function (t) { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  function pickFile(accept, onText) {
    const input = h('input', { type: 'file', accept: accept, class: 'sr-only' });
    input.addEventListener('change', function () {
      const f = input.files && input.files[0];
      input.remove();
      if (!f) return;
      if (f.size > 20 * 1024 * 1024) { toast(t('io.tooBig')); return; }
      f.text().then(onText, function () { toast(t('io.readError')); });
    });
    document.body.appendChild(input);
    input.click();
  }

  /* ---------------- dialogs ---------------- */

  function openDialog(build) {
    const dlg = document.getElementById('dialog');
    dlg.textContent = '';
    const form = build(function close() { dlg.close(); });
    append(dlg, form);
    dlg.showModal();
    const first = form.querySelector('input[type=text], textarea, .btn.primary, .btn.danger');
    if (first) first.focus();
  }

  function confirmDialog(opts) {
    openDialog(function (close) {
      return h('form', { method: 'dialog', onsubmit: function (e) { e.preventDefault(); close(); opts.onConfirm(); } },
        h('h2', { text: opts.title }),
        h('p', { text: opts.body }),
        h('div', { class: 'buttons' },
          h('button', { type: 'button', class: 'btn', text: t('action.cancel'), onclick: close }),
          h('button', { type: 'submit', class: 'btn danger', text: opts.confirm || t('action.delete') })));
    });
  }

  function deckDialog(deck) {
    const editing = !!deck;
    const current = deck ? deck.color : COLORS[db.decks.length % COLORS.length];
    openDialog(function (close) {
      const name = h('input', { class: 'input', type: 'text', dir: 'auto', id: 'deckName', required: true, maxlength: '80', placeholder: t('deckForm.placeholder'), value: deck ? deck.name : '' });
      const limit = h('input', { class: 'input', type: 'number', id: 'deckLimit', min: '0', max: '500', value: String(limitOf(deck)) });
      const swatches = h('fieldset', { class: 'swatches' },
        h('legend', { text: t('deckForm.color') }),
        COLORS.map(function (c, i) {
          return h('label', { title: c },
            h('input', { type: 'radio', name: 'color', value: c, checked: c === current, 'aria-label': t('deckForm.color') + ' ' + (i + 1) }),
            h('span', { style: { '--c': c } }));
        }));
      return h('form', {
        method: 'dialog',
        onsubmit: function (e) {
          e.preventDefault();
          const value = name.value.trim();
          if (!value) { name.focus(); return; }
          const color = (e.target.querySelector('input[name=color]:checked') || {}).value || current;
          const perDay = Math.max(0, Math.min(500, parseInt(limit.value, 10) || 0));
          if (editing) {
            Object.assign(deck, { name: value, color: color, newPerDay: perDay });
            save(); close(); render();
          } else {
            const d = { id: S.makeId(), name: value, color: color, created: Date.now(), newPerDay: perDay };
            db.decks.push(d);
            save(); close(); toast(t('deck.created'));
            location.hash = '#/deck/' + d.id;
          }
        },
      },
      h('h2', { text: t(editing ? 'deckForm.editTitle' : 'deckForm.newTitle') }),
      h('div', { class: 'field' }, h('label', { for: 'deckName', text: t('deckForm.name') }), name),
      swatches,
      h('div', { class: 'field' }, h('label', { for: 'deckLimit', text: t('deckForm.limit') }), limit),
      h('div', { class: 'buttons' },
        h('button', { type: 'button', class: 'btn', text: t('action.cancel'), onclick: close }),
        h('button', { type: 'submit', class: 'btn primary', text: t(editing ? 'action.save' : 'action.create') })));
    });
  }

  function cardDialog(card) {
    openDialog(function (close) {
      const front = h('textarea', { class: 'input', dir: 'auto', id: 'editFront', required: true, maxlength: '2000' });
      const back = h('textarea', { class: 'input', dir: 'auto', id: 'editBack', required: true, maxlength: '4000' });
      front.value = card.front; back.value = card.back;
      return h('form', {
        method: 'dialog',
        onsubmit: function (e) {
          e.preventDefault();
          if (!front.value.trim() || !back.value.trim()) return;
          card.front = front.value.trim(); card.back = back.value.trim();
          save(); close(); toast(t('card.saved')); render();
        },
      },
      h('h2', { text: t('card.editTitle') }),
      h('div', { class: 'field' }, h('label', { for: 'editFront', text: t('card.front') }), front),
      h('div', { class: 'field' }, h('label', { for: 'editBack', text: t('card.back') }), back),
      h('div', { class: 'buttons' },
        h('button', { type: 'button', class: 'btn', text: t('action.cancel'), onclick: close }),
        h('button', { type: 'submit', class: 'btn primary', text: t('action.save') })));
    });
  }

  function importDialog(deck) {
    openDialog(function (close) {
      const area = h('textarea', { class: 'input', dir: 'auto', id: 'importText', rows: '8', placeholder: t('io.pastePh'), style: { 'font-family': 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace', 'font-size': '.9rem' } });
      const info = h('p', { class: 'muted', id: 'importInfo', style: { 'font-size': '.88rem', margin: '0 0 6px' } });
      const submit = h('button', { type: 'submit', class: 'btn primary', text: t('io.importBtn') });
      function update() {
        const r = IO.parseLines(area.value);
        info.textContent = t('io.preview', { n: r.cards.length }) + (r.skipped ? ' ' + t('io.skipped', { n: r.skipped }) : '');
        submit.disabled = !r.cards.length;
      }
      area.addEventListener('input', update);
      update();
      return h('form', {
        method: 'dialog',
        onsubmit: function (e) {
          e.preventDefault();
          const r = IO.parseLines(area.value);
          if (!r.cards.length) return;
          const now = Date.now();
          r.cards.forEach(function (c, i) { db.cards.push(S.newCard({ deckId: deck.id, front: c.front, back: c.back }, now + i)); });
          save(); close(); toast(t('io.imported', { n: r.cards.length })); render();
        },
      },
      h('h2', { text: t('io.importTitle') }),
      h('p', { text: t('io.importHelp'), style: { 'font-size': '.92rem' } }),
      h('div', { class: 'field' }, h('label', { for: 'importText', class: 'sr-only', text: t('io.importTitle') }), area),
      info,
      h('div', { class: 'buttons', style: { 'justify-content': 'space-between' } },
        h('button', { type: 'button', class: 'btn small', onclick: function () { pickFile('.txt,.tsv,.csv,text/plain', function (txt) { area.value = txt; update(); }); } }, icon('upload'), t('io.fromFile')),
        h('span', { style: { display: 'flex', gap: '8px' } },
          h('button', { type: 'button', class: 'btn', text: t('action.cancel'), onclick: close }),
          submit)));
    });
  }

  function backupAll() {
    download('memora-backup-' + isoDay(Date.now()) + '.json', JSON.stringify(IO.backup(db), null, 2), 'application/json');
    toast(t('io.backedUp'));
  }

  function restoreFromFile() {
    pickFile('.json,application/json', function (txt) {
      let r;
      try { r = IO.restore(JSON.parse(txt)); } catch (e) { toast(t('io.notBackup')); return; }
      if (!r.decks.length) { toast(t('io.notBackup')); return; }
      openDialog(function (close) {
        return h('form', { method: 'dialog', onsubmit: function (e) {
          e.preventDefault();
          db.decks = db.decks.concat(r.decks);
          db.cards = db.cards.concat(r.cards);
          db.log = db.log.concat(r.log);
          save(); close(); toast(t('io.restored')); location.hash = '#/'; render();
        } },
        h('h2', { text: t('io.restoreTitle') }),
        h('p', { text: t('io.restoreBody', { decks: t('io.decks', { n: r.decks.length }), cards: t('deck.cards', { n: r.cards.length }) }) }),
        h('div', { class: 'buttons' },
          h('button', { type: 'button', class: 'btn', text: t('action.cancel'), onclick: close }),
          h('button', { type: 'submit', class: 'btn primary', text: t('io.restoreBtn') })));
      });
    });
  }

  function addSampleDeck() {
    const now = Date.now();
    const deck = { id: S.makeId(now), name: t('sample.name'), color: COLORS[2], created: now, newPerDay: 20 };
    db.decks.push(deck);
    t('sample.cards').forEach(function (pair, i) {
      db.cards.push(S.newCard({ deckId: deck.id, front: pair[0], back: pair[1] }, now + i));
    });
    save();
    location.hash = '#/deck/' + deck.id;
  }

  /* ---------------- views ---------------- */

  function homeView() {
    const now = Date.now();
    if (!db.decks.length) {
      return h('section', { class: 'view empty' },
        h('div', { class: 'art', 'aria-hidden': 'true' }, h('div'), h('div'), h('div', { text: 'Aa' })),
        h('h2', { text: t('empty.title') }),
        h('p', { text: t('empty.body') }),
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', onclick: function () { deckDialog(); } }, icon('plus'), t('empty.create')),
          h('button', { class: 'btn', type: 'button', onclick: addSampleDeck, text: t('empty.sample') })));
    }

    const total = totalCounts(now);
    const due = sum(total);
    const date = new Intl.DateTimeFormat(I.locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(now);

    const hero = h('section', { class: 'hero' },
      h('div', null,
        h('p', { class: 'eyebrow', text: date }),
        h('h1', { html: due ? t('home.due', { n: due }) : t('home.clear') }),
        h('p', { text: t(due ? 'home.dueBody' : 'home.clearBody') }),
        due ? h('div', { class: 'chips' }, countChips(total)) : null),
      h('div', { class: 'cta' },
        h('a', { class: 'btn accent', href: '#/study/all', role: 'button', 'aria-disabled': due ? null : 'true', style: due ? null : { 'pointer-events': 'none', opacity: '.45' } },
          icon('play'), t('home.studyAll'))));

    const grid = h('div', { class: 'deck-grid stagger' },
      db.decks.map(function (d, i) { return deckTile(d, now, i); }),
      h('button', { class: 'deck add', type: 'button', style: { '--i': db.decks.length }, onclick: function () { deckDialog(); } },
        icon('plus'), h('strong', { text: t('home.newDeck') })));

    return h('div', { class: 'view' }, hero,
      h('div', { class: 'section-head' }, h('h2', { text: t('home.yourDecks') })),
      grid);
  }

  function countChips(c) {
    return [
      h('span', { class: 'chip new', title: t('count.new') }, h('i'), t('count.new') + ' ' + I.formatNumber(c.new)),
      h('span', { class: 'chip learn', title: t('count.learning') }, h('i'), t('count.learning') + ' ' + I.formatNumber(c.learning)),
      h('span', { class: 'chip due', title: t('count.due') }, h('i'), t('count.due') + ' ' + I.formatNumber(c.review)),
    ];
  }

  function deckTile(deck, now, i) {
    const cards = cardsOf(deck.id);
    const c = deckCounts(deck, now);
    const learned = cards.length ? Math.round(100 * cards.filter(function (x) { return x.state === 'review'; }).length / cards.length) : 0;
    return h('article', { class: 'deck', style: { '--c': deck.color, '--i': i } },
      h('div', null,
        h('h3', null, h('a', { href: '#/deck/' + deck.id, text: deck.name, dir: 'auto' })),
        h('div', { class: 'meta', text: t('deck.cards', { n: cards.length }) + ' · ' + t('deck.learned', { p: I.formatNumber(learned) }) })),
      h('div', { class: 'meter', role: 'img', 'aria-label': t('deck.learned', { p: learned }) }, h('span', { style: { width: learned + '%' } })),
      h('div', { class: 'counts' }, countChips(c)),
      h('div', { class: 'actions' },
        h('a', { class: 'btn primary small', href: '#/study/' + deck.id, 'aria-disabled': sum(c) ? null : 'true', style: sum(c) ? null : { 'pointer-events': 'none', opacity: '.45' } }, icon('play'), t('deck.study')),
        h('a', { class: 'btn small', href: '#/deck/' + deck.id, text: t('deck.open') })));
  }

  function stateTag(card, now) {
    if (card.state === 'new') return h('span', { class: 'tag new', text: t('state.new') });
    if (S.isLearning(card)) return h('span', { class: 'tag learn', text: t('state.learning') });
    const ms = Math.max(0, S.daysBetween(now, card.due)) * S.DAY;
    return h('span', { class: 'tag review', text: ms ? t('state.review', { when: when(ms) }) : t('state.dueNow') });
  }

  let searchQuery = '';

  function deckView(id) {
    const deck = deckById(id);
    if (!deck) { location.hash = '#/'; return h('div'); }
    const now = Date.now();
    const c = deckCounts(deck, now);

    const front = h('textarea', { class: 'input', dir: 'auto', id: 'front', required: true, maxlength: '2000', placeholder: t('card.frontPh') });
    const back = h('textarea', { class: 'input', dir: 'auto', id: 'back', required: true, maxlength: '4000', placeholder: t('card.backPh') });
    const form = h('form', {
      class: 'panel sticky',
      onsubmit: function (e) {
        e.preventDefault();
        if (!front.value.trim() || !back.value.trim()) return;
        db.cards.push(S.newCard({ deckId: deck.id, front: front.value, back: back.value }, Date.now()));
        save();
        front.value = ''; back.value = '';
        toast(t('card.added'));
        renderList();
        refreshHead();
        front.focus();
      },
      onkeydown: function (e) {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); }
      },
    },
    h('h2', { text: t('card.addTitle') }),
    h('div', { class: 'field' }, h('label', { for: 'front', text: t('card.front') }), front),
    h('div', { class: 'field' }, h('label', { for: 'back', text: t('card.back') }), back),
    h('button', { class: 'btn primary block', type: 'submit' }, icon('plus'), t('card.add')),
    h('p', { class: 'muted', style: { 'font-size': '.8rem', margin: '10px 0 0', 'text-align': 'center' }, text: t('card.tipShortcut') }),
    h('div', { class: 'io-row' },
      h('button', { type: 'button', class: 'btn small', id: 'importBtn', onclick: function () { importDialog(deck); } }, icon('upload'), t('io.import')),
      h('button', { type: 'button', class: 'btn small', id: 'exportBtn', onclick: function () {
        download(safeName(deck.name) + '.tsv', IO.toTSV(cardsOf(deck.id)), 'text/tab-separated-values');
      } }, icon('download'), t('io.export'))));

    const list = h('ul', { class: 'card-list' });
    const search = h('input', { class: 'input', type: 'search', dir: 'auto', placeholder: t('card.search'), 'aria-label': t('card.search'), value: searchQuery,
      oninput: function () { searchQuery = search.value; renderList(); } });

    function renderList() {
      const q = searchQuery.trim().toLowerCase();
      const now2 = Date.now();
      const cards = cardsOf(deck.id)
        .filter(function (x) { return !q || x.front.toLowerCase().indexOf(q) !== -1 || x.back.toLowerCase().indexOf(q) !== -1; })
        .sort(function (a, b) { return b.created - a.created; });
      list.textContent = '';
      if (!cards.length) {
        append(list, h('li', { class: 'list-empty', text: q ? t('card.noMatch', { q: searchQuery.trim() }) : t('card.none') }));
        return;
      }
      cards.forEach(function (card) {
        append(list, h('li', { class: 'card-row' },
          h('div', { class: 'q', text: card.front, dir: 'auto' }),
          h('div', { class: 'a', text: card.back, dir: 'auto' }),
          h('div', { class: 'side' },
            stateTag(card, now2),
            h('button', { class: 'icon-btn ghost', type: 'button', title: t('action.edit'), 'aria-label': t('action.edit'), onclick: function () { cardDialog(card); } }, icon('edit')),
            h('button', { class: 'icon-btn ghost', type: 'button', title: t('action.delete'), 'aria-label': t('action.delete'), onclick: function () {
              confirmDialog({ title: t('card.deleteTitle'), body: t('card.deleteBody'), onConfirm: function () {
                db.cards = db.cards.filter(function (x) { return x.id !== card.id; });
                db.log = db.log.filter(function (e) { return e.c !== card.id; });
                save(); toast(t('card.deleted')); renderList(); refreshHead();
              } });
            } }, icon('trash')))));
      });
    }

    const counts = h('div', { class: 'counts', style: { display: 'flex', gap: '6px', 'flex-wrap': 'wrap' } });
    const studyBtn = h('a', { class: 'btn accent', href: '#/study/' + deck.id }, icon('play'), t('deck.study'));
    function refreshHead() {
      const cc = deckCounts(deck, Date.now());
      counts.textContent = '';
      append(counts, countChips(cc));
      const any = sum(cc) > 0;
      studyBtn.style.pointerEvents = any ? '' : 'none';
      studyBtn.style.opacity = any ? '' : '.45';
      studyBtn.setAttribute('aria-disabled', any ? 'false' : 'true');
    }

    renderList();
    refreshHead();

    return h('div', { class: 'view' },
      h('a', { class: 'crumb', href: '#/' }, icon('back'), t('action.back')),
      h('div', { class: 'deck-head', style: { '--c': deck.color } },
        h('span', { class: 'dot', 'aria-hidden': 'true' }),
        h('h1', { text: deck.name, dir: 'auto' }),
        h('div', { class: 'tools' },
          h('button', { class: 'icon-btn', type: 'button', title: t('deck.rename'), 'aria-label': t('deck.rename'), onclick: function () { deckDialog(deck); } }, icon('edit')),
          h('button', { class: 'icon-btn', type: 'button', title: t('deck.delete'), 'aria-label': t('deck.delete'), onclick: function () {
            const n = cardsOf(deck.id).length;
            confirmDialog({ title: t('deck.deleteTitle'), body: t('deck.deleteBody', { name: deck.name, n: n }), onConfirm: function () {
              db.decks = db.decks.filter(function (d) { return d.id !== deck.id; });
              db.cards = db.cards.filter(function (x) { return x.deckId !== deck.id; });
              db.log = db.log.filter(function (e) { return e.d !== deck.id; });
              save(); toast(t('deck.deleted')); location.hash = '#/';
            } });
          } }, icon('trash')),
          studyBtn)),
      h('div', { style: { margin: '-12px 0 22px' } }, counts),
      h('div', { class: 'split' }, form,
        h('section', null, h('div', { class: 'search' }, icon('search'), search), list)));
  }

  /* ---------------- stats ---------------- */

  function statsView() {
    const now = Date.now();
    if (!db.cards.length) {
      return h('section', { class: 'view empty' },
        h('div', { class: 'art', 'aria-hidden': 'true' }, h('div'), h('div'), h('div', { text: '%' })),
        h('h2', { text: t('stats.emptyTitle') }),
        h('p', { text: t('stats.emptyBody') }),
        h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/', text: t('nav.decks') })));
    }
    const m = St.maturity(db.cards);
    const ret = St.retention(db.log, now, 30);
    const streak = St.streak(db.log, now);
    const today = St.reviewsToday(db.log, now);
    const fmt = I.formatNumber;

    const kpis = h('div', { class: 'kpis stagger' },
      kpi(fmt(today), t('stats.today'), 0),
      kpi(fmt(streak), t('stats.streak', { n: streak }), 1),
      kpi(ret.rate == null ? '–' : fmt(Math.round(ret.rate * 100)) + '%', t('stats.retention'), 2, ret.total ? t('stats.retentionNote', { n: ret.total }) : t('stats.retentionNone')),
      kpi(fmt(m.mature), t('stats.mature'), 3, t('stats.matureNote')));

    // Next 14 days
    const fc = St.forecast(db.cards, now, 14);
    const max = Math.max(1, Math.max.apply(null, fc.map(function (x) { return x.count; })));
    const dayFmt = new Intl.DateTimeFormat(I.locale(), { weekday: 'narrow' });
    const longFmt = new Intl.DateTimeFormat(I.locale(), { weekday: 'long', day: 'numeric', month: 'long' });
    const bars = h('div', { class: 'bars', role: 'list' }, fc.map(function (x, i) {
      return h('div', { class: 'bar' + (i === 0 ? ' today' : ''), role: 'listitem', title: longFmt.format(x.day) + ': ' + t('deck.cards', { n: x.count }), style: { '--i': i } },
        h('span', { class: 'n', text: x.count ? fmt(x.count) : '' }),
        h('span', { class: 'col', style: { height: Math.max(x.count ? 6 : 2, Math.round(100 * x.count / max)) + '%' } }),
        h('span', { class: 'd', text: dayFmt.format(x.day) }));
    }));

    // Activity, last 17 weeks, one square per day, weeks as columns
    const DAYS = 119;
    const act = St.activity(db.log, now, DAYS);
    const amax = Math.max(1, Math.max.apply(null, act));
    const first = S.addDays(now, -(DAYS - 1));
    const pad = (new Date(first).getDay() + 6) % 7; // Monday first
    const heat = h('div', { class: 'heat', 'aria-label': t('stats.activity') });
    for (let i = 0; i < pad; i++) append(heat, h('i', { class: 'pad' }));
    act.forEach(function (n, i) {
      const lvl = n === 0 ? 0 : Math.min(4, 1 + Math.floor(3.999 * n / amax));
      append(heat, h('i', { class: 'l' + lvl, title: longFmt.format(S.addDays(first, i)) + ': ' + t('stats.reviews', { n: n }) }));
    });

    // Cards by stage
    const total = db.cards.length;
    const parts = [['new', m.new], ['learning', m.learning], ['young', m.young], ['mature', m.mature]];
    const stack = h('div', { class: 'stack', role: 'img', 'aria-label': parts.map(function (p) { return t('stage.' + p[0]) + ' ' + p[1]; }).join(', ') },
      parts.map(function (p) { return p[1] ? h('span', { class: 's-' + p[0], style: { flex: String(p[1]) } }) : null; }));
    const legend = h('ul', { class: 'legend' }, parts.map(function (p) {
      return h('li', null, h('i', { class: 's-' + p[0] }), t('stage.' + p[0]), h('b', { text: fmt(p[1]) }),
        h('span', { class: 'muted', text: fmt(Math.round(100 * p[1] / total)) + '%' }));
    }));

    return h('div', { class: 'view stats' },
      h('div', { class: 'section-head' }, h('h2', { text: t('stats.title') })),
      kpis,
      h('div', { class: 'stats-grid' },
        h('section', { class: 'panel' }, h('h2', { text: t('stats.forecast') }), bars),
        h('section', { class: 'panel' }, h('h2', { text: t('stats.stages') }), stack, legend),
        h('section', { class: 'panel wide' }, h('h2', { text: t('stats.activity') }), h('div', { class: 'heat-wrap' }, heat),
          h('div', { class: 'heat-key' }, h('span', { text: t('stats.less') }), [0, 1, 2, 3, 4].map(function (l) { return h('i', { class: 'l' + l }); }), h('span', { text: t('stats.more') })))));
  }

  function kpi(value, label, i, note) {
    return h('div', { class: 'kpi', style: { '--i': i } },
      h('div', { class: 'v', text: value }),
      h('div', { class: 'k', text: label }),
      note ? h('div', { class: 'note', text: note }) : null);
  }

  /* ---------------- study session ---------------- */

  let session = null;

  function startSession(scope) {
    session = { scope: scope, reviewed: 0, card: null, flipped: false, history: [] };
  }

  function sessionOpts() {
    if (session.scope === 'all') return null;
    const deck = deckById(session.scope);
    return { deckId: session.scope, log: db.log, newPerDay: limitOf(deck) };
  }

  // Across all decks, respect each deck's own new-card limit.
  function pickNext(now) {
    const opts = sessionOpts();
    if (opts) return S.nextCard(db.cards, now, opts);
    let best = null, rank = Infinity;
    db.decks.forEach(function (d) {
      const c = S.nextCard(db.cards, now, { deckId: d.id, log: db.log, newPerDay: limitOf(d) });
      if (!c) return;
      const r = S.isLearning(c) && c.due <= now ? 0 : c.state === 'review' ? 1 : c.state === 'new' ? 2 : 3;
      const key = r * 1e15 + (c.state === 'new' ? c.created : c.due);
      if (key < rank) { rank = key; best = c; }
    });
    return best;
  }

  function remaining(now) {
    if (session.scope === 'all') return sum(totalCounts(now));
    return sum(deckCounts(deckById(session.scope), now));
  }

  function answer(grade) {
    if (!session || !session.card || !session.flipped) return;
    const now = Date.now();
    const before = session.card;
    const after = S.schedule(before, grade, now);
    const idx = db.cards.findIndex(function (x) { return x.id === before.id; });
    if (idx === -1) return;
    db.cards[idx] = after;
    db.log.push({ c: before.id, d: before.deckId, t: now, g: grade, s: before.state });
    session.history.push({ card: before, logLength: db.log.length - 1 });
    session.reviewed++;
    save();
    session.card = null;
    session.flipped = false;
    render();
  }

  function undo() {
    if (!session || !session.history.length) return;
    const last = session.history.pop();
    const idx = db.cards.findIndex(function (x) { return x.id === last.card.id; });
    if (idx !== -1) db.cards[idx] = last.card;
    db.log.length = last.logLength;
    session.reviewed = Math.max(0, session.reviewed - 1);
    session.card = last.card;
    session.flipped = false;
    save();
    render();
    toast(t('study.undone'));
  }

  function flip() {
    if (!session || !session.card || session.flipped) return;
    session.flipped = true;
    const card = document.querySelector('.flashcard');
    if (card) card.classList.add('flipped');
    const bar = document.getElementById('answerBar');
    if (bar) { bar.textContent = ''; append(bar, gradeButtons()); }
  }

  function gradeButtons() {
    const times = S.preview(session.card, Date.now());
    const names = ['again', 'hard', 'good', 'easy'];
    return [
      h('div', { class: 'grades', role: 'group', 'aria-label': t('study.show') },
        names.map(function (n, i) {
          return h('button', { class: 'grade ' + n, type: 'button', style: { '--i': i }, 'data-grade': String(i), onclick: function () { answer(i); } },
            h('kbd', { text: String(i + 1) }), t('study.' + n), h('small', { text: when(times[i]) }));
        })),
    ];
  }

  function studyView(scope) {
    if (scope !== 'all' && !deckById(scope)) { location.hash = '#/'; return h('div'); }
    if (!session || session.scope !== scope) startSession(scope);
    const now = Date.now();
    if (!session.card) session.card = pickNext(now);

    const exit = h('a', { class: 'icon-btn', href: scope === 'all' ? '#/' : '#/deck/' + scope, title: t('study.end'), 'aria-label': t('study.end') }, icon('x'));

    if (!session.card) {
      const reviewed = session.reviewed;
      const back = scope === 'all' ? '#/' : '#/deck/' + scope;
      return h('div', { class: 'view study' },
        h('div', { class: 'done' },
          h('div', { html: '<svg viewBox="0 0 100 100" fill="none" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="50" cy="50" r="45"/><path d="M30 52l14 14 26-30"/></svg>' }),
          h('h1', { text: t(reviewed ? 'study.doneTitle' : 'study.nothingTitle') }),
          h('p', { text: reviewed ? t('study.doneBody', { n: reviewed }) : t('study.nothingBody') }),
          h('a', { class: 'btn primary', href: back, onclick: function () { session = null; } }, t('study.home'))));
    }

    const left = remaining(now);
    const pct = session.reviewed + left ? Math.round(100 * session.reviewed / (session.reviewed + left)) : 0;
    const card = session.card;
    const deck = deckById(card.deckId) || { name: '', color: 'var(--accent)' };

    const flashcard = h('div', {
      class: 'flashcard' + (session.flipped ? ' flipped' : ''), tabindex: '0', role: 'button',
      'aria-label': session.flipped ? card.back : t('study.show'),
      style: { '--c': deck.color },
      onclick: flip,
    },
    h('div', { class: 'face front' },
      h('span', { class: 'label', text: t('study.front') }),
      h('span', { class: 'deck-name' }, h('i'), deck.name),
      h('div', { class: 'text', text: card.front, dir: 'auto' })),
    h('div', { class: 'face back' },
      h('span', { class: 'label', text: t('study.back') }),
      h('span', { class: 'deck-name' }, h('i'), deck.name),
      h('div', { class: 'small', text: card.front, dir: 'auto' }),
      h('hr'),
      h('div', { class: 'text', text: card.back, dir: 'auto' })));

    const bar = h('div', { class: 'answer-bar', id: 'answerBar' },
      session.flipped ? gradeButtons() : h('button', { class: 'btn primary block', type: 'button', onclick: flip, style: { padding: '15px' } }, t('study.show')));

    return h('div', { class: 'view study' },
      h('div', { class: 'study-top' },
        exit,
        h('div', { class: 'progress', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-valuenow': String(pct) }, h('span', { style: { width: pct + '%' } })),
        h('button', { class: 'icon-btn', type: 'button', title: t('action.undo'), 'aria-label': t('action.undo'), disabled: !session.history.length, onclick: undo }, icon('undo'))),
      h('div', { class: 'study-meta' },
        h('strong', { text: t('study.left', { n: left }) }),
        h('div', { class: 'chips', style: { display: 'flex', gap: '6px' } }, countChips(scope === 'all' ? totalCounts(now) : deckCounts(deckById(scope), now)))),
      h('div', { class: 'scene' }, flashcard),
      bar,
      h('p', { class: 'hint', html: t('study.hint') }));
  }

  document.addEventListener('keydown', function (e) {
    if (!session || !/^#\/study\//.test(location.hash)) return;
    if (document.getElementById('dialog').open) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === ' ' || e.key === 'Enter') {
      if (!session.flipped) { e.preventDefault(); flip(); }
      else if (e.key === ' ') { e.preventDefault(); answer(S.GOOD); }
    } else if (/^[1-4]$/.test(e.key)) {
      if (session.flipped) { e.preventDefault(); answer(Number(e.key) - 1); }
    } else if (e.key === 'u' || e.key === 'U') {
      e.preventDefault(); undo();
    }
  });

  /* ---------------- chrome: nav, theme, footer ---------------- */

  function renderChrome(route) {
    const nav = document.getElementById('nav');
    nav.textContent = '';
    append(nav, h('a', { href: '#/', text: t('nav.decks'), 'aria-current': route === 'home' || route === 'deck' ? 'page' : null }));
    append(nav, h('a', { href: '#/stats', text: t('nav.stats'), 'aria-current': route === 'stats' ? 'page' : null }));

    const langBox = document.getElementById('langBox');
    langBox.textContent = '';
    const select = h('select', { id: 'langSelect', class: 'lang-select', 'aria-label': t('lang.label'), title: t('lang.label') },
      I.LANGS.map(function (l) { return h('option', { value: l.code, selected: l.code === I.getLang(), lang: l.code, text: l.name }); }));
    select.addEventListener('change', function () {
      db.settings.lang = applyLang(select.value);
      save();
      render();
    });
    append(langBox, select);

    const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
    const btn = document.getElementById('themeBtn');
    btn.textContent = '';
    append(btn, icon(theme === 'dark' ? 'sun' : 'moon'));
    btn.title = t(theme === 'dark' ? 'theme.light' : 'theme.dark');
    btn.setAttribute('aria-label', btn.title);

    const foot = document.getElementById('foot');
    foot.textContent = '';
    append(foot, h('span', { text: t('foot.local') }));
    append(foot, h('span', { class: 'foot-actions' },
      h('button', { type: 'button', class: 'linkish', id: 'backupBtn', onclick: backupAll }, icon('download'), t('io.backup')),
      h('button', { type: 'button', class: 'linkish', id: 'restoreBtn', onclick: restoreFromFile }, icon('upload'), t('io.restore'))));
  }

  document.getElementById('themeBtn').addEventListener('click', function () {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    db.settings.theme = next;
    save();
    renderChrome(currentRoute().name);
  });

  /* ---------------- router ---------------- */

  function currentRoute() {
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] === 'deck' && parts[1]) return { name: 'deck', id: decodeURIComponent(parts[1]) };
    if (parts[0] === 'study' && parts[1]) return { name: 'study', id: decodeURIComponent(parts[1]) };
    if (parts[0] === 'stats') return { name: 'stats' };
    return { name: 'home' };
  }

  let lastRoute = '';
  function render() {
    const route = currentRoute();
    const key = route.name + ':' + (route.id || '');
    if (key !== lastRoute) {
      if (route.name !== 'study') session = null;
      if (route.name !== 'deck') searchQuery = '';
      lastRoute = key;
      window.scrollTo(0, 0);
    }
    renderChrome(route.name);
    const app = document.getElementById('app');
    app.textContent = '';
    let view;
    if (route.name === 'deck') view = deckView(route.id);
    else if (route.name === 'study') view = studyView(route.id);
    else if (route.name === 'stats') view = statsView();
    else view = homeView();
    append(app, view);
  }

  window.addEventListener('hashchange', render);
  // Keep counts honest when the tab comes back after a while (learning cards come due).
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && !document.getElementById('dialog').open) {
      if (!session || !session.card) render();
    }
  });

  render();
})();
