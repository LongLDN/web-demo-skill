const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');
const { check, actions, webURL, shotPath } = require('./config.cjs');

const viewport = { width: 1440, height: 810 };
async function openBrowser(options = {}) {
  if (process.env.WEB_DEMO_BROWSER) {
    return chromium.launch({ ...options, executablePath: process.env.WEB_DEMO_BROWSER });
  }
  const errors = [];
  for (const channel of ['chrome', 'msedge', undefined]) {
    try { return await chromium.launch({ ...options, channel }); }
    catch (err) { errors.push(err.message.split('\n')[0]); }
  }
  throw new Error('Install Chrome or Edge, run npm run browser:install, or set WEB_DEMO_BROWSER to a Chromium executable.\n' + errors.join('\n'));
}

async function navigate(page, url) {
  const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
  check(response?.ok(), 'Page returned HTTP ' + response?.status());
}
async function settle(page, delay = 450) {
  await page.waitForTimeout(delay);
  await page.evaluate(async () => {
    const visible = [...document.images].filter(img => {
      const r = img.getBoundingClientRect();
      return r.top < innerHeight && r.bottom > 0;
    });
    await Promise.race([
      Promise.allSettled([document.fonts.ready, ...visible.map(img => img.decode())]),
      new Promise(resolve => setTimeout(resolve, 2500))
    ]);
  });
}

// Auto mode visits the page once and samples well-spaced sections without clicking.
async function tour(page, masks) {
  return page.evaluate(selectors => {
    const limit = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    const headings = [...document.querySelectorAll('h1, h2, [role=heading]')].flatMap(el => {
      const box = el.getBoundingClientRect();
      const text = el.innerText?.replace(/\s+/g, ' ').trim();
      if (!text || !box.width || !box.height || selectors.some(s => el.closest(s) || el.querySelector(s))) return [];
      return [{ y: Math.round(box.top + scrollY), caption: text.slice(0, 100) }];
    }).sort((a, b) => a.y - b.y);
    const stops = [{ y: 0, caption: headings.find(h => h.y >= 0 && h.y < innerHeight * .8)?.caption }];
    for (const h of headings) {
      const y = Math.min(limit, h.y - 130);
      if (y - stops.at(-1).y >= innerHeight * .68) stops.push({ ...h, y });
      if (stops.length === 5) break;
    }
    if (stops.length === 1 && limit > innerHeight * .35) {
      const extra = Math.min(3, Math.max(1, Math.round(limit / innerHeight)));
      for (let i = 1; i <= extra; i++) {
        stops.push({ y: Math.round(i * limit / extra) });
      }
    }
    return stops;
  }, masks);
}

async function point(locator) {
  const b = await locator.boundingBox();
  check(b, 'Target is hidden');
  const x = (Math.max(b.x, 0) + Math.min(b.x + b.width, viewport.width)) / 2;
  const y = (Math.max(b.y, 0) + Math.min(b.y + b.height, viewport.height)) / 2;
  check(x >= 0 && y >= 0 && x <= viewport.width && y <= viewport.height, 'Target is off screen');
  const center = [x / viewport.width, y / viewport.height];
  const maxZoom = Math.max(1, Math.min(viewport.width / (b.width + 36), viewport.height / (b.height + 36)));
  return { center, maxZoom };
}

async function capture(plan, dir, sample = false, progress = () => {}) {
  fs.mkdirSync(path.join(dir, 'shots'), { recursive: true });
  const browser = await openBrowser();
  try {
    const context = await browser.newContext({
      viewport, deviceScaleFactor: 1.5, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false
    });
    const origin = new URL(plan.url).origin;
    if (sample || Object.keys(plan.mocks).length) {
      await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === origin && Object.hasOwn(plan.mocks, url.pathname)) {
          return route.fulfill({ json: plan.mocks[url.pathname] });
        }
        if (!sample) return route.continue();
        if (url.href === plan.url) return route.fulfill({ path: path.join(__dirname, '../assets/sample.html'), contentType: 'text/html' });
        return route.abort();
      });
    }
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const mask = ['input[type=password]', ...plan.masks].map(s => page.locator(s));
    let id = 0;
    async function screenshot() {
      await page.screenshot({ path: shotPath(dir, ++id), mask, maskColor: '#273249', caret: 'hide', animations: 'disabled' });
      return id;
    }

    await navigate(page, plan.url);
    await settle(page, 850);
    const title = (await page.title()).replace(/\s+/g, ' ').trim();
    const name = plan.name || title.slice(0, 60) || new URL(plan.url).hostname;
    const steps = plan.scenes ?? await tour(page, plan.masks);
    const movie = { version: 1, name, accent: plan.accent, fps: plan.fps, sound: plan.sound, scenes: [] };
    for (const [i, s] of steps.entries()) {
      try {
        const caption = s.caption || (i === 0 ? name : new URL(plan.url).hostname);
        const scene = { caption, seconds: s.seconds ?? (steps.length === 1 ? 6 : 3.6), center: [.5, .5], zoom: s.zoom ?? (plan.scenes ? 1 : 1.035) };
        const action = actions.find(key => key in s);
        if (action) scene.action = action;
        if (action === 'fill') scene.keys = Math.min(7, [...s.value].length);
        if (s.waitFor && (action === 'click' || action === 'press')) scene.confirm = true;
        console.log('Scene ' + (i + 1) + '/' + steps.length + '  ' + (action || 'view'));
        progress(i + 1, steps.length);
        if ('y' in s) {
          await page.evaluate(y => window.scrollTo({ top: y, behavior: 'instant' }), s.y);
        } else if (s.goto) {
          await navigate(page, webURL(s.goto, plan.url));
        } else if (action) {
          const locator = page.locator(s[action]);
          await locator.waitFor({ state: 'visible' });
          if (action === 'scroll') {
            await locator.evaluate(el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
          } else {
            await locator.scrollIntoViewIfNeeded();
            await settle(page, 120);
            scene.pointer = (await point(locator)).center;
            scene.before = await screenshot();
            scene.click = action === 'click' || action === 'fill';
            if (action === 'click') await locator.click();
            if (action === 'fill') await locator.fill(s.value);
            if (action === 'hover') await locator.hover();
            if (action === 'press') await locator.press(s.key);
          }
        }
        if (s.waitFor) await page.locator(s.waitFor).waitFor({ state: 'visible' });
        if (s.focus) await page.locator(s.focus).scrollIntoViewIfNeeded();
        await settle(page, plan.scenes ? s.delay : 900);
        if (s.focus) {
          const target = await point(page.locator(s.focus));
          scene.center = target.center;
          scene.zoom = Math.min(s.zoom ?? 1.32, target.maxZoom);
        } else if (scene.pointer && s.zoom) scene.center = scene.pointer;
        scene.shot = await screenshot();
        movie.scenes.push(scene);
      } catch (err) {
        throw new Error('Scene ' + (i + 1) + ' failed. ' + err.message);
      }
    }
    fs.writeFileSync(path.join(dir, 'timeline.json'), JSON.stringify(movie, null, 2) + '\n');
    return movie;
  } finally {
    await browser.close();
  }
}
module.exports = { capture, openBrowser };
