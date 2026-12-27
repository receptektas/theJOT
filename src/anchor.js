/* A plain-text projection of one web document or one PDF text layer.
   One entry per node and one correction per collapsed run of whitespace. */
(() => {
  const blocks = 'p,li,div,td,th,h1,h2,h3,h4,h5,h6,section,article,blockquote,pre,figcaption';
  const normalize = (s) => s.replace(/\s+/gu, ' ');
  function index(root) {
    let br = false,
      block;
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode(n) {
        if (n.nodeType === 3) return n.length ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
        if (
          n.matches(
            'script,style,noscript,template,textarea,input,select,[hidden],[contenteditable="true"],[data-cizi-ui]',
          )
        )
          return NodeFilter.FILTER_REJECT;
        if (n.tagName === 'BR') br = true;
        return NodeFilter.FILTER_SKIP;
      },
    });
    const nodes = [],
      pieces = [],
      offsets = new Map();
    let size = 0;
    for (let n; (n = walk.nextNode()); ) {
      const next = n.parentElement.closest(blocks);
      if (size && (br || block !== next)) {
        pieces.push(' ');
        size++;
      }
      br = false;
      block = next;
      offsets.set(n, size);
      nodes.push(n);
      pieces.push(n.data);
      size += n.length;
    }
    const raw = pieces.join('');
    const shifts = [];
    let extra = 0;
    const text = raw.replace(/\s+/gu, (run, start) => {
      if (run.length > 1) {
        const pos = start - extra + 1;
        extra += run.length - 1;
        shifts.push({ pos, extra });
      }
      return ' ';
    });
    function lastBefore(list, fn) {
      let l = 0,
        r = list.length;
      while (l < r) {
        const m = (l + r) >>> 1;
        if (fn(list[m])) l = m + 1;
        else r = m;
      }
      return list[l - 1];
    }
    function point(pos) {
      const rawPos = pos + (lastBefore(shifts, (x) => x.pos <= pos)?.extra || 0);
      const node = lastBefore(nodes, (n) => offsets.get(n) <= rawPos);
      return [node, rawPos - offsets.get(node)];
    }
    function rangeAt(start, len) {
      const r = new Range();
      r.setStart(...point(start));
      const [end, off] = point(start + len - 1);
      r.setEnd(end, off + 1);
      return r;
    }
    function capture(selection, page) {
      // Clip element boundaries and selections that cross page boundaries.
      const first = offsets.has(selection.startContainer)
        ? selection.startContainer
        : nodes.find((n) => selection.intersectsNode(n));
      const last = offsets.has(selection.endContainer)
        ? selection.endContainer
        : nodes.findLast((n) => selection.intersectsNode(n));
      if (!first || !last) return;
      let a = offsets.get(first) + (first === selection.startContainer ? selection.startOffset : 0);
      let b =
        offsets.get(last) + (last === selection.endContainer ? selection.endOffset : last.length);
      while (a < b && /\s/u.test(raw[a])) a++;
      while (b > a && /\s/u.test(raw[b - 1])) b--;
      if (a >= b) return;
      const start = normalize(raw.slice(0, a)).length;
      const exact = normalize(raw.slice(a, b));
      const end = start + exact.length;
      const count = occurrences(text, exact).length;
      return {
        page,
        start,
        exact,
        count,
        before: text.slice(Math.max(0, start - 56), start),
        after: text.slice(end, end + 56),
      };
    }
    function restore(part) {
      const start = locate(text, part);
      return start == null ? null : rangeAt(start, part.exact.length);
    }
    return { capture, restore };
  }
  function occurrences(text, exact) {
    const locations = [];
    for (let i = text.indexOf(exact); i !== -1; i = text.indexOf(exact, i + 1)) locations.push(i);
    return locations;
  }
  function locate(text, { start, exact, before, after, count }) {
    // Prefer exact context, then the longest matching suffix/prefix. An
    // absolute offset alone is not proof when the document has changed.
    if (text.startsWith(before + exact + after, start - before.length) && start >= before.length)
      return start;
    const points = occurrences(text, exact);
    if (count === 1 && points.length === 1) return points[0];
    let score = -1,
      best,
      tie = false;
    for (const pos of points) {
      let l = 0,
        r = 0;
      while (l < before.length && before[before.length - 1 - l] === text[pos - 1 - l]) l++;
      while (r < after.length && after[r] === text[pos + exact.length + r]) r++;
      const strength = l + r + Math.min(l, r);
      if (strength > score) {
        best = pos;
        score = strength;
        tie = false;
      } else if (strength === score) tie = true;
    }
    if (!tie && score >= Math.min(10, before.length + after.length) && score > 0) return best;
    if (tie && count === points.length && points.includes(start) && score > 0) {
      // Repetitive passages can still be resolved at an unchanged position.
      if (
        text.slice(start - before.length, start) === before ||
        text.startsWith(after, start + exact.length)
      )
        return start;
    }
    return null;
  }
  // Use text offsets in CSS pixels. Chrome 159 can miss painted ranges in
  // highlightsFromPoint on Retina screens and at non-integral page zoom.
  // All indexed boundaries are text nodes. Keep the furthest end so a short
  // mark nested in a longer one never masks the rest of that longer mark.
  function rangeIndex(items, rangeOf = (r) => r) {
    const compare = (a, i, b, j) =>
      a === b ? i - j : a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    const ordered = [...items].sort((a, b) => {
      const r = rangeOf(a),
        s = rangeOf(b);
      return compare(r.startContainer, r.startOffset, s.startContainer, s.startOffset);
    });
    let last;
    const ends = ordered.map((entry) => {
      const r = rangeOf(entry);
      if (!last || compare(r.endContainer, r.endOffset, last.endContainer, last.endOffset) > 0)
        last = r;
      return last;
    });
    // Hover accepts either side of a caret boundary. Overlap uses half-open
    // intervals so a phrase immediately next to a saved mark is not suppressed.
    function firstEnd(node, offset, inclusive) {
      let lo = 0,
        hi = ends.length;
      while (lo < hi) {
        const i = (lo + hi) >>> 1,
          e = ends[i];
        const cmp = compare(e.endContainer, e.endOffset, node, offset);
        if (cmp < 0 || (!inclusive && cmp === 0)) lo = i + 1;
        else hi = i;
      }
      return lo;
    }
    function overlaps(start, left, end, right) {
      for (let i = firstEnd(start, left, false); i < ordered.length; i++) {
        const r = rangeOf(ordered[i]);
        if (compare(r.startContainer, r.startOffset, end, right) >= 0) break;
        if (!r.collapsed && compare(r.endContainer, r.endOffset, start, left) > 0) return true;
      }
      return false;
    }
    function point(x, y) {
      const caret = document.caretPositionFromPoint(x, y);
      if (!caret) return [];
      const { offsetNode: node, offset } = caret;
      const lo = firstEnd(node, offset, true);
      const result = [];
      for (let i = lo; i < ordered.length; i++) {
        const r = rangeOf(ordered[i]);
        if (compare(r.startContainer, r.startOffset, node, offset) > 0) break;
        if (compare(r.endContainer, r.endOffset, node, offset) >= 0) result.push(ordered[i]);
      }
      return result;
    }
    return { point, overlaps };
  }
  Cizi.anchor = { index, locate, rangeIndex };
})();
