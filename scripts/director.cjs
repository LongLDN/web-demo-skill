// All coordinates refer to the original browser viewport. Transform the cursor with the page.
const clamp = n => Math.max(0, Math.min(1, n));
const smooth = n => clamp(n) ** 2 * (3 - 2 * clamp(n));
const mix = (x, y, t) => x + (y - x) * t;
const home = { center: [.5,.5], zoom: 1 };

function cameraAt(frames, time) {
  const i = frames.findLastIndex(k => k.at <= time);
  const a = frames[Math.max(0,i)], b = frames[i+1] || a;
  const p = b.at > a.at ? smooth((time - a.at)/(b.at-a.at)) : 0;
  const z = mix(a.zoom,b.zoom,p);
  const [x,y] = a.center.map((n,j) => Math.min(z - 1, Math.max(0, mix(n,b.center[j],p)*z - .5)));
  return { z, x, y };
}

function autoCamera(track, length) {
  const frames = [{...home,at:0}];
  for (const {step,at,end} of track) {
    const last = frames.at(-1);
    const start = step.before ? at : Math.max(0,at - Math.round(length * .20));
    const done = Math.min(end - 1, start + Math.max(1, Math.round((end-start)*.53)));
    if (start > last.at) frames.push({...last,at:start});
    frames.push({at:done,center:step.center,zoom:step.zoom});
  }
  return frames.map(f=>({...f,at:f.at/(length-1)}));
}

function cursorAt(moves, frame, fps) {
  if (!moves.length) return;
  const i = moves.findIndex(m=>m.at >= frame);
  const b = moves[i < 0 ? moves.length-1 : i], a = moves[i-1];
  const [x,y] = b.step.pointer;
  const [sx,sy] = a?.step.pointer ?? [x+(x<.5?.21:-.21),y+(y<.5?.14:-.14)];
  const start = a ? Math.min(b.at-1,a.at + Math.round(.16*fps)) : 0;
  const p = smooth((frame-start) / Math.max(1,b.at-start));
  const bow = Math.sin(p*Math.PI) * (i % 2 ? .085 : -.085);
  const last = moves.findLast(m=>m.at<=frame);
  const dt = last ? (frame-last.at)/fps : -1;
  const fadeOut = 1 - smooth((frame-moves.at(-1).at-.25*fps)/(.32*fps));
  return { x:mix(sx,x,p)-(y-sy)*bow, y:mix(sy,y,p)+(x-sx)*bow,
    age:last?.step.click ? dt : -1, opacity:fadeOut * smooth((frame+1)/Math.min(5,moves[0].at+1)) };
}

function direct(scene, track, length, fps) {
  if (scene.kind === 'outro') return {warnings:[]};
  const camera = scene.camera || autoCamera(track,length);
  const moves = track.filter(item=>item.step.pointer);
  const warnings = [];
  function view(frame) { return cameraAt(camera, frame/(length-1)); }
  for (const [i,event] of track.entries()) {
    const {step,at,end} = event;
    const warn = message => warnings.push('Step '+(i+1)+': '+message);
    if (step.cropped) warn('part of the selected element is outside the browser viewport');
    if (step.pointer) {
      const {z,x,y} = view(at);
      const [u,v] = step.pointer;
      if (Math.min(u*z-x,v*z-y,1-u*z+x,1-v*z+y)<.012) warn('cursor contact near or outside frame edge');
    }
    if (step.target && !step.region) {
      const {z,x,y} = view(end-1);
      const [u,v,w,h] = step.target;
      if (Math.min(u*z-x,v*z-y,1-(u+w)*z+x,1-(v+h)*z+y)<-.001) warn('focus clipped at end of step');
      if (w*h*z*z < .003) warn('small focus area, consider spotlight');
    }
    if ((step.confirm || step.region) && (end-at)/fps<.65) warn('short result hold');
  }
  function state(frame) {
    const current = track.findLast(e => e.at<=frame) || track[0];
    const {step,at,typing} = current;
    const letter = typing.findLast(key=>key.frame<=frame);
    let shot = letter?.shot || (typing.length ? step.before : step.shot);
    let before = step.before;
    if (!before && current !== track[0]) before = track[track.indexOf(current)-1].step.shot;
    const blend = before && !typing.length ? smooth((frame-at+1)/Math.max(1,.15*fps)) : 1;
    const reveal = step.region ? smooth((frame-(typing.at(-1)?.frame ?? at)-.16*fps)/(.41*fps)) : 0;
    return { ...view(frame), shot, before, blend, region:step.region, reveal,
      cursor:cursorAt(moves,frame,fps) };
  }
  return {state,warnings};
}
// Interpolate between two fixed rectangles so a growing side panel stays in frame.
function spotlightBox({region, reveal, z, x, y}, width, height) {
  const [u,v,sw,sh] = region;
  const side = sw < .38 && (u < .1 || u+sw > .9);
  const fit = Math.min(2.35, (side ? .43 : .82)/sw, .83/sh);
  const start = Math.min(z, 1/sw, 1/sh);
  const end = Math.max(Math.min(start, .91/sw, .91/sh), fit);
  const scale = mix(start, end, reveal);
  function origin(size, pos, offset, span) {
    const initial = Math.min(1-span*start, Math.max(0, pos*z-offset));
    const margin = 30/size;
    const target = Math.max(margin, Math.min(1-span*end-margin, pos+span*(1-end)/2));
    return size*mix(initial,target,reveal);
  }
  return [origin(width,u,x,sw),origin(height,v,y,sh),width*sw*scale,height*sh*scale];
}

// A portrait detail panel uses a different viewport than the full-page shot.
// Track the click first and then ease across to its result, keeping the crop inside the source.
function detailView(scene, event, view, frame, fps, heightRatio) {
  const {step,at,typing}=event;
  const center=scene.camera?[(view.x+.5)/view.z,(view.y+.5)/view.z]:step.center;
  let [u,v]=center;
  const result=smooth((frame-(typing.at(-1)?.frame ?? at)-.25*fps)/(.75*fps));
  if (!scene.camera && step.pointer) {
    u=mix(step.pointer[0],u,result);
    v=mix(step.pointer[1],v,result);
  }
  const focus=step.region;
  const enlarged=focus ? Math.min(2.6,.86/focus[2],heightRatio*.85/focus[3]) : 1.5;
  const z=Math.max(heightRatio,1.5+Math.min(.84,(view.z-1)*.62),mix(1.5,enlarged,result));
  const offset=(value,extent)=>Math.min(z-extent,Math.max(0,value*z-extent/2));
  return {x:offset(u,1), y:offset(v,heightRatio), z};
}
module.exports = { detailView, direct, cameraAt, smooth, spotlightBox };
