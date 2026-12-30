const fs = require('node:fs');
const path = require('node:path');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const { capture, openBrowser } = require('./capture.cjs');
const { check, loadJSON, validatePlan, validateStyle, validateScene } = require('./config.cjs');
const { newDirectory } = require('./cli.cjs');
const { stage } = require('./stage.cjs');
const { render } = require('./render.cjs');
const { withAudio } = require('./audio.cjs');
const { soundOptions, schedule } = require('./timing.cjs');

// Playwright fulfills these requests in memory. The editor never listens on a TCP port.
const origin = 'https://web-demo.invalid';
const files = new Map([
  ['/', 'studio/index.html'], ['/app.js', 'studio/app.js'], ['/app.css', 'studio/app.css'],
  ['/font.ttf', 'assets/jakarta-700.ttf'], ['/example.jpg', 'docs/preview.jpg']
]);
const policy = "default-src 'self'; img-src 'self' data:; media-src 'self' data:; frame-ancestors 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";

// Read only the file selected in this window. Never accept a filesystem path from page JS.
async function selectedTrack(page, dir) {
  const field = page.locator('#track');
  const info = await field.evaluate(el => {
    const file = el.files[0];
    return file && { ext: file.name.split('.').pop().toLowerCase(), size: file.size };
  });
  check(info?.size && ['wav', 'mp3'].includes(info.ext), 'Select a WAV or MP3');
  const file = path.join(dir, 'selected.' + info.ext);
  for (let at = 0; at < info.size; at += 524288) {
    const data = await field.evaluate((el, start) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(Error('Unable to read audio'));
      reader.readAsDataURL(el.files[0].slice(start, start + 524288));
    }), at);
    fs.appendFileSync(file, Buffer.from(data, 'base64'));
  }
  return file;
}

function edit(movie, edits) {
  check(Array.isArray(edits.scenes) && edits.scenes.length === movie.scenes.length, 'Capture the page again');
  const result = { ...movie, name: edits.name.trim() || movie.name, accent: edits.accent, fps: edits.fps };
  result.sound = soundOptions(edits.sound);
  validateStyle(result);
  result.scenes = movie.scenes.map((scene, i) => {
    const { caption, seconds } = edits.scenes[i];
    check(typeof seconds === 'number', 'Enter the duration of each scene');
    const revised = { ...scene, caption, seconds };
    validateScene(revised, 'Scene ' + (i + 1));
    return revised;
  });
  return result;
}

async function showFolder(dir) {
  const app = process.platform === 'win32' ? 'explorer.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const child = spawn(app, [dir], { stdio: 'ignore', windowsHide: true });
  await once(child, 'spawn');
  child.unref();
}

async function launchStudio({ headless = false, root = process.cwd() } = {}) {
  const browser = await openBrowser({ headless });
  try {
    const context = await browser.newContext({ viewport: headless ? { width: 1360, height: 840 } : null, serviceWorkers: 'block' });
    let take, busy = false;
    const page = await context.newPage();
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const file = files.get(url.pathname);
      if (!file) return route.abort();
      return route.fulfill({ path: path.join(__dirname, '..', file),
        headers: { 'Content-Security-Policy': policy, 'Cache-Control': 'no-store' } });
    });
    const progress = (current, total) => {
      page.evaluate(([n, length]) => window.showProgress(n, length), [current, total]).catch(() => {});
    };
    await page.exposeBinding('studio', async ({ frame }, task, data) => {
      check(frame === page.mainFrame() && frame.url() === origin + '/', 'Invalid editor origin');
      check(!busy, 'Another job is in progress');
      busy = true;
      try {
        if (task === 'capture') {
          const plan = validatePlan(data.sample
            ? loadJSON(path.join(__dirname, '../assets/sample.json'))
            : { url: data.url });
          if (data.sample && data.lang === 'vi') {
            const captions = ['Theo dõi lượt truy cập', 'So sánh 30 ngày qua', 'Tìm bài viết trên blog', 'Xem bài viết được đọc nhiều nhất'];
            plan.scenes.forEach((scene, i) => { scene.caption = captions[i]; });
          }
          const dir = newDirectory(undefined, root);
          const movie = await capture(plan, dir, !!data.sample, progress);
          take = { movie, dir };
          return { name: movie.name, seed: movie.sound.seed, scenes: movie.scenes.map(({ caption, seconds }) => ({ caption, seconds })), dir };
        }
        check(take, 'Capture a website first');
        const { movie, dir } = take;
        if (task === 'folder') return await showFolder(dir);
        const updated = edit(movie, data);
        if (task === 'frame') {
          check(Number.isInteger(data.index) && updated.scenes[data.index], 'Select a scene');
          const { surface, draw } = stage(updated, dir);
          await draw(data.index, .88);
          return 'data:image/jpeg;base64,' + surface.toBuffer('image/jpeg', 90).toString('base64');
        }
        const audio = tmp => selectedTrack(page, tmp);
        if (task === 'listen') {
          return await withAudio(schedule(updated), audio, 12, file => {
            check(file, 'Raise a volume slider to listen');
            return 'data:audio/wav;base64,' + fs.readFileSync(file, 'base64');
          });
        }
        check(task === 'export', 'Unknown action');
        const report = await render(updated, dir, { progress, audio });
        fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(updated, null, 2) + '\n');
        return { ...report, file: path.join(dir, 'demo.mp4') };
      } finally {
        busy = false;
      }
    });
    page.on('close', () => browser.close().catch(() => {}));
    await page.goto(origin + '/');
    return { browser, page };
  } catch (err) {
    await browser.close();
    throw err;
  }
}
module.exports = { launchStudio };
if (require.main === module) launchStudio().catch(err => {
  console.error(err.message || err);
  process.exitCode = 1;
});
