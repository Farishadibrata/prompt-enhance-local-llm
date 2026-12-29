#!/usr/bin/env node
// Measures a rendered page and reports styling defects as numbers.
// Usage: node ui-check.mjs <url|file.html> [--width 1440] [--height 900] [--selector ".main"] [--inspect "button"] [--full] [--out dir]
import { spawn } from "node:child_process"
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { pathToFileURL } from "node:url"

const args = process.argv.slice(2)
const opt = (name, fallback) => (args.includes(`--${name}`) ? args[args.indexOf(`--${name}`) + 1] : fallback)
const inspect = args.filter((_, i) => args[i - 1] === "--inspect").join(",")
const target = args[0]
if (!target || target.startsWith("--")) {
  console.error('Usage: node ui-check.mjs <url|file.html> [--width 1440] [--height 900] [--selector ".main"] [--inspect "button"] [--full] [--out dir]')
  process.exit(2)
}
if (/\.(png|jpe?g|webp|gif|heic|pdf)$/i.test(target)) {
  console.error(`${target} is an image. ui-check measures live pages only. Use the page's URL or HTML file, or zoom.sh for images.`)
  process.exit(2)
}
const url = /^(https?|file):/.test(target) ? target : pathToFileURL(resolve(target)).href
const width = Number(opt("width", 1440))
const height = Number(opt("height", 900))
const out = resolve(opt("out", join(tmpdir(), "ui-check")))
const chrome = [
  process.env.CHROME_PATH,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
].find((p) => p && existsSync(p))
if (!chrome) {
  console.error("Chrome not found. Set CHROME_PATH.")
  process.exit(1)
}

// Runs inside the page.
function audit(rootSelector, inspect) {
  const root = document.querySelector(rootSelector)
  if (!root) throw new Error(`No element matches ${rootSelector}`)
  const issues = []
  const name = (el) => {
    const cls = typeof el.className === "string" && el.className.trim() ? "." + el.className.trim().split(/\s+/).join(".") : ""
    const text = (el.innerText || el.value || "").trim().replace(/\s+/g, " ").slice(0, 28)
    return el.tagName.toLowerCase() + (el.id ? "#" + el.id : "") + cls + (text ? ` "${text}"` : "")
  }
  const add = (kind, el, detail) => issues.push({ kind, el: name(el), detail })
  const box = (el) => {
    const r = el.getBoundingClientRect()
    return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }
  }
  // Same tag and same first class: like is compared with like.
  const kindOf = (el) => el.tagName + "." + (el.classList[0] ?? "")
  const css = (key) => (el) => getComputedStyle(el)[key]
  const visible = (el) => {
    const r = box(el)
    const s = getComputedStyle(el)
    return r.w > 0 && r.h > 0 && s.visibility !== "hidden" && Number(s.opacity) > 0
  }
  const px = (n) => Math.round(n * 10) / 10 + "px"
  const all = [...root.querySelectorAll("*")].filter((el) => !el.closest("svg") && visible(el)).slice(0, 4000)
  const known = new Set(all)

  // Odd one out: needs a clear majority, so intentional variety is not reported.
  const odd = (els, value, label, kind) => {
    if (els.length < 3) return
    const values = els.map(value)
    const same = (a, b) => (typeof a === "number" ? Math.abs(a - b) <= 1 : a === b)
    const counts = values.map((v) => values.filter((x) => same(x, v)).length)
    const top = Math.max(...counts)
    if (top === els.length || top <= els.length / 2) return
    const common = values[counts.indexOf(top)]
    const show = (v) => (typeof v === "number" ? px(v) : v)
    els.forEach((el, i) => {
      if (!same(values[i], common)) add(kind, el, `${label} is ${show(values[i])}; ${top} of ${els.length} siblings have ${show(common)}`)
    })
  }

  const parents = [...new Set(all.map((el) => el.parentElement).filter(Boolean))]
  for (const parent of parents) {
    const groups = {}
    for (const el of parent.children) if (known.has(el)) (groups[kindOf(el)] ??= []).push(el)
    for (const els of Object.values(groups)) {
      if (els.length < 3 || ["TD", "TH", "TR", "OPTION", "BR"].includes(els[0].tagName)) continue
      const b = els.map(box)
      const row = b.every((x) => x.t < b[0].b && x.b > b[0].t)
      const column = !row && b.every((x) => x.l < b[0].r && x.r > b[0].l)
      if (row) {
        odd(els, (el) => box(el).t, "top edge", "misaligned")
        odd(els, (el) => box(el).h, "height", "size")
      }
      if (column) {
        odd(els, (el) => box(el).l, "left edge", "misaligned")
        odd(els, (el) => box(el).w, "width", "size")
        const gaps = b.slice(1).map((x, i) => x.t - b[i].b)
        const usual = [...gaps].sort((x, y) => x - y)[Math.floor((gaps.length - 1) / 2)]
        gaps.forEach((g, i) => {
          if (Math.abs(g - usual) > 3) add("spacing", els[i + 1], `gap above is ${px(g)}; the usual gap in this group is ${px(usual)}`)
        })
      }
      odd(els, css("borderTopLeftRadius"), "border-radius", "style")
      odd(els, css("paddingLeft"), "padding-left", "style")
      odd(els, css("fontSize"), "font-size", "style")
    }
  }

  // Controls of the same type across the page.
  const controls = {
    button: all.filter((el) => el.matches("button,[role=button],input[type=submit]")),
    input: all.filter((el) => el.matches("select,input:not([type=checkbox]):not([type=radio]):not([type=submit])")),
  }
  for (const el of controls.button) {
    const next = el.nextElementSibling
    if (!next || !controls.button.includes(next) || kindOf(el) !== kindOf(next)) continue
    const [a, b] = [box(el), box(next)]
    if (a.t < b.b && b.t < a.b && Math.abs(a.h - b.h) > 1) add("size", next, `height is ${px(b.h)}; the button beside it, ${name(el)}, is ${px(a.h)}`)
  }
  const sets = Object.entries(controls).flatMap(([kind, els]) => Object.values(Object.groupBy(els, kindOf)).map((group) => [kind, group]))
  for (const [kind, els] of sets) {
    odd(els, (el) => box(el).h, `${kind} height`, "size")
    odd(els, css("borderTopLeftRadius"), `${kind} border-radius`, "style")
    odd(els, css("fontFamily"), `${kind} font-family`, "style")
  }
  odd(controls.input, css("paddingLeft"), "input padding-left", "style")
  const stacked = controls.input.filter((el) => Math.abs(box(el).l - box(controls.input[0]).l) <= 1)
  odd(stacked, (el) => box(el).w, "input width", "size")

  // Table columns: alignment and content position.
  for (const table of root.querySelectorAll("table")) {
    const rows = [...table.rows].filter(visible)
    for (let c = 0; c < (rows[0]?.cells.length ?? 0); c++) {
      const cells = rows.map((r) => r.cells[c]).filter((x) => x && x.colSpan === 1)
      odd(cells, (el) => css("textAlign")(el).replace("start", "left").replace("end", "right"), `column ${c + 1} text-align`, "misaligned")
      const inner = cells.filter((x) => !/right|end|center/.test(css("textAlign")(x))).map((x) => x.firstElementChild).filter((x) => x && visible(x))
      odd(inner, (el) => box(el).l - box(el.closest("td,th")).l, `column ${c + 1} content offset`, "misaligned")
    }
  }

  // Clipped text and page overflow.
  for (const el of all) {
    const s = getComputedStyle(el)
    if (["hidden", "clip"].includes(s.overflowX) && el.scrollWidth > el.clientWidth + 1 && (el.innerText || "").trim())
      add("clipped", el, `text needs ${el.scrollWidth}px but the box is ${el.clientWidth}px${s.textOverflow === "ellipsis" ? " (ellipsis shown)" : " (cut off, no ellipsis)"}`)
  }
  const overflow = document.documentElement.scrollWidth - innerWidth
  if (overflow > 1) add("overflow", document.body, `page is ${overflow}px wider than the viewport`)

  // Text squeezed into a sliver, text on the screen edge, drawing labels crossed by a line.
  for (const el of all) {
    const words = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(" ").trim()
    if (!words) continue
    const [b, s] = [box(el), getComputedStyle(el)]
    if (s.writingMode !== "horizontal-tb" || s.transform !== "none") continue
    const size = parseFloat(s.fontSize)
    const lines = Math.round(b.h / (parseFloat(s.lineHeight) || size * 1.2))
    if (lines >= 4 && words.length >= 20 && words.length / lines < 11) add("squeezed", el, `${words.length} characters wrap into ${lines} lines in a box ${px(b.w)} wide`)
    const range = document.createRange()
    range.selectNodeContents(el)
    const t = range.getBoundingClientRect()
    if (size < 60 && t.width > 0 && s.position !== "absolute" && ((t.left >= 0 && t.left < 6) || (t.right <= innerWidth && innerWidth - t.right < 6)))
      add("edge", el, `text is ${px(Math.min(t.left, innerWidth - t.right))} from the edge of the screen`)
  }
  for (const svg of [...root.querySelectorAll("svg")].slice(0, 30)) {
    const lines = [...svg.querySelectorAll("path,line,polyline")].slice(0, 80).filter((l) => l.tagName === "line" || (getComputedStyle(l).stroke !== "none" && getComputedStyle(l).fill === "none"))
    for (const label of [...svg.querySelectorAll("text")].slice(0, 60)) {
      const t = label.getBoundingClientRect()
      if (!t.width) continue
      const [mx, my] = [t.width * 0.08, t.height * 0.28]
      for (const line of lines) {
        const m = line.getScreenCTM()
        const length = line.getTotalLength()
        let hit = false
        for (let i = 0; i <= 200 && !hit; i++) {
          const q = line.getPointAtLength((length * i) / 200).matrixTransform(m)
          hit = q.x > t.left + mx && q.x < t.right - mx && q.y > t.top + my && q.y < t.bottom - my
        }
        if (!hit) continue
        issues.push({ kind: "overlap", el: `svg text "${label.textContent.trim().slice(0, 28)}"`, detail: `a drawn <${line.tagName}> runs through it` })
        break
      }
    }
  }

  // Neighbouring in-flow blocks that overlap.
  for (const parent of parents) {
    const kids = [...parent.children].filter((el) => known.has(el) && !["absolute", "fixed", "sticky"].includes(css("position")(el)) && !css("display")(el).startsWith("inline"))
    for (let i = 1; i < kids.length; i++) {
      const [a, b] = [box(kids[i - 1]), box(kids[i])]
      const x = Math.min(a.r, b.r) - Math.max(a.l, b.l)
      const y = Math.min(a.b, b.b) - Math.max(a.t, b.t)
      if (x > 2 && y > 2) add("overlap", kids[i], `covers ${name(kids[i - 1])} by ${px(Math.min(x, y))}`)
    }
  }

  // Contrast, WCAG formula. Skips disabled controls and text over images or gradients.
  const canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
  const rgba = (color) => {
    canvas.clearRect(0, 0, 1, 1)
    canvas.fillStyle = color
    canvas.fillRect(0, 0, 1, 1)
    const d = canvas.getImageData(0, 0, 1, 1).data
    return [d[0], d[1], d[2], d[3] / 255]
  }
  const over = (f, b) => [0, 1, 2].map((i) => f[i] * f[3] + b[i] * (1 - f[3]))
  const lum = (c) => {
    const v = c.map((x) => (x / 255 <= 0.03928 ? x / 255 / 12.92 : ((x / 255 + 0.055) / 1.055) ** 2.4))
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
  }
  const seen = new Set()
  for (const el of all) {
    const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || (el.matches("input") && el.value)
    if (!own || el.disabled) continue
    const layers = []
    let image = false
    for (let p = el; p; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (s.backgroundImage !== "none") image = true
      const c = rgba(s.backgroundColor)
      if (c[3] > 0) layers.push(c)
      if (c[3] === 1) break
    }
    if (image) continue
    const bg = layers.reverse().reduce((b, l) => over(l, b), [255, 255, 255])
    const s = getComputedStyle(el)
    const [hi, lo] = [lum(over(rgba(s.color), bg)), lum(bg)].sort((x, y) => y - x)
    const ratio = (hi + 0.05) / (lo + 0.05)
    const size = parseFloat(s.fontSize)
    const need = size >= 24 || (size >= 18.6 && Number(s.fontWeight) >= 700) ? 3 : 4.5
    const key = s.color + bg + need
    if (ratio >= need || seen.has(key)) continue
    seen.add(key)
    add("contrast", el, `${ratio.toFixed(2)}:1, needs ${need}:1 (text ${s.color} on rgb(${bg.map(Math.round).join(", ")}))`)
  }
  const unique = [...new Map(issues.map((i) => [i.el + i.detail.replace(/^(button|input) /, ""), i])).values()]
  const inspected = inspect
    ? [...document.querySelectorAll(inspect)].slice(0, 20).map((el) => {
        const [b, s] = [box(el), getComputedStyle(el)]
        return `${name(el)}: x ${px(b.l)}, y ${px(b.t)}, ${px(b.w)} x ${px(b.h)}; padding ${s.padding}; margin ${s.margin}; radius ${s.borderRadius}; border ${s.border}; font ${s.fontWeight} ${s.fontSize}/${s.lineHeight} ${s.fontFamily.split(",")[0]}; color ${s.color}; background ${s.backgroundColor}; display ${s.display}`
      })
    : null
  return { inspected, elements: all.length, issues: unique, title: document.title, text: root.innerText.trim().slice(0, 80) }
}

mkdirSync(out, { recursive: true })
const profile = mkdtempSync(join(tmpdir(), "ui-check-profile-"))
const proc = spawn(chrome, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--hide-scrollbars", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] })
const exited = new Promise((r) => proc.on("exit", r))
const giveUp = setTimeout(() => {
  console.error("ui-check failed: timed out after 40s")
  proc.kill("SIGKILL")
  process.exit(1)
}, 40000)
try {
  const endpoint = await new Promise((ok, fail) => {
    let log = ""
    proc.stderr.on("data", (d) => {
      log += d
      const m = log.match(/ws:\/\/\S+/)
      if (m) ok(m[0])
    })
    proc.on("error", fail)
    proc.on("exit", () => fail(new Error("Chrome exited: " + log.slice(-300))))
  })
  const sock = new WebSocket(endpoint)
  await new Promise((ok, fail) => {
    sock.onopen = ok
    sock.onerror = () => fail(new Error("cannot connect to Chrome"))
  })
  let id = 0
  const waiting = new Map()
  const events = new Set()
  sock.onmessage = (m) => {
    const d = JSON.parse(m.data)
    if (!d.id) return events.add(d.method)
    const w = waiting.get(d.id)
    waiting.delete(d.id)
    d.error ? w.fail(new Error(d.error.message)) : w.ok(d.result)
  }
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, fail) => {
      waiting.set(++id, { ok, fail })
      sock.send(JSON.stringify({ id, method, params, sessionId }))
    })
  const { targetId } = await send("Target.createTarget", { url: "about:blank" })
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true })
  const page = (method, params) => send(method, params, sessionId)
  await page("Page.enable")
  await page("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 2, mobile: width < 600 })
  const nav = await page("Page.navigate", { url })
  if (nav.errorText) throw new Error(`cannot open ${url}: ${nav.errorText}`)
  for (let i = 0; i < 100 && !events.has("Page.loadEventFired"); i++) await new Promise((r) => setTimeout(r, 100))
  await new Promise((r) => setTimeout(r, 700))
  const res = await page("Runtime.evaluate", { expression: `document.fonts.ready.then(() => (${audit})(${JSON.stringify(opt("selector", "body"))}, ${JSON.stringify(inspect)}))`, returnByValue: true, awaitPromise: true })
  if (res.exceptionDetails) throw new Error(res.exceptionDetails.exception?.description ?? res.exceptionDetails.text)
  const shot = await page("Page.captureScreenshot", { format: "png" })
  const png = join(out, `${width}x${height}.png`)
  writeFileSync(png, Buffer.from(shot.data, "base64"))
  const shots = [png]
  if (args.includes("--full")) {
    // Scroll through once, so sections that appear on scroll are visible in the picture.
    const scroll = `(async () => { const wait = (ms) => new Promise((r) => setTimeout(r, ms)); for (let y = 0; y < document.documentElement.scrollHeight && y < 12000; y += innerHeight * 0.6) { scrollTo({ top: y, behavior: "instant" }); await wait(120) } await wait(700); scrollTo({ top: 0, behavior: "instant" }); await wait(300); return document.documentElement.scrollHeight })()`
    const { result } = await page("Runtime.evaluate", { expression: scroll, returnByValue: true, awaitPromise: true })
    const [total, slice] = [result.value, width < 600 ? 1700 : 1400]
    for (let y = 0; y < total && shots.length < 6; y += slice) {
      const part = await page("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip: { x: 0, y, width, height: Math.min(slice, total - y), scale: 0.5 } })
      const file = join(out, `${width}-part${shots.length}.png`)
      writeFileSync(file, Buffer.from(part.data, "base64"))
      shots.push(file)
    }
    shots.shift()
  }
  const { issues, inspected, elements, title, text } = res.result.value
  console.log(`Page: ${title || url} | viewport ${width}x${height} | ${elements} elements | starts with: ${text.replace(/\s+/g, " ")}`)
  console.log(shots.length > 1 ? `Screenshots, top to bottom:\n${shots.join("\n")}` : `Screenshot: ${shots[0]}`)
  console.log(issues.length ? `${issues.length} measured findings:` : "No measured findings.")
  for (const i of issues.slice(0, 40)) console.log(`- [${i.kind}] ${i.el}: ${i.detail}`)
  if (issues.length > 40) console.log(`- ... ${issues.length - 40} more; narrow with --selector`)
  if (inspected) console.log(inspected.length ? `Inspected:\n${inspected.map((i) => `- ${i}`).join("\n")}` : `Nothing matches --inspect ${inspect}`)
  sock.close()
} catch (e) {
  console.error("ui-check failed:", e.message)
  process.exitCode = 1
} finally {
  proc.kill()
  await exited
  clearTimeout(giveUp)
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
}
