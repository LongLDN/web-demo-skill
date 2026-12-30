const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
const { promisify } = require('node:util');
const execFile = promisify(require('node:child_process').execFile);
const { once } = require('node:events');
const { createCanvas, loadImage } = require('@napi-rs/canvas');
const { loadJSON, validatePlan, readTimeline, shotPath } = require('../scripts/config.cjs');
const { capture } = require('../scripts/capture.cjs');

const url = 'http://localhost:5173/';
test('reject bad or ambiguous steps before browser actions', () => {
  for (const scene of [
    { click: '#button', press: '#box', key: 'Enter' },
    { click: ' ' }, { fill: '#q' }, { press: '#q' }, { value: 'a' },
    { delay: -300 }, { zoom: 4 }, { seconds: 0 }, { waitfor: '#q' },
    { goto: 'file:///test.txt' }, { goto: '//elsewhere.invalid' }
  ]) {
    assert.throws(() => validatePlan({ url, scenes: [{ caption: 'Example', ...scene }] }));
  }
  assert.throws(() => validatePlan({ url: 'https://user:secret@example.org' }));
  assert.throws(() => validatePlan({ url, fps: 15 }));
  assert.throws(() => validatePlan({ url, scenes: [] }));
  assert.equal(validatePlan({ url }).fps, 30);
});

function tempDir(t) {
  const root = fs.realpathSync(os.tmpdir());
  const dir = fs.mkdtempSync(path.join(root, 'web-demo-test-'));
  t.after(() => {
    assert.equal(path.dirname(fs.realpathSync(dir)), root);
    assert.match(path.basename(dir), /^web-demo-test-[a-z0-9]+$/i);
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}

test('offline scenario captures interactions and keeps the focused table inside the frame', async t => {
  const dir = tempDir(t);
  const plan = validatePlan(loadJSON(path.join(__dirname, '../assets/sample.json')));
  await capture(plan, dir, true);
  const movie = readTimeline(dir);
  assert.equal(movie.scenes.length, 5);
  assert.ok(movie.scenes[1].pointer[0] > .7);
  assert.ok(movie.scenes[2].zoom > 1 && movie.scenes[2].zoom < 1.2);
  assert.equal(movie.scenes[3].zoom, 1);
  assert.equal(movie.scenes[3].shot, 10);
  assert.equal(movie.scenes[2].action, 'type');
  assert.equal(movie.scenes[2].typing.length, 4);
  assert.equal(movie.scenes[3].confirm, true);
  assert.ok(movie.scenes[3].region[2] > .25);
  assert.equal(movie.scenes[4].kind, 'outro');
  assert.ok(!movie.scenes[4].shot);
  const raw = fs.readFileSync(path.join(dir, 'timeline.json'), 'utf8');
  assert.ok(!raw.includes('/stats') && !raw.includes('sample.invalid'));
  movie.scenes[0].shot = '../bad-path';
  fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(movie));
  assert.throws(() => readTimeline(dir), /missing capture/);
});

test('mask sensitive pixels, run a recipe and export from saved captures after shutdown', async t => {
  const dir = tempDir(t);
  const requests = [];
  const server = http.createServer((req, res) => {
    requests.push(req.url);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end('<title>Test page</title><style>body{margin:0}header{height:150px;background:red}section{margin-top:900px;height:700px}</style>' +
      '<header>Do not show</header><h1>Explore</h1><input id=q onkeydown="this.nextElementSibling.hidden=false"><b hidden>Open</b>' +
      '<section><h2>More features</h2><button>More</button></section>');
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  try {
    const auto = await capture(validatePlan({ url: base, masks: ['header'] }), dir);
    assert.deepEqual(auto.scenes.map(s => s.caption), ['Explore', 'More features']);
    const im = await loadImage(shotPath(dir, 1));
    const c = createCanvas(1, 1).getContext('2d');
    c.drawImage(im, 30, 30, 1, 1, 0, 0, 1, 1);
    assert.deepEqual([...c.getImageData(0, 0, 1, 1).data], [39, 50, 73, 255]);
    const scenario = validatePlan({ url: base, scenes: [
      { caption: 'Start', press: '#q', key: 'Enter', waitFor: 'b' },
      { caption: 'More', scroll: 'section' },
      { caption: 'Inspect', hover: 'button' },
      { caption: 'Next', goto: '/next', waitFor: 'h1' }
    ] });
    await capture(scenario, path.join(dir, 'second'), false);
    assert.ok(requests.includes('/next'));
  } finally { server.close(); }
  const movie = readTimeline(dir);
  movie.scenes.forEach(s => { s.seconds = 1.5; });
  fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(movie));
  const silent = path.join(dir, 'silence.wav');
  await execFile(process.env.WEB_DEMO_FFMPEG || require('@ffmpeg-installer/ffmpeg').path, ['-v', 'error', '-f', 'lavfi', '-i', 'anullsrc', '-t', '0.5', silent], { windowsHide: true });
  const cli = path.join(__dirname, '../scripts/cli.cjs');
  await execFile(process.execPath, [cli, '--render', dir, '--fps', '24', '--audio', silent], {
    cwd: dir, windowsHide: true, env: { ...process.env, WEB_DEMO_BROWSER: 'absent' }
  });
  const report = loadJSON(path.join(dir, 'quality.json'));
  assert.equal(report.frames, 72);
  assert.equal(report.seconds, 3);
  assert.equal(report.audio, 'aac');
  assert.equal(report.video, 'h264');
  for (const f of ['demo.mp4', 'preview.jpg', 'cover.jpg']) assert.ok(fs.statSync(path.join(dir, f)).size > 1024);
  await execFile(process.execPath, [cli, '--render', dir, '--silent'], { windowsHide: true });
  assert.equal(loadJSON(path.join(dir, 'quality.json')).audio, null);
});

test('skill CLI previews a sample and renders a revised take offline from the project folder', async t => {
  const root = tempDir(t);
  const cli = path.join(__dirname, '../scripts/cli.cjs');
  const dir = path.join(root, 'My Demo');
  const run = (args, env = process.env) => execFile(process.execPath, [cli, ...args],
    { cwd: root, windowsHide: true, env });

  await run(['--sample', '--out', 'My Demo', '--preview', '--seed', '42', '--beat-sync']);
  assert.ok(fs.existsSync(path.join(dir, 'preview.jpg')));
  assert.ok(!fs.existsSync(path.join(dir, 'demo.mp4')));
  const movie = readTimeline(dir);
  assert.equal(movie.sound.seed, 42);
  assert.equal(movie.sound.beatSync, true);
  movie.scenes[0].caption = 'Kiểm tra dữ liệu';
  for (const scene of movie.scenes) scene.seconds = 1.5;
  fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(movie));

  await run(['--render', 'My Demo', '--fps', '24'], { ...process.env, WEB_DEMO_BROWSER: 'absent' });
  const report = loadJSON(path.join(dir, 'quality.json'));
  assert.equal(report.frames, movie.scenes.length * 36);
  assert.equal(report.audio, 'aac');
  assert.equal(report.mix.music, 'soft-tech');
  assert.equal(report.mix.bpm, 90);
  assert.equal(report.mix.seed, 42);
  assert.equal(report.mix.cues.filter(cue => cue.type === 'key').length, movie.scenes[2].typing.length);
  assert.ok(report.mix.cues.some(cue => cue.type === 'click'));
  assert.equal(readTimeline(dir).scenes[0].caption, 'Kiểm tra dữ liệu');
  assert.deepEqual(fs.readdirSync(root), ['My Demo']);
});
