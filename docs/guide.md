# Reading with theJOT!

[Install](install.md) · [Try the examples](examples.md) · [Privacy and permissions](privacy.md)

## Highlight text and take notes

Double-click a word or drag across a passage. The toolbar appears beside the selection. Selecting text alone saves nothing.

| Action | How |
| --- | --- |
| Highlight | Click yellow, red, green or blue. |
| Add a note | Start typing. Press **Enter** to reuse the last color or click a color. |
| Copy the original text | Press **Cmd+C** or **Ctrl+C** before typing. |
| Cancel | Press **Esc**. |
| Read or edit | Hover to read. Click the highlight to change the note or color. Links still open normally. |
| Remove only the note | Clear the text and save. |
| Delete the card and its highlights | Use the trash control in the card editor. |

![The selection toolbar with a Turkish note for “set off”](media/capture.png)

## Where highlights appear

Open the toolbar menu to choose a web mode.

- **Enabled** highlights saved phrases on permitted web pages. Web, PDF and manual cards all supply phrases. Matching uses the phrase field and ignores the note.
- **Source pages only** shows the exact passages you marked. Use it to study different meanings of the same word.
- **Disabled** hides web highlights and the selection toolbar. You can still use the library and PDF reader.

Automatic matches point to the original card. Editing one updates the same note everywhere. To make a separate card, drag across a different occurrence and save it. Your own selections take priority. For automatic matches, longer phrases win and the newest card wins for identical phrases.

Use **Pause on this page** for a single tab until you navigate away. For lasting exceptions, open **Web settings → Exclusions**. You can exclude a page or its subtree. If a site loads text as you scroll, add its exact hostname under **Dynamic sites**. Exclusions take priority.

## Find and organize cards

Click the toolbar icon, then choose **theJOT!** to open the library. In **Cards**, search by phrase, note, title or source. Click a source to return to the passage. **Add card** creates a manual entry without a URL.

![A search for “set off” with its source and saved meanings](media/result.png)

- Click a phrase to **edit** the card. Only manual cards let you rewrite the phrase itself. Press **Enter** to save or **Shift+Enter** for a new line in the editor.
- **Group** by color or filter to one color. Sort alphabetically or by the original save date.
- **Duplicates** finds matching phrases or nonempty notes. You decide which to keep.
- **Select** with checkboxes or Cmd/Ctrl-click. Shift-click extends the selection. **Select all** includes every filtered result, even in collapsed groups. Check the count before recoloring or deleting.
- **Undo** or **redo** up to five card actions. A bulk edit counts as one action. A new change clears redo.

## Read a document

Choose **Open PDF** in the library. Use this route in Brave and [Safari](safari.md). Chrome can also open direct or embedded PDFs. If a site uses its own viewer, download the document first.

Select text to create a card linked to the page. In scans, local OCR recognizes English and Turkish. Check names and numbers against the original. Automatic phrase matching runs on web pages only.

| To keep… | Use… |
| --- | --- |
| A personal note linked to a passage | The selection toolbar. The card stays separate from the PDF. |
| Markup in a file you can share | The PDF tools for text, pen strokes, highlights and form entries, then **Download with edits**. |

Inspect the edited copy before sharing. Hiding a layer with the eye control does not redact it. A drawn signature is an annotation.

Wait for the saved-copy indicator before going offline. Reopen from **Documents** or a card’s source. Pin up to ten documents or archive them to clear the list. Archived pins still count toward the limit.

![Saved PDF files in Documents](media/documents.png)

**Permanently deleting a document also deletes its edits and linked cards.** This cannot be undone. The original external file stays untouched.

## Back up and restore

1. Choose **Back up cards → Download backup**. The readable JSON contains notes, URLs and excerpts. Keep it private.
2. Save original PDFs and edited copies separately. The JSON excludes both, along with preferences and undo history.
3. In the destination profile, use **Add from backup**, review the count and confirm. Existing card IDs are skipped, so an older backup cannot overwrite a later edit.
4. Open the original PDFs to reconnect their highlights. Verify a few notes and documents before removing the old profile.
