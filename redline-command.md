---
description: Fix the open notes you left on your site with Redline (redline/feedback.md)
---

Read `redline/feedback.md`. For each item whose **Status** is `open`:

1. Look at every image it links. Paths are relative to the `redline/` folder.
2. Find the code. Search the source for the **Text**, the classes or id in **Element**, and the attributes in **HTML**. The page path tells you which route or file. The device and width tell you which breakpoint the note is about.
3. Read the **Mark**: a pin is the spot, a box is the region, an arrow points at the thing at its tip.
4. Make the change the note asks for. Fix it at that breakpoint without breaking the others.
5. In `redline/feedback.md`, set the item's Status to `done` and add a line `- **Fix:** <what you changed, file:line>`.

If a note is unclear, leave it `open` and add `- **Question:** ...` under it instead of guessing.

End with a short list: item number, what you changed, and anything still open.
