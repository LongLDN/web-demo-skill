# Contributing to Web Demo

Install Node.js 20+ and Chrome or Edge. Open a terminal at the repository root.

```sh
npm ci
npm test
npm run studio
```

If the browser is unavailable, run `npm run browser:install`. Tests use a temporary directory, an offline dashboard and a loopback server. No external account is required. Use an installed browser or set `WEB_DEMO_BROWSER` to a local Chromium executable.

## Where to make a change

| Area | Files |
| --- | --- |
| Command line and scenario validation | `scripts/cli.cjs`, `scripts/config.cjs` |
| Browser actions and screenshots | `scripts/capture.cjs` |
| Animation, encoding and verification | `scripts/stage.cjs`, `scripts/render.cjs` |
| Frame timing, offline music, effects and mixing | `scripts/timing.cjs`, `scripts/synth.cjs`, `scripts/audio.cjs` |
| Local editor and language strings | `scripts/studio.cjs`, `studio/` |
| Offline sample | `assets/sample.html`, `assets/sample.json` |
| Codex instructions | `SKILL.md`, `agents/openai.yaml` |

## Before sharing a change

- Run `npm test` and add a regression test for a bug fix. For video changes, render `npm run sample` and review the output at full resolution.
- Keep user-facing changes consistent between English and Vietnamese. Update both READMEs if the setup or commands changed.
- Use generated sample data for examples. Do not commit real URLs with credentials, customer data, browser profiles, raw captures, local scenarios or exported movies.
- For an issue, include OS, CPU architecture, Node and browser versions, expected result and a minimal example. Remove private data from logs and screenshots before sharing.

The package is marked private to prevent accidental publication to the npm registry. The project source is MIT-licensed. Keep notices for any included assets.
