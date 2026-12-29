# prompt-enhance-local-llm

Skills, rules, a plugin and example settings that help local models do better work in [OpenCode](https://opencode.ai). Made and tested with Qwen4-35B-A3B (the Swift variant) and Muse Glimmer 1.5 30B, served by [Basalt](https://github.com/jesdga95/basalt) on one 16 GB GPU.

## What is inside

| Path | What it does |
|---|---|
| `skills/ui-debug` | Finds styling bugs by measuring them instead of trusting the model's eyesight. Checks a live page, or a plain screenshot, for alignment, size, spacing, cut-off text, overlap and contrast. |
| `skills/ui-design` | Deals three concrete design directions, so a new page does not start from the usual default, and makes the model write to the file early. Uses the checker from `ui-debug`. |
| `plugins/loop-guard.js` | When the same tool call gives the same output three times in a row, replaces the output with a short note telling the model to move on. |
| `rules/working-rules.md` | Short general rules: small changes, decide once, measure screenshots, then stop. Optional, see the results below. |
| `config/opencode.example.json` | Example provider settings for two local models. |

## Install

You need Node.js 22 or newer, and Chrome or Chromium for `ui-check.mjs`. `shot-check.mjs` and `zoom.sh` also need ImageMagick 7.

```sh
git clone https://github.com/Farishadibrata/prompt-enhance-local-llm.git
cd prompt-enhance-local-llm
mkdir -p ~/.config/opencode/skills ~/.config/opencode/plugins
cp -R skills/ui-debug skills/ui-design ~/.config/opencode/skills/
cp plugins/loop-guard.js ~/.config/opencode/plugins/
```

This replaces files of the same name. Then copy the parts you need from `config/opencode.example.json` into your own `opencode.json`, and change the address, key path and model IDs. Do not replace your whole file.

For the optional rules, copy `rules/working-rules.md` to `~/.config/opencode/` and keep the `instructions` line. Otherwise remove that line.

## Use the scripts directly

```sh
node skills/ui-debug/scripts/ui-check.mjs page.html --width 390
node skills/ui-debug/scripts/ui-check.mjs http://localhost:3000 --full --out shots
node skills/ui-debug/scripts/shot-check.mjs screenshot.png
node skills/ui-design/scripts/deal.mjs page
```

## What the tests showed

Small tests from one evening, on one computer. Treat them as hints, not a benchmark. Each run had a 10-minute limit and was scored with checks the model could not see.

| Task | Glimmer STQ 3.00 | Qwen4 Swift |
|---|---|---|
| Bug with a vague report | 2 of 2 fixed | 0 of 4 fixed |
| Tiny feature | 1 of 1 | 2 of 4, plus 2 near misses |
| Backend feature with a clear spec | 1 of 1 | 4 of 4 |

- **The model mattered more than the prompt.** Qwen4 Swift read the faulty line early, then kept doubting it for 34,000 to 55,000 thinking tokens. Glimmer used 2,600 to 3,900 and fixed it.
- **`working-rules.md` showed no benefit** for Qwen4 Swift in these coding tests, and the tiny feature came out longer with it. The Glimmer runs also had the rules on, but were not tried without them.
- **A thinking limit helped Qwen4 Swift start design work.** Without one, 5 of 5 runs wrote no page in 9 minutes. With `"reasoning_budget_tokens": 3000` in the model's `body`, 4 of 4 made a first edit within about 90 seconds. It is not in the example config, because the limit can also cut off useful thinking.
- **Glimmer needed no limit.** In one design run it wrote a first page in 3.4 minutes and finished in 5.8.
- `ui-design` has only been tried with Qwen4 Swift and a thinking limit.
- Qwen4 Swift ran up to three jobs at once and Glimmer ran one at a time, so do not compare their times directly.
