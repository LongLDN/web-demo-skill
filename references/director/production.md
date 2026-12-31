# Production runbook

Run from the project folder after installing dependencies in the skill root. Use a fresh output folder. Replace <skill> with its absolute path.

For project data, [generate offline fixtures](../auto-mock.md) in the brief. Skip the live scout command below. Run the planner and capture from the same project folder.

## Discover and plan

```sh
node "<skill>/scripts/director/shoot.js" scout "http://localhost:5173" inventory.json ".private" "[data-sensitive]"
node "<skill>/scripts/director/plan.js" brief.json take-01
```

The scout optionally accepts CSS masks after a fresh inventory filename. It reads up to 60 visible headings, links and controls from the starting page. Masked elements are omitted. Treat selectors as candidates. Check their uniqueness after any navigation. Write brief.json from your observations using [the example](example.md). Keep URLs free of credentials and use throwaway demo data. The buyer can supply their own ordered scenes instead of scouting.

The planner supports 3–180 seconds, 24/30/60 fps and up to 60 candidates. It budgets a reading and interaction minimum, includes required prerequisites, then adds the highest weighted eligible shots. Extra time is spread by mode and priority to the nearest frame. Inspect plan.json, captions.srt and shot-list.md before capture. The plan contains the input URL and any sample text. Never give the plan credentials. Do not send the working directory to a third party.

## Capture once

```sh
node "<skill>/scripts/director/shoot.js" take-01 --capture
node "<skill>/scripts/director/render.js" take-01 wide preview
node "<skill>/scripts/director/render.js" take-01 tall preview
```

Only capture the reviewed plan. Each take needs a new folder. Capture launches Chromium at 1440 × 810 with 2× pixel density. It records PNGs and capture.json. Password fields have a default mask. Add CSS masks for other private values, including suggestions and result rows. A visual mask does not prevent a click, a form submission or a network request. Source files and intermediate states may contain personal data. Use synthetic records.

Review the requested formats in wide-preview.jpg or tall-preview.jpg. Review matching numbered PNGs, especially typing, menus and confirmation states. Spot-check a small display. Browser errors can indicate an ambiguous selector, blocked consent screen, long delay or unavailable session. Do not repeatedly trigger a live interaction. Correct the plan or switch to a safe sample.

## Sound and delivery

```sh
node "<skill>/scripts/director/mix.js" take-01
node "<skill>/scripts/director/render.js" take-01 wide export
node "<skill>/scripts/director/render.js" take-01 tall export
```

Choose one or both formats as requested. Replace export with silent to omit the audio track. mix.js writes mix.wav once. Recreate a revised mix in a fresh take. Preview and cover JPEGs are refreshed when rendering. MP4 export refuses to replace a previous video.

Each exported format produces a demo MP4, a cover, a review sheet and a quality JSON report prefixed by wide- or tall-. Wide is 1920 × 1080. Tall is 1080 × 1920 and uses the same desktop page with a second detail panel. Captions are visible in the picture. captions.srt is a separate timed text track for editing and accessibility.

The encoder checks H.264, dimensions, frame count and duration. Audio exports also check AAC, two channels, 48 kHz and timing. Inspect decoded frames at the proof point before reporting success. If verification fails, keep the working files for diagnosis and identify the failed check. File existence alone does not establish success.

## Credits

The local score generator in mix.js adapts the MIT-licensed Web Demo synthesizer. The copyright notice and license are included in the script. The planner, dual-aspect presentation and capture workflow run directly from the supplied text files.
