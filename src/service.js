const { urlKey, colors, samePlace } = Cizi;
const library = chrome.runtime.getURL('library.html');
const viewer = chrome.runtime.getURL('pdf.html');
async function openLibrary() {
  const [tab] = await chrome.tabs.query({ url: library, currentWindow: true });
  if (tab) await chrome.tabs.update(tab.id, { active: true });
  else await chrome.tabs.create({ url: library });
}
const menu = chrome.runtime.getURL('menu.html');

const { read, transaction } = Cizi.store;
class Problem extends Error {}
function requireValid(value, message = 'Geçersiz kayıt veya yedek dosyası.') {
  if (!value) throw new Problem(message);
}
function string(v, max) {
  return typeof v === 'string' && v.length <= max;
}
function webURL(v) {
  try {
    return string(v, 16384) && /^https?:\/\//.test(v) && urlKey(v) === v;
  } catch {
    return false;
  }
}
function validTime(n) {
  return Number.isSafeInteger(n) && n > 0 && n < 8640000000000000;
}
function validate(r) {
  requireValid(
    r &&
      string(r.id, 36) &&
      /^[a-f\d-]{36}$/.test(r.id) &&
      typeof r.color === 'string' &&
      Object.hasOwn(colors, r.color) &&
      string(r.source, 16384) &&
      string(r.url, 16384) &&
      string(r.text, 16000) &&
      r.text.trim() &&
      string(r.note, 32000) &&
      string(r.title, 500) &&
      validTime(r.created) &&
      validTime(r.updated) &&
      Array.isArray(r.parts) &&
      (r.source === 'manual' || r.parts.length) &&
      r.parts.length <= 100,
  );
  if (r.source === 'manual') {
    requireValid(r.parts.length === 0 && !r.url && !r.title);
    return;
  }
  const pdf = /^pdf:(?:v2:)?[a-f0-9]{64}$/.test(r.source);
  requireValid(pdf ? !r.url || webURL(r.url) : webURL(r.source) && r.source === r.url);
  for (const p of r.parts) {
    requireValid(
      p &&
        Number.isSafeInteger(p.page) &&
        (pdf ? p.page > 0 : p.page === 0) &&
        string(p.exact, 32000) &&
        p.exact.trim() &&
        string(p.before, 64) &&
        string(p.after, 64) &&
        Number.isSafeInteger(p.start) &&
        p.start >= 0 &&
        Number.isSafeInteger(p.count) &&
        p.count >= 1,
    );
  }
}
const changedElsewhere = 'Kayıt başka bir sekmede değişti. Güncel hâlini kontrol edin.';
const emptyHistory = () => ({ past: [], future: [] });
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
async function remember(store, label, changes) {
  if (!changes.length) return;
  const log = (await read(store.get(1))) || emptyHistory();
  log.past = log.past.slice(-4);
  log.past.push({ key: crypto.randomUUID(), label, changes });
  log.future = [];
  store.put(log, 1);
  return log.past.at(-1).key;
}
// Reading a large selection one IDB request at a time is costly. Keep
// selected order and missing IDs so conflict checks remain atomic.
async function selectedRows(store, ids) {
  if (ids.length >= 128 && ids.length * 2 >= (await read(store.count()))) {
    const byId = new Map((await read(store.getAll())).map((r) => [r.id, r]));
    return ids.map((id) => byId.get(id));
  }
  return Promise.all(ids.map((id) => read(store.get(id))));
}
async function step(m, s, h) {
  const log = (await read(h.get(1))) || emptyHistory();
  const [from, to] = m.op === 'undo' ? ['past', 'future'] : ['future', 'past'];
  const action = log[from].pop();
  requireValid(action && action.key === m.key, 'Geçmiş değişti. Son işlemi kontrol edin.');
  const rows = await selectedRows(
    s,
    action.changes.map((v) => (v.before || v.after).id),
  );
  for (const [i, pair] of action.changes.entries()) {
    const expected = pair[from === 'past' ? 'after' : 'before'];
    requireValid(same(rows[i], expected), changedElsewhere);
    const target = pair[from === 'past' ? 'before' : 'after'];
    if (target) s.put(target);
    else s.delete(expected.id);
  }
  log[to].push(action);
  h.put(log, 1);
  return action.label;
}
const pdfId = (s) => /^pdf:v2:[a-f0-9]{64}$/.test(s);
const rawId = (s) => /^pdf:[a-f0-9]{64}$/.test(s);
function matchFields({ id, text, note, color, updated }) {
  return { id, text, note, color, updated, auto: true };
}
async function dispatch(m, sender, change) {
  const page = sender.url.split(/[?#]/)[0];
  const popup = page === menu,
    admin = page === library || popup,
    pdf = page === viewer,
    web = /^https?:\/\//.test(sender.url);
  requireValid(sender.id === chrome.runtime.id && (admin || pdf || web));
  if ((pdf || popup) && m.op === 'library') return openLibrary();
  if (web && m.op === 'terms')
    return transaction(['marks'], false, async (s) => {
      const all = await read(s.getAll());
      // Only opaque identifiers and paint data. Fetch one note after a trusted hover or click.
      return all
        .sort((a, b) => b.created - a.created || a.id.localeCompare(b.id))
        .map((r) => [r.text, r.color, r.id]);
    });
  if (web && m.op === 'match')
    return transaction(['marks'], false, async (s) => {
      const r = await read(s.get(m.id));
      requireValid(r && r.text === m.term, changedElsewhere);
      return matchFields(r);
    });
  if (pdf && rawId(m.legacy)) {
    if (m.op === 'cached') return transaction(['prefs'], false, (p) => read(p.get(m.legacy)));
    if (m.op === 'copyKey' && pdfId(m.source))
      return transaction(['prefs', 'documents'], true, async (p, d) => {
        if (
          (await read(d.get(m.source)))?.generation === m.generation &&
          m.generation &&
          !(await read(p.get(m.legacy)))
        )
          p.put(m.source, m.legacy);
      });
  }
  if (admin && m.op === 'all') return Cizi.store.all();
  if (admin && m.op === 'snapshot') return Cizi.store.snapshot();
  if (popup && m.op === 'pageCards') {
    requireValid(Array.isArray(m.ids) && string(m.host, 16384));
    const ids = new Set(m.ids);
    if (!ids.size && !m.host) return [];
    return transaction(['marks'], false, async (s) => {
      // For a handful of matches only read those IDs and the host's own sources.
      // For dense pages a single batch avoids thousands of IDB callbacks.
      let rows;
      if (ids.size > 128) rows = await read(s.getAll());
      else {
        const sources = s.index('source');
        const pages = m.host
          ? ['http://', 'https://'].map((scheme) => {
              const prefix = scheme + m.host;
              return read(sources.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')));
            })
          : [];
        rows = (await Promise.all([...pages, ...[...ids].map((id) => read(s.get(id)))])).flat();
      }
      const result = new Map();
      for (const row of rows) {
        if (!row) continue;
        const { id, source, text, note, color, created, updated } = row;
        if (
          ids.has(id) ||
          (m.host && /^https?:/.test(source) && new URL(source).hostname === m.host)
        )
          result.set(id, { id, source, text, note, color, created, updated });
      }
      return [...result.values()];
    });
  }
  if (page === library && m.op === 'pin') {
    return transaction(['marks', 'documents', 'prefs'], true, async (s, d, p) => {
      const item = await read(d.get(m.source));
      requireValid(
        item
          ? item.generation === m.generation
          : (pdfId(m.source) || rawId(m.source)) &&
              !m.generation &&
              (await read(s.index('source').count(m.source))),
        changedElsewhere,
      );
      const pins = (await read(p.get('pins'))) || [];
      requireValid(
        typeof m.value === 'boolean' && pins.includes(m.source) !== m.value,
        changedElsewhere,
      );
      const next = [];
      for (const id of pins)
        if (
          id !== m.source &&
          ((await read(d.count(id))) || (await read(s.index('source').count(id))))
        )
          next.push(id);
      if (m.value) {
        requireValid(
          next.length < 10,
          'En fazla 10 doküman sabitleyebilirsiniz. Önce bir sabitlemeyi kaldırın.',
        );
        next.unshift(m.source);
      }
      p.put(next, 'pins');
    });
  }
  if (admin && m.op === 'archive')
    return transaction(['documents'], true, async (d) => {
      const item = await read(d.get(m.source));
      requireValid(
        item && item.generation === m.generation && item.archived !== m.value,
        changedElsewhere,
      );
      d.put({ ...item, archived: !!m.value }, item.source);
    });
  if (admin && m.op === 'purge')
    return transaction(
      ['marks', 'prefs', 'history', 'documents', 'files', 'edits'],
      true,
      async (s, p, h, d, f, e) => {
        const item = await read(d.get(m.source));
        requireValid(
          item &&
            item.generation === m.generation &&
            m.rev === item.rev &&
            item.archived === m.archived,
          changedElsewhere,
        );
        const rows = await read(s.index('source').getAll(m.source));
        const expected = new Map(m.targets);
        requireValid(
          expected.size === rows.length && rows.every((r) => r.updated === expected.get(r.id)),
          changedElsewhere,
        );
        for (const row of rows) s.delete(row.id);
        const log = await read(h.get(1));
        if (log) {
          for (const k of ['past', 'future']) {
            for (const a of log[k])
              a.changes = a.changes.filter((v) => (v.before || v.after).source !== m.source);
            log[k] = log[k].filter((a) => a.changes.length);
          }
          h.put(log, 1);
        }
        const keys = await read(p.getAllKeys());
        await Promise.all(
          keys.filter(rawId).map(async (k) => {
            if ((await read(p.get(k))) === m.source) p.delete(k);
          }),
        );
        const pins = await read(p.get('pins'));
        if (pins?.includes(m.source))
          p.put(
            pins.filter((id) => id !== m.source),
            'pins',
          );
        d.delete(item.source);
        f.delete(item.source);
        e.delete(item.source);
        return rows.length;
      },
    );
  if (admin && ['undo', 'redo'].includes(m.op))
    return transaction(['marks', 'history'], true, (s, h) => step(m, s, h));
  if (admin && m.op === 'bulk')
    return transaction(['marks', 'history'], true, async (s, h) => {
      requireValid(
        Array.isArray(m.targets) &&
          m.targets.length &&
          (m.erase === true || Object.hasOwn(colors, m.color)),
      );
      const targets = new Map(m.targets);
      requireValid(targets.size === m.targets.length);
      const changes = [];
      const rows = await selectedRows(s, [...targets.keys()]);
      for (const before of rows) {
        requireValid(before && targets.get(before.id) === before.updated, changedElsewhere);
        if (!m.erase && before.color === m.color) continue;
        const after = m.erase
          ? null
          : { ...before, color: m.color, updated: Math.max(Date.now(), before.updated + 1) };
        if (after) s.put(after);
        else s.delete(before.id);
        changes.push({ before, after });
      }
      await remember(h, m.erase ? 'Toplu silme' : 'Toplu renk değişikliği', changes);
      return changes.length;
    });
  if (admin && m.op === 'restore') {
    requireValid(m.backup?.format === 'cizi-1' && Array.isArray(m.backup.marks));
    m.backup.marks.forEach(validate);
    return transaction(['marks', 'prefs', 'history'], true, async (s, p, h) => {
      const ids = new Set(await read(s.getAllKeys())),
        changes = [];
      for (const r of m.backup.marks) {
        if (ids.has(r.id)) continue;
        const alias = rawId(r.source) && (await read(p.get(r.source)));
        const after = alias ? { ...r, source: alias } : r;
        s.add(after);
        ids.add(r.id);
        changes.push({ before: null, after });
      }
      await remember(h, 'Yedekten ekleme', changes);
      return changes.length;
    });
  }
  const matched = web && m.auto === true && ['edit', 'remove'].includes(m.op);
  const sameSite =
    web && webURL(m.source) && new URL(m.source).origin === new URL(sender.url).origin;
  requireValid(
    admin || (pdf && pdfId(m.source)) || sameSite || matched,
    'Bu sayfanın adresi doğrulanamadı. Sayfayı yenileyin.',
  );
  if (m.op === 'list')
    return transaction(['marks', 'prefs'], false, async (s, p) => ({
      rows: await read(s.index('source').getAll(m.source)),
      color: (await read(p.get('color'))) || 'yellow',
    }));
  return transaction(['marks', 'prefs', 'history', 'documents'], true, async (s, p, h, d) => {
    if (pdf)
      requireValid(
        m.generation && (await read(d.get(m.source)))?.generation === m.generation,
        'Bu doküman artık kayıtlı değil. Tekrar açın.',
      );
    const now = Date.now();
    if ((admin && m.op === 'create') || (!admin && m.op === 'add')) {
      const after = {
        ...(admin
          ? {
              text: m.text,
              note: m.note,
              color: m.color,
              url: '',
              title: '',
              source: 'manual',
              parts: [],
            }
          : { ...m.record, source: m.source, note: m.record.note ?? '' }),
        created: now,
        updated: now,
        id: crypto.randomUUID(),
      };
      validate(after);
      if (!admin) {
        const found = (await read(s.index('source').getAll(m.source))).find((other) =>
          samePlace(other, after),
        );
        if (found) {
          requireValid(
            found.color === after.color && (!after.note || found.note === after.note),
            changedElsewhere,
          );
          change.skip = true;
          return found;
        }
        p.put(after.color, 'color');
      }
      s.add(after);
      await remember(h, 'Kart ekleme', [{ before: null, after }]);
      return after;
    }
    const before = await read(s.get(m.id));
    requireValid(
      before &&
        (matched ? before.text === m.term : before.source === m.source) &&
        before.updated === m.updated,
      changedElsewhere,
    );
    if (m.op === 'remove') {
      s.delete(before.id);
      return remember(h, 'Kart silme', [{ before, after: null }]);
    }
    requireValid(m.op === 'edit');
    const after = { ...before };
    if (m.text !== undefined && m.text !== before.text) {
      requireValid(admin && before.source === 'manual');
      after.text = m.text;
    }
    if (m.color !== undefined) {
      after.color = m.color;
      if (before.source !== 'manual') p.put(m.color, 'color');
    }
    if (m.note !== undefined) after.note = m.note;
    const noteOnly = after.text === before.text && after.color === before.color;
    if (noteOnly) {
      // The default color may still change on Enter in an existing highlight.
      change.note = before.id;
      change.color = before.source !== 'manual' ? m.color : undefined;
      if (after.note === before.note) {
        change.skip = !change.color;
        return matched ? matchFields(before) : before;
      }
    }
    after.updated = Math.max(now, before.updated + 1);
    validate(after);
    s.put(after);
    await remember(
      h,
      after.color !== before.color
        ? 'Renk değişikliği'
        : before.note && !after.note
          ? 'Not temizleme'
          : 'Kart düzenleme',
      [{ before, after }],
    );
    return matched ? matchFields(after) : after;
  });
}
async function perform(m, sender) {
  const change = {};
  const value = await dispatch(m, sender, change);
  if (change.skip || (!value && (m.op === 'bulk' || m.op === 'restore'))) return value;
  if (
    ['add', 'create', 'remove', 'edit', 'bulk', 'undo', 'redo', 'restore', 'purge'].includes(m.op)
  ) {
    // Keep data out of notifications. A note change does not alter the
    // word dictionary. Keep a nonce so consecutive edits always signal.
    const nonce = crypto.randomUUID();
    const cardsEpoch = change.note
      ? 'note:' + change.note + ':' + (change.color || '') + ':' + nonce
      : nonce;
    await chrome.storage.local.set({ cardsEpoch }).catch(() => {});
    chrome.runtime
      .sendMessage({
        op: 'changed',
        source: m.auto ? undefined : m.source,
        deleted: m.op === 'purge',
      })
      .catch(() => {});
  }
  if (m.op === 'archive' || m.op === 'pin')
    chrome.runtime.sendMessage({ op: 'documents' }).catch(() => {});
  return value;
}
const describe = (err) =>
  err instanceof Problem
    ? err.message
    : 'Kayıt işlemi başarısız. Disk alanını ve eklentiyi kontrol edin.';
chrome.runtime.onMessage.addListener((m, sender, reply) => {
  perform(m, sender).then(
    (value) => reply({ ok: true, value }),
    (err) => reply({ ok: false, error: describe(err) }),
  );
  return true;
});

// Each edit has its own port. Chrome can destroy an action popup without
// dispatching blur or pagehide. Consume the draft once, on commit OR disconnect.
chrome.runtime.onConnect.addListener((port) => {
  if (port.name !== 'inline' || port.sender.id !== chrome.runtime.id || port.sender.url !== menu)
    return;
  const sender = port.sender;
  let draft,
    ended = false;
  async function finish(cancel = false) {
    if (ended) return;
    ended = true;
    if (cancel || !draft) return;
    const { id, note, source, updated } = draft;
    let reply;
    try {
      requireValid(string(note, 32000), 'Not en fazla 32.000 karakter olabilir.');
      const row = await perform({ op: 'edit', id, note, source, updated }, sender);
      reply = { row };
    } catch (e) {
      reply = { error: describe(e), note, id };
      await chrome.storage.session.set({ inlineError: reply }).catch(() => {});
    }
    try {
      port.postMessage(reply);
    } catch {
      /* popup already closed */
    }
  }
  port.onMessage.addListener((m) => {
    if (m.draft) draft = m.draft;
    if (m.cancel || m.commit) void finish(m.cancel);
  });
  port.onDisconnect.addListener(() => void finish());
});
