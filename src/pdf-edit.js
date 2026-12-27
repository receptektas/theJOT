import {
  AnnotationEditorType as Mode,
  AnnotationEditorParamsType as Param,
} from './vendor/pdf.min.mjs';
const $ = (id) => document.getElementById(id);
const tools = {
  pen: [Mode.INK, 'INK', '#173971', 2, 1, 20],
  highlight: [Mode.HIGHLIGHT, 'HIGHLIGHT', '#ffda28', 12, 8, 24],
  type: [Mode.FREETEXT, 'FREETEXT', '#202020', 14, 5, 96],
  erase: [Mode.INK],
};
export function editing({ viewer, bus, pane, reader, notify, closePanels }) {
  let manager,
    tool = '',
    lastPen = 'pen',
    ready = false;
  bus.on('annotationeditoruimanager', (e) => {
    manager = e.uiManager;
    manager.jotAppearance = (style, value) => {
      style.fontFamily =
        ['Arial, sans-serif', '"Times New Roman", serif', '"Courier New", monospace'][value >> 2] ||
        'sans-serif';
      style.fontWeight = value & 1 ? '700' : '400';
      style.fontStyle = value & 2 ? 'italic' : 'normal';
    };
  });
  bus.on('editingstateschanged', ({ details }) => {
    $('undo').disabled = !details.hasSomethingToUndo;
    $('redo').disabled = !details.hasSomethingToRedo;
  });
  function setStyle() {
    if (!manager) return;
    const style = (manager.jotStyle =
      4 * $('font').selectedIndex +
      Number($('bold').ariaPressed === 'true') +
      2 * Number($('italic').ariaPressed === 'true'));
    (manager.getActive() || manager.firstSelectedEditor)?.setJotStyle?.(style);
  }
  $('font').onchange = setStyle;
  for (const id of ['bold', 'italic']) {
    const b = $(id);
    b.onmousedown = (e) => e.preventDefault();
    b.onclick = () => {
      b.setAttribute('aria-pressed', b.ariaPressed !== 'true');
      setStyle();
    };
  }
  pane.addEventListener(
    'keydown',
    (e) => {
      if (tool !== 'type' || !e.target.isContentEditable || !(e.metaKey || e.ctrlKey)) return;
      const id = { b: 'bold', i: 'italic' }[e.key.toLowerCase()];
      if (id) {
        e.preventDefault();
        e.stopPropagation();
        $(id).click();
      }
    },
    true,
  );
  const param = (type, value) => bus.dispatch('switchannotationeditorparams', { type, value });
  function setParam(color) {
    if (!tool || tool === 'erase') return;
    const t = tools[tool];
    if (color) param(Param[t[1] + '_COLOR'], (t[2] = $('colour').value));
    else {
      const v = +$('size').value;
      param(Param[t[1] + (tool === 'type' ? '_SIZE' : '_THICKNESS')], (t[3] = v));
      $('sizeLabel').textContent = v;
    }
  }
  $('size').oninput = () => setParam(false);
  $('colour').oninput = () => setParam(true);
  function apply() {
    ready = true;
    if (!tool || tool === 'erase' || manager?.hasSelection) return;
    setParam(true);
    setParam(false);
  }
  function commit() {
    manager?.currentLayer?.endDrawingSession(false);
    manager?.commitOrRemove();
  }
  function change(next, options = {}) {
    if (document.body.dataset.visibility === 'original') return;
    if (!manager) return notify(Jot.t('Bu belgede düzenleme kullanılamıyor.'));
    commit();
    closePanels();
    reader.dismiss(true);
    getSelection().removeAllRanges();
    pane.classList.remove('pan');
    $('pan').setAttribute('aria-pressed', 'false');
    tool = next;
    ready = false;
    pane.classList.toggle('erase', tool === 'erase');
    $('type').setAttribute('aria-pressed', tool === 'type');
    $('draw').setAttribute('aria-pressed', !!tool && tool !== 'type');
    $('editor').hidden = !tool;
    if (tool && !$('finder').hidden) $('closeFind').click();
    $('fonts').hidden = tool !== 'type';
    $('brushes').hidden = tool === 'type';
    $('settings').hidden = tool === 'erase';
    $('eraseHint').hidden = tool !== 'erase';
    for (const b of document.querySelectorAll('[data-tool]'))
      b.setAttribute('aria-pressed', b.dataset.tool === tool);
    if (tool && tool !== 'erase') {
      const [, , color, size, min, max] = tools[tool];
      Object.assign($('size'), { min, max, value: size });
      $('sizeLabel').textContent = size;
      $('colour').value = color;
      if (tool !== 'type') lastPen = tool;
    }
    const mode = tools[tool]?.[0] ?? Mode.NONE;
    if (viewer.annotationEditorMode !== mode) viewer.annotationEditorMode = { ...options, mode };
    else apply();
    if (!tool) pane.focus({ preventScroll: true });
  }
  bus.on('annotationeditormodechanged', ({ mode }) => {
    if (mode === (tools[tool]?.[0] ?? Mode.NONE)) apply();
  });
  bus.on('switchannotationeditormode', (options) => {
    if (tool === 'erase') return;
    const next = Object.keys(tools).find((k) => tools[k][0] === options.mode);
    if (next || options.mode === Mode.NONE) change(next || '', options);
  });
  for (const b of document.querySelectorAll('[data-tool]'))
    b.onclick = () => change(b.dataset.tool);
  $('type').onclick = () => change(tool === 'type' ? '' : 'type');
  $('draw').onclick = () => change(tool && tool !== 'type' ? '' : lastPen);
  $('done').onclick = () => change('');
  for (const id of ['undo', 'redo'])
    $(id).onclick = () => {
      commit();
      bus.dispatch('editingaction', { name: id });
    };
  pane.addEventListener(
    'pointerdown',
    async (e) => {
      if (!tool || e.button !== 0) return;
      if (!ready || tool === 'erase') {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!ready) return;
        const page = e.target.closest('.page');
        if (!page) return;
        const editors = [...manager.getEditors(+page.dataset.pageNumber - 1)];
        const hit = editors.reverse().find((editor) => {
          const el = editor.div;
          if (!el?.isConnected || el.classList.contains('hidden')) return false;
          const r = el.getBoundingClientRect();
          return (
            e.clientX >= r.left - 2 &&
            e.clientX <= r.right + 2 &&
            e.clientY >= r.top - 2 &&
            e.clientY <= r.bottom + 2
          );
        });
        if (hit) {
          // PDF.js builds the editor toolbar asynchronously on selection.
          // Deleting a restored stroke mid-build leaves the toolbar detached.
          await hit.addEditToolbar();
          if (!hit.div?.isConnected || tool !== 'erase') return;
          manager.setSelected(hit);
          manager.delete();
        }
      }
    },
    true,
  );
  return {
    commit,
    finish: () => {
      if (tool) change('');
    },
    active: () => !!tool,
  };
}
