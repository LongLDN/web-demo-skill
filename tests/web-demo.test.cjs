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
const { launchStudio } = require('../scripts/studio.cjs');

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
  assert.equal(movie.scenes.length, 4);
  assert.ok(movie.scenes[1].pointer[0] > .7);
  assert.ok(movie.scenes[2].zoom > 1 && movie.scenes[2].zoom < 1.2);
  assert.equal(movie.scenes[3].zoom, 1.45);
  assert.equal(movie.scenes[3].shot, 7);
  assert.equal(movie.scenes[2].action, 'fill');
  assert.equal(movie.scenes[2].keys, 4);
  assert.equal(movie.scenes[3].confirm, true);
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

test('Studio previews, edits and exports a local tour in both languages', async t => {
  const root = tempDir(t);
  const errors = [];
  const { browser, page } = await launchStudio({ headless: true, root });
  page.on('pageerror', e => errors.push(e.message));
  page.setDefaultTimeout(60000);
  try {
    await page.selectOption('#lang', 'en');
    assert.ok(await page.isDisabled('#export'));
    assert.ok(await page.locator('#preview').evaluate(el => el.naturalWidth > 0));
    await page.setViewportSize({ width: 390, height: 820 });
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
    await page.setViewportSize({ width: 1220, height: 780 });
    await page.selectOption('#lang', 'vi');
    await page.click('#sample');
    await page.waitForSelector('#preview[src^="data:image/jpeg"]');
    assert.equal(await page.locator('.scene').count(), 4);
    await page.selectOption('#music', 'lofi');
    await page.check('#beatSync');
    await page.click('#shuffle');
    await page.click('#listen');
    await page.waitForFunction(() => document.querySelector('#player').readyState > 0);
    assert.equal(await page.locator('#player').evaluate(el => el.duration), 12);
    const localTrack = await page.locator('#player').evaluate(el => el.src.split(',')[1]);
    await page.selectOption('#music', 'custom');
    assert.ok(await page.isHidden('#player'));
    await page.setInputFiles('#track', { name: 'local demo.wav', mimeType: 'audio/wav', buffer: Buffer.from(localTrack, 'base64') });
    await page.click('#listen');
    await page.waitForFunction(() => document.querySelector('#player').readyState > 0 && !document.querySelector('#player').hidden);
    await page.check('#mute');
    assert.ok(await page.isDisabled('#listen'));
    await page.uncheck('#mute');
    await page.selectOption('#music', 'technology');
    await page.locator('.scene input').first().fill('Kiểm tra dữ liệu');
    await page.fill('#name', 'Demo');
    await page.selectOption('#fps', '24');
    for (const control of await page.locator('.scene input[type=number]').all()) await control.fill('1.5');
    await page.locator('[data-color="#8cb9ff"]').click();
    await page.selectOption('#lang', 'en');
    await page.fill('#url', 'https://new.invalid');
    assert.ok(await page.isDisabled('#export'));
    await page.fill('#url', '');
    await page.click('#export');
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('demo.mp4') ||
      document.getElementById('status').classList.contains('error'));
    assert.match(await page.innerText('#status'), /Video saved/);
    const dir = path.join(root, 'web-demo-output');
    const movie = readTimeline(dir);
    assert.equal(movie.name, 'Demo');
    assert.equal(movie.accent, '#8cb9ff');
    assert.equal(movie.scenes[0].caption, 'Kiểm tra dữ liệu');
    const quality = loadJSON(path.join(dir, 'quality.json'));
    assert.equal(quality.frames, 144);
    assert.equal(quality.audio, 'aac');
    assert.equal(quality.mix.bpm, 90);
    assert.equal(movie.sound.beatSync, true);
    assert.equal(movie.sound.seed, quality.mix.seed);
    assert.ok(!JSON.stringify(movie).includes('local demo.wav'));
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
