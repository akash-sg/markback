<p align="center"><img src="logo.svg" width="72" alt="Markback logo"></p>

<h1 align="center">Markback</h1>

<p align="center">Mark up the website you're building, then let Claude Code fix it.</p>

Type `/markback` in a Claude Code chat and your site opens with a markup toolbar. Select elements, drop pins, boxes and arrows, or draw freehand on what's wrong, write a note (with images or a screen snip if you like), and press **Send to Claude**. The notes land back in **that same chat**, Claude fixes them, and it keeps listening for your next round. It works for desktop and mobile layouts, including on a real phone.

No dependencies, no account, nothing to add to your code.

## Quick start

**Once:** install the skill and the browser extension (needs Node 18+):

```bash
npx github:akash-sg/markback install
```

It prints where it put the extension. To add it to Chrome (or Edge, Brave): open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and choose that folder. Pin Markback from the puzzle-piece menu. The extension is optional for your own site, and needed for copying references from other websites.

**Then, in any project:** open Claude Code and type

```
/markback
```

or just say "open this site in markback". Claude starts your dev server if needed, opens the site with the toolbar on it, and waits.

1. Pick a tool and mark the page: the arrow-cursor button to select an element (hover to highlight, click to pick, **⬆ Parent** to widen), 📍 pin, ▭ box, ↗ arrow or ✎ draw freehand. Then type what should change. (The two-squares button copies a reference, see below.)
2. Press **Send to Claude**. The toast says "Check your chat".
3. Claude fixes each note in that chat, then listens for the next round. Reload the page to see the fixes.

Say "stop markback" (or `/markback stop`) when you're done.

## Copy a reference from another website

Seen a card, button or section you like on another site? With `/markback` running:

1. Open that site and click the **Markback** extension icon. The toolbar appears there too.
2. Pick the **copy reference** tool (two squares), hover, and click the thing you like. **⬆ Parent** widens it, for example from a heading to the whole card.
3. Markback grabs a screenshot of it, its HTML, and its styles (fonts, colors, sizes, spacing, radius, shadows). Say what to use it for, like "make our pricing cards look like this", and press **Send to Claude**.

Claude recreates that look in your own code. It never edits the other site. You can send a reference with fix notes from your own site in the same round, such as "#4 should look like #5".

## On your phone

Claude also gives you a **Phone** address such as `http://192.168.1.8:4747`. Open it on a phone on the same Wi-Fi and mark up the real mobile layout. Notes from your phone land in the same file.

Marks remember the device (mobile < 768px, tablet < 1024px, desktop) and only show at that size, so desktop and mobile notes don't overlap.

## Notes

- **Text**: type in the box.
- **Images**: 📎 to attach, or paste a screenshot straight into the note.
- **✂ Snip**: grab a region of the screen (desktop browsers; phones can attach from the gallery instead).
- Click a numbered mark to edit it. Marks are kept in the browser until you send them, so a reload won't lose them.

## What Claude gets

Everything is saved to `markback/feedback.md` in your project, plus `markback/images/`:

```markdown
## #3 · mobile 390×844 · `/pricing`

- **Status:** open
- **Mark:** box at (16, 420), 358×120px
- **Element:** `#plans > div.card:nth-of-type(2)`
- **HTML:** `<div class="card featured">`
- **Text:** `Pro $19/month`

> The cards overlap here, stack them with some space

![](images/mx79a1c2d3.png)
```

The selector, HTML and text let Claude find the right code quickly. Markback looks through see-through overlays (background videos, glows, `pointer-events: none` decorations) to the thing you actually marked, and lists the elements around it too. Claude marks each item `done` with a note on what changed, and asks if something is unclear.

## Without the skill

You can run the pieces yourself from your project folder:

- `npx github:akash-sg/markback 3000` opens your dev site (port or URL) at http://localhost:4747 with the toolbar on it.
- `npx github:akash-sg/markback wait` waits for the next **Send to Claude**, prints those notes and exits. Run it in the background from any agent and the notes come back to it.
- Notes are always saved to `markback/feedback.md` too, so nothing is lost if no chat is listening.

Run `npx github:akash-sg/markback` without a port and open http://localhost:4747 for:

- a **script tag** to add to your site in development: `<script src="http://localhost:4747/__markback/markback.js"></script>`
- a **bookmarklet** you can click on any page

## Good to know

- Markback listens on your local network so your phone can reach it. Use `HOST=127.0.0.1` to keep it on this computer only, and `PORT=5000` to change the port.
- You can also pass a full URL: `npx github:akash-sg/markback http://localhost:5173`.
- Hot reload keeps working through Markback.
- Add `markback/` to `.gitignore` if you don't want to commit your notes.

## License

MIT
