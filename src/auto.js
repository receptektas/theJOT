// Isolated content script. The page receives no DOM nodes, dictionary or notes.
(() => {
  const block =
    'p,li,td,th,h1,h2,h3,h4,h5,h6,div,section,article,main,pre,blockquote,figcaption,header,footer,nav,aside,body,dt,dd';
  const skip =
    'script,style,noscript,template,textarea,input,select,option,[hidden],[inert],[aria-hidden="true"],[contenteditable]:not([contenteditable="false"]),[role="textbox"],[role="searchbox"],[role="combobox"],[data-cizi-ui]';
  const tokens = /[\p{L}\p{M}\p{N}_]+|\s+|[^\s]/gu;
  const fold = (s) =>
    /^\s/u.test(s)
      ? ' '
      : s.normalize('NFC').replace(/[İı]/g, 'i').toLowerCase().replaceAll('i\u0307', 'i');
  // A word trie prevents substring hits. Service order breaks identical-term ties.
  function dotPattern(s) {
    return (
      s
        .normalize('NFC')
        .match(/[iİıI]/g)
        ?.map((c) => (c === 'İ' ? 'i' : c)) || []
    );
  }
  function matchingCard(node, raw, a, b) {
    if (!node.spellings) return node.card;
    const dots = dotPattern(raw.slice(a, b));
    return node.spellings.find(([pattern]) =>
      pattern.every((c, i) => c === 'I' || dots[i] === 'I' || c === dots[i]),
    )?.[1];
  }
  function dictionary(cards) {
    const root = new Map();
    for (const [term, color, id] of cards) {
      let node = root;
      for (const match of term.trim().matchAll(tokens)) {
        const t = fold(match[0]);
        if (!node.has(t)) node.set(t, new Map());
        node = node.get(t);
      }
      // English I -> i, Turkish I -> ı. Never treat explicit lowercase
      // i and ı as interchangeable (e.g. kir vs kır).
      if (/[iİıI]/.test(term)) {
        (node.spellings ??= []).push([dotPattern(term), { color, id, term }]);
      } else node.card ??= { color, id, term };
    }
    return root;
  }
  function rangesFor(pieces, trie, savedIndex, allowed) {
    const raw = pieces.map((p) => (p.node ? p.node.data : p.sep)).join('');
    if (!raw.trim()) return [];
    const words = [],
      offsets = [];
    for (const m of raw.matchAll(tokens)) {
      words.push(fold(m[0]));
      offsets.push(m.index);
    }
    offsets.push(raw.length);
    const hits = [];
    for (let i = 0; i < words.length; i++) {
      let node = trie.get(words[i]);
      if (!node) continue;
      for (let j = i; node; j++) {
        const card = matchingCard(node, raw, offsets[i], offsets[j + 1]);
        if (card && (!allowed || allowed.has(card.id)))
          hits.push({ a: offsets[i], b: offsets[j + 1], card });
        node = node.get(words[j + 1]);
      }
    }
    // Longest phrase first, then the leftmost occurrence. Explicit marks always win.
    const used = new Uint8Array(raw.length),
      saved = [];
    function point(index) {
      let l = 0,
        r = pieces.length;
      while (l < r) {
        const m = (l + r) >>> 1;
        if (pieces[m].start <= index) l = m + 1;
        else r = m;
      }
      return pieces[l - 1];
    }
    for (const { a, b, card } of hits.sort((x, y) => y.b - y.a - (x.b - x.a) || x.a - y.a)) {
      if (used.subarray(a, b).includes(1)) continue;
      const start = point(a),
        end = point(b - 1);
      if (!start.node || !end.node) continue;
      const left = a - start.start,
        right = b - end.start;
      if (savedIndex?.overlaps(start.node, left, end.node, right)) continue;
      used.fill(1, a, b);
      saved.push([
        card.color,
        new StaticRange({
          startContainer: start.node,
          startOffset: left,
          endContainer: end.node,
          endOffset: right,
        }),
        card,
        raw.slice(a, b),
      ]);
    }
    return saved;
  }
  function auto(notify) {
    let hidden = true;
    let trie,
      manual = new Map(),
      savedIndex,
      suspended = false,
      revision = 0,
      timer,
      watching = false,
      period = 5,
      siteList = [],
      intervals = {},
      stale = false;
    // Small blocks are already bounded. Index dense paragraphs once per scan.
    const dense = new WeakMap(),
      rendered = new Map(),
      groups = {},
      deepChanges = new Set(),
      dirty = new Set();
    // Keep all matches indexed. On very long pages avoid invalidating thousands
    // of off-screen paint markers on each streamed character. This observes
    // only geometry of existing matches, never page content or new words.
    let windowed = false;
    const nearby = new IntersectionObserver(
      (entries) => {
        if (!windowed) return;
        for (const { target, isIntersecting } of entries) {
          const hits = rendered.get(target);
          if (!hits) continue;
          for (const [color, r] of hits) {
            if (isIntersecting) groups[color].add(r);
            else groups[color].delete(r);
          }
        }
        publish();
      },
      { rootMargin: '1200px 800px' },
    );
    const cssKey = (color) => 'cizi-auto-' + color;
    for (const color in Cizi.colors) {
      const h = (groups[color] = new Highlight());
      h.priority = -1;
    }
    function publish() {
      for (const [color, h] of Object.entries(groups)) {
        const k = cssKey(color);
        if (hidden || !h.size) CSS.highlights.delete(k);
        else if (CSS.highlights.get(k) !== h) CSS.highlights.set(k, h);
      }
    }
    function clear(root) {
      const prior = rendered.get(root);
      if (windowed && prior) nearby.unobserve(root);
      if (prior) for (const [color, r] of prior) groups[color].delete(r);
      rendered.delete(root);
    }
    function scan(root, deep = true, allowed) {
      if (!root.isConnected || root.closest(skip)) {
        clear(root);
        return;
      }
      // Inline nodes, soft line breaks and <br> stay in the same matching region.
      let pieces = [],
        size = 0;
      const children = [];
      const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
        acceptNode(n) {
          if (n.nodeType === 3) return n.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
          if (n.matches(skip)) {
            if (n.matches('input,select,textarea,[contenteditable],[role=textbox]'))
              pieces.push({ start: size++, sep: '\0' });
            return NodeFilter.FILTER_REJECT;
          }
          if (n.matches(block)) {
            if (deep) children.push(n);
            pieces.push({ start: size++, sep: '\0' });
            return NodeFilter.FILTER_REJECT;
          }
          return n.tagName === 'BR' ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        },
      });
      for (let n; (n = w.nextNode()); ) {
        if (n.nodeType === 3) {
          pieces.push({ node: n, start: size });
          size += n.length;
        } else pieces.push({ start: size++, sep: ' ' });
      }
      const found = size ? rangesFor(pieces, trie, savedIndex, allowed) : [];
      const prior = rendered.get(root);
      // Appending text after a match often leaves all its offsets untouched.
      if (
        allowed &&
        prior?.length === found.length &&
        found.every(([, r, card, raw], i) => {
          const [, old, previous, text] = prior[i];
          return (
            card === previous &&
            raw === text &&
            old.startContainer === r.startContainer &&
            old.startOffset === r.startOffset &&
            old.endContainer === r.endContainer &&
            old.endOffset === r.endOffset
          );
        })
      )
        return;
      // Preserve the intersection state when a paragraph is edited in place.
      const visible = prior && groups[prior[0][0]].has(prior[0][1]);
      if (!found.length) clear(root);
      else {
        if (prior) for (const [color, r] of prior) groups[color].delete(r);
        rendered.set(root, found);
        if (found.length > 8)
          dense.set(found, Cizi.anchor.rangeIndex(found, (entry) => entry[1]).point);
        if (!windowed && rendered.size > 240) {
          windowed = true;
          for (const h of Object.values(groups)) h.clear();
          for (const area of rendered.keys()) nearby.observe(area);
        } else if (windowed && !prior) nearby.observe(root);
        else if (!windowed || visible) for (const [color, r] of found) groups[color].add(r);
      }
      for (const child of children) scan(child);
    }
    function full() {
      if (!trie) return;
      nearby.disconnect();
      windowed = false;
      deepChanges.clear();
      dirty.clear();
      rendered.clear();
      for (const h of Object.values(groups)) h.clear();
      if (trie.size && document.body && !document.designMode.match(/^on$/i)) scan(document.body);
      publish();
      notify();
    }
    // StaticRange offsets do not move with reused text nodes. Repair existing
    // phrases before the next paint, even on sites without periodic discovery.
    function repair(root) {
      const hits = rendered.get(root);
      if (hits) scan(root, false, new Set(hits.map(([, , card]) => card.id)));
    }
    function enqueue(records) {
      if (!chrome.runtime?.id) return stop();
      const changed = new Set(),
        removed = new Set();
      function touch(area) {
        if (rendered.has(area)) changed.add(area);
        if (watching && area) dirty.add(area);
      }
      for (const m of records) {
        // Character data includes comment nodes, which have no closest().
        if (m.target.nodeType !== 1 && m.target.nodeType !== 3) continue;
        const el = m.target.nodeType === 3 ? m.target.parentElement : m.target;
        if (!el || el.closest('[data-cizi-ui]')) continue;
        if (m.type === 'attributes') {
          removed.add(el);
          const area = el.closest(block) || document.body;
          touch(area);
          // A leaf changing visibility cannot affect unrelated descendant blocks.
          if (watching && (area === el || el.querySelector(block))) deepChanges.add(area);
          continue;
        }
        if (m.type === 'childList')
          for (const n of m.removedNodes)
            if (n.nodeType === 1 && !n.matches('[data-cizi-ui]')) removed.add(n);
        if (el.closest(skip)) continue;
        if (m.type === 'childList') {
          const nodes = [...m.addedNodes, ...m.removedNodes].filter(
            (n) => !n.matches?.('[data-cizi-ui]'),
          );
          if (!nodes.length) continue;
          if (watching)
            for (const n of m.addedNodes) {
              if (n.nodeType !== 1 || n.matches(skip)) continue;
              for (const part of n.matches(block) ? [n] : n.querySelectorAll(block)) {
                dirty.add(part);
                deepChanges.add(part);
              }
            }
          // A block inserted between inline siblings can split a phrase.
          // Appending another paragraph to a feed still skips its parent.
          const boundary = (n) => !n || n.matches?.(block);
          if (nodes.every(boundary) && (boundary(m.previousSibling) || boundary(m.nextSibling)))
            continue;
        }
        touch(el.closest(block) || document.body);
      }
      const count = rendered.size;
      for (const node of removed) {
        if (!rendered.size) break;
        if (node.isConnected && !node.closest(skip)) continue;
        clear(node);
        for (const child of node.querySelectorAll(block)) clear(child);
      }
      for (const area of changed) repair(area);
      if (changed.size || count !== rendered.size) {
        publish();
        notify();
        if (!rendered.size && !watching) stop();
      }
    }
    function flush() {
      if (!chrome.runtime?.id) return stop();
      if (!trie?.size || document.hidden || !dirty.size) return;
      for (const el of dirty) {
        if (!el?.isConnected) continue;
        let parent = el.parentElement;
        while (parent && !deepChanges.has(parent)) parent = parent.parentElement;
        if (!parent) scan(el, deepChanges.has(el));
      }
      deepChanges.clear();
      dirty.clear();
      publish();
      notify();
    }
    const observer = new MutationObserver(enqueue);
    function stop() {
      clearInterval(timer);
      timer = null;
      observer.disconnect();
      deepChanges.clear();
      dirty.clear();
    }
    function clock() {
      if (hidden || suspended || document.hidden || !trie?.size || (!watching && !rendered.size)) {
        stop();
        return;
      }
      if (timer) return;
      observer.observe(document.documentElement, {
        childList: true,
        characterData: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['contenteditable', 'hidden', 'inert', 'aria-hidden', 'role'],
      });
      if (watching) timer = setInterval(flush, period * 1000);
    }
    function sites() {
      const list = siteList,
        domain = location.hostname.toLowerCase().replace(/\.$/, '');
      const value = intervals?.[domain];
      const next = Number.isInteger(value) && value >= 2 && value <= 3600 ? value : 5;
      if (next !== period) {
        period = next;
        // Keep pending mutations. Changing a period never starts a new scan.
        if (timer) {
          clearInterval(timer);
          timer = null;
          clock();
        }
      }
      const enabled = Array.isArray(list) && list.includes(domain);
      if (enabled === watching) return;
      watching = enabled;
      if (!watching) stop();
      if (watching && trie) {
        if (!document.hidden) full();
        else stale = true;
      }
      clock();
    }
    async function update() {
      const id = ++revision;
      if (hidden) return;
      if (document.hidden || suspended) {
        stale = true;
        return;
      }
      stale = false;
      try {
        const cards = await Cizi.request('terms');
        if (id !== revision) return;
        if (document.hidden || suspended) {
          stale = true;
          return;
        }
        trie = dictionary(cards);
        full();
        clock();
      } catch {
        if (id === revision) stale = true;
      }
    }
    chrome.storage.onChanged.addListener((c, area) => {
      if (area !== 'local') return;
      if (c.sites) siteList = c.sites.newValue || [];
      if (c.intervals) intervals = c.intervals.newValue || {};
      if (c.sites || c.intervals) sites();
      if (!hidden && c.cardsEpoch && !c.cardsEpoch.newValue?.startsWith?.('note:')) update();
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !hidden && !suspended) {
        // A dynamic page may have changed while the observer was disconnected.
        // Its dictionary is still valid unless we missed a card update.
        if (stale) update();
        else if (watching && !timer && trie?.size) full();
        else if (!watching && rendered.size) {
          for (const root of rendered.keys()) repair(root);
          publish();
          notify();
        }
      }
      clock();
    });
    addEventListener('pagehide', () => {
      suspended = true;
      revision++;
      stop();
    });
    addEventListener('pageshow', (e) => {
      suspended = false;
      if (e.persisted && !hidden) init();
    });
    function init() {
      chrome.storage.local.get(['sites', 'intervals']).then((o) => {
        siteList = o.sites || [];
        intervals = o.intervals || {};
        sites();
      });
      update();
    }
    // Frameworks can replace a whole paragraph beneath a stationary pointer.
    // Only try the card that was already visible, in the new block under it.
    function reconnect(target, id) {
      const area = target.closest(block);
      if (hidden || !trie?.size || !area || rendered.has(area)) return;
      scan(area, false, new Set([id]));
      const hits = rendered.get(area);
      if (!hits) return;
      if (windowed) for (const [color, r] of hits) groups[color].add(r);
      publish();
      clock();
      notify();
    }
    function hit(x, y, target, preview) {
      if (hidden) return;
      const blockHits = rendered.get(target.closest?.(block));
      if (!blockHits) return;
      const lookup = preview && dense.get(blockHits);
      const found = lookup ? lookup(x, y) : blockHits;
      let result;
      for (const [color, r, card, raw] of found) {
        if (
          !groups[color].has(r) ||
          !r.startContainer.isConnected ||
          !r.endContainer.isConnected ||
          r.startContainer.length < r.startOffset ||
          r.endContainer.length < r.endOffset
        )
          continue;
        const range = new Range();
        range.setStart(r.startContainer, r.startOffset);
        range.setEnd(r.endContainer, r.endOffset);
        const rect = [...range.getClientRects()].find(
          (b) => x >= b.left && x <= b.right && y >= b.top && y <= b.bottom,
        );
        if (!rect || range.toString().replace(/\s/gu, '') !== raw.replace(/\s/gu, '')) continue;
        if (result && result.id !== card.id) return;
        result = { ...card, rect, range };
      }
      return result;
    }
    function ids() {
      const ids = new Set();
      for (const [root, hits] of rendered)
        if (root.isConnected)
          for (const [, r, card] of hits)
            if (r.startContainer.isConnected && r.endContainer.isConnected) ids.add(card.id);
      return ids;
    }
    function setHidden(value) {
      if (hidden === value) return;
      hidden = value;
      if (!hidden) return init();
      // Do not retain matches, a dictionary or DOM observers on inactive pages.
      revision++;
      stop();
      stale = windowed = false;
      trie = null;
      nearby.disconnect();
      rendered.clear();
      for (const h of Object.values(groups)) h.clear();
      publish();
    }
    function setManual(ranges, lookup) {
      const previous = manual;
      manual = ranges;
      savedIndex = lookup;
      if (!trie?.size) return;
      const areas = new Set();
      for (const map of [previous, ranges])
        for (const r of map.keys()) {
          const el = r.startContainer.parentElement?.closest(block);
          if (el?.isConnected) areas.add(el);
          const end = r.endContainer.parentElement?.closest(block);
          if (end?.isConnected) areas.add(end);
          // A selection can cover whole paragraphs between its endpoints.
          if (
            !r.collapsed &&
            r.startContainer !== r.endContainer &&
            r.startContainer.isConnected &&
            r.endContainer.nodeType === Node.TEXT_NODE
          ) {
            const w = document.createTreeWalker(r.commonAncestorContainer, NodeFilter.SHOW_TEXT);
            w.currentNode = r.startContainer;
            for (let n; (n = w.nextNode()) && n !== r.endContainer; ) {
              const area = n.parentElement?.closest(block);
              if (area) areas.add(area);
            }
          }
        }
      if (areas.size) {
        for (const el of areas) scan(el, false);
        publish();
        clock();
      }
    }
    return { hit, ids, reconnect, setHidden, setManual, hasMatches: () => rendered.size > 0 };
  }
  Cizi.auto = auto;
})();
