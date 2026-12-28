'use strict';
const { el, colors, icon, swatches, request } = Cizi;
const $ = (id) => document.getElementById(id);
const collator = new Intl.Collator('tr-TR', { usage: 'sort', sensitivity: 'base', numeric: true });
let shortDate, fullDate, monthDate;
function dates() {
  monthDate = new Intl.DateTimeFormat(Jot.locale, { year: 'numeric', month: 'long' });
  shortDate = new Intl.DateTimeFormat(Jot.locale, { day: 'numeric', month: 'short' });
  fullDate = new Intl.DateTimeFormat(Jot.locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}
dates();
const fold = (s) => s.normalize('NFC').toLocaleLowerCase('tr').replaceAll('ı', 'i');
const sorts = {
  new: (a, b) => b.created - a.created,
  old: (a, b) => a.created - b.created,
  az: (a, b) => collator.compare(a.text, b.text),
  za: (a, b) => collator.compare(b.text, a.text),
};
let list = [],
  colorFilter = new Set(),
  editing,
  selected,
  noticeTimer,
  token = 0;
let pins = [],
  documents = new Map(),
  showArchived = false,
  historyInfo = {},
  pending = false;
history.scrollRestoration = 'manual';
const previous = history.state?.jot;
let backDepth = previous?.depth;
const groupModes = {
  none: 'Gruplama yok',
  color: 'Renk',
  day: 'Gün',
  month: 'Ay',
  year: 'Yıl',
  source: 'Kaynak',
};
function groupPreference(value) {
  if (Object.hasOwn(groupModes, value)) return value;
  return value === true || value === 'true' ? 'color' : 'none';
}
let grouping = groupPreference(localStorage.grouped);
let groups = new Map();
const inColor = (row) => !colorFilter.size || colorFilter.has(row.color);
const sourcePicker = createSourcePicker({
  $,
  fold,
  collator,
  apply: repaintTop,
  eligible() {
    const q = fold($('search').value.trim());
    return (row) => inColor(row) && row.matches[mode] && (!q || row.search.includes(q));
  },
});
$('sourceFilter').onclick = () => sourcePicker.open(list);
$('sort').value = Object.hasOwn(sorts, localStorage.sort) ? localStorage.sort : 'new';
for (const b of document.querySelectorAll('[data-icon]')) b.prepend(icon(b.dataset.icon));
for (const b of document.querySelectorAll('[data-dismiss]'))
  b.onclick = () => b.closest('dialog').close();

function notice(text) {
  clearTimeout(noticeTimer);
  $('toast').textContent = text;
  $('toast').hidden = false;
  noticeTimer = setTimeout(() => ($('toast').hidden = true), 5200);
}
const isPdf = (row) => row.source.startsWith('pdf:');
function origin(row) {
  if (row.source === 'manual') return Jot.t('Manuel');
  return isPdf(row)
    ? row.title + Jot.t(' · s. ') + row.parts[0].page
    : new URL(row.url).hostname.replace(/^www\./, '');
}
function describe(row) {
  const label = el('span', 'origin');
  label.title = row.title;
  if (row.source === 'manual') label.append(icon('note', 13), Jot.t('Manuel'));
  else if (isPdf(row)) {
    label.append(
      icon('file', 14),
      el('span', '', row.title.replace(/\.pdf$/i, '')),
      el('span', 'page-number', Jot.t('· s. ') + row.parts[0].page),
    );
  } else label.append(icon('globe', 14), el('span', '', origin(row)));
  return label;
}
// Keep exact duplicate keys independent of the case-insensitive search index.
const modes = {
  all: 'Tüm kartlar',
  any: 'Tüm tekrarlar',
  text: 'Aynı metin',
  note: 'Aynı not',
  both: 'İkisi de aynı',
};
let mode = 'all',
  visible = [],
  checked = new Set(),
  compared;
function indexRows(data) {
  const textCounts = new Map(),
    noteCounts = new Map(),
    pairs = new Map();
  const inc = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  for (const row of data) {
    const text = row.text.trim(),
      note = row.note.trim();
    inc(textCounts, text);
    if (note) inc(noteCounts, note);
  }
  // Only duplicate texts with repeated, nonempty notes can form identical pairs.
  if (textCounts.size < data.length) {
    for (const row of data) {
      const text = row.text.trim(),
        note = row.note.trim();
      if (textCounts.get(text) === 1 || !note || noteCounts.get(note) === 1) continue;
      if (!pairs.has(text)) pairs.set(text, new Map());
      inc(pairs.get(text), note);
    }
  }
  for (const row of data) {
    const text = row.text.trim(),
      note = row.note.trim();
    row.search = fold([row.text, row.note, row.title, origin(row)].join('\n'));
    const t = textCounts.get(text),
      n = noteCounts.get(note) || 0,
      b = pairs.get(text)?.get(note) || 0;
    row.matches = {
      all: true,
      any: t > 1 || n > 1,
      text: t > 1 ? t : 0,
      note: n > 1 ? n : 0,
      both: b > 1 ? b : 0,
    };
  }
  return data;
}
function showMatches(row, field) {
  const key = row[field].trim();
  compared = { field, key };
  const all = list.filter((r) => r[field].trim() === key).sort(sorts[$('sort').value]);
  $('compareTitle').textContent = Jot.t(modes[field]) + ' · ' + Jot.number(all.length);
  const root = $('matches');
  root.replaceChildren();
  let index = 0;
  function more() {
    const end = Math.min(index + 50, all.length);
    while (index < end) {
      const r = all[index++],
        item = el('div', 'match');
      item.dataset.color = r.color;
      const meta = el('div', 'meta');
      meta.append(describe(r), el('time', '', fullDate.format(r.created)));
      item.append(
        el('strong', '', r.text),
        el('div', '', r.note.trim() ? r.note : Jot.t('Not yok')),
        meta,
      );
      root.append(item);
    }
    if (index < all.length) {
      const b = el('button', 'button', Jot.t('Daha fazla göster'));
      b.onclick = () => {
        b.remove();
        more();
      };
      root.append(b);
    }
  }
  more();
  if (!$('compare').open) {
    $('compare').showModal();
    $('compare').scrollTop = 0;
  }
}
for (const [key, label] of Object.entries(modes)) {
  const b = el('button', '', Jot.t(label));
  b.dataset.mode = key;
  b.append(el('small'));
  b.onclick = () => {
    mode = key;
    $('repeats').open = false;
    repaintTop();
    $('repeats').querySelector('summary').focus({ preventScroll: true });
  };
  $('repeatMenu').append(b);
}
for (const [value, label] of Object.entries(groupModes)) {
  const b = el('button');
  b.dataset.group = value;
  b.append(el('span', '', Jot.t(label)), icon('check', 16));
  b.onclick = () => {
    grouping = value;
    localStorage.grouped = value;
    $('groupBy').open = false;
    repaintTop();
    $('group').focus({ preventScroll: true });
  };
  $('groupMenu').append(b);
}
for (const menu of [$('repeats'), $('groupBy')]) {
  document.addEventListener('click', (e) => {
    if (!menu.contains(e.target)) menu.open = false;
  });
  menu.addEventListener('focusout', (e) => {
    if (e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
  });
  menu.onkeydown = (e) => {
    const trigger = menu.querySelector('summary');
    if (e.key === 'Escape' && menu.open) {
      e.preventDefault();
      menu.open = false;
      trigger.focus();
    } else if (['ArrowDown', 'ArrowUp'].includes(e.key)) {
      e.preventDefault();
      menu.open = true;
      const buttons = [...menu.querySelectorAll('button')];
      const i = buttons.indexOf(e.target);
      const next =
        i < 0
          ? buttons.find((b) => b.getAttribute('aria-pressed') === 'true')
          : buttons[(i + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) % buttons.length];
      (next || buttons[0]).focus();
    }
  };
}
const collapsed = new Set((sessionStorage.jotGroups || '').split(',').filter(Boolean));
let anchorId;
function foldLabel() {
  $('foldAll').hidden = !groups.size;
  if (!groups.size) return;
  const expand = [...groups.keys()].every((key) => collapsed.has(key));
  const label = Jot.t(expand ? 'Tümünü genişlet' : 'Tümünü daralt');
  const b = $('foldAll');
  b.title = label;
  b.setAttribute('aria-label', label);
  b.replaceChildren(icon(expand ? 'unfold' : 'collapse', 16), el('span', '', label));
}
$('foldAll').onclick = () => {
  const expand = [...groups.keys()].every((key) => collapsed.has(key));
  for (const key of groups.keys()) {
    if (expand) collapsed.delete(key);
    else collapsed.add(key);
  }
  for (const block of $('results').querySelectorAll('section')) block.toggleGroup();
  foldLabel();
  selectionStatus();
};
function groupCounts() {
  let n = 0;
  for (const group of groups.values()) {
    const selected = checked.size
      ? group.rows.reduce((total, r) => total + Number(checked.has(r.id)), 0)
      : 0;
    if (collapsed.has(group.key)) n += selected;
    const h = group.header;
    if (!h) continue;
    const groupPick = h.querySelector('.groupPick');
    groupPick.setAttribute(
      'aria-checked',
      selected === Number(h.dataset.total) ? 'true' : selected ? 'mixed' : 'false',
    );
    groupPick.title = Jot.t(
      selected === Number(h.dataset.total) ? '{0} grubunun seçimini kaldır' : '{0} grubunu seç',
      group.label,
    );
    groupPick.setAttribute('aria-label', groupPick.title);
    groupPick.firstChild.textContent = Jot.t(
      groupPick.getAttribute('aria-checked') === 'true' ? 'Seçimi kaldır' : 'Grubu seç',
    );
    h.querySelector('.chosen').textContent = selected
      ? Jot.number(selected) + Jot.t(' seçili')
      : '';
  }
  return n;
}
function selectionStatus() {
  $('selectAll').disabled = !visible.length;
  const all = checked.size > 0 && checked.size === visible.length;
  $('selectAll').setAttribute('aria-label', all ? Jot.t('Seçimi kaldır') : Jot.t('Tümünü seç'));
  $('selectAll').setAttribute('aria-checked', all ? 'true' : checked.size ? 'mixed' : 'false');
  $('selectText').textContent = all ? Jot.t('Seçimi kaldır') : Jot.t('Tümünü seç');
  $('selectAll').title = all
    ? Jot.t('Seçimi kaldır')
    : Jot.t('{0} sonucun tamamını seç', visible.length);
  $('picked').hidden = !checked.size;
  $('picked').parentElement.classList.toggle('selecting', !!checked.size);
  if (!checked.size) anchorId = null;
  $('selectedCount').textContent = Jot.number(checked.size) + Jot.t(' seçili');
  const count =
    checked.size &&
    visible.reduce((n, r) => n + Number(checked.has(r.id) && r.source !== 'manual'), 0);
  const n = groupCounts();
  $('linked').textContent = [
    n && Jot.t('{0} kart kapalı grupta', n),
    count && Jot.t('{0} kaynak işareti de etkilenir', count),
  ]
    .filter(Boolean)
    .join(' · ');
  $('linked').hidden = !(count || n);
  $('selectedCount').title = $('linked').textContent;
  $('selectedCount').setAttribute(
    'aria-label',
    [$('selectedCount').textContent, $('linked').textContent].filter(Boolean).join(' · '),
  );
}
function bulk(all) {
  // A click can arrive during the short search debounce.
  if (timer) repaintTop();
  anchorId = null;
  checked = new Set(all ? visible.map((r) => r.id) : []);
  for (const input of document.querySelectorAll('.pick input')) input.checked = all;
  selectionStatus();
}
$('selectAll').onclick = () => {
  if (timer) repaintTop();
  bulk(checked.size !== visible.length);
};
$('unselect').onclick = () => bulk(false);
// Use the complete sorted data set, including cards not yet inserted in the DOM.
function syncChecks() {
  for (const item of $('results').querySelectorAll('article')) {
    const box = item.querySelector('.pick input');
    const selected = checked.has(item.dataset.id);
    if (box.checked !== selected) box.checked = selected;
  }
  selectionStatus();
}
function selectGroup(key) {
  if (timer) repaintTop();
  const rows = groups.get(key)?.rows;
  if (!rows) return;
  const remove = rows.every((r) => checked.has(r.id));
  for (const { id } of rows)
    if (remove) checked.delete(id);
    else checked.add(id);
  anchorId = null;
  syncChecks();
}
function pickCard(id, range) {
  if (timer) repaintTop();
  const end = visible.findIndex((r) => r.id === id);
  if (end < 0) return;
  const start = range && anchorId ? visible.findIndex((r) => r.id === anchorId) : -1;
  if (start >= 0) {
    for (let i = Math.min(start, end); i <= Math.max(start, end); i++) checked.add(visible[i].id);
  } else {
    if (checked.has(id)) checked.delete(id);
    else checked.add(id);
    anchorId = checked.has(id) ? id : null;
  }
  syncChecks();
}
$('results').addEventListener('mousedown', (e) => {
  if (e.shiftKey && e.target.closest('.card') && !e.target.closest('a')) e.preventDefault();
});
$('results').addEventListener(
  'click',
  (e) => {
    const item = e.target.closest('.card');
    if (!item || e.target.closest('a,.tags')) return;
    if (e.target.matches('.pick input')) return pickCard(item.dataset.id, e.shiftKey);
    if (e.shiftKey || e.metaKey || e.ctrlKey) {
      e.preventDefault();
      e.stopPropagation();
      pickCard(item.dataset.id, e.shiftKey);
    }
  },
  true,
);
function sourceLink(row) {
  const label = describe(row);
  if (row.source === 'manual') return label;
  const a = el('a', 'sourceLink');
  if (isPdf(row)) {
    const ready = documents.has(row.source);
    a.href = ready
      ? pdfHref(row.source, row.parts[0].page)
      : row.url
        ? row.url + '#page=' + row.parts[0].page
        : 'pdf.html';
    a.title = ready
      ? Jot.t('Kayıtlı sayfayı aç')
      : row.url
        ? Jot.t('Çevrimiçi kaynağı aç')
        : Jot.t('İşaretleri getirmek için aynı PDF’yi seç');
  } else {
    a.href = row.url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.title = Jot.t('Kaynak sayfayı aç');
  }
  a.append(label, icon(isPdf(row) ? 'right' : 'external', 12));
  return a;
}
function card(row) {
  const container = el('article', 'card');
  container.dataset.id = row.id;
  container.dataset.color = row.color;
  const pick = el('label', 'pick'),
    input = el('input');
  input.type = 'checkbox';
  input.checked = checked.has(row.id);
  input.setAttribute('aria-label', Jot.t('{0} kartını seç', row.text));
  pick.append(input);
  const btn = el('button', 'open');
  btn.setAttribute(
    'aria-label',
    [colors[row.color], row.text, row.note, origin(row)].filter(Boolean).join(', '),
  );
  const copy = el('span', 'copy'),
    word = el('span', 'word', row.text),
    meaning = el('span', 'meaning', row.note);
  word.dir = meaning.dir = 'auto';
  copy.append(word);
  if (row.note.trim()) copy.append(meaning);
  else copy.classList.add('blank');
  const meta = el('span', 'meta'),
    date = el('time', '', shortDate.format(row.created));
  date.dateTime = new Date(row.created).toISOString();
  date.title = fullDate.format(row.created);
  meta.append(sourceLink(row), date);
  if (/^pdf:[a-f0-9]{64}$/.test(row.source)) {
    const old = el('span', 'legacy', '1.0');
    old.title = Jot.t('İşaretleri bağlamak için eski PDF’nin birebir kopyasını bir kez açın.');
    meta.prepend(old);
  }
  btn.append(copy);
  btn.onclick = () => openDetail(row);
  container.append(btn, pick, meta);
  if (mode !== 'all') {
    const tags = el('div', 'tags');
    for (const field of ['text', 'note']) {
      const count = row.matches[field];
      if (!count) continue;
      const tag = el('button', '', Jot.t(modes[field]) + ' · ' + Jot.number(count));
      tag.title = Jot.t('Tüm kütüphanede karşılaştır');
      tag.onclick = () => showMatches(row, field);
      tags.append(tag);
    }
    container.append(tags);
  }
  return container;
}
// Limit initial DOM work even when a backup contains thousands of notes.
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries)
      if (entry.isIntersecting && entry.target.isConnected) entry.target.click();
  },
  { rootMargin: '260px' },
);
function section(rows, group, previous = 0) {
  const block = el('section');
  if (group) {
    const { key, label, color, symbol } = group;
    const h = el('h2', 'group-title');
    group.header = h;
    if (color) h.dataset.color = color;
    h.dataset.total = rows.length;
    block.groupKey = key;
    const groupPick = el('button', 'groupPick');
    groupPick.setAttribute('role', 'checkbox');
    const box = el('span', 'box');
    box.append(icon('check', 13));
    groupPick.append(el('span', '', Jot.t('Grubu seç')), box);
    groupPick.onclick = () => selectGroup(key);
    const button = el('button');
    button.setAttribute('aria-controls', group.gridId);
    button.title = label;
    button.append(
      icon('down'),
      color ? el('span', 'dot') : icon(symbol, 17),
      el('span', 'groupName', label),
      el('small', '', Jot.t('{0} kayıt', rows.length)),
      el('small', 'chosen'),
    );
    const toggle = () => {
      const open = !collapsed.has(key);
      button.setAttribute('aria-expanded', open);
      block.classList.toggle('folded', !open);
      if (open && !n) more();
    };
    button.onclick = () => {
      if (collapsed.has(key)) collapsed.delete(key);
      else collapsed.add(key);
      toggle();
      foldLabel();
      selectionStatus();
    };
    h.append(button, groupPick);
    block.toggleGroup = toggle;
    block.append(h);
  }
  const grid = el('div', 'grid');
  block.append(grid);
  let n = 0;
  function more() {
    const fragment = document.createDocumentFragment();
    const batch = group ? 24 : 50;
    // When an edit refreshes the current view, keep already revealed rows in place.
    const end = Math.min(rows.length, n ? n + batch : Math.max(batch, previous));
    while (n < end) fragment.append(card(rows[n++]));
    grid.append(fragment);
    if (n >= rows.length) return;
    const b = el('button', 'button', Jot.t('Daha fazla göster'));
    block.append(b);
    b.onclick = () => {
      observer.unobserve(b);
      b.remove();
      more();
    };
    observer.observe(b);
  }
  if (group) {
    grid.id = group.gridId;
    block.toggleGroup();
  } else more();
  return block;
}
// One pass over the sorted subset preserves order within each group.
function partition(rows, order) {
  const buckets = new Map();
  if (grouping === 'none') return buckets;
  const byColor = grouping === 'color',
    bySource = grouping === 'source';
  for (const row of rows) {
    const source = bySource ? sourcePicker.group(row) : null;
    let key = byColor ? row.color : source?.key;
    if (!byColor && !bySource) {
      const d = new Date(row.created);
      const year = d.getFullYear();
      const month = year * 100 + d.getMonth() + 1;
      const value =
        grouping === 'year' ? year : grouping === 'month' ? month : month * 100 + d.getDate();
      key = grouping + ':' + value;
    }
    let group = buckets.get(key);
    if (!group) {
      const label = byColor
        ? colors[key]
        : bySource
          ? source.name
          : grouping === 'year'
            ? String(new Date(row.created).getFullYear())
            : (grouping === 'month' ? monthDate : fullDate).format(row.created);
      group = {
        key,
        label,
        color: byColor && key,
        symbol: source?.kind || 'calendar',
        gridId: 'cards-' + buckets.size,
        rows: [],
      };
      buckets.set(key, group);
    }
    group.rows.push(row);
  }
  const palette = Object.keys(colors);
  return new Map(
    [...buckets].sort(([a, x], [b, y]) => {
      if (byColor) return palette.indexOf(a) - palette.indexOf(b);
      if (bySource) return (order === 'za' ? -1 : 1) * collator.compare(x.label, y.label);
      return (order === 'old' ? 1 : -1) * (x.rows[0].created - y.rows[0].created);
    }),
  );
}
function viewDepth() {
  const depth = {};
  for (const section of $('results').querySelectorAll('section'))
    depth[section.groupKey || 'all'] = section.querySelectorAll('.card').length;
  return depth;
}
// Limit initial creation even when thousands of days have one card each.
function appendGroups(out, depth) {
  const ordered = [...groups.values()];
  let cursor = 0;
  function next(target) {
    const end = Math.min(
      ordered.length,
      cursor ? cursor + 24 : Math.max(24, Object.keys(depth).length),
    );
    while (cursor < end) {
      const group = ordered[cursor++];
      target.append(section(group.rows, group, depth[group.key] || 0));
    }
    if (cursor === ordered.length) return;
    const more = el('button', 'button', Jot.t('Daha fazla göster'));
    target.append(more);
    more.onclick = () => {
      observer.unobserve(more);
      more.remove();
      next($('results'));
      groupCounts();
    };
    observer.observe(more);
  }
  next(out);
}
let sorted;
function paint(keepDepth = false) {
  const depth = backDepth || (keepDepth ? viewDepth() : {});
  const q = fold($('search').value.trim());
  const order = $('sort').value;
  const ordered = sorted?.order === order ? sorted.rows : null;
  sourcePicker.prepare(list, grouping === 'source');
  const source = ordered || list;
  const searched =
    q || sourcePicker.active
      ? source.filter((r) => (!q || r.search.includes(q)) && sourcePicker.includes(r))
      : source;
  const candidates = colorFilter.size ? searched.filter(inColor) : searched;
  const rows = mode === 'all' && ordered ? searched : searched.filter((r) => r.matches[mode]);
  $('repeats')
    .querySelector('summary')
    .setAttribute('aria-label', mode === 'all' ? Jot.t('Tekrarlar') : Jot.t(modes[mode]));
  $('repeatLabel').textContent = mode === 'all' ? Jot.t('Tekrarlar') : Jot.t(modes[mode]);
  $('repeats').classList.toggle('active', mode !== 'all');
  $('repeats').querySelector('summary').title = $('repeatLabel').textContent;
  for (const b of $('repeatMenu').children) {
    const key = b.dataset.mode;
    b.setAttribute('aria-pressed', key === mode);
    b.lastChild.textContent = Jot.number(candidates.filter((r) => r.matches[key]).length);
  }
  if (!ordered) {
    rows.sort(sorts[order]);
    if (rows.length === list.length) sorted = { order, rows };
  }
  const counts = { all: rows.length };
  for (const row of rows) counts[row.color] = (counts[row.color] || 0) + 1;
  visible = colorFilter.size ? rows.filter(inColor) : rows;
  groups = partition(visible, order);
  if (groups.size) visible = [...groups.values()].flatMap((g) => g.rows);
  if (anchorId && !visible.some((row) => row.id === anchorId)) anchorId = null;
  if (checked.size) checked = new Set(visible.filter((r) => checked.has(r.id)).map((r) => r.id));
  const tabs = document.createDocumentFragment();
  for (const [key, label] of Object.entries({ all: Jot.t('Tümü'), ...colors })) {
    const b = el('button');
    b.dataset.color = key;
    if (key !== 'all') b.append(el('span', 'dot'));
    b.append(label, el('small', '', Jot.number(counts[key] || 0)));
    const active = key === 'all' ? !colorFilter.size : colorFilter.has(key);
    b.setAttribute('aria-pressed', active);
    b.onclick = () => {
      if (key === 'all') colorFilter.clear();
      else if (!colorFilter.delete(key)) colorFilter.add(key);
      repaintTop();
      $('filters')
        .querySelector('[data-color="' + key + '"]')
        .focus({ preventScroll: true });
    };
    b.title = label + ' · ' + Jot.number(counts[key] || 0);
    tabs.append(b);
  }
  $('filters').replaceChildren(tabs);
  const split = grouping !== 'none';
  $('groupBy').classList.toggle('active', split);
  $('groupLabel').textContent = split ? Jot.t(groupModes[grouping]) : Jot.t('Grupla');
  $('group').title = Jot.t('Gruplama · {0}', Jot.t(groupModes[grouping]));
  $('group').setAttribute('aria-label', $('group').title);
  for (const b of $('groupMenu').children) {
    b.setAttribute('aria-pressed', b.dataset.group === grouping);
    b.firstChild.textContent = Jot.t(groupModes[b.dataset.group]);
  }
  const active = Boolean(q) || mode !== 'all' || !!colorFilter.size || sourcePicker.active;
  $('clearFilters').hidden = !active;
  $('count').textContent = Jot.t(active ? '{0} sonuç' : '{0} kayıt', visible.length);
  $('empty').hidden = list.length !== 0;
  $('noResults').hidden = !list.length || !!visible.length;
  observer.disconnect();
  const out = document.createDocumentFragment();
  if (visible.length) {
    if (split) appendGroups(out, depth);
    else out.append(section(visible, null, depth.all));
  }
  $('results').replaceChildren(out);
  foldLabel();
  selectionStatus();
  backDepth = null;
}
function repaintTop() {
  clearTimeout(timer);
  timer = null;
  paint();
  scrollTo(0, 0);
}
function reset() {
  mode = 'all';
  $('search').value = '';
  colorFilter.clear();
  sourcePicker.keys = [];
  repaintTop();
}
async function load() {
  const seq = ++token;
  try {
    const { rows: data, docs, pins: order, history: info } = await Cizi.store.snapshot();
    if (seq !== token) return;
    documents = new Map(docs.map((d) => [d.source, d]));
    pins = order;
    historyInfo = info;
    updateHistory();
    if (editing && $('detail').open && !modified() && !saving && !$('confirm').open) {
      const current = data.find((r) => r.id === editing.id);
      if (!current) closeEditor();
      else if (current.updated !== editing.updated) openDetail(current);
    }
    sourcePicker.refresh();
    list = indexRows(data);
    sorted = null;
    paintDocs();
    if ($('compare').open) showMatches({ [compared.field]: compared.key }, compared.field);
    paint(true);
  } catch {
    if (seq !== token) return;
    notice(Jot.t('Kartlara ulaşılamadı'));
    if (!list.length) {
      $('empty').hidden = false;
      $('empty').querySelector('h2').textContent = Jot.t('Kartlara ulaşılamadı');
      $('empty').querySelector('p').textContent = Jot.t(
        'Eklentiyi Chrome uzantılarından yeniden yükleyip bu sayfayı yenileyin. Kayıtlarınız yerel profilde kalır.',
      );
    }
  }
}
$('clearFilters').onclick = $('reset').onclick = reset;
let timer;
$('search').oninput = () => {
  clearTimeout(timer);
  timer = setTimeout(repaintTop, 30);
};
$('sort').onchange = () => {
  localStorage.sort = $('sort').value;
  repaintTop();
};
document.addEventListener('keydown', (e) => {
  if (
    e.key === '/' &&
    !document.querySelector('dialog[open]') &&
    !document.activeElement.matches('input,textarea,[contenteditable]') &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
    ($('cards').hidden ? $('docQuery') : $('search')).focus();
  }
});
let saving = false,
  originalColor,
  focusBefore,
  dirtySource;
function modified() {
  return (
    $('detail').open &&
    ($('text').value !== (editing?.source === 'manual' ? editing.text : '') ||
      $('note').value !== (editing?.note || '') ||
      selected !== originalColor)
  );
}
function closeEditor() {
  $('detail').close();
  const target = editing && document.querySelector('.card[data-id="' + editing.id + '"] .open');
  (target || (focusBefore?.isConnected && focusBefore) || $('add')).focus({ preventScroll: true });
}
function leave(dest) {
  if (saving) return;
  if (!modified()) {
    closeEditor();
    dest?.();
    return;
  }
  dirtySource = dest;
  $('unsaved').returnValue = 'continue';
  $('unsaved').showModal();
}
$('unsaved').onclose = async () => {
  const choice = $('unsaved').returnValue,
    dest = dirtySource;
  dirtySource = null;
  if (choice === 'continue' || !choice) {
    $('note').focus();
    return;
  }
  if (choice === 'save') {
    if (!(await save())) return;
  } else closeEditor();
  dest?.();
};
$('detail').querySelector('[data-dismiss]').onclick = () => leave();
$('detail').oncancel = (e) => {
  e.preventDefault();
  leave();
};
function outside(e, dialog) {
  if (e.target !== dialog) return false;
  const b = dialog.getBoundingClientRect();
  return e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom;
}
let fromOutside;
$('detail').onpointerdown = (e) => (fromOutside = outside(e, $('detail')));
$('detail').onclick = (e) => {
  if (fromOutside && outside(e, $('detail'))) leave();
};
window.addEventListener('beforeunload', (e) => {
  if (modified() || saving) {
    e.preventDefault();
    e.returnValue = true;
  }
});

function openDetail(row = null, initialColor) {
  $('toast').hidden = true;
  if (!$('detail').open) focusBefore = document.activeElement;
  editing = row;
  const manual = !row || row.source === 'manual';
  $('cardTitle').hidden = $('manual').hidden = $('optional').hidden = !manual;
  $('cardTitle').textContent = row ? Jot.t('Kartı düzenle') : Jot.t('Kart ekle');
  $('term').hidden = manual;
  $('term').textContent = manual ? '' : row.text;
  $('detail').setAttribute('aria-labelledby', manual ? 'cardTitle' : 'term');
  $('text').value = manual && row ? row.text : '';
  $('note').value = row?.note || '';

  $('remove').hidden = !row;
  $('next').hidden = !!row;
  $('added').textContent = '';
  function choose(key) {
    selected = key;
    $('term').dataset.color = $('text').dataset.color = key;
    swatches($('choices'), key, choose);
  }
  choose(
    (originalColor = row?.color || initialColor || colorFilter.values().next().value || 'yellow'),
  );
  $('source').parentElement.hidden = !row;
  $('source').replaceChildren();
  if (row) {
    $('date').textContent = fullDate.format(row.created);
    refreshSource(row);
  }
  $('edit').querySelector('.error').textContent = '';
  $('note').autofocus = !manual;
  if (!$('detail').open) $('detail').showModal();
  const focus = row ? $('note') : $('text');
  focus.focus({ preventScroll: true });
  focus.setSelectionRange(focus.value.length, focus.value.length);
}
function refreshSource(row) {
  const link = sourceLink(row);
  if (link.tagName === 'A')
    link.onclick = (e) => {
      if (!modified()) return;
      e.preventDefault();
      leave(() => {
        if (link.target === '_blank') window.open(link.href, '_blank', 'noopener,noreferrer');
        else location.assign(link.href);
      });
    };
  $('source').replaceChildren(link);
}
$('add').onclick = () => openDetail();
function ask(messages, destructive = true) {
  const render = () => {
    const [title, text, label] = messages();
    $('question').textContent = title;
    $('explain').textContent = text;
    $('yes').textContent = label;
  };
  render();
  const stop = Jot.onChange(render);
  const d = $('confirm');
  $('yes').classList.toggle('destructive', destructive);
  d.returnValue = 'cancel';
  d.showModal();
  return new Promise((resolve) =>
    d.addEventListener(
      'close',
      () => {
        stop();
        resolve(d.returnValue === 'yes');
      },
      { once: true },
    ),
  );
}
async function save(action = 'save') {
  if (saving) return;
  const remove = action === 'remove',
    next = action === 'next';
  const error = $('edit').querySelector('.error');
  const text = $('text').value.trim();
  const manual = !editing || editing.source === 'manual';
  if (manual && !remove && !text) {
    error.textContent = Jot.t('Bir kelime, ifade veya cümle yazın.');
    $('text').focus();
    return;
  }
  if (!remove && editing && !modified()) {
    closeEditor();
    return true;
  }
  const note = $('note').value;
  saving = true;
  for (const b of $('edit').querySelectorAll('button')) b.disabled = true;
  let key;
  try {
    if (editing) {
      const { id, source, updated, color } = editing;
      const change = { id, source, updated, note };
      if (manual) change.text = text;
      if (selected !== color) change.color = selected;
      key = await request(remove ? 'remove' : 'edit', change);
    } else await request('create', { text, note, color: selected });
    if (next) {
      openDetail(null, selected);
      $('added').textContent = Jot.t('Kart eklendi');
    } else {
      closeEditor();
      notice(
        remove
          ? Jot.t('Kart ve işaretleri silindi')
          : editing
            ? Jot.t('Kaydedildi')
            : Jot.t('Kart eklendi'),
      );
      if (remove) {
        const back = el('button', '', Jot.t('Geri al'));
        back.onclick = () => travel('undo', key);
        $('toast').append(back);
      }
    }
    return true;
  } catch (e) {
    error.textContent = e.message;
    $('note').focus();
    return false;
  } finally {
    saving = false;
    for (const b of $('edit').querySelectorAll('button')) b.disabled = false;
  }
}
$('edit').oninput = () => {
  $('edit').querySelector('.error').textContent = '';
  $('added').textContent = '';
};
$('edit').onsubmit = (e) => {
  e.preventDefault();
  save();
};
$('next').onclick = () => save('next');
$('edit').onkeydown = (e) => {
  if (
    e.key !== 'Enter' ||
    e.isComposing ||
    e.target.tagName !== 'TEXTAREA' ||
    (e.shiftKey && !e.metaKey && !e.ctrlKey)
  )
    return;
  e.preventDefault();
  if (!e.repeat) save(e.shiftKey && !editing ? 'next' : 'save');
};
$('remove').onclick = async () => {
  if (
    await ask(() => [
      Jot.t('Kart silinsin mi?'),
      (editing.source === 'manual'
        ? Jot.t('Kart ve notu')
        : Jot.t('Kart, notu ve kaynaktaki işareti')) +
        Jot.t(' silinecek.') +
        (modified() ? Jot.t(' Kaydedilmemiş değişiklikler de kaybolacak.') : ''),
      Jot.t('Sil'),
    ])
  )
    save('remove');
};
$('help').onclick = () => $('guide').showModal();
$('backup').onclick = () => {
  $('transfer').querySelector('.error').textContent = '';
  $('transfer').showModal();
};
$('export').onclick = async () => {
  try {
    const marks = await Cizi.store.all();
    const json = JSON.stringify({ format: 'cizi-1', marks }, null, 2);
    const link = el('a');
    link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    link.download = 'theJOT!-' + new Date().toISOString().slice(0, 10) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    $('transfer').close();
  } catch {
    $('transfer').querySelector('.error').textContent = Jot.t(
      'Kayıt işlemi başarısız. Disk alanını ve eklentiyi kontrol edin.',
    );
  }
};
$('import').onclick = () => $('json').click();
$('json').onchange = async () => {
  const file = $('json').files[0];
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (backup?.format !== 'cizi-1' || !Array.isArray(backup.marks)) throw new SyntaxError();
    if (
      !(await ask(
        () => [
          Jot.t('Yedekten eklensin mi?'),
          Jot.t(
            '{0} kayıt incelenecek. Aynı kimliğe sahip kayıtlar atlanır, mevcut notlarınız korunur.',
            backup.marks.length,
          ),
          Jot.t('Ekle'),
        ],
        false,
      ))
    )
      return;
    const total = await request('restore', { backup });
    $('transfer').close();
    reset();
    notice(Jot.t('{0} kayıt eklendi', total));
  } catch (e) {
    $('transfer').querySelector('.error').textContent =
      e instanceof SyntaxError ? Jot.t('Geçerli bir theJOT! yedeği seçin.') : e.message;
  } finally {
    $('json').value = '';
  }
};
chrome.runtime.onMessage.addListener((m) => {
  if ((m.op === 'changed' && !pending) || m.op === 'documents') load();
});
window.addEventListener('pageshow', (e) => {
  if (e.persisted) load();
});

function updateHistory() {
  for (const [id, key, action, hotkey] of [
    ['undo', 'past', Jot.t('Geri al'), '⌘Z'],
    ['redo', 'future', Jot.t('Yinele'), '⇧⌘Z'],
  ]) {
    const info = historyInfo[key];
    $(id).disabled = pending || !info;
    $(id).title =
      action +
      (info ? ' · ' + Jot.t(info.label) + ' (' + Jot.number(info.count) + ')' : '') +
      ' · ' +
      hotkey;
    $(id).setAttribute('aria-label', $(id).title);
  }
}
async function travel(id, key) {
  const action = historyInfo[id === 'undo' ? 'past' : 'future'];
  if (pending || (!action && !key)) return;
  pending = true;
  updateHistory();
  try {
    const label = await request(id, { key: key || action.key });
    notice(Jot.t(label) + (id === 'undo' ? Jot.t(' geri alındı') : Jot.t(' yinelendi')));
  } catch (e) {
    notice(e.message);
  } finally {
    pending = false;
    await load();
  }
}
for (const id of ['undo', 'redo']) $(id).onclick = () => travel(id);
addEventListener('keydown', (e) => {
  if (e.isComposing || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && checked.size && !$('repeats').open && !e.defaultPrevented) {
    bulk(false);
    return;
  }
  if (
    $('cards').hidden ||
    e.target.closest('input:not([type=checkbox]),textarea,select,[contenteditable=true]')
  )
    return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.altKey) {
    e.preventDefault();
    if (!e.repeat) travel(e.shiftKey ? 'redo' : 'undo');
  }
});
async function batch(color) {
  if (pending) return;
  if (timer) repaintTop();
  const rows = visible.filter((r) => checked.has(r.id));
  if (!rows.length) return;
  const erase = !color,
    links = rows.filter((r) => r.source !== 'manual').length;
  const targets = rows.map((r) => [r.id, r.updated]);
  if (
    erase &&
    !(await ask(() => [
      Jot.t('{0} kart silinsin mi?', rows.length),
      Jot.t('Seçili kartlar, notları ve ilgili işaretler kaldırılacak. Diğer kartlar korunur.') +
        (links ? ' ' + Jot.t('{0} kaynak işareti de etkilenir', links) : ''),
      Jot.t('{0} kartı sil', rows.length),
    ]))
  )
    return;
  pending = true;
  updateHistory();
  try {
    const n = await request('bulk', { targets, erase, color });
    bulk(false);
    notice(
      erase
        ? Jot.t('{0} kart silindi', n)
        : n
          ? Jot.t('{0} kartın rengi değişti · {1}', n, colors[color])
          : Jot.t('Kartlar zaten bu renkte'),
    );
  } catch (e) {
    notice(e.message);
  } finally {
    pending = false;
    await load();
  }
}
function bulkLabels() {
  swatches($('bulkColors'), null, batch);
  for (const btn of $('bulkColors').children) {
    const label = Jot.t(
      'Seçilenleri {0} yap',
      colors[btn.dataset.color].toLocaleLowerCase(Jot.lang),
    );
    btn.title = label;
    btn.setAttribute('aria-label', label);
  }
}
bulkLabels();
$('bulkDelete').onclick = () => batch();
function pdfHref(source, page) {
  const q = new URLSearchParams({ doc: source });
  if (page) q.set('page', page);
  return 'pdf.html?' + q;
}
function modeChange(docs) {
  $('cards').hidden = docs;
  $('documents').hidden = !docs;
  $('quickPDF').hidden = docs;
  $('cardsTab').setAttribute('aria-pressed', !docs);
  $('docsTab').setAttribute('aria-pressed', docs);
  document.title = (docs ? Jot.t('Dokümanlar') : Jot.t('Kütüphanem')) + ' · theJOT!';
}
let cardY = 0;
const docOrders = {
  new: (a, b) => byOpening(a, b, -1),
  old: (a, b) => byOpening(a, b, 1),
  az: sorts.az,
  za: sorts.za,
};
function byOpening(a, b, direction) {
  const left = Number.isFinite(a.opened) && a.opened > 0,
    right = Number.isFinite(b.opened) && b.opened > 0;
  return left && right ? direction * (a.opened - b.opened) : Number(right) - Number(left);
}
function docOrder(a, b) {
  const ai = pins.indexOf(a.source),
    bi = pins.indexOf(b.source);
  if (ai !== bi) return ai < 0 ? 1 : bi < 0 ? -1 : ai - bi;
  const sort = $('docSort').value;
  const comparison =
    sort === 'az' || sort === 'za'
      ? (sort === 'az' ? 1 : -1) * collator.compare(a.title, b.title)
      : docOrders[sort](a, b);
  return comparison || collator.compare(a.title, b.title) || a.source.localeCompare(b.source);
}
$('docSort').value = Object.hasOwn(docOrders, localStorage.docSort) ? localStorage.docSort : 'new';
$('docSort').onchange = () => {
  localStorage.docSort = $('docSort').value;
  paintDocs();
  scrollTo(0, 0);
  rememberList();
};
function navigate(target) {
  const docs = target !== 'cards',
    archived = target === 'archive';
  if (docs === $('cards').hidden && (!docs || showArchived === archived)) return;
  if (!$('cards').hidden) cardY = scrollY;
  rememberList();
  history.pushState(null, '', location.pathname + (docs ? '#' + target : ''));
  showArchived = archived;
  modeChange(docs);
  paintDocs();
  scrollTo(0, docs ? 0 : cardY);
  rememberList();
}
$('docsTab').onclick = () => {
  if (!$('cards').hidden) navigate('documents');
};
$('cardsTab').onclick = $('brand').onclick = () => navigate('cards');
$('recent').onclick = () => navigate('documents');
$('archived').onclick = () => navigate('archive');
$('docQuery').oninput = () => {
  paintDocs();
  scheduleState();
};
function actionIcon(name, title, click) {
  const b = el('button', 'plain');
  b.title = title;
  b.setAttribute('aria-label', title);
  b.append(icon(name));
  b.onclick = click;
  return b;
}
function paintDocs() {
  if ($('documents').hidden) return;
  const sources = new Map(documents),
    refs = new Map();
  for (const r of list) {
    if (!isPdf(r)) continue;
    if (!sources.has(r.source))
      sources.set(r.source, {
        title: r.title,
        url: r.url,
        source: r.source,
        archived: false,
        opened: null,
      });
    if (!refs.has(r.source)) refs.set(r.source, []);
    refs.get(r.source).push([r.id, r.updated]);
  }
  const q = fold($('docQuery').value.trim());
  const rows = [...sources.values()]
    .filter((d) => d.archived === showArchived && fold(d.title).includes(q))
    .sort(docOrder);
  $('docCount').textContent = Jot.t('{0} doküman', rows.length);
  $('recent').setAttribute('aria-pressed', !showArchived);
  $('archived').setAttribute('aria-pressed', showArchived);
  $('docsEmpty').hidden = !!rows.length;
  $('docsEmpty').firstElementChild.textContent = q
    ? Jot.t('Eşleşen doküman yok')
    : showArchived
      ? Jot.t('Arşiv boş')
      : Jot.t('Henüz doküman yok');
  $('docsEmpty').lastElementChild.textContent = q
    ? Jot.t('Farklı bir ad arayın.')
    : showArchived
      ? Jot.t('Arşivlenen belgeler ve kartları korunur.')
      : Jot.t('Açtığınız PDF’ler bu cihazda çevrimdışı kullanıma hazır olur.');
  const root = document.createDocumentFragment();
  for (const d of rows) {
    const row = el('article', 'docRow'),
      file = el('a', 'docOpen'),
      targets = refs.get(d.source) || [];
    const desc = el('div'),
      glyph = el('span', 'docIcon');
    const ext = d.title?.split('.').at(-1)?.toLowerCase();
    const type = d.title?.includes('.') ? ext : 'pdf';
    const format = ['pdf', 'txt', 'doc', 'docx', 'csv', 'xls', 'xlsx'].includes(type)
      ? type
      : 'file';
    const img = el('img');
    img.src = 'icons/' + format + '.svg';
    img.alt = format === 'file' ? Jot.t('Dosya') : format.toUpperCase();
    glyph.append(img);
    row.dataset.pinned = String(pins.includes(d.source));
    file.href = d.generation ? pdfHref(d.source) : d.url || 'pdf.html';
    file.title = d.generation
      ? Jot.t('Kayıtlı kopyayı aç')
      : d.url
        ? Jot.t('Çevrimiçi kaynağı aç')
        : Jot.t('Aynı PDF’yi seçerek bağla');
    desc.append(
      el('strong', '', d.title || Jot.t('Belge.pdf')),
      el(
        'small',
        '',
        [
          d.generation ? Jot.t('{0} sayfa', d.pages) : Jot.t('Dosya gerekli'),
          Jot.t('{0} kart', targets.length),
          d.generation
            ? (d.bytes / 1048576).toLocaleString(Jot.locale, { maximumFractionDigits: 2 }) + ' MB'
            : Jot.t('Çevrimdışı kullanılamıyor'),
          d.rev ? Jot.t('Düzenlendi') : '',
        ]
          .filter(Boolean)
          .join('  ·  '),
      ),
    );
    file.append(glyph, desc);
    const opened = Number.isFinite(d.opened) && d.opened > 0;
    const time = el(
      'time',
      'lastOpen',
      opened
        ? Jot.t('Son açılma · {0}', fullDate.format(d.opened))
        : Jot.t('Son açılma bilinmiyor'),
    );
    if (opened) {
      time.dateTime = new Date(d.opened).toISOString();
      time.title = new Date(d.opened).toLocaleString(Jot.locale);
    }
    const pinned = pins.includes(d.source);
    const pin = actionIcon('pin', Jot.t(pinned ? 'Sabitlemeyi kaldır' : 'Sabitle'), async () => {
      if (pin.disabled) return;
      pin.disabled = true;
      try {
        await request('pin', { source: d.source, generation: d.generation, value: !pinned });
        notice(Jot.t(pinned ? 'Sabitleme kaldırıldı' : 'Sabitlendi'));
        await load();
        if (!pinned) scrollTo(0, 0);
        document
          .querySelector('.pin[data-doc="' + CSS.escape(d.source) + '"]')
          ?.focus({ preventScroll: true });
      } catch (error) {
        notice(error.message);
        pin.disabled = false;
      }
    });
    pin.classList.add('pin');
    pin.dataset.doc = d.source;
    pin.setAttribute('aria-pressed', pinned);
    row.append(file, time, pin);
    if (d.generation) {
      row.append(
        actionIcon(
          d.archived ? 'undo' : 'archive',
          d.archived ? Jot.t('Arşivden çıkar') : Jot.t('Arşivle'),
          async () => {
            try {
              await request('archive', {
                source: d.source,
                generation: d.generation,
                value: !d.archived,
              });
              notice(d.archived ? Jot.t('Arşivden çıkarıldı') : Jot.t('Doküman arşivlendi'));
            } catch (e) {
              notice(e.message);
            }
            await load();
          },
        ),
        actionIcon('trash', Jot.t('Dokümanı kalıcı olarak sil'), async () => {
          if (
            !(await ask(() => [
              Jot.t('Doküman kalıcı olarak silinsin mi?'),
              Jot.t(
                '“{0}” için yerel kopya, belge düzenlemeleri ve bağlı kartlar ({1}) tüm not ve işaretleriyle kalıcı olarak silinecek. Özgün dosya ve bağımsız kartlar korunur. Bu işlem geri alınamaz.',
                d.title,
                targets.length,
              ),
              Jot.t('Kalıcı olarak sil'),
            ]))
          )
            return;
          try {
            await request('purge', {
              source: d.source,
              generation: d.generation,
              rev: d.rev,
              archived: d.archived,
              targets,
            });
            notice(Jot.t('Doküman ve {0} bağlı kart silindi', targets.length));
          } catch (e) {
            notice(e.message);
          }
          await load();
        }),
      );
    }
    root.append(row);
  }
  $('documentsList').replaceChildren(root);
}
let stateTimer;
function scheduleState() {
  clearTimeout(stateTimer);
  stateTimer = setTimeout(rememberList, 125);
}
function rememberList() {
  clearTimeout(stateTimer);
  const jot = {
    depth: viewDepth(),
    collapsed: [...collapsed],
    colors: [...colorFilter],
    sources: sourcePicker.keys,
    mode,
    grouped: grouping,
    sort: $('sort').value,
    query: $('search').value,
    checked: [...checked],
    docs: $('cards').hidden,
    showArchived,
    docQuery: $('docQuery').value,
    docSort: $('docSort').value,
    anchorId,
    cardY,
    y: scrollY,
  };
  history.replaceState({ jot }, '');
}
document.addEventListener(
  'click',
  (e) => {
    if (e.target.closest('a:not([target="_blank"])')) rememberList();
  },
  true,
);
function restoreView(state) {
  clearTimeout(timer);
  timer = null;
  clearTimeout(stateTimer);
  if (state) {
    colorFilter = new Set(
      (state.colors || [state.filter]).filter((key) => Object.hasOwn(colors, key)),
    );
    sourcePicker.keys = state.sources || [];
    mode = state.mode;
    grouping = groupPreference(state.grouped);
    checked = new Set(state.checked);
    if (state.collapsed) {
      collapsed.clear();
      for (const c of state.collapsed) collapsed.add(c);
    }
    $('sort').value = state.sort;
    $('search').value = state.query;
    $('docQuery').value = state.docQuery;
    if (state.docSort) $('docSort').value = state.docSort;
    anchorId = state.anchorId;
    cardY = state.cardY;
    backDepth = state.depth;
  }
  showArchived = state?.showArchived ?? location.hash === '#archive';
  modeChange(state?.docs ?? ['#archive', '#documents'].includes(location.hash));
}
// Chrome adjusts scroll anchoring as deferred card contents are laid out.
// Leave the history offset in charge during those first frames.
function restoreScroll(y) {
  const root = document.documentElement;
  root.style.overflowAnchor = 'none';
  requestAnimationFrame(() => {
    scrollTo(0, y);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => root.style.removeProperty('overflow-anchor')),
    );
  });
}
restoreView(previous);
addEventListener('popstate', (e) => {
  const state = e.state?.jot;
  restoreView(state);
  paint(true);
  paintDocs();
  restoreScroll(state?.y || 0);
});
addEventListener('beforeunload', rememberList);
addEventListener('scroll', scheduleState, { passive: true });
$('cards').addEventListener('input', scheduleState);
$('cards').addEventListener('click', scheduleState);
const siteSettings = () => chrome.storage.local.get({ sites: [], intervals: {} });
const validSeconds = (value) => Number.isInteger(value) && value >= 2 && value <= 3600;
function validateSeconds(input) {
  const ok = validSeconds(input.valueAsNumber);
  input.setAttribute('aria-invalid', !ok);
  $('domainError').textContent = ok ? '' : Jot.t('2 ile 3600 arasında tam saniye girin.');
  return ok;
}
async function domains() {
  const { sites, intervals } = await siteSettings();
  $('domainList').replaceChildren();
  if (!sites.length)
    $('domainList').append(el('p', '', Jot.t('Liste boş. Düzenli kontrol kapalı.')));
  for (const name of sites) {
    const item = el('div', 'row'),
      label = el('label', 'interval'),
      input = el('input');
    input.type = 'number';
    input.min = '2';
    input.max = '3600';
    input.step = '1';
    input.required = true;
    input.value = validSeconds(intervals[name]) ? intervals[name] : 5;
    input.setAttribute('aria-label', Jot.t('{0} için kontrol aralığı (saniye)', name));
    input.oninput = () => validateSeconds(input);
    input.onkeydown = (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        if (validateSeconds(input)) input.blur();
      }
    };
    input.onchange = async () => {
      if (!validateSeconds(input)) return;
      try {
        const current = await siteSettings();
        if (!current.sites.includes(name)) return;
        current.intervals[name] = input.valueAsNumber;
        await chrome.storage.local.set({ intervals: current.intervals });
      } catch {
        $('domainError').textContent = Jot.t('Site ayarları kaydedilemedi.');
      }
    };
    label.append(input, el('span', '', Jot.t('sn')));
    item.append(
      el('span', '', name),
      label,
      actionIcon('close', Jot.t('{0} alanını kaldır', name), async () => {
        try {
          const current = await siteSettings();
          delete current.intervals[name];
          await chrome.storage.local.set({
            sites: current.sites.filter((s) => s !== name),
            intervals: current.intervals,
          });
          $('domainError').textContent = '';
        } catch {
          $('domainError').textContent = Jot.t('Alan adı kaldırılamadı.');
        }
      }),
    );
    $('domainList').append(item);
  }
}
let editingRule;
function siteTab(exceptions) {
  $('dynamic').hidden = exceptions;
  $('exceptions').hidden = !exceptions;
  $('dynamicTab').setAttribute('aria-pressed', !exceptions);
  $('exceptionsTab').setAttribute('aria-pressed', exceptions);
}
$('dynamicTab').onclick = () => siteTab(false);
$('exceptionsTab').onclick = () => {
  siteTab(true);
  $('url').focus();
};
function ruleError(key = '') {
  $('urlError').textContent = Jot.t(key);
  $('url').setAttribute('aria-invalid', !!key);
}
function ruleEditor(rule) {
  editingRule = rule;
  ruleError();
  $('url').value = rule?.url || '';
  $('scope').value = rule?.tree ? 'tree' : 'page';
  $('saveRule').textContent = Jot.t(rule ? 'Kaydet' : 'Ekle');
  $('stopEdit').hidden = !rule;
  if (!$('exceptions').hidden) $('url').focus();
}
$('stopEdit').onclick = () => ruleEditor();
$('url').oninput = () => ruleError();
const getRules = async () => (await chrome.storage.local.get({ exclusions: [] })).exclusions;
async function showRules() {
  const rules = await getRules();
  const out = document.createDocumentFragment();
  if (!rules.length) out.append(el('p', '', Jot.t('Henüz istisna yok.')));
  for (const rule of rules) {
    const row = el('div', 'row');
    const label = el('div', '', rule.url);
    label.append(
      el('small', '', Jot.t(rule.tree ? 'Bu sayfa ve alt sayfalar' : 'Yalnızca bu sayfa')),
    );
    row.append(
      label,
      actionIcon('note', Jot.t('İstisnayı düzenle · {0}', rule.url), () => ruleEditor(rule)),
      actionIcon('close', Jot.t('İstisnayı kaldır · {0}', rule.url), async () => {
        try {
          const current = await getRules();
          await chrome.storage.local.set({
            exclusions: current.filter((r) => r.url !== rule.url || r.tree !== rule.tree),
          });
          if (editingRule?.url === rule.url) ruleEditor();
        } catch {
          ruleError('Site ayarları kaydedilemedi.');
        }
      }),
    );
    out.append(row);
  }
  $('rules').replaceChildren(out);
}
$('excludeForm').onsubmit = async (e) => {
  e.preventDefault();
  if ($('saveRule').disabled) return;
  let url;
  try {
    url = Cizi.ruleURL($('url').value);
  } catch {
    ruleError('Geçerli bir HTTP veya HTTPS adresi girin.');
    return $('url').focus();
  }
  const rule = { url, tree: $('scope').value === 'tree' };
  $('saveRule').disabled = true;
  try {
    const current = await getRules();
    const index = editingRule
      ? current.findIndex((r) => r.url === editingRule.url && r.tree === editingRule.tree)
      : -1;
    if (editingRule && index < 0) return ruleError('İstisna değişti. Yeniden seçin.');
    if (current.some((r, i) => i !== index && r.url === url))
      return ruleError('Bu adres zaten listede. Kapsamını düzenleyebilirsiniz.');
    if (index === -1) current.push(rule);
    else current[index] = rule;
    await chrome.storage.local.set({ exclusions: current });
    ruleEditor();
  } catch {
    ruleError('Site ayarları kaydedilemedi.');
  } finally {
    $('saveRule').disabled = false;
  }
};
$('sites').onclick = async () => {
  siteTab(false);
  ruleEditor();
  showRules();
  $('domain').value = $('domainError').textContent = '';
  $('seconds').value = '5';
  $('seconds').removeAttribute('aria-invalid');
  $('domains').showModal();
  $('domain').focus();
  await domains();
};
$('seconds').oninput = () => validateSeconds($('seconds'));
$('domainForm').onsubmit = async (e) => {
  e.preventDefault();
  if (!validateSeconds($('seconds'))) return $('seconds').focus();
  let name;
  try {
    const input = $('domain').value.trim().replace(/\.$/, '');
    if (!input || /[\s\\/:?#%@*]/.test(input)) throw Error();
    name = new URL('https://' + input).hostname.toLowerCase();
    if (
      name.length > 253 ||
      (!name.includes('.') && name !== 'localhost') ||
      !name.split('.').every((s) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(s))
    )
      throw Error();
  } catch {
    $('domainError').textContent = Jot.t('Yalnızca alan adını yazın. Örnek: chatgpt.com');
    return;
  }
  try {
    const { sites, intervals } = await siteSettings();
    if (sites.includes(name)) {
      $('domainError').textContent = Jot.t('Bu alan adı zaten listede.');
      return;
    }
    intervals[name] = $('seconds').valueAsNumber;
    await chrome.storage.local.set({ sites: [...sites, name].sort(), intervals });
    $('domain').value = $('domainError').textContent = '';
    $('seconds').value = '5';
    $('domain').focus();
  } catch {
    $('domainError').textContent = Jot.t('Site ayarları kaydedilemedi.');
  }
};
chrome.storage.onChanged.addListener((c, area) => {
  if (area === 'local' && $('domains').open && c.exclusions) showRules();
  if (area === 'local' && $('domains').open && (c.sites || c.intervals)) {
    if (c.sites) domains();
    else
      for (const item of $('domainList').querySelectorAll('.row')) {
        const input = item.querySelector('input'),
          seconds = c.intervals.newValue?.[item.firstChild.textContent];
        if (input !== document.activeElement) input.value = validSeconds(seconds) ? seconds : 5;
      }
  }
});
function showLanguage() {
  $('language').value = Jot.lang;
  $('langCode').textContent = Jot.lang.toUpperCase();
}
showLanguage();
$('language').onchange = async () => {
  try {
    await chrome.storage.local.set({ language: $('language').value });
  } catch {
    showLanguage();
    notice(Jot.t('Dil değiştirilemedi.'));
  }
};
Jot.onChange(() => {
  showLanguage();
  dates();
  sourcePicker.refresh();
  bulkLabels();
  updateHistory();
  for (const row of list)
    row.search = fold([row.text, row.note, row.title, origin(row)].join('\n'));
  if ($('domains').open) $('domainError').textContent = '';
  for (const el of document.querySelectorAll('dialog[open] .error')) {
    if (el.textContent) el.textContent = Jot.t('İşlem tamamlanamadı.');
  }
  for (const b of $('repeatMenu').children) b.firstChild.data = Jot.t(modes[b.dataset.mode]);
  modeChange($('cards').hidden);
  paint(true);
  paintDocs();
  if ($('domains').open) {
    domains();
    showRules();
    $('saveRule').textContent = Jot.t(editingRule ? 'Kaydet' : 'Ekle');
  }
  if ($('compare').open) showMatches({ [compared.field]: compared.key }, compared.field);
  if ($('detail').open) {
    $('cardTitle').textContent = Jot.t(editing ? 'Kartı düzenle' : 'Kart ekle');
    for (const b of $('choices').children) {
      b.title = colors[b.dataset.color];
      b.setAttribute('aria-label', b.title);
    }
    if (editing) {
      $('date').textContent = fullDate.format(editing.created);
      refreshSource(editing);
    }
    if ($('added').textContent) $('added').textContent = Jot.t('Kart eklendi');
  }
  $('toast').hidden = true;
});

for (const id of ['domains', 'transfer', 'guide', 'compare', 'sourceDialog'])
  $(id).onclick = (e) => {
    if (outside(e, $(id))) $(id).close();
  };
load().then(async () => {
  if (previous) {
    await document.fonts.ready;
    restoreScroll(previous.y);
  }
});
