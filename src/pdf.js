import {
  localFile,
  remember,
  recordOpen,
  prepareDocument,
  workspace,
  restorePosition,
} from './vault.js';
import * as pdfjs from './vendor/pdf.min.mjs';
import {
  GenericL10n,
  PDFViewer,
  PDFLinkService,
  EventBus,
  LinkTarget,
  PDFFindController,
} from './vendor/web/pdf_viewer.mjs';
import { navigation } from './pdf-nav.js';
import { editing } from './pdf-edit.js';
import { enableScanText } from './scan.js';
import { documentActions, download, digest } from './pdf-io.js';

const $ = (id) => document.getElementById(id);
const api = chrome.mimeHandler || globalThis.browser?.mimeHandler;
const asset = (path) => chrome.runtime.getURL('vendor/' + path);
pdfjs.GlobalWorkerOptions.workerSrc = asset('pdf.worker.min.mjs');
for (const b of document.querySelectorAll('[data-icon]')) {
  if (b.title) {
    const sync = () => b.setAttribute('aria-label', b.title);
    sync();
    Jot.onChange(sync);
  }
  b.prepend(Cizi.icon(b.dataset.icon));
}
let timer;
function notify(text) {
  $('notice').textContent = text;
  $('notice').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('notice').hidden = true), 4200);
}
const menus = { more: 'options', download: 'copies', viewMenu: 'views' };
function closePanels() {
  for (const [id, name] of Object.entries(menus)) {
    $(name).hidden = true;
    $(id).setAttribute('aria-expanded', 'false');
  }
}
for (const [id, name] of Object.entries(menus)) {
  $(id).onclick = () => {
    const opening = $(name).hidden;
    closePanels();
    if (opening) {
      $(name).hidden = false;
      $(id).setAttribute('aria-expanded', 'true');
      $(name).querySelector('button:enabled')?.focus();
    }
  };
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('.menu,#more,#download,#viewMenu')) closePanels();
});
document.addEventListener('click', (e) => {
  if (e.target.closest('.menu button') && !e.target.closest('#saveMenu')) closePanels();
});
let leaving = false,
  currentReader,
  incorrect = false;
function canLeave() {
  if (!currentReader?.hasDraft?.()) return true;
  if (!confirm(Jot.t('Kaydedilmemiş nottan çıkılsın mı?'))) return false;
  leaving = true;
  setTimeout(() => {
    leaving = false;
  }, 0);
  return true;
}
addEventListener('beforeunload', (e) => {
  if (!leaving && currentReader?.hasDraft?.()) {
    e.preventDefault();
    e.returnValue = true;
  }
});
$('home').onclick = () => {
  if (canLeave()) location.assign(chrome.runtime.getURL('library.html'));
};
$('library').onclick = () => {
  if (!canLeave()) return;
  if (document.referrer.startsWith(chrome.runtime.getURL('library.html')) && history.length > 1)
    history.back();
  else location.assign('library.html');
};
$('choose').onclick = () => $('file').click();
$('file').onchange = async () => {
  const file = $('file').files[0];
  if (!file) return;
  $('choose').hidden = true;
  $('hint').textContent = '';
  $('statusTitle').textContent = Jot.t('PDF açılıyor…');
  try {
    await open(await file.arrayBuffer(), file.name, '');
  } catch {
    picker('PDF okunamadı veya işlem iptal edildi.');
  }
  $('file').value = '';
};
let hintKey;
Jot.onChange(() => {
  $('notice').hidden = true;
  if ($('password').open)
    $('passLabel').textContent = Jot.t(
      incorrect ? 'Parola hatalı. Tekrar deneyin.' : 'Belge parolası',
    );
  if (!$('status').hidden) {
    if (!$('choose').hidden) picker(hintKey);
    else $('statusTitle').textContent = Jot.t('PDF açılıyor…');
  }
});
function picker(hint) {
  hintKey = hint;
  $('statusTitle').textContent = Jot.t('Yerel PDF aç');
  $('hint').textContent =
    (hint && Jot.t(hint)) ||
    Jot.t(
      'İşaretlerinizi geri getirmek için aynı dosyayı seçmeniz yeterli. PDF bilgisayarınızda kalır.',
    );
  $('status').hidden = $('choose').hidden = false;
}
async function open(bytes, title, url, hash = '', expected = null, stream = false) {
  const length = bytes.byteLength,
    legacy = await digest(bytes);
  const cached = expected ? null : Cizi.request('cached', { legacy }).catch(() => null);
  const load = pdfjs.getDocument({
    data: new Uint8Array(bytes),
    cMapUrl: asset('cmaps/'),
    cMapPacked: true,
    standardFontDataUrl: asset('standard_fonts/'),
    wasmUrl: asset('wasm/'),
    iccUrl: asset('iccs/'),
    enableXfa: false,
    isEvalSupported: false,
  });
  load.onPassword = (submit, reason) => {
    const dialog = $('password');
    incorrect = reason === pdfjs.PasswordResponses.INCORRECT_PASSWORD;
    $('passLabel').textContent = incorrect
      ? Jot.t('Parola hatalı. Tekrar deneyin.')
      : Jot.t('Belge parolası');
    $('secret').value = '';
    const stop = () => {
      dialog.close();
      $('secret').value = '';
      submit(Error('Cancelled'));
    };
    $('abort').onclick = dialog.oncancel = stop;
    dialog.querySelector('form').onsubmit = (e) => {
      e.preventDefault();
      dialog.close();
      submit($('secret').value);
      $('secret').value = '';
    };
    dialog.showModal();
    $('secret').focus();
  };
  let doc;
  try {
    doc = await load.promise;
  } catch (error) {
    // The picker stays on the same page for retries. A rejected loading task
    // still owns its PDF worker, even after a password dialog was cancelled.
    await load.destroy();
    throw error;
  } finally {
    load.onPassword = null;
    $('abort').onclick =
      $('password').oncancel =
      $('password').querySelector('form').onsubmit =
        null;
  }
  let source = expected?.source || (await cached);
  if (expected && expected.legacy !== legacy) {
    await load.destroy();
    throw Error(Jot.t('Dosya doğrulanamadı.'));
  }
  if (!source) {
    try {
      source =
        'pdf:v2:' + (await doc._transport.messageHandler.sendWithPromise('CiziContent', null));
    } catch {
      // Fail closed for unsupported page graphs. Never guess a document match.
      source = 'pdf:v2:' + legacy.slice(4);
      notify(Jot.t('Bu belgede yalnızca birebir dosya eşleştirmesi kullanılabilir.'));
    }
  }
  let info, prepared;
  try {
    if (!expected) {
      const existing = await Cizi.store.transaction(['documents'], false, (d) =>
        Cizi.store.read(d.get(source)),
      );
      if (existing && existing.legacy !== legacy) {
        // Metadata-only variants and our own exports reuse the first immutable base.
        const { meta, blob } = await localFile(source);
        await load.destroy();
        const result = await open(await blob.arrayBuffer(), title, url, hash, meta, stream);
        await Cizi.request('copyKey', { source, legacy, generation: meta.generation }).catch(() =>
          notify(Jot.t('Kopya notlarla eşleştirilemedi.')),
        );
        return result;
      }
      expected = existing;
    }
    info = await remember({
      doc,
      source,
      title,
      url,
      legacy,
      bytes: length,
      expected: expected?.generation,
    });
    info.mode = 'all';
    prepared = prepareDocument(doc, info.saved);
    $('saveStatus').hidden = $('viewTools').hidden = false;
    if (
      !stream &&
      location.protocol === 'chrome-extension:' &&
      !new URLSearchParams(location.search).has('doc')
    ) {
      history.replaceState(null, '', 'pdf.html?doc=' + encodeURIComponent(source));
    }
  } catch (error) {
    // A variant switches to the original document's worker. Never attach a
    // viewer to the already destroyed task if opening the original failed.
    if (load.destroyed) throw error;
    console.warn('theJOT! PDF', error.message);
    source = null;
    $('identityError').hidden = false;
    $('identityError').textContent = Jot.t(
      stream
        ? 'Kopya kaydedilemedi. Kartlar kapalı. Düzenlemelerinizi indirin. Dosyayı kütüphaneden PDF aç ile yeniden açın.'
        : 'Kopya kaydedilemedi. Disk alanını kontrol edin. Kişisel işaretler kapalı, düzenlemeleri indirin.',
    );
  }
  enableScanText(doc, asset, notify);
  const bus = new EventBus();
  const links = new PDFLinkService({
    eventBus: bus,
    externalLinkTarget: LinkTarget.BLANK,
    externalLinkRel: 'noopener noreferrer',
  });
  const pane = $('scroll');
  const findController = new PDFFindController({ eventBus: bus, linkService: links });
  // Keep the same localization handle on already rendered pages and editors.
  const locale = () => new GenericL10n(Jot.lang === 'tr' ? 'tr' : undefined);
  let active = locale();
  const l10n = Object.fromEntries(
    ['get', 'getLanguage', 'getDirection', 'translate', 'translateOnce', 'pause', 'resume'].map(
      (key) => [key, (...args) => active[key](...args)],
    ),
  );
  active.translate(pane);
  Jot.onChange(() => {
    active.destroy();
    active = locale();
    active.translate(pane);
  });
  const viewer = new PDFViewer({
    l10n,
    container: pane,
    viewer: $('pages'),
    eventBus: bus,
    linkService: links,
    findController,
    imageResourcesPath: asset('web/images/'),
    removePageBorders: true,
    annotationEditorMode: pdfjs.AnnotationEditorType.NONE,
    annotationMode: pdfjs.AnnotationMode.ENABLE_FORMS,
    annotationEditorHighlightColors: 'yellow=#FFDA28,red=#FF626A,green=#49D65F,blue=#19A5FA',
    enableHighlightFloatingButton: false,
    enablePermissions: true,
    enableAutoLinking: true,
    enableSelectionRendering: false,
  });
  links.setViewer(viewer);
  const canMark = () =>
    !info?.deleted &&
    info?.mode !== 'original' &&
    !edit.active() &&
    !pane.classList.contains('pan') &&
    !document.body.classList.contains('present');
  const reader = source
    ? Cizi.mount({
        root: pane,
        source,
        title,
        url,
        legacy,
        canMark,
        generation: info.item.generation,
        visible: (row) =>
          !info.deleted &&
          (info.mode === 'all' || (info.mode === 'session' && !info.previous.has(row.id))),
      })
    : { dismiss() {}, paint() {} };
  currentReader = reader;
  const context = {
    doc,
    viewer,
    links,
    bus,
    pane,
    title,
    source,
    reader,
    notify,
    closePanels,
    download,
    bytes: length,
  };
  const edit = (context.edit = editing(context));
  navigation(context);
  if (info) {
    context.generation = info.item.generation;
    workspace(context, info, prepared);
    const firstPaint = (event) => {
      if (event.cssTransform || event.error) return;
      bus.off('pagerendered', firstPaint);
      recordOpen(info.item, Date.now()).catch(() => notify(Jot.t('İşlem başarısız oldu.')));
    };
    bus.on('pagerendered', firstPaint);
  }
  documentActions(context);
  $('name').textContent = $('name').title = title;
  document.title = title + ' · theJOT!';
  $('status').hidden = true;
  $('tools').hidden = $('documentTools').hidden = false;
  $('total').textContent = '/  ' + doc.numPages;
  bus.on('pagesinit', () => {
    if (info) restorePosition(context, info, hash, stream);
    else viewer.currentScaleValue = 'auto';
    for (const id of ['sidebar', 'search', 'download', 'print']) $(id).disabled = false;
    if (!info && hash) links.setHash(hash);
    pane.focus({ preventScroll: true });
  });
  let pending;
  bus.on('textlayerrendered', () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(reader.paint);
  });
  links.setDocument(doc);
  viewer.setDocument(doc);
}
async function initialize() {
  const stream = await api?.getStreamInfo().catch(() => null);
  if (!stream) {
    const id = new URLSearchParams(location.search).get('doc');
    if (!id) return picker();
    try {
      const { meta, blob } = await localFile(id);
      return await open(await blob.arrayBuffer(), meta.title, meta.url, '', meta);
    } catch (err) {
      console.warn('theJOT!', err.message);
      history.replaceState(null, '', 'pdf.html');
      return picker('Kayıtlı kopya açılamadı. Dosyayı yeniden seçebilirsiniz.');
    }
  }
  try {
    const res = await fetch(stream.streamUrl);
    const bytes = await res.arrayBuffer();
    const u = new URL(stream.originalUrl);
    const url = /^https?:$/.test(u.protocol) ? Cizi.urlKey(u.href) : '';
    let title = u.pathname.split('/').pop() || Jot.t('Belge.pdf');
    try {
      title = decodeURIComponent(title);
    } catch {}
    await open(bytes, title, url, u.hash.slice(1), null, true);
  } catch (error) {
    console.warn(Jot.t('PDF açılamadı'), error.name, error.message);
    picker('PDF açılamadı. Başka bir dosya seçebilir veya yeniden deneyebilirsiniz.');
  }
}
Jot.ready.then(initialize);
