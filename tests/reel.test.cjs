const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { validatePlan } = require('../scripts/config.cjs');
const { compile } = require('../scripts/director/plan.js');

test('Product reel defaults keep custom scene durations, styles and audio choices', () => {
  const { productReelDefaults } = require('../scripts/cli.cjs');
  const raw = { url: 'https://example.org', scenes: [{ caption: 'Open', seconds: 4 }] };
  const plan = validatePlan(productReelDefaults(raw));
  assert.equal(plan.scenes[0].seconds, 4);
  assert.equal(plan.theme, 'aurora');
  assert.equal(plan.fps, 30);
  assert.deepEqual(plan.sound, { music: 'soft-tech', musicVolume: 70, sfxVolume: 34, beatSync: true, seed: 17 });
  const custom = validatePlan(productReelDefaults({ ...raw, fps: 24, sound: { music: 'off' } }));
  assert.equal(custom.fps, 24);
  assert.equal(custom.sound.beatSync, false);
});

test('Director allocates the complete 35 seconds', () => {
  const doc = readFileSync(require.resolve('../references/director/example.md'), 'utf8');
  const plan = compile(JSON.parse(doc.split('\x60\x60\x60json')[1].split('\x60\x60\x60')[0]));
  assert.equal(plan.count, 35 * plan.fps);
  assert.equal(plan.shots.reduce((sum, shot) => sum + shot.frames, 0), plan.count);
});
