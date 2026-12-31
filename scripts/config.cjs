const fs = require('node:fs');
const path = require('node:path');
const { soundOptions, contact } = require('./timing.cjs');

const actions = ['click', 'fill', 'type', 'press', 'hover', 'scroll', 'goto'];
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
  check(['wide','tall','square'].includes(obj.aspect ?? 'wide'), 'Invalid aspect ratio');
  check(['midnight', 'paper', 'aurora'].includes(obj.theme ?? 'midnight'), 'Unknown theme');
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
  only(obj, ['url', 'name', 'fps', 'accent', 'masks', 'mocks', 'scenes', 'sound', 'theme'], 'Scenario');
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
    only(s, ['caption', 'kind', 'subtitle', 'seconds', 'steps', 'camera', 'transition', ...stepFields], label);
    validateScene(s, label);
    validateLayout(s, label);
    if (s.steps) {
      check(!stepFields.some(k => k in s), label + ' put actions and focus inside steps');
    }
    if (s.kind === 'outro') {
      check(!('steps' in s || 'camera' in s || stepFields.some(k => k in s)), label + ' outro is a title card');
      continue;
    }
    for (const [j, step] of (s.steps ?? [s]).entries()) {
      const where = label + ' step ' + (j + 1);
      if (s.steps) only(step, stepFields, where);
      check(actions.filter(a => a in step).length <= 1, where + ' allows one action');
      for (const k of [...actions, 'focus', 'spotlight', 'waitFor']) {
        if (k in step) check(isText(step[k]), where + ' needs a nonempty ' + k);
      }
      check(!(step.spotlight && step.focus), where + ' choose focus or spotlight');
      if ('goto' in step) webURL(step.goto, plan.url);
      if ('delay' in step) range(step.delay, 0, 30000, where + ' delay');
      if ('fill' in step || 'type' in step || 'value' in step) {
        check((step.fill || step.type) && typeof step.value === 'string', where + ' needs type or fill and value');
        if (step.type) check(step.value.length > 0, where + ' needs text to type');
      }
      if ('press' in step || 'key' in step) check(step.press && isText(step.key), where + ' needs press and key');
    }
  }
  return plan;
}

const stepFields = [...actions, 'zoom', 'focus', 'spotlight', 'waitFor', 'delay', 'value', 'key', 'at', 'confirm'];
function coords(pair, label) {
  check(Array.isArray(pair) && pair.length === 2, label + ' needs a coordinate pair');
  pair.forEach(n => range(n, 0, 1, label + ' coordinate'));
}
function validateLayout(s, label) {
  check(['intro','walkthrough','feature','outro'].includes(s.kind ?? 'walkthrough'), label + ' invalid kind');
  if (s.kind === 'outro') check(s.caption.split('\n').length <= 2, label + ' outro accepts one or two lines');
  if ('subtitle' in s) check(isText(s.subtitle) && s.kind === 'outro', label + ' subtitle requires an outro');
  if ('transition' in s) check(['cut','fade','sweep'].includes(s.transition), label + ' invalid transition');
  if ('camera' in s) {
    check(Array.isArray(s.camera) && s.camera.length, label + ' needs camera keyframes');
    let prev = -1;
    for (const frame of s.camera) {
      only(frame, ['at','center','zoom'], label + ' camera');
      coords(frame.center, label);
      range(frame.zoom, 1, 2.5, label + ' camera zoom');
      range(frame.at, 0, 1, label + ' camera time');
      check(frame.at > prev, label + ' camera times must increase');
      prev = frame.at;
    }
  }
  if ('steps' in s) check(Array.isArray(s.steps) && s.steps.length && s.steps.every(isObject), label + ' needs steps');
  const steps = s.steps ?? [s];
  let prev = -1;
  for (const [j, step] of steps.entries()) {
    if ('zoom' in step) range(step.zoom, 1, 2.5, label + ' zoom');
    if ('confirm' in step) check(typeof step.confirm === 'boolean', label + ' confirm must be boolean');
    const at = contact(step, j, steps.length);
    range(at, .01, .98, label + ' action time');
    check(at > prev, label + ' action times must increase');
    prev = at;
  }
}

function loadJSON(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
}
function readTimeline(dir, file = 'timeline.json') {
  const movie = loadJSON(path.join(dir, file));
  validateStyle(movie);
  movie.sound = soundOptions(movie.sound);
  check([1, 2].includes(movie.version) && isText(movie.name) && Array.isArray(movie.scenes) && movie.scenes.length, 'Invalid timeline');
  for (const [i, s] of movie.scenes.entries()) {
    const label = 'Scene ' + (i + 1);
    validateScene(s, label);
    validateLayout(s, label);
    range(s.seconds, 1.5, 60, label + ' seconds');
    if (s.kind === 'outro') {
      check(!s.steps && !s.camera, label + ' outro cannot have camera or steps');
      continue;
    }
    for (const step of s.steps ?? [s]) {
      if (step.keys !== undefined) check(Number.isInteger(step.keys) && step.keys >= 0 && step.keys <= 7, label + ' invalid key count');
      range(step.zoom, 1, 2.5, label + ' zoom');
      coords(step.center, label);
      if ('pointer' in step) coords(step.pointer, label);
      for (const area of [step.region, step.target]) {
        if (area === undefined) continue;
        check(Array.isArray(area) && area.length === 4, label + ' invalid area');
        const [x, y, w, h] = area;
        coords([x,y], label);
        range(w, .0001, 1 - x + 1e-8, label + ' width');
        range(h, .0001, 1 - y + 1e-8, label + ' height');
      }
      if ('typing' in step) check(Array.isArray(step.typing) && step.typing.length > 0 && step.typing.length <= 32, label + ' invalid typing');
      const ids = [step.shot, ...(step.typing || [])];
      if ('before' in step) ids.push(step.before);
      for (const id of ids) {
        check(Number.isSafeInteger(id) && id > 0 && fs.existsSync(shotPath(dir, id)), label + ' missing capture ' + id);
      }
    }
  }
  return movie;
}
const shotPath = (dir, id) => path.join(dir, 'shots', id + '.png');

module.exports = { check, actions, webURL, validatePlan, validateStyle, validateScene, validateLayout, loadJSON, readTimeline, shotPath };
