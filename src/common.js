/* Shared only between the extension's isolated worlds. */
(() => {
  const colors = {
    get yellow() {
      return Jot.t('Sarı');
    },
    get red() {
      return Jot.t('Kırmızı');
    },
    get green() {
      return Jot.t('Yeşil');
    },
    get blue() {
      return Jot.t('Mavi');
    },
  };
  const icons = {
    pause: 'M8 5v14M16 5v14',
    play: 'm6 4 13 8-13 8z',
    collapse: 'M5 4l7 6 7-6M5 20l7-6 7 6',
    unfold: 'M5 9l7-6 7 6M5 15l7 6 7-6',
    pin: 'M8 3h8m-7 0v6l-4 5v1h14v-1l-4-5V3m-3 12v7',
    archive: 'M3 4h18v5H3zM5 9v11h14V9M10 13h4',
    eye: 'M2 12Q12 -3 22 12Q12 27 2 12M15 12a3 3 0 1 1 -6 0a3 3 0 1 1 6 0',
    eyeOff: 'M3 3l18 18M9 5Q17 3 22 12l-3 4M5 8l-3 4q7 10 14 6',
    menu: 'M4 6h16M4 12h16M4 18h16',
    more: 'M12 5h.01M12 12h.01M12 19h.01',
    printer: 'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6zM17 11.5h.5',
    type: 'M3 5h11M8.5 5v14M13 10h8m-4 0v9',
    pen: 'M3 6c6-6 6-2 2 5s0 9 4 3 7-8 8-4-8 12-2 10c3-1 2-7 7-6',
    undo: 'm8 5-5 5 5 5m-5-5h11a6 6 0 0 1 0 12h-3',
    redo: 'm16 5 5 5-5 5m5-5H10a6 6 0 0 0 0 12h3',
    eraser: 'M4 17a2 2 0 0 1 0-3L14 4a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3L11 21H8zM8 10l7 7m-5 4h11',
    mark: 'm4 15 11-11 5 5-11 11-5-5zm2 2-3 4h5l1-1m2 1h10',
    fitPage: 'M6 2h12v20H6zM10 7l2-2 2 2m-4 10 2 2 2-2',
    hand: 'M7 12V5a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v9a6 6 0 0 1-6 6h-1c-4 0-5-2-9-9a1.6 1.6 0 0 1 2-2l2 2',
    pages: 'M4 3h16v7H4zM4 14h16v7H4z',
    tree: 'M4 5h16M5 6v12h5m-5-6h5m4 0h6m-6 6h6',
    clip: 'M9 12v5a3 3 0 0 0 6 0V6a5 5 0 0 0-10 0v10a7 7 0 0 0 14 0V5',
    expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v6m0-11v1',

    moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
    sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
    check: 'm5 12 4 4L19 6',
    plus: 'M12 5v14M5 12h14',
    minus: 'M5 12h14',
    close: 'm6 6 12 12M18 6 6 18',
    note: 'M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8M9 15l1-4L19 2l3 3-9 9z',
    trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
    file: 'M5 3a1 1 0 0 1 1-1h8l5 5v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1zM14 2v6h5M9 12h6m-6 4h4',
    globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z',
    library: 'M4 4v16M9 4v16m5-15 5 15M4 8h5',
    download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    upload: 'M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4',
    sort: 'M7 3v18m-4-4 4 4 4-4M13 5h8m-8 5h6m-6 5h4',
    down: 'm6 9 6 6 6-6',
    left: 'm15 6-6 6 6 6',
    right: 'm9 6 6 6-6 6',
    search: 'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0ZM16 16l5 5',
    backup: 'M3 12a9 9 0 1 0 2.2-5.9L3 9m0-6v6h6M12 7v6l3 2',
    help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4 2.8c-1 .4-1 1-1 2.2m0 3v.1',
    external: 'M14 4h6v6M20 4l-9 9M10 5H5v14h14v-5',
    fit: 'M3 5v14M21 5v14M6 12h12m-3-3 3 3-3 3M9 9l-3 3 3 3',
    calendar: 'M4 5h16v16H4zM8 3v4m8-4v4M4 10h16m-12 4h2m4 0h2m-8 3h2',
    group: 'm2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
    rotate: 'M20 10a8 8 0 1 0-.5 6M20 4v6h-6',
    folder: 'M3 6h6l2 2h10v12H3zM3 11h18',
  };
  function icon(name, size = 18) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', icons[name]);
    for (const [k, v] of Object.entries({
      width: size,
      height: size,
      viewBox: '0 0 24 24',
      fill: 'none',
      stroke: 'currentColor',
      'stroke-width': 1.8,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
      'aria-hidden': true,
    }))
      svg.setAttribute(k, v);
    svg.append(path);
    return svg;
  }
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function swatches(parent, active, select) {
    parent.replaceChildren();
    for (const [key, label] of Object.entries(colors)) {
      const button = el('button', 'swatch');
      button.type = 'button';
      button.dataset.color = key;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', key === active);
      button.append(icon('check', 15));
      button.onclick = () => select(key);
      parent.append(button);
    }
  }
  function samePlace(a, b) {
    return (
      a.parts.length === b.parts.length &&
      a.parts.every((p, i) => {
        const q = b.parts[i];
        return p.page === q.page && p.start === q.start && p.exact === q.exact;
      })
    );
  }
  function urlKey(raw) {
    const u = new URL(raw);
    u.username = u.password = '';
    if (!/^#(?:!|\/)/.test(u.hash)) u.hash = '';
    return u.href;
  }
  function webMode(settings) {
    return ['enabled', 'disabled', 'source'].includes(settings.webMode)
      ? settings.webMode
      : settings.hideWeb
        ? 'disabled'
        : 'enabled';
  }
  // Rules use a URL path boundary, never a hostname prefix. Preserve hash routes
  // but drop query strings and ordinary in-page anchors, including tracking data.
  function ruleURL(raw) {
    const text = raw.trim();
    if (!text || /[\s\\*]/.test(text) || /%(?![0-9a-f]{2})/i.test(text)) throw Error();
    if (/^https?:\/{0,1}[^/]|^https?:\/{3}|^\/|^[a-z][a-z\d+.-]*:\/\/(?!.)/i.test(text))
      throw Error();
    const u = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text);
    const host = u.hostname.replace(/\.$/, '');
    if (
      !/^https?:$/.test(u.protocol) ||
      u.username ||
      u.password ||
      (host !== 'localhost' &&
        !host.startsWith('[') &&
        (!host.includes('.') ||
          host.length > 253 ||
          !host.split('.').every((k) => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/.test(k))))
    )
      throw Error();
    u.hostname = host;
    return pagePath(u);
  }
  function pagePath(u) {
    const route = /^#(?:!|\/)/.test(u.hash) ? u.hash.split('?')[0] : '';
    return (
      u.origin.replace(/\.$/, '') +
      u.pathname.replace(/\/+$/, '') +
      route.replace(/\/+$/, '')
    ).replace(/%[a-f0-9]{2}/gi, (code) => {
      const char = String.fromCharCode(parseInt(code.slice(1), 16));
      return /[a-z\d._~-]/i.test(char) ? char : code.toUpperCase();
    });
  }
  function excluded(rules, raw) {
    if (!rules?.length) return false;
    const target = pagePath(new URL(raw));
    return rules.some(
      ({ url, tree }) =>
        target === url || (tree && (target.startsWith(url + '/') || target.startsWith(url + '#'))),
    );
  }
  async function request(op, data = {}) {
    let res;
    try {
      res = await chrome.runtime.sendMessage({ op, ...data });
    } catch {
      throw new Error(Jot.t('theJOT! bağlantısı kesildi. Sayfayı yenileyin.'));
    }
    if (!res?.ok) throw new Error(Jot.t(res?.error || 'İşlem tamamlanamadı.'));
    return res.value;
  }
  function watchTheme(render) {
    chrome.storage.local.get('theme').then(({ theme }) => render(theme === 'dark'));
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.theme) render(changes.theme.newValue === 'dark');
    });
  }
  if (globalThis.document && location.protocol === 'chrome-extension:') {
    const toggle = document.getElementById('theme');
    const applyTheme = (dark) => {
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      if (!toggle) return;
      toggle.title = dark ? Jot.t('Açık temaya geç') : Jot.t('Koyu temaya geç');
      toggle.setAttribute('aria-label', toggle.title);
      toggle.replaceChildren(icon(dark ? 'sun' : 'moon', 19));
      toggle.onclick = () => chrome.storage.local.set({ theme: dark ? 'light' : 'dark' });
    };
    watchTheme(applyTheme);
    Jot.onChange(() => applyTheme(document.documentElement.dataset.theme === 'dark'));
  }
  globalThis.Cizi = {
    webMode,
    ruleURL,
    pagePath,
    excluded,
    watchTheme,
    colors,
    icon,
    el,
    swatches,
    urlKey,
    request,
    samePlace,
  };
})();
