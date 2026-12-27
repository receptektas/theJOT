// Keep immutable source bytes separate from the reader's annotation snapshots.
// No extension messages with file data and no HTML storage of private notes.
const { read, transaction } = Cizi.store;
const $ = (id) => document.getElementById(id);
const signal = (op) => chrome.runtime.sendMessage({ op }).catch(() => {});
const prefix = 'pdfjs_internal_editor_';
const isEditor = (key) => key.startsWith(prefix);
export async function localFile(source) {
  return transaction(['documents', 'files'], false, async (d, f) => {
    const [meta, blob] = await Promise.all([read(d.get(source)), read(f.get(source))]);
    if (!meta || !blob || meta.bytes !== blob.size) throw Error(Jot.t('Dosya bulunamadı.'));
    return { meta, blob };
  });
}
async function workspaceData(item, marks, edits) {
  const [saved, ids] = await Promise.all([
    read(edits.get(item.source)),
    read(marks.index('source').getAllKeys(item.source)),
  ]);
  if (item.rev && !(saved instanceof Map)) throw Error(Jot.t('Düzenlemeler okunamadı.'));
  return { item, saved: saved || new Map(), previous: new Set(ids) };
}
export async function remember({ doc, source, title, legacy, url, bytes, expected }) {
  // A known file already has an immutable base. Read the current revision
  // atomically and leave the only metadata write to the first successful paint.
  if (expected) {
    const known = await transaction(
      ['documents', 'marks', 'edits', 'prefs', 'files'],
      false,
      async (d, s, e, p, f) => {
        const [item, oldMarks, alias, file] = await Promise.all([
          read(d.get(source)),
          read(s.index('source').count(legacy)),
          read(p.get(legacy)),
          read(f.count(source)),
        ]);
        if (item?.generation !== expected) throw Error(Jot.t('Belge kaldırılmış.'));
        if (!file) throw Error(Jot.t('Kayıtlı dosya bulunamadı.'));
        if (!oldMarks && alias === source) return workspaceData(item, s, e);
      },
    );
    if (known) return known;
  }
  const blob = expected ? null : new Blob([await doc.getData()], { type: 'application/pdf' });
  const info = await transaction(
    ['marks', 'prefs', 'history', 'documents', 'files', 'edits'],
    true,
    async (s, p, h, d, f, e) => {
      const prior = await read(d.get(source));
      if (expected && prior?.generation !== expected) throw Error(Jot.t('Belge kaldırılmış.'));
      const item = prior || {
        source,
        legacy,
        title,
        url,
        bytes,
        pages: doc.numPages,
        archived: false,
        generation: crypto.randomUUID(),
        rev: 0,
        added: Date.now(),
      };
      if (!prior) {
        if (blob?.size !== bytes) throw Error(Jot.t('Dosya eksik.'));
        f.add(blob, source);
      } else if (!(await read(f.count(source)))) throw Error(Jot.t('Kayıtlı dosya bulunamadı.'));

      d.put(item, source);
      const rows = await read(s.index('source').getAll(legacy));
      if (rows.length) {
        for (const row of rows) s.put({ ...row, source });
        const pins = await read(p.get('pins'));
        if (pins?.includes(legacy))
          p.put([...new Set(pins.map((k) => (k === legacy ? source : k)))], 'pins');
        const log = await read(h.get(1));
        if (log) {
          for (const a of [...log.past, ...log.future])
            for (const pair of a.changes)
              for (const row of [pair.before, pair.after])
                if (row?.source === legacy) row.source = source;
          h.put(log, 1);
        }
      }
      p.put(source, legacy);
      return workspaceData(item, s, e);
    },
  );
  signal('documents');
  return info;
}
// Record only a successful first render. Re-read under the write lock so
// a concurrent archive, purge or edit cannot be undone by the timestamp.
export async function recordOpen({ source, generation }, time) {
  await transaction(['documents'], true, async (d) => {
    const current = await read(d.get(source));
    if (current?.generation !== generation || current.opened >= time) return;
    d.put({ ...current, opened: time }, source);
  });
  signal('documents');
}
function saveSnapshot(item, snapshot) {
  return transaction(['documents', 'edits'], true, async (d, e) => {
    const current = await read(d.get(item.source));
    if (current?.generation !== item.generation) throw Error('removed');
    if (current.rev !== item.rev) throw Error('conflict');
    current.rev++;
    e.put(snapshot, item.source);
    d.put(current, item.source);
    return current.rev;
  });
}
// Page identities refer to the original annotations. Existing artwork stays
// on the PDF layer. Only theJOT! editors belong on the switchable layer.
export function prepareDocument(doc, saved) {
  const storage = doc.annotationStorage,
    seen = new WeakSet(),
    fields = new Map(),
    pages = new Map();
  let seq = 0;
  for (const [key, value] of saved) {
    const id = isEditor(key) ? prefix + 'saved_' + seq++ : key;
    storage.setValue(id, structuredClone(value));
    if (isEditor(id)) {
      if (!pages.has(value.pageIndex)) pages.set(value.pageIndex, []);
      pages.get(value.pageIndex).push([id, value]);
    }
  }
  storage.resetModified();
  const getPage = doc.getPage.bind(doc);
  doc.getPage = async (n) => {
    const page = await getPage(n);
    if (seen.has(page)) return page;
    seen.add(page);
    const annotations = page.getAnnotations.bind(page);
    page.getAnnotations = async (opt) => {
      const values = await annotations(opt);
      for (const a of values) {
        if (a.fieldType) fields.set(a.id, a);
        if (a.isEditable) a.isEditable = false;
      }
      return values;
    };
    return page;
  };
  return { fields, pages };
}
export function workspace(context, info, prepared) {
  const { reader, bus, doc, pane, edit, notify, viewer } = context;
  const { fields, pages } = prepared;
  const { item, saved } = info;
  const storage = doc.annotationStorage;
  let manager,
    hasSavedEdits = saved.size > 0,
    pending = false,
    running = false,
    failed = false,
    suspended = false,
    restoring = 0,
    timer,
    dragging = false;
  const previous = new Set(),
    touched = new Set();
  const badge = $('saveStatus');
  let statusKey;
  function status(kind, key) {
    statusKey = key;
    const text = Jot.t(key);
    if (badge.dataset.state === kind && badge.title === text) return;
    badge.dataset.state = kind;
    badge.title = text;
    badge.setAttribute('aria-label', text);
    badge.replaceChildren(
      Cizi.icon(kind === 'saved' ? 'check' : kind === 'error' ? 'info' : 'backup', 15),
    );
  }
  function problem(text) {
    failed = true;
    status('error', text);
    $('identityError').hidden = false;
    $('identityError').textContent = Jot.t(text);
  }
  status('saved', 'Bu cihazda kayıtlı');
  function refreshFields() {
    for (const input of pane.querySelectorAll(
      '.annotationLayer input,.annotationLayer textarea,.annotationLayer select',
    )) {
      const key = input.closest('[data-annotation-id]')?.dataset.annotationId;
      const field = fields.get(key);
      if (!field) continue;
      const hidden =
        info.mode === 'original' ||
        (info.mode === 'session' && saved.has(key) && !touched.has(key));
      const data = storage.getRawValue(key);
      const v = hidden ? field.fieldValue : data?.value;
      if (hidden || v !== undefined) {
        if (input.type === 'checkbox' || input.type === 'radio') {
          input.checked =
            typeof v === 'boolean'
              ? v
              : !!v && v !== 'Off' && v === (field.exportValue || field.buttonValue);
        } else if (input.tagName === 'SELECT') {
          for (const o of input.options)
            o.selected = Array.isArray(v) ? v.includes(o.value) : o.value === v;
        } else input.value = v ?? '';
      }
      input.inert = info.mode === 'original';
    }
  }
  function visible(editor) {
    return info.mode === 'all' || (info.mode === 'session' && !previous.has(editor.id));
  }
  function showEditors() {
    if (!manager) return;
    for (const page of pane.querySelectorAll('.page[data-loaded]')) {
      for (const editor of manager.getEditors(+page.dataset.pageNumber - 1)) {
        if (editor.div?.isConnected) editor.show(visible(editor));
      }
    }
  }
  function refresh() {
    reader.dismiss(true);
    reader.paint();
    showEditors();
    refreshFields();
    const mode = info.mode;
    for (const b of document.querySelectorAll('[data-view]'))
      b.setAttribute('aria-pressed', b.dataset.view === mode);
    updateLabels();
    $('type').disabled = $('draw').disabled = mode === 'original';
    document.body.dataset.visibility = mode;
  }
  Jot.onChange(() => {
    status(badge.dataset.state, statusKey);
    if (!$('identityError').hidden) $('identityError').textContent = badge.title;
    updateLabels();
  });
  function updateLabels() {
    const mode = info.mode,
      eye = $('visibility'),
      hide = mode === 'original';
    eye.title = hide ? Jot.t('Tüm düzenlemeleri göster') : Jot.t('Tüm düzenlemeleri gizle');
    eye.setAttribute('aria-label', eye.title);
    eye.setAttribute('aria-pressed', mode !== 'all');
    eye.replaceChildren(Cizi.icon(hide ? 'eyeOff' : 'eye'));
    $('viewLabel').textContent = hide
      ? Jot.t('Özgün')
      : mode === 'session'
        ? Jot.t('Bu oturum')
        : '';
  }
  function view(mode) {
    edit.finish();
    edit.commit();
    info.mode = mode;
    refresh();
    context.local?.saveView?.();
  }
  $('visibility').onclick = () => view(info.mode === 'original' ? 'all' : 'original');
  for (const b of document.querySelectorAll('[data-view]')) b.onclick = () => view(b.dataset.view);
  bus.on('annotationeditoruimanager', (e) => (manager = e.uiManager));
  bus.on('annotationlayerrendered', () => {
    if (info.mode !== 'all') refreshFields();
  });
  bus.on('annotationeditorlayerrendered', async ({ pageNumber }) => {
    const index = pageNumber - 1,
      layer = manager?.getLayer(index);
    if (!layer) return;
    const batch = pages.get(index);
    if (!batch) {
      if (info.mode !== 'all') showEditors();
      return;
    }
    pages.delete(index);
    restoring++;
    try {
      // Until a page is rendered its serialized entries stay in annotationStorage
      // for printing, export and saving. Swap each for exactly one live editor.
      for (const [id, data] of batch) {
        const editor = await layer.deserialize({ ...structuredClone(data), isCopy: true });
        if (!editor) throw Error('Unknown editor');
        previous.add(editor.id);
        editor._moveAfterPaste = () => {};
        editor.onceAdded = () => {};
        layer.div.hidden = false;
        layer.add(editor);
        if (!storage.has(editor.id)) throw Error('Empty editor');
        storage.remove(id);
        if (!edit.active()) editor.disableEditing();
        editor.show(visible(editor));
      }
    } catch (e) {
      suspended = true;
      problem('Bazı düzenlemeler yüklenemedi. Kayıtlı kopyayı korumak için otomatik kayıt durdu.');
      console.warn('theJOT! editor', e.message);
    } finally {
      restoring--;
    }
  });
  bus.on('annotationeditormodechanged', () => {
    if (info.mode !== 'all') showEditors();
  });
  bus.on('editorsrendered', () => {
    if (info.mode !== 'all') showEditors();
  });
  function change() {
    if (restoring || suspended) return;
    pending = true;
    status('saving', 'Değişiklikler kaydediliyor…');
    clearTimeout(timer);
    timer = setTimeout(flush, 220);
  }
  async function flush() {
    clearTimeout(timer);
    if (!pending || running || suspended || dragging) return;
    if (restoring) {
      timer = setTimeout(flush, 100);
      return;
    }
    // Never interrupt a text composition. Blur/Done commits the live editor.
    if (manager?.getActive()?.editorDiv?.isContentEditable) return;
    running = true;
    pending = false;
    try {
      manager?.currentLayer?.endDrawingSession(false);
      const values = storage.serializable.map;
      // Entering and leaving an unused tool must not advance the document
      // revision and invalidate another tab. Erasing the last edit still saves.
      if (values?.size || hasSavedEdits) {
        const snapshot = structuredClone(values || new Map());
        item.rev = await saveSnapshot(item, snapshot);
        hasSavedEdits = snapshot.size > 0;
        signal('documents');
      }
      failed = false;
      storage.resetModified();
      $('identityError').hidden = true;
      status('saved', 'Bu cihazda kayıtlı');
    } catch (e) {
      if (e.message === 'removed') {
        removed();
        return;
      }
      if (e.message === 'conflict') {
        suspended = true;
        problem(
          'Başka bir sekmede değişiklik yapıldı. Bu sekmedeki çalışmayı indirin ve belgeyi yeniden açın.',
        );
      } else
        problem(
          'Kaydedilemedi. Disk alanını kontrol edin. Değişikliklerinizi indirin veya tekrar deneyin.',
        );
    } finally {
      running = false;
      if (pending && !suspended) timer = setTimeout(flush, 50);
    }
  }
  function removed() {
    clearTimeout(timer);
    pending = false;
    failed = false;
    suspended = true;
    info.mode = 'original';
    info.deleted = true;
    refresh();
    problem('Bu kopya kütüphaneden silindi. Otomatik kayıt kapalı.');
    failed = false;
  }
  badge.onclick = () => {
    if (failed && !suspended) {
      change();
      flush();
    } else notify(badge.title);
  };
  chrome.runtime.onMessage.addListener((m) => {
    if (m.deleted && m.source === item.source) removed();
  });
  storage.onSetModified = change;
  bus.on('editingstateschanged', ({ details }) => {
    if (details.hasSomethingToUndo || details.hasSomethingToRedo) change();
  });
  for (const type of ['input', 'change'])
    pane.addEventListener(
      type,
      (e) => {
        const key = e.target.closest('[data-annotation-id]')?.dataset.annotationId;
        if (key) touched.add(key);
        if (key || e.target.isContentEditable) change();
      },
      true,
    );
  pane.addEventListener(
    'pointerdown',
    () => {
      dragging = edit.active();
    },
    true,
  );
  for (const type of ['pointerup', 'pointercancel'])
    window.addEventListener(
      type,
      () => {
        if (dragging) {
          dragging = false;
          change();
        } else if (pending) flush();
      },
      true,
    );
  pane.addEventListener(
    'focusout',
    () => {
      if (pending || edit.active()) change();
    },
    true,
  );
  // Done commits live editors via pdf-edit. Only schedule storage for
  // an actual pending edit, including a composition that paused flush.
  $('done').addEventListener('click', () => {
    if (pending) change();
  });
  for (const id of ['undo', 'redo', 'colour', 'size', 'bold', 'italic', 'font']) {
    $(id).addEventListener(['colour', 'size', 'font'].includes(id) ? 'input' : 'click', change);
  }
  document.addEventListener(
    'keydown',
    (e) => {
      if (edit.active() && ['Delete', 'Backspace', 'z', 'y'].includes(e.key)) change();
    },
    true,
  );
  function finish() {
    if (pending && !suspended) {
      edit.commit();
      dragging = false;
      flush();
    }
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) finish();
  });
  window.addEventListener('pagehide', finish);
  window.addEventListener('beforeunload', (e) => {
    finish();
    if (!info.deleted && (pending || running || failed)) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  context.local = {
    view,
    flush,
    finish,
    visible,
    exported() {
      if (failed) failed = false;
    },
  };
}
export function restorePosition({ viewer, bus, pane, links, local }, info, hash, stream) {
  const params = new URLSearchParams(location.search);
  // Chrome owns the entry for MIME-handler frames. Writing its history
  // may tear down the handler. Keep a tab-local reading position instead.
  let here;
  const key = 'jot.reader.' + info.item.generation;
  try {
    here = stream ? JSON.parse(sessionStorage.getItem(key)) : history.state?.reading;
    if (stream && here?.hash !== hash) here = null;
  } catch {}
  const same = here?.generation === info.item.generation;
  const page = same ? here.page : Number(params.get('page'));
  if (same) {
    if (here.rotation) viewer.pagesRotation = here.rotation;
    if (here.spread) viewer.spreadMode = here.spread;
    if (here.scroll) viewer.scrollMode = here.scroll;
    if (here.mode === 'session' || here.mode === 'original') {
      if (here.previous) info.previous = new Set(here.previous);
      local.view(here.mode);
    }
  }
  viewer.currentScaleValue = same ? here.zoom : 'auto';
  if (!same && hash) contextHash();
  else if (page > 0 && page <= info.item.pages) {
    viewer.currentPageNumber = page;
    if (same) {
      pane.scrollTop = viewer.getPageView(page - 1).div.offsetTop + here.dy;
      pane.scrollLeft = here.x;
    }
  }
  function contextHash() {
    links.setHash(hash);
  }
  let timer;
  function save() {
    clearTimeout(timer);
    const page = viewer.currentPageNumber;
    const el = viewer.getPageView(page - 1)?.div;
    if (!el) return;
    const reading = {
      page,
      dy: pane.scrollTop - el.offsetTop,
      x: pane.scrollLeft,
      rotation: viewer.pagesRotation,
      zoom: viewer.currentScaleValue,
      mode: info.mode,
      previous: info.mode === 'session' ? [...info.previous] : undefined,
      spread: viewer.spreadMode,
      scroll: viewer.scrollMode,
      generation: info.item.generation,
    };
    try {
      if (stream) sessionStorage.setItem(key, JSON.stringify({ ...reading, hash }));
      else history.replaceState({ reading }, '');
    } catch {}
  }
  function delayed() {
    clearTimeout(timer);
    timer = setTimeout(save, 130);
  }
  pane.addEventListener('scroll', delayed, { passive: true });
  bus.on('scalechanging', delayed);
  bus.on('rotationchanging', delayed);
  bus.on('spreadmodechanged', delayed);
  bus.on('scrollmodechanged', delayed);
  local.saveView = delayed;
  window.addEventListener('beforeunload', save);
  // Chrome resets the MIME frame scroll offset between beforeunload and
  // pagehide. Do not overwrite the position captured before teardown.
  if (!stream) window.addEventListener('pagehide', save);
  save();
}
