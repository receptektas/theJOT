# From selection to recall

The desktop extension uses plain JavaScript, HTML and CSS. [Manifest V3](../src/manifest.json) starts the web scripts at document start. Extension pages provide Cards, Documents, the toolbar popup and a PDF reader. There is no application server. The historical `Cizi` namespace and storage keys remain stable so existing data keeps working.

## A write and a read

```text
Web selection      PDF text layer      Manual card
       |                  |                 |
       +------- validated runtime request --+
                          |
                 service worker
                          |
                IndexedDB transaction
                          |
                local change signal
                   /             \
         refresh library       update relevant marks
```

1. [reader.js](../src/reader.js) captures the range before switching to a note. Trusted pointer and keyboard handling, an isolated shadow tree and a temporary highlight keep the edit separate from page content. Selecting alone writes nothing. A delayed click distinguishes editing from a double-click selection.
2. [background.js](../src/background.js) loads the store and [request dispatcher](../src/service.js). The dispatcher checks sender identity, extension-page role and source, validates sizes, colors, IDs and anchor shapes, and limits bulk operations to privileged views. A manual card has no URL or anchor.
3. [store.js](../src/store.js) opens IndexedDB version 2. `marks` is keyed by card ID with a source index. `prefs` includes document aliases and save preferences. `history`, `documents`, `files` and `edits` separate undo records, metadata, originals and mutable document work. Large binary objects stay out of runtime messages. The library can read a consistent snapshot directly.
4. Writes check revisions to avoid silently overwriting a competing edit. A stale bulk target cancels the transaction. For 128 or more targets covering at least half the store, one full read and an ID map replace many individual reads. Undo and redo keep before and after states for five card actions. This costs memory for large actions but keeps each operation atomic.
5. Local storage change signals let views invalidate stale data. A note-only edit need not change the phrase dictionary. An automatic hit points to a card. Reading its note fetches that card on demand. A color or vocabulary change may require broad repainting.

## Recovering one occurrence

[anchor.js](../src/anchor.js) projects text nodes into a string with normalized whitespace. It records the exact text, start position, occurrence count, page number and up to 56 characters of context on either side. The inverse mapping uses node offsets and adjustments for collapsed spaces. Web sources strip credentials and ordinary fragments but retain queries and hash routes. This prevents accidental matches across some app views and can also separate two URLs for the same article.

An unchanged quote and its context at the old offset are cheap to recognize. A previously unique quote can move if it remains unique. With repeated text, candidates score by matching left suffix and right prefix, plus the shorter of those two matches. A tied score needs additional evidence at the previous offset. A weak ambiguous match can remain unpainted. The card still exists. A sorted range index and prefix maximum endpoints allow binary search to skip saved ranges that cannot overlap a candidate.

## Finding a phrase elsewhere

[auto.js](../src/auto.js) builds a trie from the card texts, newest first. Tokenization keeps runs of Unicode letters, marks, digits and underscores together, collapses whitespace and preserves punctuation. NFC normalization and lowercase folding share common prefixes. A spelling check keeps explicit Turkish dotted and dotless lowercase letters distinct while handling uppercase I. No stemming, translation or semantic similarity is involved.

A scan works across inline nodes within a block, skipping editable or hidden regions. From each token it follows trie edges until no continuation exists. With *n* tokens and longest phrase length *k*, probing can take O(nk) before sorting the candidates. Explicit saved ranges win. Longer phrases beat shorter overlaps, then the leftmost wins. A byte map tracks occupied character positions. CSS Custom Highlights paint ranges without wrapping every word in markup. Text rendered as pixels or hidden behind another document boundary is outside that text model.

After more than 240 matching blocks, an IntersectionObserver limits painted groups to nearby blocks. This saves rendering work while keeping match metadata. Only configured dynamic sites get periodic updates. Mutation records identify affected blocks. Hidden pages suspend observation and timing. Returning may require a rescan. Highly fragmented pages and many overlapping phrases still cost time.

## Cards, filters and documents

[library.js](../src/library.js) builds a folded search string from text, note, title and origin. Search uses substring matching. A Turkish numeric collator orders phrases. Date ordering uses creation time. Duplicate detection uses trimmed, case-sensitive values, with empty notes excluded. Cached orders and batch rendering reduce repeated DOM work. Filtering a broad query still visits many cards. Selection follows the filtered result set, even beyond the rendered batch.

The [pop-up](../src/menu.js) offers quick entry and current-page results. [common.js](../src/common.js) shares URL, color, theme and messaging rules. [i18n.js](../src/i18n.js) supplies English and Turkish strings. [Privacy](privacy.md) describes backup boundaries and permissions.

## Documents and annotation layers

- [pdf.js](../src/pdf.js) reads a browser PDF stream or a chosen file. PDF.js renders the pages and text layers. Card anchors reattach to text on the relevant page as zoom changes. [pdf-nav.js](../src/pdf-nav.js) coordinates reading position and navigation.
- Exact byte identity uses SHA-256. For a new document, the patched worker can also identify ordered page content and resources independently of incidental metadata. The [identity helper](../tools/content-id.js) deliberately avoids trusting filenames. Unsupported graphs fall back to exact bytes. Re-exporting or reflowing a document can still break recognition. Identity is for organizing files, never for proving authorship.
- [vault.js](../src/vault.js) retains an immutable base and a separate edit map with generation and revision checks. [pdf-edit.js](../src/pdf-edit.js) manages editor state. [pdf-io.js](../src/pdf-io.js) handles export. PDF annotations can travel in an edited download. Personal cards remain separate. A blocked store can leave the reader in a viewing-only state for personal marks.
- [scan.js](../src/scan.js) supplies text for image-only pages using a queued local Tesseract.js worker, English and Turkish models and a bounded raster size. The worker shuts down when idle. Recognition is more expensive and less reliable than native text.
- [The build](../tools/build-worker.mjs) modifies a pinned PDF.js release for identity and FreeText appearance, including Turkish letters. It checks exact upstream markers. Inspect these patches on every upgrade. [Safari](safari.md) derives a separate target and uses the file picker instead of Chromium stream interception.

[Run the tests](development.md) · [Review timing boundaries](performance.md)
