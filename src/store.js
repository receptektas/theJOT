// Only loaded by extension pages and the service worker. PDF buffers never go through runtime messaging.
(() => {
  let connection;
  function database() {
    if (!connection)
      connection = new Promise((resolve, reject) => {
        const req = indexedDB.open('cizi', 2);
        req.onupgradeneeded = (e) => {
          const db = req.result;
          if (e.oldVersion < 1) {
            db.createObjectStore('marks', { keyPath: 'id' }).createIndex('source', 'source');
            db.createObjectStore('prefs');
          }
          for (const name of ['history', 'documents', 'files', 'edits']) db.createObjectStore(name);
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => {
            db.close();
            connection = null;
          };
          db.onclose = () => (connection = null);
          resolve(db);
        };
        req.onerror = () => {
          connection = null;
          reject(req.error);
        };
      });
    return connection;
  }
  const read = (req) =>
    new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  async function transaction(names, write, execute) {
    const db = await database(),
      tx = db.transaction(names, write ? 'readwrite' : 'readonly');
    const done = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error || new Error(Jot.t('Kayıt tamamlanamadı.')));
    });
    try {
      const value = await execute(...names.map((name) => tx.objectStore(name)));
      await done;
      return value;
    } catch (err) {
      try {
        tx.abort();
      } catch {}
      await done.catch(() => {});
      throw err;
    }
  }
  // Extension pages can read the same database. Keep the library snapshot
  // atomic without serializing every card twice through the service worker.
  const all = () => transaction(['marks'], false, (s) => read(s.getAll()));
  function snapshot() {
    return transaction(['marks', 'documents', 'history', 'prefs'], false, async (s, d, h, p) => {
      const [rows, docs, log, pins] = await Promise.all([
        read(s.getAll()),
        read(d.getAll()),
        read(h.get(1)),
        read(p.get('pins')),
      ]);
      const history = {};
      for (const k of ['past', 'future']) {
        const a = log?.[k].at(-1);
        if (a) history[k] = { key: a.key, label: a.label, count: a.changes.length };
      }
      return { rows, docs, pins: pins || [], history };
    });
  }
  Cizi.store = { read, transaction, snapshot, all };
})();
