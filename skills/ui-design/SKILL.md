---
name: ui-design
description: Designs new screens and pages that do not look generated. Load it when the user asks to design, create, redesign or restyle a page, screen, app or dashboard, or says a design is boring, generic, bland, ugly or not creative. For finding a specific visual bug use ui-debug instead.
---

# UI design

Your first idea for a screen is the most common one: a sidebar with rounded cards, a centred headline with two buttons, three feature boxes. It is what makes work look generated. So you do not start from your first idea. You are dealt directions, choose one, and build it fully.

`SKILL_DIR` is the folder that holds this file.

## The rule that matters most: write early

You lose hours by drafting the page in your head. Do not write HTML, CSS or coordinates in your thinking. Think at most a few sentences, then put the code in the file, where you can see it and change it. Every reply from step 2 on contains a tool call that changes the file. A rough section in the file beats a perfect one in your thoughts.

Do not load other design skills, and do not explore the folder first unless there is an existing project.

## 1. Deal

```
node SKILL_DIR/scripts/deal.mjs page                # landing page, marketing, portfolio, report
node SKILL_DIR/scripts/deal.mjs app                 # dashboard, tool, desktop app, terminal UI
node SKILL_DIR/scripts/deal.mjs app --keep-brand    # the project already has colours and fonts
```

Run it once, as your first action. Choose the direction that is furthest from what every competitor has and still lets the user do their main task. In at most five lines, say: which one, what the first screen shows, and which concrete thing from the users' world (an object, place, word or number) carries the idea.

## 2. Start the file

Run the `--start` command that the deal prints. It writes a working file with the fonts, colours and marked places. In a project with its own framework, use its files instead.

## 3. Build in small edits

One part per reply, 40 to 120 lines, each replacing one marked place and its CSS. First screen first, then the others, then the phone layout.

- Follow the dealt layout literally, sizes included. If it says no sidebar, there is no sidebar.
- Use real words, names and numbers. No invented reviews, awards or customer counts. If you must assume a price, place or name, pick a plausible one and list it for the user at the end.
- The biggest thing on the first screen is at least five times the size of the smallest.
- Draw what the idea needs in inline SVG or CSS. It must show the subject itself, and simple bold shapes are better than detailed ones. Abstract blobs, glows and gradient meshes do not count.
- The idea runs through the whole page, not only the first screen. Every section has one big thing: a drawing, a number, a word or a full-width field of `--accent` or `--ink`. A heading with a plain table or list under it is not a section yet.
- Each section has a different structure from the one above it, and at least two sections have their own background colour, edge to edge.
- One moving thing at most, tied to the idea.
- Controls work: a button that says reassign changes the screen.
- Do not use: rows of equal rounded cards, pill badges as decoration, small capitals labels above headings, emoji or icon-in-a-square lists, purple gradients, centred hero text with two buttons.
- At 390 wide, rethink the layout; do not just shrink it.

## 4. Look and correct, once

```
node SKILL_DIR/../ui-debug/scripts/ui-check.mjs index.html --full --out shots
node SKILL_DIR/../ui-debug/scripts/ui-check.mjs index.html --width 390 --height 844 --full --out shots
```

Fix every squeezed, edge, contrast, clipped, overflow and overlap finding, except overlaps the direction asked for. Then open the desktop parts and the first phone part, and answer in one line each:

1. With the name covered, could this page belong to another company? If yes, make the idea larger, not the decoration.
2. Which section is the plainest? Give it its one big thing.
3. Is anything empty, broken or hard to read?

Make those fixes in one round, run the check once more, and stop. Do not study the scripts and do not start a second round. Tell the user the concept in two sentences, what you assumed, and that they can ask for another deal.
