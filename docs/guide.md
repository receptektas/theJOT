# Read, save and return

[Install](install.md) · [Follow the illustrated example](examples.md) · [Understand your data](privacy.md)

## Save the thought without leaving the page

Double-click a word or drag over text in an article. The small bar opens next to your selection. Nothing is saved yet.

| You want to | Do this |
| --- | --- |
| Highlight and move on | Click yellow, red, green or blue. |
| Write a meaning, question or reminder | Type immediately. Press Enter for the last color or click a color. |
| Copy the selection | Use Cmd+C on Mac or Ctrl+C before typing. |
| Cancel | Press Esc before saving. |
| Read a saved note | Rest the pointer on its visible highlight. |
| Revise a note or color | Single-click the highlight. Edit and save. Click links normally to follow them. |
| Remove just the note | Clear the text and save. The highlight stays. |
| Remove a card and its marks | Open the card editor and use the trash control. |

![Saving a Turkish meaning beside the English phrase set off](media/capture.png)

**An automatic highlight is a reference to an existing card.** Changing it changes that card, including on the original page. To keep a separate thought, select another occurrence by dragging. Where a word has several cards, a saved position takes precedence. For other positions a longer matching phrase wins. Identical terms favor the newest matching card.

## Decide where highlights appear

Click the toolbar icon to see cards on the current page, add a **Manual** card, or open the library via the logo. A manual card has no page attached. Its phrase can still match future reading.

- **Enabled** shows saved selections and automatic matches on eligible web pages. Only the phrase is matched. Definitions in the note are never search terms for automatic highlighting.
- **Source pages only** shows the places you explicitly marked. Try this if you're collecting different senses of one word.
- **Disabled** turns off the web selection tool and highlights. The library and PDF reader remain available.
- **Pause on this page** affects that tab until navigation. **Resume on this page** brings it back.

For a lasting exception, open **Web settings → Exclusions**. Choose to exclude a page or its subtree. Exclusions take priority. In **Dynamic sites**, add an exact hostname if a feed appends text after loading. Subdomains are separate. The default update interval is 5 seconds, adjustable from 2 to 3,600. Leave the list empty for ordinary articles.

## Review and organize

Choose **Cards**. Search by phrase, note, title or source. Use a color filter or **Group** to bring one set together. Each group follows your sort order. Newest and oldest refer to creation, even if you edit a card today. Click the source to return to it. Click the phrase to edit. Enter saves in the editor, Shift+Enter adds a new line.

![Search results for set off, with the original web source and revised meaning](media/result.png)

**Duplicates** helps you inspect matching phrases or nonempty notes. Nothing is merged automatically. Select cards with their checkboxes or Cmd/Ctrl-click. Shift-click extends the selection. **Select all** includes every matching card, even in collapsed groups or below the fold. Check the count before recoloring or deleting. In Cards, the arrows undo or redo up to five card actions. A bulk operation counts as one. A new change clears redo.

## Read a document

Choose **Open PDF** and select a file. This is the recommended route in Brave and the [Safari development build](safari.md). In Chrome the reader can also open PDF responses directly. A site that draws its own viewer may require a download first.

Wait for the saved-copy indicator before relying on offline access. Select text as on the web. On pages without readable text, recognition of English and Turkish runs on the device. It takes time and can misread scans. Check names and numbers against the original. Automatic cross-page phrase matching is a web feature.

**Personal cards and document edits have different destinations.** A card stays in your library. Text boxes, pen strokes, PDF highlighter marks and form entries can go into the edited PDF. Use the eye control to compare views. Hiding a layer is temporary and cannot redact personal information. A drawn signature is an annotation. Download and inspect the edited file before sharing it.

![A saved field survey in Documents](media/documents.png)

Reopen from **Documents** or the source on a PDF card. Use Back to return. Pin up to ten documents including archived pins. Archive to clear the active list. **Permanent deletion** removes the local document, edits and its linked cards. This cannot be undone. The original external file is untouched.

## Make a backup you can use

1. In the library use **Back up cards** to download the JSON. Keep it private.
2. Save original PDFs and any edited copies separately. Card JSON contains neither, and does not restore browser preferences.
3. In another profile choose **Add from backup**, review the count and confirm. Existing IDs are skipped. A previous backup will not overwrite a later edit to the same ID.
4. Check the count, sample several notes, then open the matching original PDFs to check their anchors. Keep your old profile until you are satisfied.

If the toolbar is missing, try an ordinary article outside a text box, confirm site access and check the web mode. Reload after an extension update. Browser settings, store pages, nested frames and canvas text are poor test targets. For document storage errors, download any edits, check disk space and open the file from the library.
