# What stays in your browser

theJOT! has no hosted account, analytics endpoint, translation service or background sync. The extension works with a local library in the current profile. It ships the PDF engine, recognition models and fonts. Visiting an article, following a link or loading a remote PDF still contacts its origin through the browser.

## Why it needs page access

| Capability | Reason and scope |
| --- | --- |
| HTTP and HTTPS content scripts | On eligible top-level pages, read selectable text, look for phrases in your library and show the selection tool. Matching reads page text even without a text selection when enabled. |
| `storage` | Store local settings such as theme, language, web mode, exclusions and update signals. |
| `unlimitedStorage` in Chromium | Allow local libraries, PDF copies and edits to grow beyond ordinary storage limits. A full disk or blocked database can still prevent saving. |
| PDF stream handler in Chromium | Open PDF responses including embedded PDFs. A document can be stored after opening, even if you never create a card. |
| Local WebAssembly | Decode document content and recognize text from images. Packaged workers load locally. |

The toolbar uses browser tab functions to find or open the library and communicate with its content script. There is no general browsing-history permission. [Inspect the manifest](../src/manifest.json). Safari has [a different installation and site-access model](safari.md).

## What's stored

- A card has text, a note, a color, dates and an identifier. A web card can include a title, source URL, selected words, nearby text, occurrence details and offsets. Query strings and some app routes can contain sensitive information. Manual cards carry no web address.
- A PDF can leave an original copy, identifiers, its title, location, form values, annotations, notes and reading position. Archived documents still occupy space. Card history also holds recent changes.
- Settings, dynamic hostnames and exclusion rules stay in the profile. Browser profile access may expose all of this. There is no separate theJOT! password or encryption layer.
- The web matcher receives terms, colors and identifiers. An automatic preview requests a matching note when needed. The page script and extension script run in different contexts but share the page surface. Page JavaScript can inspect the shared CSS highlight registry to infer highlighted ranges and colors, and therefore which phrases on that page matched. The registry does not expose note text or the entire library. Permit the extension only on sites you trust, especially for sensitive vocabulary. A visible highlight or note can be seen in a screen share. Treat untrusted sites accordingly.

## Reduce exposure

Use site permissions to restrict browser access. Use **Source pages only**, **Pause on this page** or an exclusion for finer display control. These controls do not revoke browser permissions or erase saved data. Use a separate profile for sensitive work.

[Back up cards and download important documents](guide.md) before moving an unpacked installation, switching profiles or uninstalling. Backups are readable JSON. Deleting one card does not erase copies in backups or undo history. Archiving is reversible. Permanently deleting a document also removes its linked cards and edits. Uninstalling can erase the whole local library.

Never attach a real library export, private PDF or unedited browsing screenshot to a public issue. See [security reporting](../SECURITY.md).
