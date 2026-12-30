const fs = require('node:fs');
const path = require('node:path');
const { soundOptions } = require('./timing.cjs');

const actions = ['click', 'fill', 'press', 'hover', 'scroll', 'goto'];
const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const isText = v => typeof v === 'string' && v.trim().length > 0;
function check(ok, message) {
  if (!ok) throw new Error(message);
}
function only(obj, fields, scope) {
  check(isObject(obj), scope + ' must be an object');
  for (const key of Object.keys(obj)) check(fields.includes(key), scope + ': unknown option ' + key);
}
function range(value, min, max, label) {
  check(Number.isFinite(value) && value >= min && value <= max, label + ' must be between ' + min + ' and ' + max);
}
function webURL(input, base) {
  check(isText(input), 'Provide a website URL');
  let url;
  try { url = new URL(input, base); } catch { throw new Error('Enter an absolute HTTP(S) URL or a scenario JSON file'); }
  check(['http:', 'https:'].includes(url.protocol) && !url.username && !url.password, 'Use HTTP(S) without embedded credentials');
  if (base) check(url.origin === new URL(base).origin, 'goto must stay on the starting origin');
  return url.href;
}
function validateStyle(obj) {
  if (obj.name !== undefined) check(isText(obj.name), 'name must be nonempty');
  check(typeof obj.accent === 'string' && /^#[0-9a-f]{6}$/i.test(obj.accent), 'accent must be a six-digit hex color, e.g. #64e7cd');
  check([24, 30, 60].includes(obj.fps), 'fps must be 24, 30 or 60');
}
function validateScene(scene, label) {
  check(isObject(scene) && isText(scene.caption), label + ' needs a caption');
  if (scene.seconds !== undefined) range(scene.seconds, 1.5, 60, label + ' seconds');
  if (scene.zoom !== undefined) range(scene.zoom, 1, 2.5, label + ' zoom');
}
function validatePlan(obj) {
  only(obj, ['url', 'name', 'fps', 'accent', 'masks', 'mocks', 'scenes', 'sound'], 'Scenario');
  const plan = { fps: 30, accent: '#68e0c1', masks: [], mocks: {}, ...obj };
  plan.url = webURL(plan.url);
  const explicitSeed = plan.sound?.seed !== undefined;
  plan.sound = soundOptions(plan.sound);
  if (!explicitSeed) plan.sound.seed = 1 + Math.floor(Math.random() * 999999);
  validateStyle(plan);
  check(Array.isArray(plan.masks) && plan.masks.every(isText), 'masks must be an array of selectors');
  check(isObject(plan.mocks) && Object.keys(plan.mocks).every(k => k.startsWith('/') && !/[?#]/.test(k)), 'mocks needs same-origin paths without query or fragment');
  if (plan.scenes === undefined) return plan;
  check(Array.isArray(plan.scenes) && plan.scenes.length, 'scenes must be a nonempty array');
  for (const [i, s] of plan.scenes.entries()) {
    const label = 'Scene ' + (i + 1);
    only(s, ['caption', 'seconds', 'zoom', 'focus', 'waitFor', 'delay', 'value', 'key', ...actions], label);
    validateScene(s, label);
    check(actions.filter(a => a in s).length <= 1, label + ' allows one action');
    for (const k of [...actions, 'waitFor', 'focus']) {
      if (k in s) check(isText(s[k]), label + ' needs a nonempty ' + k);
    }
    if ('goto' in s) webURL(s.goto, plan.url);
    if ('delay' in s) range(s.delay, 0, 30000, label + ' delay');
    if ('fill' in s || 'value' in s) check(s.fill && typeof s.value === 'string', label + ' needs fill and value');
    if ('press' in s || 'key' in s) check(s.press && isText(s.key), label + ' needs press and key');
  }
  return plan;
}

function loadJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function readTimeline(dir) {
  const movie = loadJSON(path.join(dir, 'timeline.json'));
  validateStyle(movie);
  movie.sound = soundOptions(movie.sound);
  check(movie.version === 1 && isText(movie.name) && Array.isArray(movie.scenes) && movie.scenes.length, 'Invalid timeline');
  for (const [i, s] of movie.scenes.entries()) {
    const label = 'Scene ' + (i + 1);
    validateScene(s, label);
    if (s.keys !== undefined) check(Number.isInteger(s.keys) && s.keys >= 0 && s.keys <= 7, label + ' invalid key count');
    range(s.seconds, 1.5, 60, label + ' seconds');
    range(s.zoom, 1, 2.5, label + ' zoom');
    for (const pair of [s.center, ...(s.pointer ? [s.pointer] : [])]) {
      check(Array.isArray(pair) && pair.length === 2, label + ' needs a coordinate pair');
      pair.forEach(n => range(n, 0, 1, label + ' coordinate'));
    }
    for (const id of [s.shot, ...(s.before ? [s.before] : [])]) {
      check(Number.isSafeInteger(id) && id > 0 && fs.existsSync(shotPath(dir, id)), label + ' missing capture ' + id);
    }
  }
  return movie;
}
const shotPath = (dir, id) => path.join(dir, 'shots', id + '.png');

module.exports = { check, actions, webURL, validatePlan, validateStyle, validateScene, loadJSON, readTimeline, shotPath };
