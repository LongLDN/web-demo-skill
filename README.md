# Web Demo Studio

[Tiếng Việt](README.vi.md) · [Scenario guide](references/scenarios.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

Create a short MP4 walkthrough of a website from a URL. Review the captured scenes, edit captions and choose the timing before exporting. Use the desktop editor, automate a flow with JSON, or run the same tools as a Codex skill.

![Web Demo editor with a sample analytics dashboard, caption fields, color controls and an MP4 export button](docs/studio.png)

Web Demo runs on your computer. No hosted account or AI key is needed. It uses Playwright to take screenshots, Canvas to animate them, and FFmpeg to export H.264 video in three aspect ratios. Cursor motion and transitions are composed from stills. Live video, continuous web animations and page audio are outside this capture model.

## Make your first video

Install [Node.js](https://nodejs.org/) 20 or newer with npm, plus Chrome or Edge. Download and extract the source or clone the repository. The first install needs internet access for dependencies including FFmpeg and FFprobe.

| Platform | Start the editor from the extracted folder |
| --- | --- |
| Windows | Double-click `Start.cmd`. |
| macOS | Open Terminal in the folder and run `sh Start.command`. |
| Linux desktop | Run `sh Start.command` in the folder. |

The launchers install dependencies on first use. You can also start the editor from any terminal in this folder.

```sh
npm ci
npm run studio
```

1. The editor opens a five-scene Grove Analytics example. Click **EN** for English. Press **Space** to play or pause, or drag on the time ruler to scrub.
2. Choose **New project**, enter an HTTP(S) URL and select **Capture website**. Start a local development server first for localhost. Automatic mode scrolls and identifies headings and controls. To click or type, open **Scenario JSON**, paste or select a [reviewed script](references/scenarios.md) and check all actions before capture.
3. Choose **Plan**. Try `Compare, blog, report` with Grove. List topics in priority order, separated by commas or lines. Use `-FAQ` or `skip contact` to exclude a topic. Offline suggestions match scene titles. Check unmatched requests and the proposed sequence before applying. The clock button distributes time in integer frames, weighting priority scenes more heavily. Each scene needs 1.5–60 seconds.
4. Drag scenes on either track or list. Uncheck a scene to retain its source for later. **Add scene** reuses an existing capture or adds a title card. Edit captions, duration, transition and zoom in **Scene**. Scripted multi-step shots and keyframed cameras retain their camera paths. Full-screen shots hide captions in landscape. Use Ctrl+Z and Ctrl+Y outside text fields for up to 60 changes. Opening a project or picking a custom track resets history.
5. Select **Video** for landscape (1920 × 1080), portrait (1080 × 1920) or square (1080 × 1080) at 24, 30 or 60 fps. Portrait combines the desktop capture with a detail panel that tracks each action. Choose a theme and accent. Adjust the mix under **Sound**. Preview playback is visual only above three minutes.
6. **Save** keeps the sources and edits. Reopen saved projects with the folder icon next to **New project**. An orange dot beside the project name indicates unsaved edits. **Export MP4** saves the project and runs FFprobe verification before showing the video and output location.

### Optional model integration

The editor works offline after installation. For AI-assisted ordering and captions, copy [the model example](studio/models.example.json) to `studio.local.json` in the working directory. Set the default `model` to a provider/model pair, list models and update the base URL for a compatible Chat Completions server. OpenCode-style `provider` and `options` fields are also supported. Use HTTPS or a loopback server. The editor appends `/chat/completions`.

Reference a credential with `"{env:STUDIO_API_KEY}"` and set the variable before launch. Alternatively, load JSON in **Plan → Optional AI model** and enter a key in the password field. Only the installed local config can resolve environment variables. Raw keys in JSON are rejected.

Click **Read model list** and check the endpoint and model name. Only **Send to model** sends the brief and scene titles with formatting instructions. Screenshots and video stay on disk. Your provider may charge for usage. Inspect the proposed sequence before applying it. **Suggest offline** remains available if the model fails.

## Continue in CapCut Desktop

Choose **Video → Export for CapCut**. Studio saves your edits and creates a fresh media folder. Place the silent `video.mp4` and each available WAV track at zero. Music and effects are separate. Choose **Captions → Add Captions → Import file** for `captions.srt` and style the captions, including the end card. The video uses straight cuts and keeps the website, pointer and camera motion. Split at caption boundaries to reorder scenes. Keep the Studio project to adjust camera paths.

CapCut requires [media import](https://www.capcut.com/help/how-to-export-pro-project) and [caption import](https://www.capcut.com/help/how-to-import-subtitles) for this workflow.

## Command line

From the project folder, choose a command. The terminal interface also works without a graphical desktop when the browser can run headless.

```sh
npm run sample
npm start -- "http://localhost:5173" --name "My app" --fps 30
npm start -- story.json --out draft --preview
npm start -- --render draft
```

The third command expects your own `story.json`. It executes the browser actions and saves the captures. The fourth exports from the saved images after the site is closed. Run `npm start -- --help` for all flags.

### Offline audio

Web Demo Studio generates instrumental music and interface effects by default, including when rendering older captures. The synthesizer runs in Node.js with no API key, audio downloads or paid service. Music is composed from local oscillators, percussion patterns and a repeatable variation number. The sample uses a fixed variation. A new website capture gets its own variation.

After capture, choose **Soft Tech** (90 BPM), **Technology** (90 BPM), **Corporate** (108), **Cinematic** (76), **Lo-fi** (82), **Energetic** (128), **Drift** (68) or **Bounce** (116). Click **New melody** for another variation. **Listen** plays up to 12 seconds. Adjust music and effects independently or select **No music** and set effects to 0% to omit the audio stream.

**Cut to beat** moves eligible scene boundaries to nearby beats, preserving total frames. It works with generated music only. Transitions get short sweeps. Captured clicks, fills and key presses get timed effects. Confirmation sounds mark results. Older captures may lack action details.

```sh
npm start -- --render draft --music technology --seed 42 --beat-sync
npm start -- --render draft --music lofi --music-volume 45 --sfx-volume 25
npm start -- --render draft --music off --sfx-volume 55
npm start -- --render draft --audio "./narration.wav" --sfx-volume 15
npm start -- --render draft --silent
```

To use your own audio, select **WAV / MP3** in Studio. The file replaces the generated music. A new CLI `--audio` override starts at 100% with effects off unless you set the levels. Studio uses both slider values. The source path is never stored in the timeline. Select the file again when re-rendering outside the current session. See [scenario audio settings](references/scenarios.md#offline-sound) for exact defaults.

### Output files

A new capture gets a new directory under the working folder, starting with `web-demo-output`, then `web-demo-output-2`, and so on. Use `--out` to choose another new directory. Portrait files use the prefix `tall-` and square files use `square-`. Re-exporting the same aspect replaces its rendered files. Keep all source and project files together.

| File | Purpose |
| --- | --- |
| `demo.mp4` | Video ready to share |
| `cover.jpg`, `preview.jpg` | Cover and a contact sheet of the scenes |
| `quality.json` | Verified duration, size, codecs and frame count |
| `timeline.json`, `shots/` | Captions, timing, camera positions and original screenshots for editing |
| `project.json`, `sources.json` | Studio edits, brief, hidden scenes and original scene definitions |

## Use as a Codex skill

Place this repository in `$CODEX_HOME/skills/web-demo` or `~/.codex/skills/web-demo` and run `npm ci` there. On Windows the default path is `%USERPROFILE%\.codex\skills\web-demo`. Open a new session in the project you want to demonstrate and try the following request.

> $web-demo Create a 20-second walkthrough of the app at http://localhost:5173. Use sample data to search for a product and open its details. Export the MP4 and cover.

[SKILL.md](SKILL.md) describes the workflow. The editor and CLI also work independently of Codex.

## Capture responsibly

The editor runs in a separate browser window. The website opens in a fresh profile and can make real network requests. Web Demo writes screenshots and video to disk on your machine. Only use optional model requests with titles and briefs you can share. Review the title, headings, captions and all screenshots before sharing. For private apps, use a demo instance with sample data, [masks and mock responses](references/scenarios.md). Avoid putting tokens, passwords or personal details in URLs and scenarios. Only run scenarios you have reviewed, including in preview mode.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| No supported browser | Run `npm run browser:install` to install Chromium or set `WEB_DEMO_BROWSER` to a Chromium executable. On Linux install the system libraries required by your browser. |
| Missing module or native binary | Run `npm ci` on the target machine with optional dependencies enabled. The package includes platform-specific native dependencies. Do not copy `node_modules` across operating systems. |
| FFmpeg or FFprobe unavailable | Set `WEB_DEMO_FFMPEG` and `WEB_DEMO_FFPROBE` to local executable paths. The encoder needs libx264 and AAC support for audio. |
| Blank, early or incorrect scene | Use `waitFor` or `delay` in a scenario. Check that the selector matches one visible element in a 1440 × 810 browser window. |
| Captured login form | The browser starts signed out. Use a demo route, local fixtures or a test session built into your app. |
| Missing characters | Install system fonts covering your caption language, then restart the editor. |

## License

The project source is available under the [MIT License](LICENSE). The bundled Plus Jakarta Sans font has its own [SIL Open Font License](assets/FONT-LICENSE.txt). Third-party dependencies and the platform-specific FFmpeg and FFprobe binaries installed through npm retain their own licenses. The source archive excludes installed dependencies and browser binaries.
