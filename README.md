# Web Demo

[Tiếng Việt](README.vi.md) · [Scenario guide](docs/scenarios.md) · [Contributing](CONTRIBUTING.md) · [MIT](LICENSE)

Create a short MP4 walkthrough of a website from a URL. Review the captured scenes, edit captions and choose the timing before exporting. Use the desktop editor, automate a flow with JSON, or run the same tools as a Codex skill.

![Web Demo editor with a sample analytics dashboard, caption fields, color controls and an MP4 export button](docs/studio.png)

Web Demo runs on your computer. No hosted account or AI key is needed. It uses Playwright to take screenshots, Canvas to animate them, and FFmpeg to export H.264 video at 1920 × 1080. Cursor motion and transitions are composed from stills. Live video, continuous web animations and page audio are outside this capture model.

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

1. Click **Try the offline example** or enter an HTTP(S) URL and click **Capture scenes**. Start your local development server first if using localhost.
2. Click a scene number to preview it. Edit the caption and duration, then choose an accent color and 24, 30 or 60 fps. The editor supports English and Vietnamese.
3. Click **Export MP4** and then **Open folder**. The export finishes after FFprobe checks the video format, frame count and duration.

URL mode scans the page for headings and scrolls to up to five sections. It does not click buttons. A short page may yield only one scene. Use a [scenario](docs/scenarios.md) for an interaction such as search, opening a detail page or testing a filter.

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

Web Demo 1.1 generates instrumental music and interface effects by default, including when rendering older captures. The synthesizer runs in Node.js with no API key, audio downloads or paid service. Music is composed from local oscillators, percussion patterns and a repeatable variation number. The sample uses a fixed variation. A new website capture gets its own variation.

After capture, choose **Technology** (90 BPM), **Corporate** (108), **Cinematic** (76), **Lo-fi** (82) or **Energetic** (128). Click **New melody** for another variation. **Preview audio** plays up to 12 seconds. Adjust music and effects independently or choose **Mute all** to omit the audio stream.

**Sync cuts to the beat** moves eligible scene boundaries to nearby beats, preserving total frames. It works with generated music only. Transitions get short sweeps. Captured clicks, fills and key presses get timed effects. Confirmation sounds mark results. Older captures may lack action details.

```sh
npm start -- --render draft --music technology --seed 42 --beat-sync
npm start -- --render draft --music lofi --music-volume 45 --sfx-volume 25
npm start -- --render draft --music off --sfx-volume 55
npm start -- --render draft --audio "./narration.wav" --sfx-volume 15
npm start -- --render draft --silent
```

To use your own audio, select **My WAV or MP3** in Studio. The file replaces the generated music. A new CLI `--audio` override starts at 100% with effects off unless you set the levels. Studio uses both slider values. The source path is never stored in the timeline. Select the file again when re-rendering outside the current session. See [scenario audio settings](docs/scenarios.md#offline-audio) for exact defaults.

### Output files

A new capture gets a new directory under the working folder, starting with `web-demo-output`, then `web-demo-output-2`, and so on. Use `--out` to choose another new directory. Exporting again in the same take replaces its rendered files.

| File | Purpose |
| --- | --- |
| `demo.mp4` | Video ready to share |
| `cover.jpg`, `preview.jpg` | Cover and a contact sheet of the scenes |
| `quality.json` | Verified duration, size, codecs and frame count |
| `timeline.json`, `shots/` | Captions, timing, camera positions and original screenshots for editing |

## Use as a Codex skill

Place this repository in `$CODEX_HOME/skills/web-demo` or `~/.codex/skills/web-demo` and run `npm ci` there. On Windows the default path is `%USERPROFILE%\.codex\skills\web-demo`. Open a new session in the project you want to demonstrate and try the following request.

> $web-demo Create a 20-second walkthrough of the app at http://localhost:5173. Use sample data to search for a product and open its details. Export the MP4 and cover.

[SKILL.md](SKILL.md) describes the workflow. The editor and CLI also work independently of Codex.

## Capture responsibly

The editor runs in a separate browser window. The website opens in a fresh profile and can make real network requests. Web Demo writes screenshots and video to disk and has no upload step. Review the title, headings, captions and all screenshots before sharing. For private apps, use a demo instance with sample data, [masks and mock responses](docs/scenarios.md). Avoid putting tokens, passwords or personal details in URLs and scenarios. Only run scenarios you have reviewed, including in preview mode.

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
