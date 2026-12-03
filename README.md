<p align="center"><img src="logo.svg" width="72" alt="Redline logo"></p>

<h1 align="center">Redline</h1>

<p align="center">Mark up the website you're building, then let Claude Code fix it.</p>

Type `/redline` in a Claude Code chat and your site opens with a markup toolbar. Drop pins, boxes and arrows on what's wrong, write a note (with images or a screen snip if you like), and press **Send to Claude**. The notes land back in **that same chat**, Claude fixes them, and it keeps listening for your next round. It works for desktop and mobile layouts, including on a real phone.

No dependencies, no account, nothing to add to your code.

## Quick start

**Once:** install the skill (needs Node 18+):

```bash
npx github:akash-sg/redline install
```

**Then, in any project:** open Claude Code and type

```
/redline
```

or just say "open this site in redline". Claude starts your dev server if needed, opens the site with the toolbar on it, and waits.

1. Pick 📍 pin, ▭ box or ↗ arrow, mark the page, and type what should change.
2. Press **Send to Claude**. The toast says "Check your chat".
3. Claude fixes each note in that chat, then listens for the next round. Reload the page to see the fixes.

Say "stop redline" (or `/redline stop`) when you're done.

## On your phone

Claude also gives you a **Phone** address such as `http://192.168.1.8:4747`. Open it on a phone on the same Wi-Fi and mark up the real mobile layout. Notes from your phone land in the same file.

Marks remember the device (mobile < 768px, tablet < 1024px, desktop) and only show at that size, so desktop and mobile notes don't overlap.

## Notes

- **Text**: type in the box.
- **Images**: 📎 to attach, or paste a screenshot straight into the note.
- **✂ Snip**: grab a region of the screen (desktop browsers; phones can attach from the gallery instead).
- Click a numbered mark to edit it. Marks are kept in the browser until you send them, so a reload won't lose them.

## What Claude gets

Everything is saved to `redline/feedback.md` in your project, plus `redline/images/`:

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

The selector, HTML and text let Claude find the right code quickly. Redline looks through see-through overlays (background videos, glows, `pointer-events: none` decorations) to the thing you actually marked, and lists the elements around it too. Claude marks each item `done` with a note on what changed, and asks if something is unclear.

## Without the skill

You can run the pieces yourself from your project folder:

- `npx github:akash-sg/redline 3000` opens your dev site (port or URL) at http://localhost:4747 with the toolbar on it.
- `npx github:akash-sg/redline wait` waits for the next **Send to Claude**, prints those notes and exits. Run it in the background from any agent and the notes come back to it.
- Notes are always saved to `redline/feedback.md` too, so nothing is lost if no chat is listening.

Run `npx github:akash-sg/redline` without a port and open http://localhost:4747 for:

- a **script tag** to add to your site in development: `<script src="http://localhost:4747/__redline/redline.js"></script>`
- a **bookmarklet** you can click on any page

## Good to know

- Redline listens on your local network so your phone can reach it. Use `HOST=127.0.0.1` to keep it on this computer only, and `PORT=5000` to change the port.
- You can also pass a full URL: `npx github:akash-sg/redline http://localhost:5173`.
- Hot reload keeps working through Redline.
- Add `redline/` to `.gitignore` if you don't want to commit your notes.

## License

MIT
