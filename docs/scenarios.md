# Script a walkthrough

For a feature demo, start with the action a visitor should learn. Each object in `scenes` captures the result of one step in the same browser tab. Split a search into two steps if you want viewers to see both the query and the resulting list.

Save the following as `search.local.json`. Adapt the URL, selectors and mock response to your app. This example assumes a catalog page with a search field, list of matches and product detail panel.

```json
{
  "url": "http://localhost:5173/catalog",
  "name": "Studio Supply",
  "accent": "#8aebc9",
  "fps": 30,
  "masks": [".account-email"],
  "mocks": {
    "/api/profile": { "name": "Demo User" }
  },
  "scenes": [
    { "caption": "Browse the catalog", "waitFor": "main", "seconds": 3 },
    { "caption": "Search by product name", "fill": "#search", "value": "lamp" },
    { "caption": "Review matching products", "press": "#search", "key": "Enter", "waitFor": "#results" },
    { "caption": "Check the dimensions", "click": "#results a:first-child", "focus": "#details", "zoom": 1.4, "seconds": 5 }
  ]
}
```

```sh
npm start -- search.local.json --preview --out draft
npm start -- --render draft
```

For a working example without an app, run `npm run sample`. The sample flag serves [the included dashboard](../assets/sample.html) and [its mock data](../assets/sample.json) entirely in memory. The sample URL only exists in that mode.

## Scenario options

| Key | Meaning |
| --- | --- |
| `url` | Required starting HTTP(S) address. Use a test site without embedded credentials. |
| `name`, `accent`, `fps` | Project name (defaults to page title), six-digit hex color and frame rate (24, 30 or 60). |
| `masks` | Array of CSS selectors to cover in screenshots. Password inputs are masked automatically. Review text outside the screenshot, including the page title and generated captions. |
| `mocks` | Object mapping same-origin pathnames to JSON replies, for all methods. Queries are ignored. Other requests can still reach real servers. |
| `scenes` | Ordered array of scenes. Omit to have Web Demo select sections from page headings. |

## Scene options

`caption` is required. Set `seconds` to a number from 1.5 to 60. The default is 3.6, or 6 for a single scene. Very long captions may be shortened in the video.

Use at most one of these actions per scene, or none for a still view. Use a unique selector that matches a visible element at 1440 × 810.

| Action | Example fields |
| --- | --- |
| Press a button or follow a link | `"click": "#open"` |
| Move the cursor over a control | `"hover": "nav .products"` |
| Enter a complete string | `"fill": "#search", "value": "lamp"` |
| Press a key on a control | `"press": "#search", "key": "Enter"` |
| Scroll an element into view | `"scroll": "#plans"` |
| Open a page relative to the initial URL on the same origin | `"goto": "/pricing"` |

### Timing and focus

- `waitFor` waits up to 12 seconds for a visible result after the action. Pick a selector that becomes visible when the new content is ready.
- `delay` adds a wait before capture in milliseconds from 0 to 30000, default 450. It affects recording time only.
- `focus` brings a target into view and uses it as the zoom center. `zoom` accepts 1–2.5. The default with focus is 1.32. Large elements limit magnification to keep the target inside the frame.

## Offline audio

To keep music consistent across captures, add a `sound` object alongside `url` and `scenes`. For example, the following scenario keeps the full video length and nudges cuts within the allowed 1.5–60 second scene range.

```json
{
  "url": "http://localhost:5173",
  "sound": {
    "music": "technology",
    "musicVolume": 65,
    "sfxVolume": 55,
    "beatSync": true,
    "seed": 42
  }
}
```

- Music choices are `technology` (default), `corporate`, `cinematic`, `lofi`, `energetic` and `off`. With `off`, set `sfxVolume` to zero as well for silent video.
- Both levels accept 0–100. Defaults are 65 for music and 55 for effects. Beat sync is off by default. It needs audible generated music and keeps the total frame count unchanged.
- A seed is an integer from 1 to 2147483647. If omitted, the capture picks one and records it in `timeline.json`. The offline example and older timelines default to seed 1.
- To supply local audio use `--audio FILE`. There is no path field in JSON. If a saved timeline uses `custom`, reselect the file or override the style. CLI render options affect that export only.
- `quality.json` records the final mix settings and frame indices for each cut and effect. The MP4 contains stereo AAC at 48 kHz when audio is enabled. The browser's live audio is never recorded.

### Revise without touching the site

Check `preview.jpg` and `shots/`, including the frames before clicks. Edit the saved `timeline.json` to change the name, accent, fps, scene captions, seconds or zoom. The `center` coordinates are fractions of the viewport. For example, `[0.5, 0.5]` centers the camera. Keep shot IDs and image files together.

```sh
npm start -- --render draft --preview
npm start -- --render draft --audio narration.wav
```

Audio is optional. Web Demo trims or pads the track to video length and fades the end. Supply the local WAV or MP3 again for each render. Re-rendering replaces results in the selected directory. For a change to the actual browser actions, edit the scenario and capture to a new directory.

Preview mode executes the scripted actions. Only use scenarios you understand against websites you have permission to operate. Avoid checkout, real user invitations and irreversible actions. Prefer a local fixture for those workflows.
