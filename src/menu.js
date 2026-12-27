'use strict';
const { request, swatches, icon, colors, el } = Cizi;
const $ = (id) => document.getElementById(id);
let color = 'yellow',
  page,
  rows = [],
  editing,
  confirming,
  timer,
  epoch = 0;
const panels = new Map();
const more = new IntersectionObserver(
  (entries) => {
    for (const item of entries)
      if (item.isIntersecting && item.target.isConnected) item.target.click();
  },
  { root: $('list'), rootMargin: '180px' },
);

function notify(message, action, callback) {
  clearTimeout(timer);
  $('notice').hidden = false;
  $('notice').replaceChildren(el('span', '', message));
  if (action) {
    const b = el('button', 'button', action);
    b.onclick = callback;
    $('notice').append(b);
  } else timer = setTimeout(() => ($('notice').hidden = true), 4000);
}
function failure(e) {
  notify(e.message || Jot.t('Kaydedilemedi. Tekrar deneyin.'));
}
function showError({ error, note }) {
  notify(Jot.t('Kaydedilemedi. ') + Jot.t(error), Jot.t('Kapat'), () => {
    chrome.storage.session.remove('inlineError');
    $('notice').hidden = true;
  });
  const field = el('textarea');
  field.readOnly = true;
  field.value = note;
  field.setAttribute('aria-label', Jot.t('Kaydedilemeyen not'));
  $('notice').append(field);
}
$('library').append(icon('external', 14));
$('library').onclick = () => request('library').then(() => window.close(), failure);
$('add').prepend(icon('plus', 16));
function form(open) {
  $('form').hidden = !open;
  $('add').setAttribute('aria-expanded', open);
  if (open) $('text').focus();
  else $('add').focus();
}
function choose(key) {
  color = key;
  swatches($('palette'), key, choose);
}
choose(color);
$('add').onclick = () => form($('form').hidden);
$('cancel').onclick = () => form(false);
$('form').onsubmit = async (e) => {
  e.preventDefault();
  const text = $('text').value.trim();
  if (!text || $('save').disabled) return $('text').focus();
  $('save').disabled = true;
  try {
    await request('create', { text, note: $('note').value, color });
    $('form').reset();
    form(false);
    choose('yellow');
    notify(Jot.t('Manuel kart eklendi'));
  } catch (e) {
    failure(e);
  } finally {
    $('save').disabled = false;
  }
};
$('note').onkeydown = (e) => {
  if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) {
    e.preventDefault();
    $('form').requestSubmit();
  }
};
let channel;
$('mode').parentElement.append(icon('down', 15));
function status() {
  $('web').dataset.mode = $('mode').value;
  $('site').hidden = !page?.host;
  if (!page?.host) return;
  $('address').textContent = $('address').title = page.host;
  const blocked = page.phase === 'excluded',
    off = $('mode').value === 'disabled';
  $('pause').hidden = blocked || off;
  $('reason').hidden = !$('pause').hidden;
  $('reason').textContent = blocked
    ? Jot.t('İstisna listesinde')
    : off
      ? Jot.t('Tüm sitelerde kapalı')
      : '';
  $('pause').replaceChildren(
    icon(page.paused ? 'play' : 'pause', 14),
    Jot.t(page.paused ? 'Sayfada sürdür' : 'Sayfada duraklat'),
  );
  $('pause').title = Jot.t(
    page.paused ? 'Bu sayfada yeniden etkinleştir' : 'Yalnızca bu sekmede, sayfa değişene kadar',
  );
  $('pause').setAttribute('aria-pressed', String(!!page.paused));
}
async function loadMode() {
  $('mode').value = Cizi.webMode(await chrome.storage.local.get(['webMode', 'hideWeb']));
  $('mode').disabled = false;
  status();
}
$('mode').onchange = async () => {
  status();
  try {
    await chrome.storage.local.set({ webMode: $('mode').value });
  } catch (e) {
    await loadMode();
    failure(e);
  }
};
$('pause').onclick = () => {
  try {
    channel.postMessage({ paused: !page.paused });
  } catch {
    failure(Error(Jot.t('theJOT! bağlantısı kesildi. Sayfayı yenileyin.')));
  }
};
loadMode().catch(failure);
chrome.storage.session.get('inlineError').then((v) => {
  if (v.inlineError) showError(v.inlineError);
});

function key({ id, source, updated }) {
  return { id, source, updated };
}
function tool(title, symbol, action, cls = '') {
  const b = el('button', 'tool ' + cls);
  b.title = title;
  b.setAttribute('aria-label', title);
  if (symbol) b.append(icon(symbol, 15));
  b.onclick = action;
  return b;
}
// The worker receives every draft while the popup still exists.
// A commit consumes the port once, even if Enter also dispatches blur.
function edit(entry, row, read) {
  if (editing?.row === row) return;
  editing?.end(false);
  const area = el('textarea', 'inline');
  area.value = row.note;
  area.maxLength = 32000;
  area.rows = 1;
  area.setAttribute('aria-label', row.text + Jot.t(' · Not'));
  area.placeholder = Jot.t('Not ekle…');
  area.dir = 'auto';
  area.spellcheck = false;
  read.hidden = true;
  read.after(area);
  let port,
    ended = false;
  function draft() {
    if (!port) {
      port = chrome.runtime.connect({ name: 'inline' });
      port.onMessage.addListener((reply) => {
        if (reply.error) showError(reply);
        refresh();
        port?.disconnect();
      });
      port.onDisconnect.addListener(() => {
        if (!ended && area.isConnected) {
          port = null;
          if (chrome.runtime.lastError)
            failure(Error(Jot.t('Bağlantı kesildi. Notunuzu kopyalayın.')));
          else draft();
        }
      });
    }
    port.postMessage({ draft: { ...key(row), note: area.value } });
  }
  function end(cancel) {
    if (ended) return;
    ended = true;
    editing = null;
    const changed = !cancel && area.value !== row.note;
    if (changed && !port) draft();
    if (port) {
      port.postMessage(changed ? { commit: true } : { cancel: true });
      if (!changed) port.disconnect();
    }
    if (changed) {
      read.textContent = area.value || Jot.t('Not ekle…');
      entry.rev = null;
    }
    area.remove();
    read.hidden = false;
    if (!changed) render();
  }
  editing = { area, row, end, entry };
  area.oninput = draft;
  area.onkeydown = (e) => {
    if (e.isComposing || !(e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey))) return;
    e.stopPropagation();
    e.preventDefault();
    end(e.key === 'Escape');
    read.focus({ preventScroll: true });
  };
  area.onblur = () => end(false);
  area.focus({ preventScroll: true });
  area.setSelectionRange(area.value.length, area.value.length);
  area.scrollIntoView({ block: 'nearest' });
}
function dismissQuestion() {
  if (!confirming) return;
  const { panel } = confirming;
  confirming = null;
  panel.remove();
  render();
}
function ask(entry, row) {
  if (confirming?.entry === entry) return;
  dismissQuestion();
  const panel = el('div', 'confirm');
  confirming = { entry, panel };
  const cancel = el('button', 'button', Jot.t('Vazgeç'));
  const remove = el('button', 'button danger', Jot.t('Sil'));
  cancel.onclick = () => {
    dismissQuestion();
    editing?.area.focus();
  };
  remove.onclick = async () => {
    remove.disabled = true;
    editing?.end(true);
    try {
      const token = await request('remove', key(row));
      dismissQuestion();
      notify(Jot.t('Kart ve işaretleri silindi.'), Jot.t('Geri al'), async () => {
        try {
          await request('undo', { key: token });
          notify(Jot.t('Kart geri alındı'));
        } catch (e) {
          failure(e);
        }
      });
    } catch (e) {
      dismissQuestion();
      failure(e);
    }
  };
  panel.append(el('span', '', Jot.t('Kart ve işaretleri silinsin mi?')), cancel, remove);
  entry.append(panel);
  panel.scrollIntoView({ block: 'nearest' });
  if (!editing) cancel.focus();
}
function entryFor(row) {
  const entry = el('article', 'entry');
  entry.dataset.id = row.id;
  entry.dataset.color = row.color;
  entry.rev = row.updated;
  const head = el('div', 'line');
  const title = el('strong', '', row.text);
  title.dir = 'auto';
  const palette = el('div', 'palette');
  palette.hidden = true;
  const dot = tool(
    Jot.t('Renk değiştir · ') + colors[row.color],
    null,
    () => {
      if (!palette.childElementCount)
        swatches(palette, row.color, async (color) => {
          palette.hidden = true;
          if (color === row.color) return;
          try {
            await request('edit', { ...key(row), color });
          } catch (e) {
            failure(e);
          }
        });
      for (const other of $('list').querySelectorAll('.palette:not([hidden])')) {
        if (other !== palette) {
          other.hidden = true;
          other.closest('.entry').querySelector('.color').setAttribute('aria-expanded', 'false');
        }
      }
      palette.hidden = !palette.hidden;
      dot.setAttribute('aria-expanded', !palette.hidden);
    },
    'color',
  );
  const trash = tool(Jot.t('Kartı ve işaretlerini sil'), 'trash', () => ask(entry, row), 'trash');
  head.append(title, dot, trash);
  const read = el('button', 'read', row.note || Jot.t('Not ekle…'));
  read.dir = 'auto';
  read.title = row.note ? Jot.t('Notu düzenlemek için çift tıklayın') : Jot.t('Not ekle');
  read.ondblclick = () => edit(entry, row, read);
  read.onclick = (e) => {
    if (!row.note || !e.detail) edit(entry, row, read);
  };
  const pencil = tool(Jot.t('Notu düzenle'), 'note', () => edit(entry, row, read), 'pencil');
  head.insertBefore(pencil, trash);
  entry.append(head, palette, read);
  return entry;
}
document.addEventListener(
  'mousedown',
  (e) => {
    // Keep the draft in the field until a destructive action is confirmed.
    if (editing?.entry.contains(e.target) && e.target.closest('.trash,.confirm')) {
      e.preventDefault();
      return;
    }
    if (!e.target.closest('.confirm,.trash')) dismissQuestion();
    if (!e.target.closest('.palette,.color')) {
      const open = $('list').querySelector('.palette:not([hidden])');
      if (open) {
        open.hidden = true;
        open.closest('.entry').querySelector('.color').setAttribute('aria-expanded', 'false');
      }
    }
  },
  true,
);
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || e.isComposing) return;
  const open = $('list').querySelector('.palette:not([hidden])');
  if (open && !confirming) {
    e.preventDefault();
    const button = open.closest('.entry').querySelector('.color');
    button.click();
    button.focus();
    return;
  }
  if (confirming || !$('form').hidden) {
    e.preventDefault();
    if (confirming) dismissQuestion();
    else form(false);
  }
});
function section(name, title, items) {
  let panel = panels.get(name);
  if (!panel) {
    panel = el('section');
    panel.append(el('h2'), el('div', 'entries'));
    panels.set(name, panel);
    $('list').append(panel);
  }
  panel.hidden = !items.length && name !== 'page';
  // A page reply can arrive before the collection. An empty-state
  // paragraph may already follow the list.
  const group = panel.querySelector('.entries');
  panel.firstChild.replaceChildren(title, el('span', '', Jot.number(items.length)));
  let i = 0;
  const old = Array.from(group.children);
  const last = Math.max(40, old.length);
  panel.querySelector('button.more')?.remove();
  function fill(limit) {
    while (i < Math.min(limit, items.length)) {
      const row = items[i],
        item = old[i++];
      if (
        item?.dataset.id === row.id &&
        (item.rev === row.updated || editing?.entry === item || confirming?.entry === item)
      )
        continue;
      if (item) item.replaceWith(entryFor(row));
      else group.append(entryFor(row));
    }
    if (i < items.length) {
      const b = el('button', 'more button', Jot.t('Daha fazla göster'));
      panel.append(b);
      b.onclick = () => {
        more.unobserve(b);
        b.remove();
        fill(i + 50);
      };
      more.observe(b);
    }
  }
  fill(last);
  for (const item of old.slice(i)) item.remove();
  if (name === 'page') {
    panel.querySelector('p')?.remove();
    if (!items.length)
      panel.append(
        el(
          'p',
          '',
          $('find').value.trim()
            ? Jot.t('Eşleşen sonuç yok.')
            : ['paused', 'excluded', 'disabled'].includes(page?.phase)
              ? Jot.t('Bu sayfada vurgular kapalı.')
              : page?.host
                ? Jot.t('Bu sayfada eşleşen kart yok.')
                : Jot.t('Web sayfası açtığınızda eşleşen kartlar burada görünür.'),
        ),
      );
  }
}
const fold = (value) => value.toLocaleLowerCase('tr').replaceAll('ı', 'i');
$('find').oninput = () => {
  $('list').scrollTop = 0;
  render();
};
function render() {
  if (!page) return;
  status();
  const ids = new Set(page.ids);
  const here = [],
    other = [];
  for (const row of rows) {
    if (ids.has(row.id)) here.push(row);
    else if (page.host && /^https?:/.test(row.source) && new URL(row.source).hostname === page.host)
      other.push(row);
  }
  const query = fold($('find').value.trim());
  $('find').hidden = here.length + other.length < 13 && !query;
  const filter = (items) =>
    query ? items.filter((r) => fold(r.text + ' ' + r.note).includes(query)) : items;
  // Avoid displacing a focused textarea as page matches arrive.
  if (editing || confirming) return;
  more.disconnect();
  section('page', Jot.t('Bu sayfada'), filter(here));
  section('site', page.host + Jot.t(' · Diğer kayıtlar'), filter(other));
}
async function refresh() {
  const token = ++epoch;
  try {
    if (!page) return;
    const data = await request('pageCards', { host: page.host || '', ids: page.ids });
    if (token !== epoch) return;
    rows = data.sort((a, b) => b.created - a.created || a.id.localeCompare(b.id));
    render();
  } catch (e) {
    if (token === epoch) failure(e);
  }
}
function setPage(info) {
  const changed =
    page?.host !== info.host ||
    page?.ids.length !== info.ids.length ||
    info.ids.some((id, i) => page.ids[i] !== id);
  page = info;
  if (!changed) return render();
  if (!page.host && !page.ids.length) {
    epoch++;
    rows = [];
    return render();
  }
  status();
  refresh();
}
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'local') return;
  if (c.cardsEpoch) refresh();
  if (c.webMode || c.hideWeb) loadMode().catch(failure);
});
async function init() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) {
    setPage({ ids: [] });
    return;
  }
  const port = (channel = chrome.tabs.connect(tab.id, { name: 'page', frameId: 0 }));
  port.onMessage.addListener(setPage);
  port.onDisconnect.addListener(() => {
    void chrome.runtime.lastError;
    setPage({ ids: [] });
  });
}
init().catch(failure);

Jot.onChange(() => {
  choose(color);
  for (const entry of document.querySelectorAll('.entry')) entry.rev = null;
  render();
});
