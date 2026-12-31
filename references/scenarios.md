# Web Demo 2.0 scenario reference

A scenario is a UTF-8 JSON object. Start with a fresh, safe demo page. Inspect the site at 1440 × 810 and replace the example selectors and URL. Use Playwright locator strings resolving to a single visible target.

```json
{
  "url": "http://localhost:5173",
  "name": "Notebook",
  "accent": "#91eaff",
  "theme": "aurora",
  "fps": 30,
  "masks": [".account-email"],
  "sound": { "music": "soft-tech", "seed": 17, "beatSync": true, "musicVolume": 70, "sfxVolume": 34 },
  "scenes": [
    { "kind": "intro", "caption": "Search your notes", "seconds": 3, "hover": "#search", "at": 0.78 },
    {
      "caption": "Find the right lecture",
      "seconds": 6,
      "steps": [
        { "type": "#search", "value": "Binary search", "at": 0.12 },
        { "click": "#find", "at": 0.6, "waitFor": "#results", "focus": "#results", "zoom": 1.55 }
      ]
    },
    {
      "kind": "feature", "caption": "Read the summary", "seconds": 4,
      "click": "#summarize", "waitFor": "#summary", "spotlight": "#summary", "at": 0.22
    },
    {
      "caption": "Check the example", "seconds": 4,
      "camera": [
        { "at": 0, "center": [0.5, 0.5], "zoom": 1 },
        { "at": 0.5, "center": [0.4, 0.65], "zoom": 1.65 },
        { "at": 1, "center": [0.55, 0.65], "zoom": 1.65 }
      ]
    },
    { "kind": "outro", "caption": "From notes to answers.", "subtitle": "Try Notebook", "seconds": 3 }
  ]
}
```

## Capture

- `url` must use HTTP or HTTPS without embedded credentials. Optional `name` defaults to the first page title or hostname. Use a safe public name. Themes are `midnight` (default), `paper` and `aurora`. Use six-digit hex for `accent`. Choose 24, 30 (default) or 60 fps.
- Without `scenes`, the browser visits up to five sections using visible page headings and scroll positions. It does not click. Short pages may yield one view.
- `masks` contains CSS selectors to cover on every capture. Password inputs are covered by default. Never put real tokens in scenarios. A mask covers matching elements, but other parts of the page may repeat the data.
- Use [autoMock](auto-mock.md) for project-specific synthetic data in an offline browser. Do not combine it with legacy `mocks`.
- `mocks` maps same-origin paths to JSON responses, for example `{"/api/items":[{"title":"Demo"}]}`. Paths ignore queries and apply to every HTTP method. Other requests still reach the site. Only `--sample` uses the built-in offline HTML file and blocks unmatched requests. Sites with login or stateful APIs may need a project-local fixture server.

## Scenes and steps

Each scene needs a `caption` and may set `seconds` from 1.5 to 60. Set times explicitly for a requested total duration. Frames round per scene. The default `walkthrough` and `feature` scenes have a caption, number and progress bar. A `feature` also marks a section change for Soft Tech. An `intro` fills the screen with the website. Its caption is metadata. An `outro` draws the product name, one or two caption lines (separate with `\n`) and an optional `subtitle`. It needs no screenshot or actions.

Use a single action directly on a scene, or group consecutive actions in `steps`. Put the action options inside individual steps when grouping. Browser actions run in order. Choose one action per step. A step without an action can capture a view.

| Field | Behavior |
| --- | --- |
| `click`, `hover`, `scroll` | Target a selector. Scroll brings it to the center. |
| `type` with `value` | Fill successive Unicode text prefixes and capture up to 32 states, each synced to a key sound. The page receives repeated input events. Use short text in safe forms. |
| `fill` with `value` | Replace the content in one action. |
| `press` with `key` | Send a Playwright key such as `Enter` to the selector. |
| `goto` | Navigate to a relative or absolute URL on the starting origin. |
| `waitFor`, `delay` | Wait for a visible result selector, then allow 0–30000 ms to settle. Browser waits do not add playback time. |
| `at` | Contact time as a fraction of the entire scene, from 0.01 to 0.98. Times must increase. By default each step gets equal time and contacts at 27% of that interval. A first navigation or static view is visible at the start. |
| `confirm` | Boolean. By default a click or key press with a result selector triggers a confirmation sound. |
| `focus`, `zoom` | Center on the result selector. The camera caps the requested 1–2.5× zoom to fit. A zoom with no focus uses the pointer or viewport center. |
| `spotlight` | Use instead of `focus` to enlarge the captured result over its dimmed surroundings. Select a compact card with an opaque background. |
| `camera` | Scene-level array of keyframes overriding automatic framing. Provide increasing `at` from 0 to 1, `center` as viewport fractions [x,y] and `zoom` from 1 to 2.5. The nearest pose holds outside the keyframe range. |
| `transition` | Scene-level `cut` skips the incoming crossfade. `fade` suppresses the sweep sound. `sweep` requests it. Intro and outro use their own layouts. |

## Offline sound

The synthesizer runs on the local CPU. Choose `soft-tech` (90 BPM), `technology` (default, 90), `corporate` (108), `cinematic` (76), `lofi` (82), `energetic` (128) or `off`. The supported `sound` fields are shown in the example above. Both levels range from 0 to 100 and default to 65 for music and 55 for effects. Pick a `seed` from 1 to 2147483647 to repeat a variation. A new capture selects a seed if omitted. With `beatSync` enabled, eligible scene boundaries snap to nearby musical beats and total frames stay fixed. The action and typing schedule follows the adjusted frame counts.

CLI overrides affect the current export. Use `--music off --sfx-volume 40` for effects only or `--silent` to omit audio. A local `--audio file.wav` or MP3 replaces generated music. A new override starts at 100% with effects off. Set explicit levels to mix them. Custom tracks start at the beginning and are trimmed or padded. Beat sync needs generated music. The file path is omitted from the timeline.

## After capture

The output includes `timeline.json` and `shots/`. Keep them together. A timeline stores numeric shot IDs, positions, keyframe settings and sound options. It is separate from a capture scenario. `--render` accepts v1 and v2 timelines and replaces the rendered files in that directory. It uses the installed renderer, so older takes may look different. For v2, each `typing` entry is a captured shot ID. `target` and `region` are normalized [left, top, width, height] rectangles.

The contact sheet samples each scene at 88%. Inspect action shots separately. Warnings flag geometric issues such as a pointer leaving the frame, a cropped focus or a short result hold. They cannot judge readability, missing translations, or private information. If the timing leaves too few frames for a typing sequence, separate actions, lengthen the scene or switch to `fill`.
