import { ScrollMode, SpreadMode } from './vendor/web/pdf_viewer.mjs';
const $ = (id) => document.getElementById(id);
const pressed = (el, flag) => el.setAttribute('aria-pressed', flag);
export function navigation({
  viewer,
  doc,
  bus,
  pane,
  links,
  download,
  reader,
  edit,
  notify,
  closePanels,
}) {
  const rail = $('rail'),
    previews = $('previews');
  const goto = (n) => {
    viewer.currentPageNumber = Math.min(doc.numPages, Math.max(1, n));
    pane.focus({ preventScroll: true });
  };
  let labels,
    queued = false,
    rendering,
    active = 1;
  doc
    .getPageLabels()
    .then((l) => {
      if (l?.length === doc.numPages) {
        labels = l;
        viewer.setPageLabels(l);
      }
    })
    .catch(() => {});
  const visible = new Set();
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(async () => {
      queued = false;
      if (rendering || rail.hidden || previews.hidden) return;
      const item = [...visible].find((el) => !el.dataset.drawn && el.isConnected);
      if (!item) return;
      const rotation = viewer.pagesRotation;
      try {
        const page = await doc.getPage(+item.dataset.index);
        const turn = (page.rotate + rotation) % 360;
        const size = page.getViewport({ scale: 1, rotation: turn });
        const viewport = page.getViewport({
          scale: Math.min(296 / size.width, 372 / size.height),
          rotation: turn,
        });
        const canvas = document.createElement('canvas');
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        // Keep the same layout when the bitmap is released outside the viewport.
        canvas.style.width = viewport.width / 2 + 'px';
        canvas.style.height = viewport.height / 2 + 'px';
        rendering = page.render({ canvas, viewport, annotationMode: 2 });
        await rendering.promise;
        if (rotation === viewer.pagesRotation && visible.has(item)) {
          item.firstChild.replaceWith(canvas);
          item.dataset.drawn = '1';
        }
      } catch {
        item.dataset.drawn = 'failed';
      } finally {
        rendering = null;
        queue();
      }
    });
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target;
        if (e.isIntersecting) visible.add(el);
        else {
          visible.delete(el);
          if (el.dataset.drawn) {
            const c = el.firstChild;
            c.width = 1;
            c.height = 1;
            delete el.dataset.drawn;
          }
        }
      }
      queue();
    },
    { root: previews, rootMargin: '360px' },
  );
  function mark(n, scroll = true) {
    previews.children[active - 1]?.removeAttribute('aria-current');
    active = n;
    const item = previews.children[n - 1];
    if (!item) return;
    item.setAttribute('aria-current', 'page');
    if (scroll && !rail.hidden && !previews.hidden) item.scrollIntoView({ block: 'nearest' });
  }
  function makeList() {
    if (previews.childElementCount) return;
    const v = viewer.getPageView(0).viewport;
    const group = document.createDocumentFragment();
    for (let i = 1; i <= doc.numPages; i++) {
      const b = Cizi.el('button'),
        canvas = Cizi.el('canvas');
      const initialScale = Math.min(148 / v.width, 186 / v.height);
      canvas.style.width = initialScale * v.width + 'px';
      canvas.style.height = initialScale * v.height + 'px';
      b.dataset.index = i;
      b.title = Jot.t('Sayfa ') + i;
      b.append(canvas, Cizi.el('span', '', labels?.[i - 1] || i));
      b.onclick = () => goto(i);
      group.append(b);
      observer.observe(b);
    }
    previews.append(group);
    mark(viewer.currentPageNumber);
  }
  function chapter(root, items) {
    for (const item of items) {
      const b = Cizi.el('button', '', item.title || Jot.t('Bölüm'));
      if (!item.title) b.dataset.untitled = '';
      b.onclick = () => {
        if (item.dest) links.goToDestination(item.dest);
        else if (/^https?:/i.test(item.url)) window.open(item.url, '_blank', 'noopener,noreferrer');
      };
      if (item.items?.length) {
        const d = Cizi.el('details'),
          s = Cizi.el('summary');
        d.open = root.id === 'chapters' && items.length < 12;
        s.append(b);
        d.append(s);
        chapter(d, item.items);
        root.append(d);
      } else root.append(b);
    }
  }
  async function load(id, root) {
    if (id === 'thumbs') {
      makeList();
      mark(viewer.currentPageNumber);
      return;
    }
    if (root.childElementCount) return;
    if (id === 'outline') chapter(root, (await doc.getOutline()) || []);
    if (id === 'files') {
      const files = await doc.getAttachments();
      for (const [key, f] of files || []) {
        const b = Cizi.el('button', '', f.filename);
        b.title = f.description || f.filename;
        b.onclick = async () => {
          try {
            const data = await doc.getAttachmentContent(key);
            if (!data) throw Error();
            download(data, f.filename, 'application/octet-stream');
          } catch {
            notify(Jot.t('Ek indirilemedi.'));
          }
        };
        root.append(b);
      }
    }
    if (id === 'layers') {
      const cfg = await viewer.optionalContentConfigPromise;
      const boxes = new Map();
      for (const [key, g] of cfg) {
        const label = Cizi.el('label'),
          box = Cizi.el('input');
        box.type = 'checkbox';
        box.checked = g.visible;
        boxes.set(key, box);
        box.onchange = () => {
          cfg.setVisibility(key, box.checked);
          for (const [k, node] of boxes) node.checked = cfg.getGroup(k).visible;
          viewer.optionalContentConfigPromise = Promise.resolve(cfg);
        };
        label.append(box, document.createTextNode(g.name || key));
        root.append(label);
      }
    }
    if (!root.childElementCount)
      root.append(
        Cizi.el(
          'p',
          '',
          {
            outline: Jot.t('Bu belgede içindekiler yok.'),
            files: Jot.t('Bu belgede ek yok.'),
            layers: Jot.t('Bu belgede katman yok.'),
          }[id],
        ),
      );
  }
  const tabs = {
    thumbs: previews,
    outline: $('chapters'),
    files: $('attachments'),
    layers: $('groups'),
  };
  for (const [id, root] of Object.entries(tabs))
    $(id).onclick = () => {
      for (const [name, el] of Object.entries(tabs)) {
        el.hidden = name !== id;
        pressed($(name), name === id);
      }
      load(id, root).catch(() => notify(Jot.t('Bu bölüm yüklenemedi.')));
    };
  $('sidebar').onclick = () => {
    rail.hidden = !rail.hidden;
    $('sidebar').setAttribute('aria-expanded', !rail.hidden);
    if (!rail.hidden && !previews.hidden) {
      makeList();
      mark(viewer.currentPageNumber);
      queue();
    }
  };
  bus.on('rotationchanging', () => {
    for (const el of visible) delete el.dataset.drawn;
    queue();
  });
  $('page').style.setProperty('--digits', String(doc.numPages).length);
  function update(n) {
    $('page').value = n;
    $('page').title = labels?.[n - 1] || Jot.t('Sayfa');
    $('prev').disabled = $('first').disabled = n <= 1;
    $('next').disabled = $('last').disabled = n >= doc.numPages;
    mark(n);
  }
  Jot.onChange(() => {
    $('page').title = labels?.[viewer.currentPageNumber - 1] || Jot.t('Sayfa');
    for (const b of previews.children) b.title = Jot.t('Sayfa ') + b.dataset.index;
    for (const b of $('chapters').querySelectorAll('[data-untitled]'))
      b.textContent = Jot.t('Bölüm');
    for (const [id, root] of Object.entries(tabs)) {
      const empty = root.querySelector(':scope > p');
      if (empty)
        empty.textContent = Jot.t(
          {
            outline: 'Bu belgede içindekiler yok.',
            files: 'Bu belgede ek yok.',
            layers: 'Bu belgede katman yok.',
          }[id],
        );
    }
    fitLabel();
  });
  bus.on('pagechanging', (e) => update(e.pageNumber));
  bus.on('pagesinit', () => update(viewer.currentPageNumber));
  $('prev').onclick = () => viewer.previousPage();
  $('next').onclick = () => viewer.nextPage();
  $('first').onclick = () => goto(1);
  $('last').onclick = () => goto(doc.numPages);
  function field(el, fn) {
    el.onclick = () => el.select();
    el.onkeydown = (e) => {
      if (e.key === 'Enter') el.blur();
      if (e.key === 'Escape') {
        el.value = el.defaultValue;
        el.blur();
      }
    };
    el.onfocus = () => {
      el.defaultValue = el.value;
    };
    el.onblur = () => fn(el.value);
  }
  field($('page'), (v) => {
    if (/^\d+$/.test(v)) goto(+v);
    update(viewer.currentPageNumber);
  });
  const fit = (value) => {
    reader.dismiss(true);
    viewer.currentScaleValue = value;
  };
  const zoom = (scale, origin, delay = -1) => {
    reader.dismiss(true);
    viewer.updateScale({
      scaleFactor: Math.max(0.1, Math.min(10, scale)) / viewer.currentScale,
      origin,
      drawingDelay: delay,
    });
  };
  const percent = () => ($('scale').value = Math.round(viewer.currentScale * 100) + '%');
  field($('scale'), (v) => {
    const n = Number(v.replace('%', '').replace(',', '.'));
    if (n > 0) zoom(n / 100);
    percent();
  });
  $('in').onclick = () => zoom(viewer.currentScale * 1.2);
  $('out').onclick = () => zoom(viewer.currentScale / 1.2);
  $('actual').onclick = () => zoom(1);
  $('whole').onclick = () => fit('page-fit');
  $('width').onclick = () => fit('page-width');
  $('fit').onclick = () => fit(viewer.currentScaleValue === 'page-fit' ? 'page-width' : 'page-fit');
  $('rotate').onclick = () => (viewer.pagesRotation = (viewer.pagesRotation + 270) % 360);
  $('clockwise').onclick = () => (viewer.pagesRotation = (viewer.pagesRotation + 90) % 360);
  function modes() {
    pressed($('spread'), viewer.spreadMode !== SpreadMode.NONE);
    pressed($('single'), viewer.scrollMode === ScrollMode.PAGE);
  }
  bus.on('spreadmodechanged', modes);
  bus.on('scrollmodechanged', modes);
  $('spread').onclick = () => {
    viewer.spreadMode = viewer.spreadMode === SpreadMode.NONE ? SpreadMode.ODD : SpreadMode.NONE;
    modes();
  };
  $('single').onclick = () => {
    viewer.scrollMode =
      viewer.scrollMode === ScrollMode.PAGE ? ScrollMode.VERTICAL : ScrollMode.PAGE;
    modes();
  };
  bus.on('scalechanging', ({ scale }) => {
    $('scale').value = Math.round(scale * 100) + '%';
    $('in').disabled = scale >= 10;
    $('out').disabled = scale <= 0.1;
    fitLabel();
  });
  function fitLabel() {
    const b = $('fit'),
      full = viewer.currentScaleValue === 'page-fit';
    b.title = full ? Jot.t('Genişliğe sığdır') : Jot.t('Sayfaya sığdır');
    b.setAttribute('aria-label', b.title);
    b.replaceChildren(Cizi.icon(full ? 'fit' : 'fitPage'));
  }
  let factor = 1,
    raf;
  pane.addEventListener(
    'wheel',
    (e) => {
      if ((!e.ctrlKey && !e.metaKey) || !e.cancelable) return;
      e.preventDefault();
      factor *= Math.exp(-e.deltaY * (e.deltaMode === 0 ? 0.01 : 0.1));
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = null;
          zoom(viewer.currentScale * factor, [e.clientX, e.clientY], 170);
          factor = 1;
        });
    },
    { passive: false },
  );
  let layoutFrame;
  function checkWidth() {
    if (layoutFrame) return;
    layoutFrame = requestAnimationFrame(() => {
      layoutFrame = null;
      pane.classList.toggle('can-pan-x', pane.scrollWidth > pane.clientWidth + 1);
    });
  }
  for (const type of [
    'pagesinit',
    'scalechanging',
    'rotationchanging',
    'scrollmodechanged',
    'spreadmodechanged',
    'pagerendered',
  ])
    bus.on(type, checkWidth);
  new ResizeObserver(() => {
    checkWidth();
    if (['auto', 'page-width', 'page-fit', 'page-height'].includes(viewer.currentScaleValue))
      fit(viewer.currentScaleValue);
  }).observe(pane);
  $('pan').onclick = () => {
    edit.finish();
    reader.dismiss(true);
    pressed($('pan'), pane.classList.toggle('pan'));
  };
  let drag;
  pane.addEventListener(
    'pointerdown',
    (e) => {
      if (!pane.classList.contains('pan') || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      pane.setPointerCapture(e.pointerId);
      drag = [e.clientX + pane.scrollLeft, e.clientY + pane.scrollTop];
    },
    true,
  );
  pane.addEventListener('pointermove', (e) => {
    if (drag) pane.scrollTo(drag[0] - e.clientX, drag[1] - e.clientY);
  });
  pane.addEventListener('lostpointercapture', () => {
    drag = null;
  });
  let old;
  function exit() {
    if (!old) return;
    document.body.classList.remove('present');
    viewer.scrollMode = old.scroll;
    viewer.spreadMode = old.spread;
    fit(old.scale);
    old = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  $('present').onclick = () => {
    edit.finish();
    closePanels();
    reader.dismiss(true);
    old = { scroll: viewer.scrollMode, spread: viewer.spreadMode, scale: viewer.currentScaleValue };
    document.body.classList.add('present');
    viewer.spreadMode = SpreadMode.NONE;
    viewer.scrollMode = ScrollMode.PAGE;
    fit('page-fit');
    pane.focus();
    document.documentElement
      .requestFullscreen()
      .catch(() => notify(Jot.t('Sekme içinde sunum · Esc ile çık')));
  };
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement) exit();
  });
  pane.addEventListener('click', (e) => {
    if (old && !e.target.closest('a,button,input'))
      e.shiftKey ? viewer.previousPage() : viewer.nextPage();
  });
  const q = $('query');
  function find(type = '', previous = false) {
    bus.dispatch('find', {
      source: q,
      type,
      query: q.value,
      caseSensitive: $('case').ariaPressed === 'true',
      highlightAll: true,
      findPrevious: previous,
      entireWord: false,
      matchDiacritics: false,
    });
  }
  $('search').onclick = $('findMenu').onclick = () => {
    edit.finish();
    closePanels();
    reader.dismiss(true);
    $('finder').hidden = false;
    q.focus();
    q.select();
    if (q.value) find('again');
  };
  $('closeFind').onclick = () => {
    bus.dispatch('findbarclose', {});
    $('finder').hidden = true;
    pane.focus();
  };
  q.oninput = () => {
    if (!q.value) $('matches').textContent = '';
    find();
  };
  q.onkeydown = (e) => {
    if (e.key === 'Enter') find('again', e.shiftKey);
  };
  $('back').onclick = () => find('again', true);
  $('forward').onclick = () => find('again');
  $('case').onclick = () => {
    pressed($('case'), $('case').ariaPressed !== 'true');
    find('casesensitivitychange');
  };
  const counter = ({ matchesCount: m, state }) => {
    $('matches').textContent = !q.value
      ? ''
      : state === 3
        ? '…'
        : m?.total
          ? m.current + ' / ' + m.total
          : '0 / 0';
  };
  bus.on('updatefindmatchescount', counter);
  bus.on('updatefindcontrolstate', counter);
  document.addEventListener(
    'keydown',
    (e) => {
      if (
        e.defaultPrevented ||
        e.isComposing ||
        document.querySelector('dialog[open]') ||
        e.target.closest('[data-cizi-ui]')
      )
        return;
      const key = e.key.toLowerCase(),
        cmd = e.ctrlKey || e.metaKey;
      const typing = e.target.closest('input,textarea,select,[contenteditable=true]');
      if (!old && !typing && e.key === 'Enter' && e.target.closest('button')) return;
      let action;
      if (key === 'escape') {
        if (old) exit();
        else if (!$('finder').hidden) $('closeFind').click();
        else if (edit.active() && !typing) edit.finish();
        else if (pane.classList.contains('pan')) $('pan').click();
        else closePanels();
        return;
      }
      if (old) {
        if (['arrowright', 'arrowdown', 'pagedown', ' '].includes(key)) action = 'next';
        if (['arrowleft', 'arrowup', 'pageup'].includes(key)) action = 'prev';
      } else if (cmd) {
        action = {
          f: 'search',
          g: e.shiftKey ? 'back' : 'forward',
          p: 'print',
          s: 'save',
          '+': 'in',
          '=': 'in',
          '-': 'out',
          0: 'actual',
        }[key];
        if (!typing && e.altKey && key === 'g') {
          e.preventDefault();
          $('page').focus();
          $('page').select();
          return;
        }
        if (!typing && !e.metaKey && ['[', ']'].includes(key))
          action = key === '[' ? 'rotate' : 'clockwise';
        if (!typing && key === 'y') action = 'redo';
        if (!typing && key === 'z') action = e.shiftKey ? 'redo' : 'undo';
      }
      if (!typing && !cmd && !e.altKey && !e.shiftKey && !old) {
        if (viewer.scrollMode === ScrollMode.PAGE && !edit.active()) {
          if (
            (key === 'pagedown' || key === ' ') &&
            pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 1 &&
            !e.target.closest('button')
          )
            action = 'next';
          if (key === 'pageup' && pane.scrollTop <= 0) action = 'prev';
        }
        if (key === 'home') action = 'first';
        if (key === 'end') action = 'last';
        if (!edit.active() && !getSelection().toString()) {
          if (key === 'arrowleft' && pane.scrollLeft === 0) action = 'prev';
          if (key === 'arrowright' && pane.scrollWidth <= pane.clientWidth) action = 'next';
          if (key === 'h' && !old) action = 'pan';
        }
      }
      if (action) {
        e.preventDefault();
        e.stopPropagation();
        $(action).click();
      }
    },
    true,
  );
}
