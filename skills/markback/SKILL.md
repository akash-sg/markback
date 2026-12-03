---
name: markback
description: Open the website being built in Markback, a browser markup toolbar (select elements, pins, boxes, arrows, freehand drawing, copy references from other websites, notes, images, screen snips) whose notes come back to this chat to be fixed. Use when the user says /markback, "open markback", "let me mark up the site", "I want to review the site and give you feedback", or asks to annotate or comment on their site visually, on desktop or mobile, or to use another website as a reference.
argument-hint: "[dev server port or URL] | stop"
---

Markback is a markup toolbar on top of the user's dev site. They mark things up in the browser and press **Send to Claude**; the notes arrive here as the output of a background `wait` command. Run this loop:

## 1. Start Markback (skip what is already running)

- Check whether Markback is up: request `http://localhost:4747/__markback/markback.js`. If it answers, go to step 2.
- Find the dev site: use `$ARGUMENTS` if it is a port or URL. Otherwise read the project (package.json scripts, framework config, `.claude/launch.json`) for the dev command and port. If nothing is listening on that port, start the dev server **in the background**.
- From the project root, start **in the background**: `npx -y github:akash-sg/markback <port or URL>`
- Open `http://localhost:4747` for the user: in your built-in browser pane if you have one, otherwise give them the link. Also give the **Phone** link Markback prints, for checking on a real phone on the same Wi-Fi.

## 2. Listen for notes

Start **in the background**: `npx -y github:akash-sg/markback wait`

Tell the user in one or two lines: mark up the page (select elements, pin, box, arrow, freehand), add notes and images, press **Send to Claude**, and the notes come back to this chat. To copy a reference from any other website, they click the Markback browser extension there and use the copy-reference tool. If they don't have the extension yet: `npx github:akash-sg/markback install` prints the one-time setup. Then end your turn. Do not poll; the background command finishing wakes you.

If `markback/feedback.md` already has items with Status `open`, mention how many and offer to fix those now too.

## 3. When the wait command finishes

Its output holds the new notes. For each one:

1. Read every linked image.
2. Find the code. Search the source for the **Text**, the classes or id in **Element** and **Also under it**, and the attributes in **HTML**. The page path tells you which route. The device and width tell you which breakpoint.
3. Read the **Mark**: a selected element is exactly that element; a pin is the spot; a box is the region; a freehand drawing circles or scribbles on what matters; an arrow points at the thing at its tip. If the element doesn't match what the note describes, trust the note and the mark position.
4. Make the change. Fix it at that breakpoint without breaking the others.
   A **reference** note was copied from another website: its screenshot, **Styles** and **HTML** are the model, and the note says where on the user's site to apply it (if it doesn't say, ask). Recreate the look in the project's own code and conventions: match fonts, colors, sizes, spacing, radius and shadows, but don't paste the other site's markup, class names or assets wholesale, and never edit or fetch the other site. Reference notes and fix notes sent together usually go together ("make #2 look like #3").
5. In `markback/feedback.md`, set the item's Status to `done` and add `- **Fix:** <what you changed, file:line>`. If a note is unclear, leave it `open`, add `- **Question:** ...`, and ask the user.

Then reply with a short list (item, what changed), tell the user to reload the page to see it, and **start the wait command again in the background** (step 2) so the next round comes back here too.

## Stop

If `$ARGUMENTS` is `stop`, or the user says they are done: stop the background Markback server and wait command you started.
