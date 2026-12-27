# Privacy and permissions

theJOT! keeps your library in the current browser profile. It has no account system, cloud sync, analytics or translation service. PDF rendering and English and Turkish OCR run on your device. Opening a website or a remote PDF still connects your browser to its source.

## Why the extension needs access

| Capability | What it does |
| --- | --- |
| HTTP and HTTPS page access | Reads selectable text on permitted top-level pages and displays the selection toolbar. Automatic matching scans text even before you select anything. |
| `storage` | Keeps preferences, exclusions and change signals locally. |
| `unlimitedStorage` in Chromium | Allows saved documents and edits to grow beyond ordinary storage quotas. Available disk space still matters. |
| Chromium PDF handler | Opens direct and embedded PDFs. A local copy can be saved even when you add no highlights. |
| WebAssembly | Runs packaged PDF decoders and text recognition locally. |

The toolbar uses tab functions to open the library and communicate with the active page. The extension does not request general browsing history. [Manifest](../src/manifest.json) · [Safari permissions](safari.md)

## What’s in your profile

- **Cards** contain text, notes, colors, dates and identifiers. Web cards can include the URL, title, surrounding text and selection position. URLs may contain sensitive query parameters. Manual cards have no URL.
- **Documents** can include original PDF bytes, file details, source, form values, annotations and reading position. Archived files still take up space.
- **Settings and history** include excluded pages, dynamic sites and recent card changes. Deleting a card can leave copies in undo history and existing backups.

Anyone with access to your profile may be able to read this data. theJOT! adds no separate password or encryption layer.

## What a website can see

Page scripts can inspect the shared CSS highlight registry to infer which phrases matched and their colors. The registry does not expose your notes or the rest of the library. Visible notes may appear in screen shares.

Restrict site access in the browser for sensitive material. [Web modes and exclusions](guide.md#where-highlights-appear) control what appears on the page. They do not revoke permissions or erase saved data.

## Before you remove the extension

[Back up your cards and PDFs](guide.md#back-up-and-restore). Uninstalling can erase the local library. Keep JSON backups private and use invented examples in [issue reports](../SECURITY.md).
