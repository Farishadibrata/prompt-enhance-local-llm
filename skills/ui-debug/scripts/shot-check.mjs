#!/usr/bin/env node
// Measures boxes and text in a screenshot and reports the odd ones out. Works on any flat UI image.
// Usage: node shot-check.mjs <image> [--area X,Y,W,H in percent] [--list]
import { spawnSync } from "node:child_process"
import { existsSync } from "node:fs"

const args = process.argv.slice(2)
const file = args[0]
if (!file || file.startsWith("--") || !existsSync(file)) {
  console.error(file && !file.startsWith("--") ? `No such file: ${file}` : "Usage: node shot-check.mjs <image> [--area X,Y,W,H in percent] [--list]")
  process.exit(2)
}
const run = (a) => {
  const r = spawnSync("magick", a, { maxBuffer: 2 ** 30 })
  if (r.error || r.status) {
    console.error(r.error ? "ImageMagick is missing: brew install imagemagick" : String(r.stderr).slice(0, 300))
    process.exit(1)
  }
  return r.stdout
}
const [fullW, fullH] = String(run(["identify", "-format", "%w %h", `${file}[0]`])).split(" ").map(Number)
const area = (args.includes("--area") ? args[args.indexOf("--area") + 1] : "0,0,100,100").split(",").map(Number)
if (area.length !== 4 || area.some((n) => !(n >= 0 && n <= 100)) || !area[2] || !area[3]) {
  console.error("Use --area X,Y,W,H as percent of the image (0-100), not pixels.")
  process.exit(2)
}
const [ox, oy] = [Math.floor((fullW * area[0]) / 100), Math.floor((fullH * area[1]) / 100)]
const W = Math.min(fullW - ox, Math.floor((fullW * area[2]) / 100))
const H = Math.min(fullH - oy, Math.floor((fullH * area[3]) / 100))
const rgb = run([`${file}[0]`, "-crop", `${W}x${H}+${ox}+${oy}`, "+repage", "-alpha", "remove", "-depth", "8", "rgb:-"])
const S = fullW >= 2000 ? 2 : 1 // Retina screenshots have two pixels per point.
const N = W * H
const color = new Uint32Array(N)
for (let i = 0; i < N; i++) color[i] = (rgb[i * 3] << 16) | (rgb[i * 3 + 1] << 8) | rgb[i * 3 + 2]

// Connected regions. same(a, b) decides whether two pixels join.
function regions(member, same, diagonal) {
  const label = new Int32Array(N).fill(-1)
  const list = []
  const stack = new Int32Array(N)
  for (let start = 0; start < N; start++) {
    if (label[start] >= 0 || !member(start)) continue
    const id = list.length
    const g = { id, l: W, t: H, r: 0, b: 0, n: 0, color: color[start] }
    let top = 0
    stack[top++] = start
    label[start] = id
    while (top) {
      const p = stack[--top]
      const x = p % W
      const y = (p - x) / W
      g.n++
      if (x < g.l) g.l = x
      if (x > g.r) g.r = x
      if (y < g.t) g.t = y
      if (y > g.b) g.b = y
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if ((!dx && !dy) || (!diagonal && dx && dy)) continue
          const [nx, ny] = [x + dx, y + dy]
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
          const q = ny * W + nx
          if (label[q] < 0 && member(q) && same(p, q)) {
            label[q] = id
            stack[top++] = q
          }
        }
    }
    g.w = g.r - g.l + 1
    g.h = g.b - g.t + 1
    list.push(g)
  }
  return { label, list }
}
const flat = regions(() => true, (a, b) => color[a] === color[b], false)
const isBox = flat.list.map((g) => g.w >= 20 * S && g.h >= 12 * S && g.n >= g.w * g.h * 0.45)
const boxes = flat.list.filter((g) => isBox[g.id] && (g.w < W * 0.98 || g.h < H * 0.98))
for (const g of boxes) {
  let x = g.l
  while (x < g.r && flat.label[g.t * W + x] !== g.id) x++
  g.radius = x - g.l <= Math.min(g.w, g.h) / 2 + S ? x - g.l : null // Covered corner: unknown.
}
const hex = (c) => "#" + c.toString(16).padStart(6, "0")

// Text: small marks that are not part of any flat box, joined into runs.
const ink = regions((i) => !isBox[flat.label[i]], () => true, true)
const glyphs = ink.list.filter((g) => g.h >= 5 * S && g.h <= 40 * S && g.w <= 60 * S && g.n >= 6 * S).sort((a, b) => a.l - b.l)
const texts = []
for (const g of glyphs) {
  const t = texts.findLast((t) => g.l - t.r <= 7 * S && g.l >= t.l && Math.min(t.b, g.b) - Math.max(t.t, g.t) > 0.4 * Math.min(t.b - t.t, g.h))
  if (!t) texts.push({ l: g.l, t: g.t, r: g.r, b: g.b })
  else Object.assign(t, { r: Math.max(t.r, g.r), t: Math.min(t.t, g.t), b: Math.max(t.b, g.b) })
}

const findings = []
const at = (g) => `x=${g.l + ox} y=${g.t + oy} ${g.r - g.l + 1}x${g.b - g.t + 1}`
const near = (a, b, tol = S) => Math.abs(a - b) <= tol
const odd = (all, value, label) => {
  const els = all.filter((g) => value(g) != null)
  if (els.length < 3) return
  const v = els.map(value)
  const counts = v.map((a) => v.filter((b) => near(a, b)).length)
  const top = Math.max(...counts)
  if (top === els.length || top <= els.length / 2) return
  const usual = v[counts.indexOf(top)]
  els.forEach((g, i) => {
    if (!near(v[i], usual)) findings.push(`box ${at(g)} ${hex(g.color)}: ${label} is ${v[i]}; ${top} of ${els.length} similar boxes have ${usual}`)
  })
}

// Similar boxes in one row or one column.
const like = (a, b) => a.color === b.color && Math.min(a.w, b.w) / Math.max(a.w, b.w) > 0.6 && Math.min(a.h, b.h) / Math.max(a.h, b.h) > 0.6
const groups = (test) => {
  const left = new Set(boxes)
  const out = []
  for (const g of boxes) {
    if (!left.has(g)) continue
    const set = boxes.filter((b) => left.has(b) && test(g, b))
    set.forEach((b) => left.delete(b))
    if (set.length > 1) out.push(set)
  }
  return out
}
const rowSets = groups((a, b) => like(a, b) && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.5 * Math.min(a.h, b.h))
const columnSets = groups((a, b) => like(a, b) && Math.min(a.r, b.r) - Math.max(a.l, b.l) > 0.5 * Math.min(a.w, b.w))
const gaps = (set, from, to, word) => {
  const s = [...set].sort((a, b) => a[from] - b[from])
  const [c1, c2] = from === "t" ? ["l", "r"] : ["t", "b"]
  const filled = (a, b) => boxes.some((x) => x !== a && x !== b && x[from] > a[to] && x[to] < b[from] && Math.min(x[c2], a[c2]) - Math.max(x[c1], a[c1]) > 0)
  if (s.slice(1).some((g, i) => filled(s[i], g))) return
  const d = s.slice(1).map((g, i) => g[from] - s[i][to] - 1)
  if (d.length < 2) return
  const usual = [...d].sort((a, b) => a - b)[Math.floor((d.length - 1) / 2)]
  d.forEach((v, i) => {
    if (v > usual + 3 * S && v < usual * 6 + 40 * S) findings.push(`box ${at(s[i + 1])} ${hex(s[i + 1].color)}: gap ${word} it is ${v}; the usual gap in this group is ${usual}`)
  })
}
const inset = (g) => {
  const inside = texts.filter((t) => t.l > g.l && t.r < g.r && t.t >= g.t && t.b <= g.b)
  return inside.length ? Math.min(...inside.map((t) => t.l)) - g.l : null
}
for (const set of rowSets) {
  odd(set, (g) => g.t, "top edge")
  odd(set, (g) => g.h, "height")
  odd(set, (g) => g.radius, "corner radius (approx.)")
  gaps(set, "l", "r", "left of")
}
for (const set of columnSets) {
  odd(set, (g) => g.l, "left edge")
  odd(set, (g) => g.w, "width")
  odd(set, (g) => inset(g), "space before its text")
  odd(set, (g) => g.radius, "corner radius (approx.)")
  gaps(set, "t", "b", "above")
}
// Text that runs into the right edge of its control.
for (const t of texts) {
  if (t.r - t.l < 16 * S) continue // Corner pixels, not text.
  const g = boxes.find((g) => g.h <= 60 * S && t.t >= g.t && t.b <= g.b && t.l - g.l >= 6 * S && Math.abs(t.r - g.r) <= 2 * S)
  if (g) findings.push(`text ${at(t)}: runs into the right edge of its box ${at(g)}, with ${t.l - g.l} of space on the left; it is probably cut off`)
}
// Two controls side by side, any colour.
const controls = boxes.filter((g) => g.h >= 20 * S && g.h <= 60 * S && g.w <= 240 * S)
for (const a of controls)
  for (const b of controls)
    if (b.l > a.r && b.l - a.r < 24 * S && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 0.6 * Math.min(a.h, b.h) && Math.abs(a.h - b.h) > 3 * S)
      findings.push(`boxes ${at(a)} and ${at(b)} sit side by side but their heights are ${a.h} and ${b.h}`)

// Table columns: rows of text where one row misses an edge that the others share.
const lines = []
for (const t of [...texts].sort((a, b) => a.t + a.b - b.t - b.b)) {
  const mid = (t.t + t.b) / 2
  const line = lines.findLast((l) => Math.abs(l.mid - mid) <= 5 * S)
  line ? line.items.push(t) : lines.push({ mid, items: [t] })
}
// A table row shares most of its text edges with other rows.
const candidates = lines.filter((l) => l.items.length >= 3)
const shared = (t) => ["l", "r"].some((side) => candidates.filter((l) => l.items.some((o) => near(o[side], t[side], 2 * S))).length >= 4)
const rows = candidates.filter((l) => l.items.filter(shared).length >= l.items.length / 2)
for (const side of ["l", "r"]) {
  const edges = []
  for (const row of rows) for (const t of row.items) if (!edges.some((e) => near(e, t[side], 2 * S))) edges.push(t[side])
  for (const edge of edges) {
    const hit = rows.map((r) => r.items.some((t) => near(t[side], edge, 2 * S)))
    const first = hit.indexOf(true)
    const last = hit.lastIndexOf(true)
    const span = rows.slice(first, last + 1)
    const count = hit.filter(Boolean).length
    if (count < 4 || count === span.length || count < span.length * 0.7) continue
    span.forEach((row, i) => {
      if (hit[first + i]) return
      const t = row.items.reduce((a, b) => (Math.abs(b[side] - edge) < Math.abs(a[side] - edge) ? b : a))
      if (shared(t)) return
      findings.push(`text ${at(t)}: ${side === "l" ? "left" : "right"} edge is ${t[side] + ox}; ${count} of ${span.length} rows have text at ${edge + ox}`)
    })
  }
}

// Text contrast: strongest pixel of the run against the colour around it.
const lum = (c) => {
  const f = (x) => ((x /= 255) <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)
  return 0.2126 * f(c >> 16) + 0.7152 * f((c >> 8) & 255) + 0.0722 * f(c & 255)
}
for (const t of texts) {
  if (t.r - t.l < 12 * S) continue
  const bg = color[Math.max(0, t.t - 1) * W + Math.max(0, t.l - 1)]
  let best = 1
  for (let y = t.t; y <= t.b; y++)
    for (let x = t.l; x <= t.r; x++) {
      const [hi, lo] = [lum(color[y * W + x]), lum(bg)].sort((a, b) => b - a)
      best = Math.max(best, (hi + 0.05) / (lo + 0.05))
    }
  if (best < 3) findings.push(`text ${at(t)}: contrast is only ${best.toFixed(1)}:1 on ${hex(bg)}; readable text needs 4.5:1`)
}

console.log(`Image ${fullW}x${fullH}, all numbers in image pixels${S === 2 ? " (Retina: divide by 2 for CSS or point sizes)" : ""}. Found ${boxes.length} boxes and ${texts.length} text runs.`)
const unique = [...new Set(findings)]
console.log(unique.length ? `${unique.length} measured findings:` : "No measured findings: similar elements match in position, size, gap and radius.")
for (const f of unique.slice(0, 30)) console.log("- " + f)
if (unique.length > 30) console.log(`- ... ${unique.length - 30} more; narrow with --area`)
console.log(
  unique.length
    ? "Verdict: these are the defects. Position, size, gap, radius, padding, column alignment and contrast are settled by these numbers. Do not check them again by eye."
    : "Verdict: position, size, gap, radius, padding, column alignment and contrast are fine. A difference you think you see in them is not real.",
)
console.log("Not measured: things drawn on top of each other. Look at the image once for that, then answer.")
if (args.includes("--list")) {
  console.log("Boxes:")
  for (const g of boxes.slice(0, 80)) console.log(`- ${at(g)} ${hex(g.color)} radius~${g.radius}`)
}
