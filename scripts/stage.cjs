const path = require('node:path');
const { createCanvas, GlobalFonts, loadImage, Path2D } = require('@napi-rs/canvas');
const { shotPath, check } = require('./config.cjs');
const { schedule } = require('./timing.cjs');
const { detailView, direct, smooth: ease, spotlightBox } = require('./director.cjs');
GlobalFonts.registerFromPath(path.join(__dirname, '../assets/jakarta-700.ttf'), 'Jakarta');

const W = 1920, H = 1080;
const frame = { x: 128, y: 100, w: 1664, h: 936 };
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
function backdrop(accent, theme) {
  const canvas = createCanvas(W, H);
  const c = canvas.getContext('2d');
  const light = theme === 'paper', vivid = theme === 'aurora';
  c.fillStyle = light ? '#f4f7fc' : vivid ? '#131430' : '#101424';
  c.fillRect(0, 0, W, H);
  for (const [x, y, color] of [[0, H, accent], [W, 0, '#7761ea'], [W*.74,H,'#a543cb']]) {
    const g = c.createRadialGradient(x, y, 20, x, y, 1110);
    g.addColorStop(0, color + (light ? '28' : vivid ? '88' : '43'));
    g.addColorStop(1, color + '00');
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
  }
  if (vivid) {
    c.strokeStyle = '#dfedff14';
    for (let i=0;i<24;i++) {
      c.beginPath();
      c.moveTo(-10,610+i*13);
      c.bezierCurveTo(800,100+i*9,1350,1560-i*9,1940,720-i*10);
      c.stroke();
    }
  }
  return canvas;
}

function pointer(c, cursor, view, accent, w, h) {
  if (!cursor?.opacity) return;
  const {age,opacity} = cursor;
  c.save();
  c.translate((cursor.x*view.z-view.x)*w, (cursor.y*view.z-view.y)*h);
  c.globalAlpha *= opacity;
  if (age >= 0 && age < .39) {
    c.save();
    const p = ease(age/.39);
    c.globalAlpha *= 1-p;
    c.beginPath();
    c.arc(0,0,10+47*p,0,Math.PI*2);
    c.lineWidth=5;
    c.strokeStyle=accent;
    c.stroke();
    c.restore();
  }
  const scale=1-.17*ease(1-Math.abs(age)/.13);
  c.scale(scale,scale);
  c.lineJoin='round';
  c.lineWidth=3.5;
  c.strokeStyle='#fff';
  c.stroke(arrow);
  c.fillStyle='#13172b';
  c.fill(arrow);
  c.restore();
}

function spotlight(c, im, view, w, h, accent) {
  const p = view.reveal;
  if (!p) return;
  const [u,v,sw,sh] = view.region;
  const [x,y,tw,th] = spotlightBox(view,w,h);
  c.save();
  c.save();
  c.globalAlpha *= p;
  c.fillStyle='#0d132d52';
  c.fillRect(0,0,w,h);
  c.shadowColor='#0c0d3477';
  c.shadowBlur=38; c.shadowOffsetY=12;
  rect(c,x-3,y-3,tw+6,th+6,24,accent);
  c.restore();
  // Only the backing fades. Translucent text here would show a second, offset copy underneath.
  rect(c,x,y,tw,th,21,'#fff');
  c.clip();
  c.drawImage(im,u*im.width,v*im.height,sw*im.width,sh*im.height,x,y,tw,th);
  c.restore();
}

function star(c,x,y,r,color) {
  c.save(); c.translate(x,y);
  c.beginPath(); c.moveTo(0,-r);
  for(let i=0;i<4;i++){c.quadraticCurveTo(0,0,r,0);c.rotate(Math.PI/2)}
  c.fillStyle=color;c.fill();c.restore();
}

function stage(movie, dir, plan = schedule(movie), {clean=false}={}) {
  const surface = movie.aspect === 'tall' ? createCanvas(H, W) :
    movie.aspect === 'square' ? createCanvas(H, H) : createCanvas(W, H);
  const c = surface.getContext('2d');
  const { scenes, accent, name, theme } = movie;
  const paper = theme === 'paper';
  const ink = paper ? '#161932' : '#ffffff';
  const bg = backdrop(accent, theme);
  const framed = s => !['intro','outro'].includes(s.kind);
  const chapters = scenes.filter(framed);
  const shots = scenes.map((s,i) => direct(s,plan.tracks[i],plan.lengths[i],movie.fps));
  const warnings = shots.flatMap((s,i)=>s.warnings.map(w=>'Scene '+(i+1)+' '+w));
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
  function outro(s,t) {
    if(clean) {
      star(c,260,375,41+6*Math.sin(8*t),accent);
      star(c,1663,691,30+7*Math.cos(8*t),'#f798ed');
      return;
    }
    const enter = ease(t*s.seconds/.65);
    c.save();
    c.translate(960,540+50*(1-enter));
    const z = .94+.06*enter+.014*t;
    c.scale(z,z);
    rect(c,-235,-337,470,111,56,'#ffffff');
    text(c,name,0,-284,56,399,'#5145ad','center');
    const gradient = c.createLinearGradient(-590,0,660,0);
    gradient.addColorStop(0,paper?'#065e81':accent);
    gradient.addColorStop(.55,paper?'#5843a6':'#c6bcff');
    gradient.addColorStop(1,paper?'#963c82':'#ffaedf');
    const lines=s.caption.split('\n');
    lines.forEach((line,j)=>{
      const up=ease((t*s.seconds-.1-j*.12)/.56);
      c.save();
      c.globalAlpha*=up;
      text(c,line,0,14+(j-(lines.length-1)/2)*171+(1-up)*44,138,1520,j===lines.length-1?gradient:ink,'center');
      c.restore();
    });
    if (s.subtitle) {
      c.globalAlpha *= ease((t*s.seconds-.48)/.6);
      text(c,s.subtitle,0,293,37,1470,ink,'center');
    }
    star(c,-700,-165,41+6*Math.sin(8*t),paper?'#06868f':accent);
    star(c,703,151,30+7*Math.cos(8*t),'#f798ed');
    c.restore();
  }
  async function screen(i,t,w,h) {
    const view=shots[i].state(Math.round(t*(plan.lengths[i]-1)));
    const paint=im=>c.drawImage(im,-view.x*w,-view.y*h,w*view.z,h*view.z);
    if (view.blend<1) paint(await image(view.before));
    if (view.blend>0) {
      const im=await image(view.shot);
      c.save();c.globalAlpha*=view.blend;
      paint(im);
      spotlight(c,im,view,w,h,accent);
      c.restore();
    }
    pointer(c,view.cursor,view,accent,w,h);
  }

  // Keep the full page for context. A second, undistorted crop follows the action on phones.
  async function compact(i,t) {
    const s=scenes[i], tall=surface.height>surface.width;
    const height=surface.height;
    c.drawImage(bg,0,0,1080,height);
    if (s.kind==='outro') {
      c.save();
      c.translate(540,height/2);
      c.scale(.62,.62);
      c.translate(-960,-540);
      outro(s,t);
      c.restore();
      return;
    }
    const enter=s.transition==='cut'?1:ease(t*s.seconds/.29);
    if(!clean){
      const chip=paper?'#5844c7':'#ffffff';
      const y=tall?142:116;
      rect(c,52,y-53,82,58,20,chip);
      text(c,String(i+1).padStart(2,'0'),93,y-25,32,68,paper?'#fff':'#171537','center');
      text(c,name,160,y-24,36,870,ink);
      text(c,s.caption,52,y+66+16*(1-enter),tall?76:62,974,ink);
    }
    const top=tall?328:279;
    const w=976, h=549;
    c.save();
    c.translate(52,top);
    rect(c,-3,-3,w+6,h+6,28,paper?'#232a4529':'#ffffff75');
    rect(c,0,0,w,h,25);
    c.clip();
    if (i && enter<1 && scenes[i-1].kind!=='outro') {
      await screen(i-1,1,w,h);
      c.globalAlpha=enter;
    }
    await screen(i,t,w,h);
    c.restore();
    if (tall) {
      const f=Math.round(t*(plan.lengths[i]-1));
      const v=shots[i].state(f);
      const event=plan.tracks[i].findLast(e=>e.at<=f) || plan.tracks[i][0];
      const detailHeight=741;
      const {x,y,z}=detailView(s,event,v,f,movie.fps,detailHeight/h);
      c.save();
      c.translate(52,924);
      rect(c,-3,-3,w+6,detailHeight+6,28,paper?'#232a4529':'#ffffff75');
      rect(c,0,0,w,detailHeight,25);
      c.clip();
      const paint=im=>c.drawImage(im,-x*w,-y*h,z*w,z*h);
      if (v.blend<1) paint(await image(v.before));
      if (v.blend>0) {
        c.globalAlpha=v.blend;
        paint(await image(v.shot));
        c.globalAlpha=1;
      }
      pointer(c,v.cursor,{x,y,z},accent,w,h);
      c.restore();
    }
    if(clean) return;
    const gap=Math.min(12,976/scenes.length/3), size=(976+gap)/scenes.length-gap;
    for (const [n] of scenes.entries()) {
      const x=52+n*(size+gap);
      rect(c,x,height-(tall?151:118),size,10,5,paper?'#232a4529':'#ffffff44');
      if(n<=i) rect(c,x,height-(tall?151:118),size*(n===i?t:1),10,5,paper?'#5544bf':accent);
    }
  }

  async function draw(i,t) {
    if (surface.width !== W) return compact(i,t);
    const s=scenes[i];
    const { x, y, w, h }=frame;
    c.drawImage(bg,0,0);
    if (s.kind==='intro') return screen(i,t,W,H);
    if (s.kind==='outro') return outro(s,t);
    const k=chapters.indexOf(s);
    const enter=s.transition==='cut'?1:ease(t*s.seconds/.24);
    if(!clean){
      const chip=paper?'#252948':accent;
      rect(c,x,27,65,47,14,chip);
      const [r,g,b] = chip.slice(1).match(/../g).map(v=>parseInt(v,16));
      text(c,String(k+1).padStart(2,'0'),x+32,50,28,56,r*.3+g*.59+b*.11>145?'#101424':'#fff','center');
      const displayName=name!==s.caption;
      text(c,s.caption,x+87+18*(1-enter),49,44,displayName?1090:1550,ink);
      if(displayName) text(c,name,x+w,49,36,430,paper?'#413b79':'#e3e6ff','right');
    }
    c.save();
    c.translate(x,y);
    rect(c,-3,-3,w+6,h+6,26,paper?'#25294830':'#ffffff6b');
    rect(c,0,0,w,h,23);
    c.clip();
    if(i && enter<1 && scenes[i-1].kind!=='outro') {
      await screen(i-1,1,w,h);
      c.globalAlpha=enter;
    }
    await screen(i,t,w,h);
    c.restore();
    if(clean) return;
    const gap=Math.min(15,w/(chapters.length*3)), segment=(w+gap)/chapters.length-gap;
    for(let n=0;n<chapters.length;n++) {
      const left=x+n*(segment+gap);
      rect(c,left,1056,segment,6,3,paper?'#20244129':'#ffffff38');
      if(n<=k) rect(c,left,1056,segment*(n===k?t:1),6,3,paper?'#5544bf':accent);
    }
  }
  return {surface,draw,warnings};
}
module.exports = { stage, W, H };
