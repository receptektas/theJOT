(() => {
  const { el, icon, colors, swatches, urlKey, anchor } = Cizi;
  const styles = `
*{box-sizing:border-box}
.box{direction:ltr;color:#171a38;font:14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;background:#fff;border:1px solid #20264622;border-radius:13px;box-shadow:0 6px 26px #1d214027,0 1px 4px #18192c14;user-select:none}
button{appearance:none;display:inline-flex;align-items:center;justify-content:center;border:0;background:transparent;font:inherit;font-weight:550;cursor:pointer;color:inherit;padding:0;border-radius:7px}
button:hover{background:#e9edf6}
button:focus-visible{outline:2px solid #405988;outline-offset:-2px}
.bar,.choices,.alert,.confirm{display:flex;align-items:center}
.bar{height:24px;max-width:calc(100vw - 8px);border-radius:8px;padding:0 2px;box-shadow:0 2px 9px #13182e28,0 1px 2px #13182e12}
textarea{appearance:none;resize:none;overflow:hidden;white-space:pre;display:block;user-select:text;min-width:0;width:100px;height:20px;padding:1px 5px;margin:0;border:0;outline:0;border-radius:5px;background:transparent;color:inherit;font:calc(15px - 1pt)/18px -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
textarea::placeholder{color:#626b81;font:inherit}
textarea:focus{background:#f2f4fa}
.choices{flex:none;padding-left:3px;margin-left:2px;position:relative}
.choices:before{content:"";position:absolute;left:0;width:1px;height:14px;background:#dfe2ec}
.tool,.swatch{position:relative;width:20px;height:22px;border-radius:5px;flex:none}
.tool{color:#39415b}
.tool svg{width:14px;height:14px;stroke-width:2}
.swatch:before{content:"";width:14px;height:14px;background:var(--color);border-radius:50%;box-shadow:inset 0 0 0 1px #0000000b}
.swatch:hover:before{transform:scale(1.12)}
.swatch svg{display:none;position:absolute;width:12px;height:12px;color:#101428;stroke-width:2.7}
.swatch[aria-pressed=true] svg{display:block}
[data-color=yellow]{--color:#ffd41a}
[data-color=red]{--color:#ff626a}
[data-color=green]{--color:#49d65f}
[data-color=blue]{--color:#19a5fa}
.trash:hover{background:#fff2f1;color:#bd3340}
.confirm{padding:1px 3px 1px 8px;gap:4px;font-size:12px;line-height:16px;border-radius:8px;max-width:calc(100vw - 8px)}
.confirm button{padding:2px 6px;flex:none;border-radius:5px}
.danger,.danger:hover{background:#bb3345;color:white}
.alert{padding:6px;gap:6px;max-width:min(250px,calc(100vw - 8px));font-size:13px;color:#a32133}
.box.dark{background:#3c3c3c;color:#f1f1f1;border-color:#646464;color-scheme:dark}
.dark button:hover{background:#505050}
.dark .tool{color:#f1f1f1}
.dark textarea{color:#fff}
.dark textarea:focus{background:#1e1e1e}
.dark textarea::placeholder{color:#bababa}
.dark .choices:before{background:#777}
.dark button:focus-visible{outline-color:#ffdf58}
.dark .trash:hover{color:#ffacb2;background:#471e2a}
.dark .danger{background:#b22940}
.dark.alert{color:#ffacb2}
.preview{display:-webkit-box;-webkit-box-orient:vertical;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere;unicode-bidi:plaintext;pointer-events:none;padding:4px 9px;border-radius:7px;font-size:14px;line-height:20px;box-shadow:0 2px 9px #141a3020,0 1px 2px #141a300c}
.preview.dark{background:#323234;color:#fafafa;border-color:#ffffff30;box-shadow:0 2px 10px #0003}
`;
  // Register before page capture shortcuts. Outside the palette, leave events untouched.
  let routeNote;
  let held;
  function capture(e) {
    if ((!routeNote && !held) || !e.isTrusted || !chrome.runtime?.id) return;
    if (held && held === e.key) {
      if (e.type === 'keyup' || e.repeat) {
        e.stopImmediatePropagation();
        e.preventDefault();
        if (e.type === 'keyup') held = null;
        return;
      }
      held = null;
    }
    routeNote?.(e);
  }
  for (const type of [
    'keydown',
    'keypress',
    'keyup',
    'beforeinput',
    'input',
    'compositionstart',
    'compositionupdate',
    'compositionend',
    'paste',
    'cut',
    'copy',
  ])
    window.addEventListener(type, capture, true);
  window.addEventListener('blur', () => {
    held = null;
  });

  function mount(pdf) {
    let phase,
      paused = false,
      settings,
      hidden = !pdf,
      menu,
      reportTimer,
      gesture = 0;
    let hover;
    const automatic = pdf ? null : Cizi.auto(report);
    function report() {
      if (!menu || reportTimer) return;
      reportTimer = setTimeout(() => {
        reportTimer = null;
        if (!menu) return;
        const ids = new Set();
        for (const [r, row] of ranges) if (!invalid(r)) ids.add(row.id);
        for (const id of automatic.ids()) ids.add(id);
        menu.postMessage({ host: location.hostname, phase, paused, ids: [...ids] });
      }, 25);
    }
    const request = (op, data) =>
      Cizi.request(op, pdf ? { ...data, generation: pdf.generation } : data);
    let dark = false;
    Cizi.watchTheme((value) => {
      dark = value;
      shadow?.firstElementChild?.classList.toggle('dark', dark);
    });
    Jot.onChange(() => {
      if (!host) return;
      host.lang = Jot.lang;
      shown?.labels?.();
    });
    const sourceKey = () => pdf?.source || urlKey(location.href);
    let source = sourceKey(),
      rows = [],
      last = 'yellow',
      revision = 0;
    let host, shadow, shown, draft, refreshTimer, renderTimer, editorTimer;
    let ranges = new Map(),
      lookup,
      observing = false;
    const root = pdf?.root || document.body;
    const scopes = () =>
      pdf
        ? [...root.querySelectorAll('.page .textLayer')].map((layer) => [
            +layer.closest('.page').dataset.pageNumber,
            layer,
          ])
        : [[0, document.body]];
    // Keep the text index for the capture and immediate repaint, then release it.
    let indexCache, cacheTimer;
    function indexed(layer) {
      if (pdf) return anchor.index(layer);
      if (!indexCache) indexCache = anchor.index(layer);
      clearTimeout(cacheTimer);
      cacheTimer = setTimeout(() => {
        indexCache = null;
      }, 260);
      return indexCache;
    }
    // A live Range can stay connected and nonempty after an edit inside it.
    // Snapshot DOM text rather than the normalized quote (e.g. across <br>).
    const originalText = new WeakMap();
    function invalid(r) {
      return (
        r.collapsed ||
        !r.startContainer.isConnected ||
        r.startContainer.nodeType !== Node.TEXT_NODE ||
        r.endContainer.nodeType !== Node.TEXT_NODE ||
        r.toString() !== originalText.get(r)
      );
    }
    let textChanged = false;
    const watch = new MutationObserver(() => {
      textChanged = true;
      indexCache = null;
      if (renderTimer) return;
      renderTimer = setTimeout(() => {
        renderTimer = null;
        // Ranges follow harmless insertions. Skip reindexing on unrelated DOM churn.
        if (ranges.size !== rows.length || [...ranges.keys()].some(invalid)) paint();
      }, 210);
    });
    // Focus and note-only updates need fresh records, not a new text index.
    // Reuse only complete web ranges on an unchanged document and anchors.
    function updateRows(next) {
      rows = next;
      if (!rows.length && !ranges.size && !observing) return;
      if (
        !pdf &&
        !textChanged &&
        ranges.size &&
        rows.length === ranges.size &&
        rows.every((row) => row.parts.length === 1)
      ) {
        const byId = new Map(rows.map((row) => [row.id, row]));
        const same = [...ranges.values()].every((old) => {
          const row = byId.get(old.id);
          return (
            row &&
            row.color === old.color &&
            JSON.stringify(row.parts) === JSON.stringify(old.parts)
          );
        });
        if (same) {
          for (const [r, old] of ranges) ranges.set(r, byId.get(old.id));
          return;
        }
      }
      paint();
    }
    function paint() {
      textChanged = false;
      if (hover?.range && pdf) cancelHover();
      clearTimeout(renderTimer);
      renderTimer = null;
      const groups = {};
      ranges = new Map();
      const byPage = new Map();
      for (const row of rows)
        if (!pdf || pdf.visible(row))
          for (const part of row.parts) {
            if (!byPage.has(part.page)) byPage.set(part.page, []);
            byPage.get(part.page).push({ row, part });
          }
      for (const [page, layer] of scopes()) {
        if (!byPage.has(page)) continue;
        const idx = indexed(layer);
        for (const { row, part } of byPage.get(page)) {
          const r = idx.restore(part);
          if (!r) continue;
          ranges.set(r, row);
          if (!pdf) originalText.set(r, r.toString());
          (groups[row.color] ??= new Highlight()).add(r);
        }
      }
      for (const key in colors) {
        if (!hidden && groups[key]) CSS.highlights.set('cizi-' + key, groups[key]);
        else CSS.highlights.delete('cizi-' + key);
      }
      lookup = ranges.size ? anchor.rangeIndex(ranges.keys()) : null;
      automatic?.setManual(ranges, lookup);
      checkPreview();
      report();
      if (!pdf && !!rows.length !== observing) {
        observing = !!rows.length;
        if (observing)
          watch.observe(document.body, { childList: true, subtree: true, characterData: true });
        else watch.disconnect();
      }
    }
    let loading = 0;
    async function refresh() {
      if (hidden || !chrome.runtime?.id) return;
      if (sourceKey() !== source) {
        dismiss();
        draft = null;
        indexCache = null;
        source = sourceKey();
        rows = [];
        paint();
      }
      const token = ++revision;
      loading++;
      try {
        const data = await request('list', { source });
        if (token !== revision) return;
        last = data.color;
        updateRows(data.rows);
        shown?.sync?.();
        report();
      } catch (error) {
        console.warn('theJOT!', error.message);
      } finally {
        loading--;
      }
    }
    function schedule() {
      // Visibility restoration requests fresh marks. Background tabs don't
      // have to read their page data once for each change elsewhere.
      if (hidden || document.hidden) return;
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(refresh, 60);
    }
    function apply(row, remove = false) {
      if (hidden || row.source !== source) return;
      revision++;
      const next = rows.filter((x) => x.id !== row.id);
      if (!remove) next.push(row);
      updateRows(next);
    }
    function createUI() {
      if (host?.isConnected) return;
      host = el('div');
      host.setAttribute('data-cizi-ui', '');
      host.popover = 'manual';
      host.lang = Jot.lang;
      host.style.cssText =
        'all:initial!important;position:fixed!important;inset:auto!important;display:block!important;z-index:2147483647!important;width:max-content!important;height:max-content!important;margin:0!important;padding:0!important;border:0!important;background:transparent!important;overflow:visible!important;color-scheme:light!important;';
      shadow = host.attachShadow({ mode: 'closed' });
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(styles);
      shadow.adoptedStyleSheets = [sheet];
      for (const type of ['click', 'pointerdown', 'pointerup', 'mousedown', 'mouseup']) {
        shadow.addEventListener(type, (e) => e.stopPropagation());
      }
      shadow.addEventListener('mousedown', (e) => {
        if (e.target.closest('button')) e.preventDefault();
      });
      document.documentElement.append(host);
    }
    // Prefer the final visual line even for a backwards drag.
    function position() {
      if (!shown) return;
      const { rect: r } = shown;
      const w = host.offsetWidth,
        h = host.offsetHeight;
      const top = (pdf?.root.getBoundingClientRect().top || 0) + 3;
      const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
      let x = (r.left + r.right - w) / 2,
        y = Math.ceil(r.bottom) + 2;
      if (y + h > innerHeight - 3) {
        y = Math.floor(r.top) - 3 - h;
        if (y < top) {
          // A tall selection can leave just the outside margin available.
          const free = (r.lines || [r])
            .flatMap((line) => [
              [line.right + 4, line.top],
              [line.left - 4 - w, line.top],
            ])
            .find(
              ([a, b]) =>
                a >= 3 &&
                a + w <= innerWidth - 3 &&
                b >= top &&
                b + h <= innerHeight - 3 &&
                !(r.lines || [r]).some(
                  (line) =>
                    line.top < b + h && line.bottom > b && line.left < a + w && line.right > a,
                ),
            );
          if (free) [x, y] = free;
        } else if (r.first) x = (r.first.left + r.first.right - w) / 2;
      }
      host.style.setProperty(
        'left',
        Math.round(clamp(x, 3, innerWidth - w - 3)) + 'px',
        'important',
      );
      host.style.setProperty(
        'top',
        Math.round(clamp(y, top, innerHeight - h - 3)) + 'px',
        'important',
      );
    }
    function display(mode, rect, content) {
      if (mode !== 'preview') cancelHover();
      createUI();
      host.style.setProperty('pointer-events', mode === 'preview' ? 'none' : 'auto', 'important');
      host.style.setProperty('display', 'block', 'important');
      shown = { mode, rect };
      content.classList.toggle('dark', dark);
      shadow.replaceChildren(content);
      if (!host.matches(':popover-open')) host.showPopover();
      if (mode === 'preview') placeNote(rect, content);
      else position();
      return shown;
    }
    function hide() {
      routeNote = null;
      if (shown?.range) CSS.highlights.delete('cizi-pending');
      if (host?.matches(':popover-open')) host.hidePopover();
      if (host) host.style.setProperty('display', 'none', 'important');
      shadow?.replaceChildren();
      shown = null;
    }
    function dismiss(keepDraft = false) {
      cancelHover();
      if (!shown) return;
      shown.finish?.(keepDraft);
      hide();
    }
    function button(label, symbol, action, cls = 'tool') {
      const b = el('button', cls);
      b.type = 'button';
      b.title = label;
      b.setAttribute('aria-label', label);
      b.append(symbol ? icon(symbol, 16) : label);
      b.onclick = action;
      return b;
    }
    function palette(r, text, rect, saved = null) {
      const selectedText = !saved && r ? r.toString() : null;
      const activeSource = sourceKey();
      const box = el('div', 'box bar');
      box.setAttribute('role', 'group');
      box.setAttribute(
        'aria-label',
        saved ? Jot.t('İşareti düzenle') : Jot.t('theJOT! ile işaretle'),
      );
      // One visible line. Preserve line breaks in existing library notes.
      const input = el('textarea');
      input.rows = 1;
      input.wrap = 'off';
      input.spellcheck = false;
      input.autocomplete = 'off';
      input.placeholder = Jot.t('Not ekle...');
      input.setAttribute('aria-label', Jot.t('Not'));
      input.title = Jot.t('Enter veya renk ile kaydet · Esc ile vazgeç');
      let original = saved?.note ?? '';
      let selected = saved?.color || last;
      const matches =
        draft &&
        draft.source === activeSource &&
        draft.text === text &&
        (saved
          ? draft.id === saved.id && draft.updated === saved.updated
          : draft.range &&
            !draft.id &&
            draft.range.startContainer === r.startContainer &&
            draft.range.startOffset === r.startOffset);
      input.value = matches ? draft.value : original;
      if (matches) draft = null;
      const choices = el('div', 'choices');
      swatches(choices, selected, (color) => commit(color));
      for (const b of choices.children) b.title = Jot.t('Kaydet · ') + colors[b.dataset.color];
      box.append(input, choices);
      if (saved)
        box.append(
          button(Jot.t('Kartı ve işaretlerini sil'), 'trash', confirmRemoval, 'tool trash'),
        );
      let busy = false;
      const state = display(saved ? 'saved' : 'palette', rect, box);
      function fit() {
        if (!saved || shown !== state) return;
        input.wrap = 'soft';
        input.style.cssText = 'white-space:pre-wrap;overflow-wrap:anywhere;height:20px';
        if (input.scrollHeight > 21) {
          input.style.width = 'min(245px,calc(100vw - 120px))';
          input.style.height = Math.min(146, input.scrollHeight) + 'px';
          input.style.overflowY = 'auto';
        }
        box.style.height = 'auto';
        position();
      }
      if (saved) {
        fit();
        input.oninput = fit;
        input.focus({ preventScroll: true });
        input.setSelectionRange(0, 0);
        input.scrollTop = 0;

        state.sync = async () => {
          const clean = () => shown === state && !busy && !state.cancel && original === input.value;
          if (!clean()) return;
          try {
            const next = saved.auto
              ? await request('match', { id: saved.id, term: saved.text })
              : rows.find((row) => row.id === saved.id);
            if (!clean()) return;
            if (!next) return dismiss();
            if (next.updated === saved.updated) return;
            saved = next;
            original = input.value = next.note;
            selected = next.color;
            for (const b of choices.children)
              b.setAttribute('aria-pressed', b.dataset.color === selected);
            fit();
          } catch {
            if (clean()) dismiss();
          }
        };
      }
      state.dirty = () => original !== input.value;
      state.labels = () => {
        box.setAttribute('aria-label', Jot.t(saved ? 'İşareti düzenle' : 'theJOT! ile işaretle'));
        input.placeholder = Jot.t('Not ekle...');
        input.setAttribute('aria-label', Jot.t('Not'));
        input.title = Jot.t('Enter veya renk ile kaydet · Esc ile vazgeç');
        for (const b of choices.children) {
          b.title = Jot.t('Kaydet · ') + colors[b.dataset.color];
          b.setAttribute('aria-label', colors[b.dataset.color]);
        }
        const trash = box.querySelector('.trash');
        if (trash) {
          trash.title = Jot.t('Kartı ve işaretlerini sil');
          trash.setAttribute('aria-label', trash.title);
        }
        if (state.cancel) restore();
      };
      state.finish = (keep) => {
        if (keep && !busy && input.value !== original)
          draft = {
            source: activeSource,
            text,
            id: saved?.id,
            updated: saved?.updated,
            range: r,
            value: input.value,
          };
      };
      // Editing a native control can collapse the document selection in Chrome.
      // Keep its cloned Range painted independently while the caret is in the bar.
      if (r) {
        input.onfocus = () => {
          state.editing = true;
          CSS.highlights.set('cizi-pending', new Highlight(r));
        };
        state.range = r;
      }
      routeNote = (e) => {
        if (!host.isConnected || !host.matches(':popover-open')) return;
        const inside = e.target === host;
        if (e.type !== 'keydown') {
          if (inside) e.stopImmediatePropagation();
          return;
        }
        const composing = e.isComposing || e.keyCode === 229;
        if (e.key === 'Escape' && !composing) {
          e.stopImmediatePropagation();
          e.preventDefault();
          held = e.key;
          if (state.cancel) return state.cancel();
          dismiss();
          if (state.editing && r && r.startContainer.isConnected && !r.collapsed) {
            const selection = getSelection();
            selection.removeAllRanges();
            selection.addRange(r);
          }
          return;
        }
        if (inside) e.stopImmediatePropagation();
        if (e.key === 'Tab') {
          // Let Chrome move focus, including between the palette's own buttons.
          setTimeout(() => {
            if (shown === state && document.activeElement !== host) dismiss(true);
          }, 0);
          return;
        }
        if (state.cancel || (inside && shadow.activeElement !== input)) return;
        if (!inside) {
          // Leave the native page selection intact for Cmd+C. On the first
          // editing key Chrome delivers its default action to the new focus.
          const command = (e.metaKey || e.ctrlKey) && !e.getModifierState('AltGraph');
          const typing = command
            ? /^[av]$/i.test(e.key)
            : e.key.length === 1 || ['Dead', 'Process', 'Backspace', 'Delete'].includes(e.key);
          if (!typing && e.key !== 'Enter') return;
          e.stopImmediatePropagation();
          input.focus({ preventScroll: true });
          if (shadow.activeElement !== input) return e.preventDefault();
        }
        if (e.key === 'Enter' && !composing) {
          e.preventDefault();
          held = e.key;
          if (!e.repeat) void commit(selected);
        }
      };
      function restore() {
        state.cancel = null;
        shadow.replaceChildren(box);
        box.classList.toggle('dark', dark);
        position();
        input.focus({ preventScroll: true });
      }
      function prompt(panel, focus) {
        state.cancel = restore;
        panel.classList.toggle('dark', dark);
        shadow.replaceChildren(panel);
        position();
        focus.focus({ preventScroll: true });
      }
      function confirmRemoval() {
        if (busy) return;
        const panel = el('div', 'box confirm');
        panel.setAttribute('role', 'alertdialog');
        panel.setAttribute('aria-label', Jot.t('Kartı ve işaretlerini sil'));
        const cancel = button(Jot.t('Vazgeç'), null, restore, 'link');
        panel.append(
          el('span', '', Jot.t('Kart, not ve işaretleri silinsin mi?')),
          cancel,
          button(Jot.t('Sil'), null, () => commit(selected, true), 'danger'),
        );
        prompt(panel, cancel);
      }
      async function commit(color, remove = false) {
        if (busy || shown !== state) return;
        busy = true;
        input.readOnly = true;
        try {
          const note = input.value === original ? original : input.value.trim();
          if (!remove && note.length > 32000)
            throw Error(Jot.t('Not en fazla 32.000 karakter olabilir.'));
          let row = saved;
          if (!row) {
            if (text.length > 16000)
              throw Error(Jot.t('Daha kısa bir metin seçin (en fazla 16.000 karakter).'));
            if (
              sourceKey() !== activeSource ||
              r.collapsed ||
              !r.startContainer.isConnected ||
              r.toString() !== selectedText
            )
              throw Error(Jot.t('Seçim değişti. Notunuzu kopyalayıp metni yeniden seçin.'));
            const parts = [];
            for (const [page, layer] of scopes()) {
              if (!r.intersectsNode(layer)) continue;
              const part = indexed(layer).capture(r, page);
              if (part) parts.push(part);
            }
            if (!parts.length) throw Error(Jot.t('Bu seçim kaydedilemiyor.'));
            const record = {
              text,
              color,
              note,
              parts,
              title: (pdf?.title || document.title || location.hostname).slice(0, 500),
              url: pdf ? pdf.url : activeSource,
            };
            row = rows.find((other) => Cizi.samePlace(other, record));
            if (!row) {
              row = await request('add', { source: activeSource, legacy: pdf?.legacy, record });
              if (!observing) indexCache = null;
            } else {
              row = await request('edit', {
                source: activeSource,
                id: row.id,
                updated: row.updated,
                color,
                note: note || row.note,
              });
            }
          } else {
            const key = {
              id: row.id,
              updated: row.updated,
              source: row.source,
              auto: row.auto,
              term: row.auto ? row.text : undefined,
            };
            if (remove) await request('remove', key);
            else row = await request('edit', { ...key, color, note });
          }
          // For automatic matches the worker reports the actual source's
          // default color. Editing a manual library card does not set one.
          if (!remove && !row.auto) last = row.color;
          apply(row, remove);
          if (shown === state) {
            if (r) getSelection().removeAllRanges();
            hide();
          }
        } catch (error) {
          if (shown !== state) return;
          const panel = el('div', 'box alert', error.message);
          panel.setAttribute('role', 'alert');
          const back = button(Jot.t('Nota dön'), 'left', restore);
          panel.append(back);
          prompt(panel, back);
        } finally {
          busy = false;
          input.readOnly = false;
        }
      }
    }
    const contains = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    function hit(x, y, target, preview = false) {
      if (hidden || (pdf && !pdf.canMark())) return;
      let match;
      if (ranges.size) {
        const saved = preview
          ? lookup.point(x, y)
          : CSS.highlights
              .highlightsFromPoint?.(x, y)
              .flatMap((h) => h.ranges)
              .filter((r) => ranges.has(r));
        for (const r of preview || saved?.length ? saved : ranges.keys()) {
          if (!pdf && invalid(r)) continue;
          const row = ranges.get(r);
          if (match && match.row.text.length <= row.text.length) continue;
          const rect = [...r.getClientRects()].find((b) => contains(b, x, y));
          if (rect) match = { row, rect, range: r };
        }
      }
      return match || automatic?.hit(x, y, target, preview);
    }
    function placeNote(item, box) {
      const v = visualViewport;
      const left = Math.ceil(v.offsetLeft) + 7,
        right = Math.floor(v.offsetLeft + v.width) - 7,
        top = Math.ceil(Math.max(v.offsetTop, pdf?.root.getBoundingClientRect().top || 0)) + 7,
        bottom = Math.floor(v.offsetTop + v.height) - 7;
      const gap = 5;
      let start = item.rect.top,
        end = item.rect.bottom;
      for (const line of item.lines) {
        start = Math.min(start, line.top);
        end = Math.max(end, line.bottom);
      }
      let above = Math.floor(start) - gap - top,
        below = bottom - Math.ceil(end) - gap;
      // An exceptionally tall selection may run past both viewport edges.
      if (Math.max(above, below) < 30) {
        above = Math.floor(item.rect.top) - gap - top;
        below = bottom - Math.ceil(item.rect.bottom) - gap;
      }
      const room = Math.max(above, below);
      if (room < 30 || right - left < 42) return cancelHover();
      box.style.maxWidth = Math.min(304, right - left) + 'px';
      // Keep the preview compact even on a short window. The editor has the full note.
      const lines = Math.max(1, Math.floor((v.height * 0.27 - 10) / 20));
      box.style.webkitLineClamp = Math.min(6, lines, Math.floor((room - 10) / 20));
      const w = host.offsetWidth,
        h = host.offsetHeight;
      const x = Math.round((item.rect.left + item.rect.right - w) / 2);
      // Prefer already-read space unless the word is near the top.
      const up = above >= h && (above >= v.height * 0.22 || below < h);
      const y = up ? top + above - h : bottom - below;
      host.style.setProperty('left', Math.max(left, Math.min(x, right - w)) + 'px', 'important');
      host.style.setProperty('top', y + 'px', 'important');
    }
    // A streaming page may repaint other paragraphs or replace this one
    // entirely. Keep the same popover only while the pointer still hits its card.
    function checkPreview() {
      const item = hover;
      if (!item?.range || item.frame || pdf) return;
      item.frame = requestAnimationFrame(() => {
        if (item !== hover) return;
        // A replaced source selection needs fresh endpoints before hit testing.
        if (!item.automatic && textChanged && invalid(item.range)) paint();
        item.frame = null;
        const target = document.elementFromPoint(item.x, item.y);
        if (!target || editable(target) || !host?.isConnected) return cancelHover();
        if (item.automatic && (item.range.collapsed || !item.range.startContainer.isConnected))
          automatic.reconnect(target, item.id);
        const match = hit(item.x, item.y, target, true);
        if (!match || (match.row?.id ?? match.id) !== item.id) return cancelHover();
        item.automatic = !match.row;
        const old = item.rect;
        if (!track(item, match.range)) return cancelHover();
        if (
          old.x !== item.rect.x ||
          old.y !== item.rect.y ||
          old.width !== item.rect.width ||
          old.height !== item.rect.height
        )
          placeNote(item, shadow.firstElementChild);
      });
    }
    function track(item, range) {
      item.range = range;
      item.lines = [...range.getClientRects()].filter((r) => r.width && r.height);
      item.rect = item.lines.find((r) => contains(r, item.x, item.y));
      return item.rect;
    }
    const guard = new MutationObserver(() => {
      if (!pdf) return checkPreview();
      const r = hover?.range;
      if (r && (r.collapsed || !r.startContainer.isConnected)) cancelHover();
    });
    function cancelHover() {
      if (!hover) return;
      clearTimeout(hover.timer);
      if (hover.frame) cancelAnimationFrame(hover.frame);
      hover = null;
      if (shown?.mode === 'preview') {
        guard.disconnect();
        hide();
      }
    }
    async function previewNote(item) {
      const { x, y } = item;
      if (hover !== item || shown || document.hidden || !chrome.runtime?.id) return;
      const target = document.elementFromPoint(x, y);
      if (!target || editable(target) || (pdf && !root.contains(target))) return cancelHover();
      const match = hit(x, y, target, true);
      if (!match) return cancelHover();
      let row = match.row;
      if (!row) {
        try {
          row = await request('match', { id: match.id, term: match.term });
        } catch {
          if (hover === item) cancelHover();
          return;
        }
      }
      // The pointer may have left, a mode changed or the editor opened while reading.
      if (item !== hover || shown) return;
      if (!row.note?.trim() || match.range.collapsed || !match.range.startContainer.isConnected)
        return cancelHover();
      item.id = row.id;
      item.automatic = !match.row;
      if (!track(item, match.range)) return cancelHover();
      guard.observe(root, { childList: true, subtree: true, characterData: true });
      display('preview', item, el('div', 'box preview', row.note));
    }
    function move(e) {
      if (
        hidden ||
        !e.isTrusted ||
        e.pointerType === 'touch' ||
        e.buttons ||
        (shown && shown.mode !== 'preview') ||
        (!ranges.size && !automatic?.hasMatches())
      )
        return;
      const x = e.clientX,
        y = e.clientY;
      if (
        hover &&
        (hover.lines
          ? contains(hover.rect, x, y) || hover.lines.some((r) => contains(r, x, y))
          : Math.abs(x - hover.x) <= 3 && Math.abs(y - hover.y) <= 3)
      ) {
        if (hover.lines) {
          hover.x = x;
          hover.y = y;
        }
        return;
      }
      cancelHover();
      const item = (hover = { x, y });
      item.timer = setTimeout(() => previewNote(item), 150);
    }
    addEventListener('pointermove', move, { capture: true, passive: true });
    addEventListener(
      'pointerout',
      (e) => {
        if (!e.relatedTarget) cancelHover();
      },
      true,
    );
    addEventListener('pointercancel', cancelHover, true);
    addEventListener('blur', cancelHover);
    visualViewport?.addEventListener('resize', cancelHover);
    visualViewport?.addEventListener('scroll', cancelHover);
    addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape') cancelHover();
      },
      true,
    );
    const internal = (e) => host && e.composedPath().includes(host);
    const editable = (target) =>
      target?.isContentEditable || target?.closest?.('input,textarea,select,[role="textbox"]');
    let started = null;
    addEventListener(
      'pointerdown',
      (e) => {
        if (hidden) return;
        cancelHover();
        clearTimeout(editorTimer);
        if (internal(e) || !e.isTrusted || (pdf && e.target.closest?.('#home,#library'))) return;
        gesture++;
        if (shown) dismiss(true);
        started =
          e.button === 0 &&
          !editable(e.target) &&
          (!pdf ||
            (pdf.canMark() &&
              root.contains(e.target) &&
              !e.target.closest('.annotationLayer,.annotationEditorLayer')))
            ? [e.clientX, e.clientY]
            : null;
      },
      true,
    );
    addEventListener(
      'mouseup',
      (e) => {
        if (
          hidden ||
          !e.isTrusted ||
          internal(e) ||
          !started ||
          e.button !== 0 ||
          editable(e.target) ||
          !chrome.runtime?.id
        )
          return;
        const from = started;
        started = null;
        const selection = getSelection();
        if (selection.isCollapsed || !selection.rangeCount) {
          if (
            Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 5 ||
            e.detail > 1 ||
            e.ctrlKey ||
            e.metaKey ||
            e.shiftKey ||
            e.altKey
          )
            return;
          if (hidden || e.target.closest?.('a[href],button,[role=button],[role=link]')) return;
          const match = hit(e.clientX, e.clientY, e.target);
          if (match) {
            const ticket = gesture;
            const valid = () =>
              ticket === gesture && !hidden && !started && getSelection().isCollapsed;
            // Wait out the second click so a double click still selects text.
            editorTimer = setTimeout(async () => {
              if (!valid()) return;
              try {
                const row = match.row
                  ? rows.find((r) => r.id === match.row.id)
                  : await request('match', { id: match.id, term: match.term });
                if (row && valid()) {
                  palette(null, row.text, match.rect, row);
                  if (shown) shown.automatic = !match.row;
                }
              } catch {
                if (valid()) schedule();
              }
            }, 170);
          }
          return;
        }
        const r = selection.getRangeAt(0).cloneRange();
        if (!root.contains(r.commonAncestorContainer)) return;
        const text = selection.toString().replace(/\s+/gu, ' ').trim();
        if (!text) return;
        const rects = [...r.getClientRects()].filter(
          (a) => a.width && a.height && a.bottom > 0 && a.top < innerHeight,
        );
        if (!rects.length) return;
        const first = rects[0],
          end = rects.at(-1);
        const leading = (node, h) => {
          const element = node.nodeType === 3 ? node.parentElement : node;
          const line = parseFloat(getComputedStyle(element).lineHeight) || h;
          return pdf ? 0 : Math.min(10, Math.max(0, (line - h) / 2));
        };
        const rect = {
          left: end.left,
          right: end.right,
          top: first.top - leading(r.startContainer, first.height),
          bottom: end.bottom + leading(r.endContainer, end.height),
          first,
          lines: rects,
        };
        let saved;
        for (const [range, row] of ranges) {
          if (
            range.startContainer === r.startContainer &&
            range.startOffset === r.startOffset &&
            row.text === text
          ) {
            saved = row;
            break;
          }
        }
        palette(r, text, rect, saved);
      },
      true,
    );
    document.addEventListener('selectionchange', () => {
      if (
        shown?.mode === 'palette' &&
        !shown.editing &&
        getSelection().isCollapsed &&
        document.activeElement !== host
      )
        dismiss(true);
    });
    addEventListener(
      'scroll',
      (e) => {
        if (hidden) return;
        if (!pdf && shown?.mode === 'preview') return checkPreview();
        cancelHover();
        clearTimeout(editorTimer);
        if (!internal(e)) {
          gesture++;
          if (
            shown &&
            !(shown.mode === 'saved' && document.activeElement === host && shown.dirty?.())
          )
            dismiss(true);
        }
      },
      true,
    );
    addEventListener('resize', () => dismiss(true));
    addEventListener('pagehide', () => dismiss(true));
    addEventListener('pageshow', (e) => {
      if (e.persisted) schedule();
    });
    addEventListener('focus', schedule);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) schedule();
      else cancelHover();
    });
    if (!pdf) {
      let pageKey = source;
      function syncMode() {
        if (!settings) return;
        const key = sourceKey();
        const moved = pageKey !== key;
        if (moved) {
          if (shown) dismiss();
          draft = null;
          paused = false;
          pageKey = key;
        }
        const global = Cizi.webMode(settings);
        const next = Cizi.excluded(settings.exclusions, location.href)
          ? 'excluded'
          : global === 'disabled'
            ? 'disabled'
            : paused
              ? 'paused'
              : global;
        if (next === phase && !moved) return;
        cancelHover();
        const wasHidden = hidden;
        phase = next;
        hidden = next !== 'enabled' && next !== 'source';
        gesture++;
        started = null;
        clearTimeout(editorTimer);
        automatic.setHidden(next !== 'enabled');
        if (hidden) {
          revision++;
          clearTimeout(refreshTimer);
          clearTimeout(cacheTimer);
          dismiss(true);
          indexCache = null;
          rows = [];
          if (ranges.size || observing) paint();
        } else {
          if (next === 'source' && shown?.automatic) dismiss(true);
          if (moved || wasHidden) refresh();
        }
        report();
      }
      const keys = ['webMode', 'hideWeb', 'exclusions'];
      let changes = 0;
      async function readSettings() {
        const seq = ++changes;
        const saved = await chrome.storage.local.get(keys);
        if (seq !== changes) return;
        settings = saved;
        syncMode();
      }
      chrome.runtime.onConnect.addListener((port) => {
        if (port.name !== 'page' || port.sender.url !== chrome.runtime.getURL('menu.html')) return;
        menu = port;
        port.onMessage.addListener((msg) => {
          if (typeof msg.paused !== 'boolean' || !settings) return;
          paused = msg.paused;
          syncMode();
          report();
        });
        port.onDisconnect.addListener(() => {
          if (menu === port) menu = null;
        });
        report();
      });
      chrome.storage.onChanged.addListener((c, area) => {
        if (area !== 'local') return;
        if (keys.some((k) => c[k])) {
          if (!settings) return readSettings();
          changes++;
          for (const k of keys) if (c[k]) settings[k] = c[k].newValue;
          syncMode();
        }
        if (c.cardsEpoch && !hidden) {
          cancelHover();
          const epoch = c.cardsEpoch.newValue;
          if (typeof epoch === 'string' && epoch.startsWith('note:')) {
            const [, id, color] = epoch.split(':');
            if (color) last = color;
            // Automatic matches resolve the current note by ID on demand.
            if (!loading && !rows.some((r) => r.id === id)) {
              if (shown?.automatic) shown.sync?.();
              return;
            }
          }
          schedule();
        }
      });
      navigation?.addEventListener('currententrychange', syncMode);
      addEventListener('pageshow', (e) => {
        if (e.persisted) {
          paused = false;
          readSettings();
        }
      });
      readSettings();
    }
    if (pdf)
      chrome.runtime.onMessage.addListener((m) => {
        if (m.op === 'changed' && (!m.source || m.source === source)) {
          cancelHover();
          schedule();
        }
      });
    if (pdf) refresh();
    return { paint, dismiss, hasDraft: () => !!draft || !!shown?.dirty?.() };
  }
  Cizi.mount = mount;
  function mountPage() {
    if (
      document.body &&
      document.contentType !== 'application/pdf' &&
      !document.querySelector('body > embed[type="application/pdf"]:only-child')
    )
      mount();
  }
  if (/^https?:$/.test(location.protocol)) {
    if (document.readyState === 'loading')
      document.addEventListener('DOMContentLoaded', mountPage, { once: true });
    else mountPage();
  }
})();
