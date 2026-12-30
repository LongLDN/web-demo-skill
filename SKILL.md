---
name: web-demo
description: "Create or re-render an MP4 product walkthrough of a live or local website using Playwright screenshots, animated cursor movements, captions, zooms and a cover. Use for website demos, app feature tours and video demo web requests."
---

# Web Demo

Run the bundled Node CLI directly from the project directory. Resolve `<skill>` to the folder containing this SKILL.md. Keep scenarios and output in the user’s working project, outside the skill. Deliver the actual video and cover when requested.

## Plan the walkthrough

- Identify the URL, intended audience and outcome. If only a repository is available, inspect its startup commands, start the app locally when feasible and stop only services you started. Use a URL tour for an overview. For a task demo, inspect actual components or rendered controls and build a short JSON scenario using stable, unique selectors.
- Use an isolated demo account or local mock responses. The browser starts with a fresh profile. Avoid recording real personal data. Mask sensitive regions and check page titles, headings, before-action shots and captions separately. Only exercise authorized actions. A preview still executes all scripted browser actions. Unmatched API requests reach the real site.
- Write captions in the requested language. Allocate more time for results. Match a requested length by summing scene seconds, including the first and last views. The renderer animates stills and cursor positions. If continuous motion or live audio is central, explain that limitation before choosing a capture method.

## Capture and export

1. Check Node 20+, Chrome or Edge, and dependencies. If absent, install only the skill dependencies with `npm --prefix "<skill>" ci --no-audit --no-fund`. Set `WEB_DEMO_BROWSER` to a Chromium executable when necessary.
2. Run from the project folder with a new output path. For a quick tour use `node "<skill>/scripts/cli.cjs" "http://localhost:5173" --out demo-take --preview`. For a scripted tour replace the URL with the scenario JSON path.
3. Review `preview.jpg` and relevant `shots/*.png` for missing assets, clipped controls, sensitive information or login screens. Fix selectors, masks or waits and recapture to a new directory if needed. For caption, timing, accent or zoom changes edit `timeline.json` in the take instead. The center is an [x,y] pair normalized from 0 to 1.
4. Run `node "<skill>/scripts/cli.cjs" --render demo-take` to reuse the images offline. This refreshes outputs in the take. The local renderer includes instrumental music and effects by default. Use `--silent` to omit audio, `--music off --sfx-volume 55` for effects only, or `--audio "local-file.wav"` for an authorized WAV or MP3. Reselect custom audio on subsequent renders. For offline generated music choose `--music technology`, `corporate`, `cinematic`, `lofi` or `energetic`. Use `--seed 42` to repeat a variation, set `--music-volume` and `--sfx-volume` from 0 to 100, and optionally use `--beat-sync` to move scene cuts while preserving total duration.
5. Verify `quality.json` against the request, inspect representative frames, and link `demo.mp4` and `cover.jpg`. Note any simulated data or important omissions. Keep captures local unless sharing is requested.

## Scenario format

Run `node "<skill>/scripts/cli.cjs" --sample` for the bundled offline walkthrough. See [the scenario guide](docs/scenarios.md) and [assets/sample.json](assets/sample.json) for examples. Its offline origin is provided only by `--sample`. Replace the URL, selectors and data for a real project.

- Root fields are `url`, optional `name`, `accent` (#RRGGBB), `fps` (24/30/60), `masks` (CSS selectors), `mocks` (same-origin pathname to JSON response for all methods, ignoring query), and `scenes`. Omit scenes to tour headings without clicks.
- Each scene needs a short `caption` and may set `seconds` (1.5–60). Supply at most one action — `click`, `hover`, `scroll` to a selector, `fill` with `value`, `press` with `key`, or `goto` a same-origin URL. Actions run in order on one page.
- Set `waitFor` to one visible result selector after the action. Use `delay` in milliseconds for additional settling. Set `focus` to the selector of the result and `zoom` to 1–2.5. The renderer limits zoom for large targets. Set `name` explicitly if the page title contains private data.
- Example scene — `{"caption":"Compare results","click":"#compare","waitFor":"#results","focus":"#results","seconds":4}`.
