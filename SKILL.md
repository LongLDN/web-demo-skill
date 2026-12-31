---
name: web-demo
description: "Turn a website or local app into a captioned MP4 product demo with Playwright captures, camera moves, cursor interactions, offline music and a cover. Use for website walkthroughs, feature tours, scripted product videos, and re-rendering a saved Web Demo take."
---

# Web Demo

Use the local Node CLI. Resolve `<skill>` to this directory. Keep scenarios, project-specific fixtures and output in the user's project, outside the installed skill.

## Plan the story

- Identify the product, viewer and useful outcome. When given a repository, inspect its startup instructions and run the app locally when feasible. Stop services you started after capture.
- For an overview use a URL. For a task flow inspect controls, choose unique selectors and write a JSON scenario. Read [Scenario reference](references/scenarios.md) for actions, timing, camera, masking, appearance and audio. See [the offline example](assets/sample.json).
- Use a demo account or isolated fixtures. A preview executes browser actions and unmatched API requests reach the site. Check authorization before side effects. Mask sensitive content throughout the flow. Review titles, captions and all intermediate shots as well as final images. The output can expose text even if the timeline omits the original input value.
- Match the requested duration including intro and outro. Write captions in the requested language. Focus each chapter on one outcome. Use `steps` for a sequence, `type` for progressive input and `fill` for instant entry. Leave time for the viewer to read results. Try a `spotlight` to keep the source visible beside a small result. Prefer `focus` for whole forms or question panels. Use `camera` when a shot needs more than one framing.
- For a branded demo consider an unframed `intro`, numbered feature scenes, a short `outro` and `soft-tech` music. Match the user's audio preferences. The renderer animates still images. Explain the limitation if continuous live motion, voice or page audio is important.

## Capture, review and deliver

1. Check Node 20+, Chrome or Edge and installed dependencies. When needed run `npm --prefix "<skill>" ci --no-audit --no-fund`. For another Chromium executable set `WEB_DEMO_BROWSER`.
2. From the project run `node "<skill>/scripts/cli.cjs" story.json --out demo-take --preview`. Substitute a URL for the JSON path to tour headings, or `--sample` to test the bundled site offline. Use a new output directory for each capture.
3. Inspect `preview.jpg`, relevant `shots/*.png` and printed warnings. Correct clipped labels, loading states and cursor contacts. For action, selector or mask changes recapture. To change timing, camera, theme, captions or sound edit `timeline.json` and repeat `node "<skill>/scripts/cli.cjs" --render demo-take --preview`. No browser is needed for a saved take.
4. Export with `node "<skill>/scripts/cli.cjs" --render demo-take`. Use `--music soft-tech --seed 17 --beat-sync` for a quiet opening and gradual build, `--silent` for no sound, or `--audio "track.wav"` for a permitted local file. Supply a custom file again when re-rendering. Other options are listed by `--help`.
5. Verify duration, frame count, codecs and warnings in `quality.json`. Inspect representative decoded frames, especially during interaction and after camera moves. Deliver links to `demo.mp4` and `cover.jpg` and disclose simulated data or important omissions. Keep files local unless sharing is requested.
