const path = require('node:path');
const { createCanvas, GlobalFonts, loadImage, Path2D } = require('@napi-rs/canvas');
const { shotPath, check } = require('./config.cjs');
const { CLICK } = require('./timing.cjs');
GlobalFonts.registerFromPath(path.join(__dirname, '../assets/jakarta-700.ttf'), 'Jakarta');

const W = 1920, H = 1080;
const frame = { x: 128, y: 100, w: 1664, h: 936 };
const clamp = x => Math.min(1, Math.max(0, x));
const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
const arrow = new Path2D('M0 0 L2 34 Q2 37 5 35 L13 27 L21 42 Q22 44 24 43 L30 40 Q32 39 31 37 L23 22 L35 21 Q38 21 36 18 Z');
function rect(c, x, y, w, h, r, color) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (color) { c.fillStyle = color; c.fill(); }
}
function text(c, input, x, y, size, max, color, align = 'left') {
  let str = input.replace(/\s+/g, ' ').trim().slice(0, 200);
  c.font = size + 'px Jakarta, sans-serif';
  const width = c.measureText(str).width;
  if (width > max) {
    c.font = Math.max(23, Math.floor(size * max / width)) + 'px Jakarta, sans-serif';
    if (c.measureText(str).width > max) {
      while (str.length && c.measureText(str + '…').width > max) str = str.slice(0, -1);
      str = str.trimEnd() + '…';
    }
  }
  c.textBaseline = 'middle';
  c.textAlign = align;
  c.fillStyle = color;
  c.fillText(str, x, y);
}
function backdrop(accent) {
  const canvas = createCanvas(W, H);
  const c = canvas.getContext('2d');
  c.fillStyle = '#101424';
  c.fillRect(0, 0, W, H);
  for (const [x, y, color] of [[0, H, accent], [W, 10, '#746adb']]) {
    const g = c.createRadialGradient(x, y, 20, x, y, 1140);
    g.addColorStop(0, color + '61');
    g.addColorStop(1, color + '00');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  const { x, y, w, h } = frame;
  c.shadowColor = '#02051690';
  c.shadowBlur = 50;
  c.shadowOffsetY = 12;
  rect(c, x - 3, y - 3, w + 6, h + 6, 25, '#ffffff6b');
  return canvas;
}

function pointer(c, pos, t, click, accent) {
  if (t >= .58) return;
  const move = 1 - ease(t / CLICK);
  const x = pos[0] * frame.w, y = pos[1] * frame.h;
  c.save();
  c.translate(x + (x < frame.w / 2 ? 150 : -150) * move,
    y + (y < frame.h / 2 ? 100 : -100) * move - Math.sin(Math.PI * move) * 24);
  c.globalAlpha *= 1 - ease((t - .4) / .18);
  if (click && t > CLICK) {
    const p = ease((t - CLICK) / .17);
    c.save();
    c.globalAlpha *= 1 - p;
    c.beginPath();
    c.arc(0, 0, 9 + 52 * p, 0, Math.PI * 2);
    c.lineWidth = 5;
    c.strokeStyle = accent;
    c.stroke();
    c.restore();
  }
  const scale = click ? 1 - .18 * ease(1 - Math.abs(t - CLICK) / .05) : 1;
  c.scale(scale, scale);
  c.lineJoin = 'round';
  c.lineWidth = 3.5;
  c.strokeStyle = '#fff';
  c.stroke(arrow);
  c.fillStyle = '#13172b';
  c.fill(arrow);
  c.restore();
}

function stage(movie, dir) {
  const surface = createCanvas(W, H);
  const c = surface.getContext('2d');
  const bg = backdrop(movie.accent);
  const cache = new Map();
  async function image(id) {
    if (!cache.has(id)) {
      const im = await loadImage(shotPath(dir, id));
      check(im.width * 9 === im.height * 16, 'Capture ' + id + ' must be 16:9');
      cache.set(id, im);
      if (cache.size > 5) cache.delete(cache.keys().next().value);
    }
    return cache.get(id);
  }
  async function screen(s, t) {
    const { w, h } = frame;
    const p = ease((t - (s.before ? .34 : .05)) / (s.before ? .43 : .75));
    const z = 1 + (s.zoom - 1) * p;
    const dx = Math.min(w - w / z, Math.max(0, w * s.center[0] - w / z / 2));
    const dy = Math.min(h - h / z, Math.max(0, h * s.center[1] - h / z / 2));
    const blend = s.before ? ease((t - CLICK) / .07) : 1;
    if (blend < 1) c.drawImage(await image(s.before), 0, 0, w, h);
    if (blend > 0) {
      c.save();
      c.globalAlpha *= blend;
      c.drawImage(await image(s.shot), -dx * z, -dy * z, w * z, h * z);
      c.restore();
    }
    if (s.pointer) pointer(c, s.pointer, t, s.click, movie.accent);
  }
  async function draw(i, t) {
    const { scenes, accent, name } = movie;
    const s = scenes[i];
    const { x, y, w, h } = frame;
    c.drawImage(bg, 0, 0);
    const enter = ease(t * s.seconds / .26);
    rect(c, x, 29, 62, 44, 14, accent);
    const [r, g, b] = accent.slice(1).match(/../g).map(v => parseInt(v, 16));
    text(c, String(i + 1).padStart(2, '0'), x + 31, 51, 25, 54, r * .3 + g * .59 + b * .11 > 145 ? '#101424' : '#fff', 'center');
    const displayName = name !== s.caption;
    text(c, s.caption, x + 86 + 14 * (1 - enter), 49, 40, displayName ? 1090 : 1550, '#fff');
    if (displayName) text(c, name, x + w, 50, 28, 430, '#e3e6ff', 'right');
    c.save();
    c.translate(x, y);
    rect(c, 0, 0, w, h, 22);
    c.clip();
    if (i && enter < 1) {
      await screen(scenes[i - 1], 1);
      c.globalAlpha = enter;
    }
    await screen(s, t);
    c.restore();
    const gap = Math.min(12, w / (scenes.length * 3));
    const segment = (w + gap) / scenes.length - gap;
    for (let n = 0; n < scenes.length; n++) {
      const left = x + n * (segment + gap);
      rect(c, left, 1057, segment, 5, 2.5, '#ffffff38');
      if (n <= i) rect(c, left, 1057, segment * (n === i ? t : 1), 5, 2.5, accent);
    }
  }
  return { surface, draw };
}
module.exports = { stage, W, H };
