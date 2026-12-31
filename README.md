# Web Demo Skill 2.0

For project demos the agent reads local frontend contracts and generates [synthetic data](references/auto-mock.md). Both capture workflows support offline `autoMock` with a static frontend. Live URLs and legacy `mocks` can still contact a backend.

Use the same **web-demo** folder with Antigravity, Claude Code and Codex. Install it in your agent’s skills directory or ask the agent to read [SKILL.md](SKILL.md) by absolute path. Allow local Node and browser execution. Capture your own scenario with `node scripts/cli.cjs story.json --product-reel --preview` for a short product reel. See [Director](references/director/production.md) for portrait and SRT output.

[Tiếng Việt](README.vi.md) · [Skill instructions](SKILL.md) · [Scenario guide](references/scenarios.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

Ask Codex to turn a website or a local project into a 1080p MP4. The `$web-demo` skill plans the walkthrough, captures scenes in a fresh browser, checks the preview and exports the video and cover. It can add captions, cursor movements, zooms, music and sound effects.

> $web-demo Make a 20-second demo of this project. Use sample data to search for a product and open its details. Include English captions, quiet music and a cover image.

![Five scenes from the bundled Grove Analytics walkthrough](docs/preview.jpg)

## Editing controls

- Combine actions in one scene with `steps`. Use `type` to show progressive text entry with synchronized keystrokes.
- Set camera keyframes or use `spotlight` to enlarge a result while keeping the original page visible.
- Frame a story with a full-screen opening and an animated end card. Pick one of three themes and a Soft Tech score that builds gradually.
- Review framing warnings in `quality.json`. Re-render saved version 1 timelines.

## Install the skill

1. Install [Node.js](https://nodejs.org/) 20+ with npm and a local copy of Chrome or Edge.
2. Extract or clone this repository into `$CODEX_HOME/skills/web-demo`. If `CODEX_HOME` is unset, use `~/.codex/skills/web-demo` or `%USERPROFILE%\.codex\skills\web-demo` on Windows. Check that `SKILL.md` is directly inside `web-demo`.
3. Run `npm ci` **in the skill folder**. The initial download includes platform-specific FFmpeg and FFprobe binaries.
4. Start a new Codex session **in the project to demonstrate**. Mention `$web-demo` and describe the result you want. Include the duration, language and key actions if you have preferences.

The browser capture and renderer run on your machine. The bundled example, music synthesis and re-rendering from saved screenshots work offline after setup. The renderer needs no API key. Access to a remote website and your Codex session are separate.

## What to ask for

| Starting point | Example request |
| --- | --- |
| Public URL | `$web-demo Give me a short tour of the public sections at https://example.org. Use English captions.` |
| Local project | `$web-demo Start this app and show the flow from creating a list to completing a task. Use demo data and finish in 25 seconds.` |
| Saved capture | `$web-demo Reuse the shots in draft. Hold the final result for 5 seconds and switch the music to lo-fi.` |
| Offline example | `$web-demo Render the bundled dashboard sample in this folder and show me the MP4 and cover.` |

A URL tour scrolls through up to five sections of one page without clicking. To demonstrate a task, tell Codex which steps matter so it can inspect the page or project and write a [JSON scenario](references/scenarios.md). The browser starts signed out. For private screens, provide a test instance, demo route or local fixtures.

Playwright captures still images. Canvas animates the camera, pointer and transitions. FFmpeg encodes H.264 video at 1920 × 1080. Continuous page animations, embedded video and live website audio are outside this capture model.

## Run the bundled commands

To try the same workflow directly, run these commands from the skill folder. The sample uses a local dashboard with mock data. The other examples require a running website or your own scenario.

```sh
npm run sample
npm start -- "http://localhost:5173" --name "My app" --fps 30
npm start -- story.local.json --out draft --preview
npm start -- --render draft
```

From another project, use `node "<skill-path>/scripts/cli.cjs" --sample` with the absolute path to the installed skill. Output paths are relative to your current directory. Use `npm start -- --help` in the skill folder for all options.

### Audio

Generated music and effects are on by default. Choose `soft-tech` (90 BPM), `technology` (90 BPM), `corporate` (108), `cinematic` (76), `lofi` (82) or `energetic` (128). A seed repeats a variation. Beat sync moves eligible cuts to nearby beats while keeping the frame count unchanged. Clicks and typing effects depend on recorded actions.

```sh
npm start -- --render draft --music soft-tech --seed 17 --beat-sync
npm start -- --render draft --music lofi --music-volume 45 --sfx-volume 25
npm start -- --render draft --music off --sfx-volume 55
npm start -- --render draft --audio "./narration.wav" --sfx-volume 15
npm start -- --render draft --silent
```

An authorized local WAV or MP3 replaces generated music. A new `--audio` override starts at full volume with effects off unless specified. Supply the file again on the next render. See [audio settings](references/scenarios.md#offline-sound) for details.

### Outputs

Each capture creates a new directory such as `web-demo-output` or `web-demo-output-2`. Choose a new path with `--out`. Re-rendering replaces the exported files in the selected directory.

| File | Purpose |
| --- | --- |
| `demo.mp4` | Finished video |
| `cover.jpg`, `preview.jpg` | Cover and scene overview |
| `quality.json` | Verified codecs, duration, frame count, mix and effect timing |
| `timeline.json`, `shots/` | Editable captions, timing, camera positions and original screenshots |

## Capture responsibly

Even a preview executes the scripted actions. Use a demo account, review the actions and avoid private data in URLs, captions and scenarios. Check all screenshots, including before-action images, before sharing. [Masks and mock responses](references/scenarios.md) help protect private information. Unmatched requests can reach real servers. The skill stores captures locally.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| No supported browser | Run `npm run browser:install` or set `WEB_DEMO_BROWSER` to a Chromium executable. |
| Missing native module | Run `npm ci` in the skill folder on the target machine with optional dependencies enabled. |
| FFmpeg or FFprobe unavailable | Set `WEB_DEMO_FFMPEG` and `WEB_DEMO_FFPROBE` to local executable paths. The encoder needs libx264 and AAC support for audio. |
| Blank or early scene | Use `waitFor` or `delay` and check that your selector matches one visible element at 1440 × 810. |
| Missing characters | Install system fonts for your caption language and render again. |

## License

The source uses the [MIT License](LICENSE). The bundled Plus Jakarta Sans font uses the [SIL Open Font License](assets/FONT-LICENSE.txt). Dependencies and binaries installed through npm retain their own licenses.
