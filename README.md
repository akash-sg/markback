<p align="center"><img src="logo.svg" width="72" alt="Redline logo"></p>

<h1 align="center">Redline</h1>

<p align="center">Mark up the website you're building, then let Claude Code fix it.</p>

Open your dev site, drop pins, boxes and arrows on what's wrong, write a note (with images or a screen snip if you like), and press **Send to Claude**. Then type `/redline` in Claude Code and it works through your notes. It works for desktop and mobile layouts, including on a real phone.

No dependencies, no account, nothing to add to your code.

## Quick start

In your project folder, with your dev server running (say on port 3000):

```bash
npx github:akash-sg/redline 3000
```

1. Open **http://localhost:4747**. That's your site with the Redline toolbar on it.
2. Pick 📍 pin, ▭ box or ↗ arrow, mark the page, and type what should change.
3. Press **Send to Claude**, then type **`/redline`** in Claude Code.

That's it. The first run adds the `/redline` command to your project (`.claude/commands/redline.md`).

## On your phone

The terminal prints a **Phone** address such as `http://192.168.1.8:4747`. Open it on a phone on the same Wi-Fi and mark up the real mobile layout. Notes from your phone land in the same file.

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

The selector, HTML and text let Claude find the right code quickly. `/redline` fixes each open item, marks it `done` with a note on what changed, and asks if something is unclear.

## Other ways to load the toolbar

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
