#!/usr/bin/env node
// Deals three concrete design directions, so the design does not start from the usual default.
// Usage: node deal.mjs <page|app> [--keep-brand] [--seed N]
//   page: landing page, marketing, portfolio, report.  app: dashboard, tool, desktop app, terminal UI.
//   --start A --out index.html (with the same kind and --seed): writes a starter file for direction A.
//   --keep-brand: the project already has colours and fonts; deal only layout and idea.
import { existsSync, writeFileSync } from "node:fs"
const args = process.argv.slice(2)
const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined)
const kind = args[0]
if (!["page", "app"].includes(kind)) {
  console.error("Usage: node deal.mjs <page|app> [--keep-brand] [--seed N]")
  process.exit(2)
}
let seed = args.includes("--seed") ? Number(args[args.indexOf("--seed") + 1]) : Math.floor(Math.random() * 1e9)
const shown = seed
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
const pick3 = (list) => {
  const rest = [...list]
  return [0, 1, 2].map(() => rest.splice(Math.floor(random() * rest.length), 1)[0])
}

const layouts = {
  page: [
    ["Type as the picture", "The product name or one word fills the full width (font-size about 22vw, line-height .8) and is cropped by the bottom of the first screen. All other text is small and sits on a 12-column grid around it. No hero image, no centred stack."],
    ["Ledger", "The whole page is one ruled table: hairline rows, a narrow left column with labels, a wide right column with content. The headline is the first row, prices and proof are later rows. One row opens to full height with the picture in it."],
    ["Side spine", "A fixed vertical band (18vw) on the left holds the name rotated 90 degrees and the main action. Content scrolls in the remaining 82vw in wide and narrow blocks that alternate which edge they touch."],
    ["Poster stack", "Each section is a full-screen poster with one idea and its own background colour from the palette. Text sits in a different corner each time. Sections use position: sticky so the next one slides over the last."],
    ["Cross-section", "One tall drawing in SVG runs down the whole page (ground, building, cup, machine, route) and the text is attached to it at the matching height with thin leader lines. Scrolling travels through the drawing."],
    ["Specimen sheet", "Items are laid out like labelled specimens: big shape or drawing, tiny caption with code, date, place, weight. Uneven 6-column grid where items span 1, 2 or 3 columns and leave deliberate empty cells."],
    ["One sentence", "The first screen is one long sentence of 25 to 40 words at about 5vw, left aligned, running edge to edge. Key words in it are controls or links with inline drawings or live values. The rest of the page answers that sentence."],
    ["Split at 38 percent", "Two columns, 38/62, with different backgrounds that never line up horizontally: the left scrolls through text, the right holds a sticky visual that changes with each text block."],
    ["Timeline", "The page is a horizontal axis with real times or dates along the top. Blocks start and end at their true position on it. The offer sits at the point in time when the customer needs it."],
    ["Packaging", "The page looks like the unfolded box or label of the product: panels, fold lines, batch number, instructions, a large mark across two panels. Each panel is one section."],
  ],
  app: [
    ["Time is the canvas", "A horizontal time axis fills the screen, with one row per person, place or job. Now is a vertical line. Items are bars at their real start and length, and problems are gaps you can see. Details open inside the row. No sidebar, no stat cards."],
    ["The place itself", "The main area is a simplified plan of the real place or system in SVG (floor, route, pipeline, network). Status is shown on the shapes by fill and size. A 300px strip on the right explains the selected shape."],
    ["Departures board", "Full-width rows in large type (28px and up), sorted by what needs action first. Rows shrink in size as urgency falls: the first is 96px high, the last 32px. Only the top row shows its actions."],
    ["One thing at a time", "The most urgent item takes 60 percent of the screen with its decision and two or three answers. The rest wait as a thin queue along the bottom edge. Finishing one brings in the next."],
    ["Dense matrix", "People or places down, hours or stages across, one cell each, no card borders. Cells use fill level instead of badges. Row and column totals sit in the margins. The selected cell grows in place to show its details."],
    ["Two sides", "Left is need, right is supply. Lines join what is matched, and what is unmatched stays without a line. The work is making lines. The middle column shows the effect of a match before you confirm it."],
    ["Ledger with margins", "One reading column of entries in time order, like a logbook, with wide margins. Numbers and flags stand in the left margin, actions in the right. Totals are written as sentences, not cards."],
    ["Strips", "Each unit is a full-width horizontal strip, 72px high, with a small continuous chart running through it. All strips share one x axis, so problems line up vertically. Hovering moves one crosshair through all strips."],
    ["Big number, small world", "One number that answers the main question fills the top left at 160px or more. Its causes are listed right beside it as adjustable rows. Changing a row changes the number."],
  ],
}
const type = [
  ["Bricolage Grotesque 800 for display, Instrument Sans 400/600 for text", "Bricolage+Grotesque:opsz,wght@12..96,800&family=Instrument+Sans:wght@400;600"],
  ["Anton for display in capitals, Archivo 400/600 for text", "Anton&family=Archivo:wght@400;600"],
  ["Gloock for display, Figtree 400/600 for text", "Gloock&family=Figtree:wght@400;600"],
  ["Unbounded 700 for display (keep it short), Onest 400/600 for text", "Unbounded:wght@700&family=Onest:wght@400;600"],
  ["Syne 800 for display, Hanken Grotesk 400/600 for text", "Syne:wght@800&family=Hanken+Grotesk:wght@400;600"],
  ["Big Shoulders Display 800 for display, Public Sans 400/600 for text", "Big+Shoulders+Display:wght@800&family=Public+Sans:wght@400;600"],
  ["Young Serif for display, Karla 400/700 for text", "Young+Serif&family=Karla:wght@400;700"],
  ["Familjen Grotesk 700 for display, Newsreader 400 for text", "Familjen+Grotesk:wght@700&family=Newsreader:opsz,wght@6..72,400"],
  ["Rubik Mono One for display (few words), Rubik 400/600 for text", "Rubik+Mono+One&family=Rubik:wght@400;600"],
  ["Bodoni Moda 700 italic for display, Schibsted Grotesk 400/600 for text", "Bodoni+Moda:ital,opsz,wght@1,6..96,700&family=Schibsted+Grotesk:wght@400;600"],
  ["Red Hat Mono 500 for display and numbers, Red Hat Text 400/600 for text", "Red+Hat+Mono:wght@500&family=Red+Hat+Text:wght@400;600"],
]
// name, background, surface, ink, muted ink, accent, ink on accent, second colour
const palette = [
  ["Safety orange on cold grey", "#D9DEDF", "#EEF1F1", "#14191B", "#485459", "#F24A00", "#14191B", "#1D5B6B"],
  ["Pine and signal pink", "#0F2F27", "#17423A", "#F2EFE4", "#A9C4B8", "#FF8FB8", "#0F2F27", "#E9C46A"],
  ["Lemon paper, ink blue", "#F6E94B", "#FFF7A6", "#14206B", "#3C478A", "#14206B", "#F6E94B", "#E0452B"],
  ["Night blue and sodium light", "#0B1430", "#152148", "#EAF0FF", "#9FB0DB", "#FFB000", "#0B1430", "#5BD1C4"],
  ["Brick and sky", "#A63A24", "#8C2E1B", "#FFF1E6", "#FFD3BF", "#A9DDF3", "#3A120A", "#FFC94D"],
  ["Hospital mint and oxblood", "#CFE8DC", "#E6F4ED", "#3B0A18", "#6B3A47", "#8E1537", "#FFFFFF", "#1F6F5C"],
  ["White, black, one green", "#FFFFFF", "#F0F2EF", "#0A0A0A", "#565B56", "#00A651", "#0A0A0A", "#0A0A0A"],
  ["Lilac concrete", "#C9C2D6", "#DEDAE7", "#1C1530", "#4B4363", "#1C1530", "#E8FF5A", "#D1396A"],
  ["Cobalt field", "#1F3FD6", "#1732B0", "#FFFFFF", "#CBD5FF", "#FFE14A", "#111C5C", "#FF8D6B"],
  ["Clay, moss, bone", "#E3D9C6", "#F0E9DB", "#26301B", "#59624A", "#4C6B1F", "#FFFFFF", "#B4472A"],
  ["Graphite and hot coral", "#232528", "#303338", "#F5F3EF", "#B3B7BC", "#FF6A55", "#232528", "#8FD0FF"],
]
const ideas = [
  "Real data becomes the picture: draw the product's own numbers (heights, hours, distances, counts) at large scale as the main visual.",
  "Borrow the form of a paper object from this trade (ticket, logbook, seed packet, chart, dispatch slip) and use its real structure, not only its texture.",
  "Scale shock: one ordinary detail of the subject is shown enormous, next to very small, precise text.",
  "One line does all the work: a single continuous SVG path starts in the first screen and becomes a border, a chart and an illustration further on.",
  "Build a small alphabet of 6 to 9 simple SVG shapes from things in this trade and use it everywhere instead of icons and photos.",
  "The page knows the time: colour, order and wording depend on the current hour in the place where the user works.",
  "Say it in the users' own words: use the short phrases these people really say as labels and headings.",
  "Show the absence: missing, sold out or empty things stay visible as outlines that keep their full size.",
  "One control changes everything: a single slider or switch changes the whole view, and it is the first thing people touch.",
]

const [L, T, P, I] = [layouts[kind], type, palette, ideas].map(pick3)
const keep = args.includes("--keep-brand")
const start = option("--start")
if (start) {
  const i = "ABC".indexOf(start.toUpperCase())
  const out = option("--out") ?? "index.html"
  if (i < 0 || start.length !== 1 || !args.includes("--seed")) {
    console.error("Use --start A, B or C together with the --seed that the deal printed.")
    process.exit(2)
  }
  if (existsSync(out)) {
    console.error(`${out} already exists. Edit it, or choose another --out.`)
    process.exit(1)
  }
  const [, bg, surface, ink, muted, accent, on, second] = P[i]
  const face = (part) => decodeURIComponent(part.split(":")[0].replace(/\+/g, " "))
  const [display, text] = T[i][1].split("&family=").map(face)
  const parts = kind === "page" ? ["first-screen", "section-2", "section-3", "section-4", "closing"] : ["main-view", "detail", "actions"]
  writeFileSync(out, `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TITLE</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${T[i][1].replace(/&/g, "&amp;")}&amp;display=swap">
<style>
:root{--bg:${bg};--surface:${surface};--ink:${ink};--muted:${muted};--accent:${accent};--on-accent:${on};--second:${second};
--display:"${display}",sans-serif;--text:"${text}",sans-serif}
*{box-sizing:border-box;margin:0}
html,body{overflow-x:clip}
body{background:var(--bg);color:var(--ink);font:400 17px/1.5 var(--text)}
h1,h2,h3{font-family:var(--display);line-height:.95;text-wrap:balance;overflow-wrap:break-word}
button,input,select{font:inherit;color:inherit}
a{color:inherit}
svg,img{display:block;max-width:100%}
:focus-visible{outline:3px solid var(--accent);outline-offset:3px}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
${parts.map((x) => `/* css ${x} */`).join("\n")}
/* css phone */
</style>
</head>
<body>
${parts.map((x) => `<!-- ${x} -->`).join("\n")}
<script>
/* script */
</script>
</body>
</html>
`)
  console.log(`Wrote ${out} for ${L[i][0]}. Now replace <!-- ${parts[0]} --> and /* css ${parts[0]} */ with the real thing, in your next reply.`)
  process.exit(0)
}
console.log(`Three directions (seed ${shown}). Choose one, or combine a layout with another idea. Do not water it down.\n`)
for (let i = 0; i < 3; i++) {
  console.log(`## ${"ABC"[i]}. ${L[i][0]}`)
  console.log(`Layout: ${L[i][1]}`)
  console.log(`Idea: ${I[i]}`)
  if (!keep) {
    const [name, bg, surface, ink, muted, accent, on, second] = P[i]
    console.log(`Type: ${T[i][0]}`)
    console.log(`  https://fonts.googleapis.com/css2?family=${T[i][1]}&display=swap`)
    console.log(`Palette: ${name}`)
    console.log(`  --bg:${bg}; --surface:${surface}; --ink:${ink}; --muted:${muted}; --accent:${accent}; --on-accent:${on}; --second:${second};`)
  }
  console.log("")
}
if (!keep) console.log(`Next: node ${process.argv[1]} ${kind} --seed ${shown} --start A --out index.html   (or B, C)`)
if (keep) console.log("Keep the project's own colours, fonts and components. Change only layout, scale, order and the idea.")
