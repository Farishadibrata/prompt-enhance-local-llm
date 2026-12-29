---
name: ui-debug
description: Finds and fixes visual and styling problems by measuring them. Load it whenever the user attaches or points to a UI screenshot, says something looks off, wrong, ugly, misaligned, cut off or "still the same", asks to match a design or reference, or asks to build or restyle a screen, web page, desktop app or terminal UI.
---

# UI debug

Your eyesight is weak on geometry. From a screenshot you can read text and layout, but you misjudge edges, gaps, sizes, radii and faint colours, and you may report differences that are not there. Thinking longer does not fix this. Measure instead.

`SKILL_DIR` below is the folder that holds this file.

## 1. Say what the user sees

Write one or two lines: the element they mean, and what is wrong with it. The user's words outrank your reading of the image. If they say it still looks wrong, it is wrong: find what differs. Do not argue that the change was applied.

## 2. Measure

**Web page or HTML** (dev server URL or file):

```
node SKILL_DIR/scripts/ui-check.mjs <url|file.html> [--width 1440] [--height 900] [--selector ".main"]
```

It prints measured findings (misaligned, size, spacing, style, clipped, overflow, overlap, contrast) and saves a screenshot. Run it at `--width 390` too if the page must work on phones. Findings are facts, but some differences are intentional: fix those that match the complaint or are clearly mistakes.

To check an element you suspect, add `--inspect "<css selector>"` (repeatable). It prints position, size, padding, radius, font and colours of every match. Do not write your own measuring script. If the numbers are equal, the elements are equal, whatever the image looks like: drop that suspicion.

This replaces looking closely at the image. When the findings explain the complaint, go straight to step 3. Do not zoom as well.

**Desktop app, terminal UI, or only a screenshot** (nothing `ui-check` can open):

```
node SKILL_DIR/scripts/shot-check.mjs <image> [--area X,Y,W,H] [--list]
```

Run it before you open the image, because your first impression of the image creates false suspicions. It measures boxes and text in the image and prints the odd ones out: position, size, gap, radius, padding, table column alignment, cut-off text and contrast. Trust its verdict. It does not measure things drawn over each other: look at the image once for that. `--list` prints every box, to compare two you suspect. `--area` is in percent of the image.

To look closer at one spot, or to compare with a reference picture:

```
SKILL_DIR/scripts/zoom.sh <image> <X,Y,W,H>
SKILL_DIR/scripts/zoom.sh --compare <image> <reference> <X,Y,W,H>   # current on top, reference below
```

The tool allows three zooms per image, and usually you need none. Report what was measured, plus overlapping parts you can see. Everything else you only suspect is probably not real: leave it out. "No visible defects" is a valid answer. Do not write pixel scripts.

For a reference in HTML, take exact colours, spacing and sizes from its CSS, not from its picture.

If the user only asked what is wrong, answer now: the findings in plain words, and nothing you could not measure or clearly see. Do not read the scripts' source.

## 3. Find the cause in code

Find the rule or component that produces the measured value. If the screen shows none of your last change, check first that the user runs the build you changed.

## 4. Fix

Change the smallest thing that corrects the measured value. Reuse the project's existing tokens, components and spacing steps. No redesign, no new dependencies, no unrelated cleanup.

## 5. Check

Run the same measurement again and look at the new screenshot. Finish only when the finding is gone and no new one appeared. Report before and after values, such as "card top edge 93px, now 84px". If you could not render the result, say that plainly.

## Building a new screen

1. Look at one or two existing screens in the project and list their colours, font sizes, spacing steps, radii and components. Use only those. With no existing design, choose before coding: one accent colour, three text sizes, spacing in multiples of 4, one radius.
2. Build the plain version first, with real content, then empty, loading and error states if the screen needs them.
3. Do steps 2 and 5 on it. No gradients, glow, emoji icons or decorative cards unless asked.
