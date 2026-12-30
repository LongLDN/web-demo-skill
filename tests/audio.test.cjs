const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { chooseSound } = require('../scripts/cli.cjs');
const { schedule, soundOptions, CLICK, TEMPO } = require('../scripts/timing.cjs');
const { withAudio } = require('../scripts/audio.cjs');
const { validatePlan } = require('../scripts/config.cjs');

function example(sound, fps = 30) {
  return schedule({ sound, fps, scenes: [
    { seconds: 3 }, { seconds: 3.5, click: true },
    { seconds: 3.5, click: true, action: 'fill', keys: 4 },
    { seconds: 4, action: 'press', confirm: true }
  ] });
}

function wav(sound, length = 4) {
  return withAudio(example(sound), null, length, file => file && fs.readFileSync(file));
}
function level(b) {
  let power = 0, peak = 0;
  for (let i = 44; i < b.length; i += 2) {
    const x = b.readInt16LE(i) / 32768;
    power += x * x;
    peak = Math.max(peak, Math.abs(x));
  }
  return { rms: Math.sqrt(power / ((b.length - 44) / 2)), peak };
}

test('sound validation and CLI overrides', () => {
  for (const sound of [{ music: 'random' }, { seed: 0 }, { musicVolume: -1 }, { sfxVolume: 101 },
    { beatSync: 'yes' }, { music: 'off', beatSync: true }, { track: 'file.wav' }]) {
    assert.throws(() => validatePlan({ url: 'https://example.invalid', sound }));
  }
  assert.throws(() => chooseSound({ 'beat-sync': true, audio: 'music.wav' }));
  assert.throws(() => chooseSound({ music: 'lofi', silent: true }));
  assert.throws(() => chooseSound({}, { music: 'custom' }));
  assert.equal(chooseSound({ audio: 'a.wav' }).sfxVolume, 0);
  assert.equal(chooseSound({ audio: 'a.wav' }, { music: 'custom', sfxVolume: 31 }).sfxVolume, 31);
  assert.equal(chooseSound({ 'music-volume': '0' }).musicVolume, 0);
  assert.equal(soundOptions().music, 'technology');
});

test('cuts snap at frame precision, preserve length and follow visible actions', () => {
  const plain = example({});
  assert.deepEqual(plain.cuts, [0, 90, 195, 300, 420]);
  for (const music of Object.keys(TEMPO)) {
    for (const fps of [24, 30, 60]) {
      const s = example({ beatSync: true, music }, fps);
      assert.equal(s.count, fps * 14);
      assert.equal(s.lengths.reduce((a, b) => a + b), s.count);
      for (const f of s.cuts.slice(1, -1)) {
        const beat = fps * 60 / s.bpm;
        assert.ok(Math.abs(f - Math.round(f / beat) * beat) <= .501);
      }
      assert.equal(s.cues.find(c => c.type === 'click').frame, s.cuts[1] + Math.round((s.lengths[1] - 1) * CLICK));
      assert.equal(s.cues.filter(c => c.type === 'key').length, 5);
      assert.equal(s.cues.filter(c => c.type === 'whoosh').length, music === 'soft-tech' ? 0 : 3);
      assert.equal(s.cues.filter(c => c.type === 'ping').length, 1);
    }
  }
  assert.deepEqual(schedule({ fps: 30, sound: { beatSync: true }, scenes: [{ seconds: 1.5 }, { seconds: 1.5 }] }).cuts, [0, 45, 90]);
});

test('all offline styles produce distinct, repeatable 48 kHz stereo with fades and headroom', async () => {
  const levels = new Set();
  for (const music of Object.keys(TEMPO)) {
    const buf = await wav({ music, sfxVolume: 0 });
    assert.equal(buf.length, 44 + 4 * 48000 * 4);
    assert.equal(buf.readUInt32LE(24), 48000);
    assert.equal(buf.readUInt16LE(22), 2);
    assert.equal(buf.readInt32LE(44), 0);
    assert.equal(buf.readInt32LE(buf.length - 4), 0);
    const { rms, peak } = level(buf);
    levels.add(rms);
    assert.ok(rms > .012 && peak < .9);
  }
  assert.equal(levels.size, Object.keys(TEMPO).length);
  const original = await wav({ seed: 91 });
  assert.ok(original.equals(await wav({ seed: 91 })));
  assert.ok(!original.equals(await wav({ seed: 92 })));
  const quiet = await wav({ musicVolume: 20, sfxVolume: 0 });
  const loud = await wav({ musicVolume: 40, sfxVolume: 0 });
  assert.ok(Math.abs(level(loud).rms / level(quiet).rms - 2) < .001);
});

test('effect-only mode starts quiet, mute skips synthesis, temporary files are removed', async () => {
  assert.equal(await wav(chooseSound({ silent: true })), null);
  const fx = await wav({ music: 'off', sfxVolume: 100 });
  assert.ok(fx.subarray(44, 44 + 2 * 48000 * 4).every(byte => byte === 0));
  assert.ok(level(fx).peak > .1);
  let file;
  await assert.rejects(withAudio(example({}), null, 1, f => { file = f; throw Error('test failure'); }), /test failure/);
  assert.ok(!fs.existsSync(file));
});

test('a selected local track can be decoded from MP3, padded and mixed with effects', async () => {
  const original = await wav({ music: 'lofi' }, 1);
  await withAudio(example({ music: 'custom', sfxVolume: 0 }), tmp => {
    const file = require('node:path').join(tmp, 'selected.mp3');
    execFileSync(process.env.WEB_DEMO_FFMPEG || require('@ffmpeg-installer/ffmpeg').path,
      ['-loglevel', 'error', '-i', 'pipe:0', '-c:a', 'libmp3lame', file], { input: original, windowsHide: true });
    return file;
  }, 4, file => {
    const out = fs.readFileSync(file);
    assert.equal(out.length, 44 + 4 * 48000 * 4);
    assert.ok(level(out).peak > .04);
    assert.ok(out.subarray(44 + 2 * 48000 * 4).every(byte => byte === 0));
  });
});
