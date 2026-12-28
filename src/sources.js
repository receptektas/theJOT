// A site, a branch of its URL tree, a single page, a PDF or manual cards.
// Build only when the source view is used. All labels come from the local snapshot.
function createSourcePicker({ $, fold, collator, eligible, apply }) {
  const { el, icon } = Cizi;
  const dialog = $('sourceDialog');
  const limits = new Map();
  let snapshot,
    nodes,
    selected = new Set(),
    draft,
    expanded,
    sections;
  // Make encoded words searchable while keeping URL delimiters and the
  // original source identity intact, even for malformed percent escapes.
  function readable(path) {
    try {
      return decodeURI(path);
    } catch {
      return path;
    }
  }
  function catalog(rows) {
    if (rows === snapshot) return;
    snapshot = rows;
    nodes = new Map();
    const roots = [];
    function add(key, kind, name, parent, detail = '') {
      if (!nodes.has(key)) {
        const node = { key, kind, name, detail, parent, children: [], count: 0 };
        nodes.set(key, node);
        (parent ? parent.children : roots).push(node);
      }
      return nodes.get(key);
    }
    for (const row of rows) {
      const key = row.source;
      let leaf = nodes.get(key);
      if (!leaf) {
        if (key === 'manual') leaf = add(key, 'note', Jot.t('Manuel'));
        else if (key.startsWith('pdf:')) leaf = add(key, 'file', row.title || 'PDF');
        else {
          const url = new URL(key);
          const base = url.origin;
          const name = base.replace(/^https:\/\//, '');
          let parent = add('tree:' + base, 'globe', name);
          // Use the same path boundaries as site settings. Keep query-specific
          // pages distinct underneath the normalized branch.
          let branch = '';
          const path = Cizi.pagePath(url).slice(base.replace(/\.$/, '').length);
          for (const segment of path.match(/[/#][^/#]*/g) || []) {
            branch += segment;
            parent = add('tree:' + base + branch, 'folder', name + readable(branch), parent);
          }
          const link = name + readable(key.slice(base.length));
          leaf = add(key, 'pages', link, parent, row.title);
        }
      }
      for (let n = leaf; n; n = n.parent) n.count++;
    }
    const byName = (a, b) => collator.compare(a.name, b.name) || a.key.localeCompare(b.key);
    roots.sort(byName);
    const pdfNames = new Map();
    for (const root of roots) {
      if (root.kind !== 'file') continue;
      const n = (pdfNames.get(root.name) || 0) + 1;
      pdfNames.set(root.name, n);
      if (n > 1) root.name += ' (' + n + ')';
    }
    for (const n of nodes.values()) {
      n.children.sort(byName);
      n.search = fold(n.name + '\n' + (n.kind === 'file' ? '' : n.key) + '\n' + n.detail);
    }
    sections = [
      ['Web siteleri', roots.filter((n) => n.kind === 'globe')],
      ['PDF belgeleri', roots.filter((n) => n.kind === 'file')],
      ['Kendi kartlarım', roots.filter((n) => n.kind === 'note')],
    ];
  }
  // Counts in the picker include the current search, colors and duplicate mode.
  // Checkbox state still represents the whole branch, including filtered pages.
  function countResults() {
    for (const n of nodes.values()) n.available = 0;
    const accepts = eligible();
    for (const row of snapshot)
      if (accepts(row)) for (let n = nodes.get(row.source); n; n = n.parent) n.available++;
  }
  function group(row) {
    let n = nodes.get(row.source);
    while (n.parent && !selected.has(n.key)) n = n.parent;
    return n;
  }
  function includes(row) {
    return !selected.size || selected.has(group(row).key);
  }
  function updateButton() {
    const names = [...selected]
      .slice(0, 4)
      .map((k) => nodes?.get(k)?.name)
      .filter(Boolean);
    if (selected.size > 4) names.push('+' + Jot.number(selected.size - 4));
    const button = $('sourceFilter');
    button.classList.toggle('active', !!selected.size);
    button.title = names.length ? names.join(' · ') : Jot.t('Kaynakları filtrele');
    button.setAttribute('aria-label', [Jot.t('Kaynaklar'), ...names].join(', '));
    $('sourceCount').hidden = !selected.size;
    $('sourceCount').textContent = Jot.number(selected.size);
  }
  function change(node, on) {
    // Unchecking one page inside a selected site leaves its siblings selected.
    for (let n = node.parent; n; n = n.parent) {
      if (!draft.has(n.key)) continue;
      draft.delete(n.key);
      for (let step = node; step !== n; step = step.parent)
        for (const peer of step.parent.children) if (peer !== step) draft.add(peer.key);
      break;
    }
    const remove = [node];
    for (const item of remove) {
      draft.delete(item.key);
      for (const child of item.children) remove.push(child);
    }
    if (on) draft.add(node.key);
    sync();
  }
  // Selection is a set of non-overlapping scopes. A parent box reports mixed
  // even when some of its matching pages are hidden by the search.
  function sync() {
    const partial = new Map();
    let count = 0;
    for (const key of draft) {
      const n = nodes.get(key);
      if (!n) continue;
      count += n.available;
      for (let p = n.parent; p; p = p.parent) partial.set(p, (partial.get(p) || 0) + n.count);
    }
    for (const input of $('sourceOptions').querySelectorAll('input')) {
      const n = nodes.get(input.value);
      let p = n;
      while (p && !draft.has(p.key)) p = p.parent;
      input.checked = !!p || partial.get(n) === n.count;
      input.indeterminate = !input.checked && partial.has(n);
    }
    $('clearSources').disabled = !draft.size;
    $('applySources').textContent = draft.size
      ? Jot.t('{0} kart göster', count)
      : Jot.t('Tüm kaynaklar');
  }
  function render() {
    const query = fold($('sourceQuery').value.trim());
    const matches = new Set();
    if (query) {
      for (const node of nodes.values()) {
        if (!node.search.includes(query)) continue;
        for (let p = node; p && !matches.has(p); p = p.parent) matches.add(p);
      }
    }
    const fragment = document.createDocumentFragment();
    let rendered = 0;
    // Only create the first page of a long branch. Search and selection always
    // work on the complete catalog, including links not yet in the document.
    function entries(items, depth, key) {
      const limit = limits.get(key) || 80;
      for (const child of items.slice(0, limit)) entry(child, depth);
      if (items.length <= limit) return;
      const more = el('button', 'button', Jot.t('Daha fazla göster'));
      const next = rendered;
      more.onclick = () => {
        const y = $('sourceOptions').scrollTop;
        limits.set(key, limit + 80);
        render();
        $('sourceOptions').scrollTop = y;
        $('sourceOptions').querySelectorAll('input')[next]?.focus({ preventScroll: true });
      };
      fragment.append(more);
    }
    function entry(n, depth) {
      // Skip folders with no choice without changing the underlying tree.
      while (n.kind === 'folder' && n.children.length === 1 && !selected.has(n.key))
        n = n.children[0];
      rendered++;
      const row = el('div', 'sourceRow');
      row.style.setProperty('--level', Math.min(depth, 4));
      const label = el('label');
      const input = el('input');
      input.type = 'checkbox';
      input.value = n.key;
      input.onchange = () => change(n, input.checked);
      const content = el('span', 'sourceName');
      const branch = n.children.length > 0;
      let root = n;
      while (root.parent) root = root.parent;
      const caption = n.parent ? n.name.slice(root.name.length) : n.name;
      content.append(el('b', '', n.detail || caption));
      if (n.detail) content.append(el('small', '', caption));
      const title = n.key.replace(/^tree:/, '');
      label.title = n.kind === 'file' || n.kind === 'note' ? n.name : title;
      input.setAttribute(
        'aria-label',
        n.name + (branch ? ' · ' + Jot.t('Alt sayfalar dahil') : ''),
      );
      label.append(
        input,
        icon(n.kind, 16),
        content,
        el('small', 'sourceTotal', Jot.number(n.available)),
      );
      row.append(label);
      fragment.append(row);
      if (!branch) return;
      const open = query ? !expanded.has(n.key) : expanded.has(n.key);
      const toggle = el('button', 'plain');
      toggle.setAttribute('aria-expanded', open);
      toggle.setAttribute('aria-label', n.name);
      toggle.append(icon('right', 16));
      toggle.onclick = () => {
        if (expanded.has(n.key)) expanded.delete(n.key);
        else expanded.add(n.key);
        const y = $('sourceOptions').scrollTop;
        render();
        $('sourceOptions').scrollTop = y;
        for (const box of $('sourceOptions').querySelectorAll('input'))
          if (box.value === n.key)
            box.closest('.sourceRow').querySelector('button').focus({ preventScroll: true });
      };
      row.append(toggle);
      if (open)
        entries(query ? n.children.filter((c) => matches.has(c)) : n.children, depth + 1, n.key);
    }
    for (const [heading, group] of sections) {
      const rows = query ? group.filter((n) => matches.has(n)) : group;
      if (!rows.length) continue;
      fragment.append(el('h3', '', Jot.t(heading)));
      entries(rows, 0, heading);
    }
    if (!fragment.childElementCount) fragment.append(el('p', '', Jot.t('Kaynak bulunamadı')));
    $('sourceOptions').replaceChildren(fragment);
    sync();
  }
  $('sourceQuery').oninput = () => {
    limits.clear();
    expanded.clear();
    render();
    $('sourceOptions').scrollTop = 0;
  };
  $('clearSources').onclick = () => {
    draft.clear();
    sync();
  };
  $('applySources').onclick = () => {
    selected = draft;
    dialog.close();
    apply();
  };
  dialog.onclose = () => {
    if (!dialog.open) $('sourceOptions').replaceChildren();
  };
  return {
    get keys() {
      return [...selected];
    },
    set keys(keys) {
      selected = new Set(keys);
    },
    get active() {
      return !!selected.size;
    },
    includes,
    group,
    prepare(rows, grouped) {
      const changed = snapshot !== rows;
      if (grouped || selected.size || dialog.open) catalog(rows);
      if (changed && dialog.open) {
        countResults();
        render();
      }
      updateButton();
    },
    refresh() {
      snapshot = nodes = sections = null;
    },
    open(rows) {
      catalog(rows);
      draft = new Set([...selected].filter((key) => nodes.has(key)));
      countResults();
      limits.clear();
      expanded = new Set();
      for (const key of draft)
        for (let p = nodes.get(key).parent; p; p = p.parent) expanded.add(p.key);
      $('sourceQuery').value = '';
      render();
      dialog.showModal();
      $('sourceOptions').scrollTop = 0;
    },
  };
}
