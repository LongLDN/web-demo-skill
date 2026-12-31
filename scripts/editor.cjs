const fs = require('node:fs');
const path = require('node:path');
const { createCanvas } = require('@napi-rs/canvas');
const { check, readTimeline, loadJSON, validateScene, validateLayout, validateStyle } = require('./config.cjs');
const { schedule, soundOptions } = require('./timing.cjs');
const { newDirectory } = require('./cli.cjs');
const { stage } = require('./stage.cjs');

const starter = path.join(__dirname,'../assets/starter');
const filename = 'project.json';
const directory = /^web-demo-output(?:-\d+)?$/;
function projects(root) {
  return fs.readdirSync(root,{withFileTypes:true}).flatMap(f=>{
    if (!f.isDirectory() || !directory.test(f.name)) return [];
    const file = path.join(root,f.name,filename);
    if (!fs.existsSync(file)) return [];
    try {
      const {edits} = loadJSON(file);
      return [{folder:f.name,name:edits.name, time:fs.statSync(file).mtimeMs}];
    } catch { return []; }
  }).sort((a,b)=>b.time-a.time);
}
function start(lang) {
  const movie = readTimeline(starter);
  if (lang === 'vi') {
    const captions = ['Theo dõi lượt truy cập','So sánh 30 ngày qua','Tìm bài viết trên blog','Xem báo cáo bài nổi bật','Bài viết nào thu hút\nnhiều lượt xem?'];
    movie.scenes.forEach((s,i)=>{s.caption=captions[i];});
    movie.scenes.at(-1).subtitle = 'Lượt xem và tỷ lệ truy cập';
  }
  return {movie, dir:starter};
}
function reopen(root, folder) {
  check(projects(root).some(p=>p.folder===folder),'Project not found');
  const dir = path.join(root,folder);
  const movie = readTimeline(dir,'sources.json');
  const {edits} = loadJSON(path.join(dir,filename));
  edit(movie,edits);
  return {movie,dir,edits};
}

function edit(movie, data) {
  check(Array.isArray(data.scenes) && data.scenes.length <= 80,'Maximum 80 scenes');
  const result = {version:2, aspect:data.aspect ?? 'wide', name:data.name.trim() || movie.name, accent:data.accent, theme:data.theme,
    fps:data.fps, sound:soundOptions(data.sound)};
  validateStyle(result);
  result.scenes = data.scenes.filter(s=>s.enabled).map((s,i)=>{
    const source = movie.scenes[s.id];
    const card = s.kind === 'outro';
    check(Number.isInteger(s.id) && (source || (card && s.id===-1)),'Missing scene source');
    check(card === (!source || source.kind === 'outro'), 'Invalid scene type');
    const revised = {...source, kind:s.kind, caption:s.caption, seconds:s.seconds};
    if (s.transition) revised.transition=s.transition;
    else delete revised.transition;
    if (card) {
      if (s.subtitle?.trim()) revised.subtitle=s.subtitle.trim();
      else delete revised.subtitle;
    } else if (s.zoom != null) {
      check(!source.steps && !source.camera, 'Use the original camera for scripted sequences');
      revised.zoom=s.zoom;
      if (s.aim) {
        check(Array.isArray(s.aim) && s.aim.length===2 && s.aim.every(x=>Number.isFinite(x) && x>=0 && x<=1),'Invalid focus');
        revised.center=s.aim;
        delete revised.region;
        delete revised.target;
      }
    }
    const label='Scene '+(i+1);
    check(Number.isFinite(s.seconds),label+' needs a duration');
    validateScene(revised,label);
    validateLayout(revised,label);
    return revised;
  });
  check(result.scenes.length,'Include at least one scene');
  return result;
}
function save(root, take, edits) {
  const updated = edit(take.movie,edits);
  schedule(updated);
  if (take.dir === starter) {
    const dir = newDirectory(undefined,root);
    fs.cpSync(path.join(starter,'shots'),path.join(dir,'shots'),{recursive:true});
    take.dir=dir;
  }
  function write(file,data) {
    const dest = path.join(take.dir,file);
    fs.writeFileSync(dest+'.tmp', JSON.stringify(data,null,2)+'\n');
    fs.renameSync(dest+'.tmp',dest);
  }
  if (!fs.existsSync(path.join(take.dir,'sources.json'))) write('sources.json',take.movie);
  write('timeline.json',updated);
  write(filename,{version:1,edits});
  return take.dir;
}
function jpeg(canvas,width) {
  const small = createCanvas(width,Math.round(width*canvas.height/canvas.width));
  const ctx = small.getContext('2d');
  ctx.imageSmoothingQuality='high';
  ctx.drawImage(canvas,0,0,small.width,small.height);
  return 'data:image/jpeg;base64,'+small.toBuffer('image/jpeg',86).toString('base64');
}
async function describe(take) {
  const {movie,dir} = take;
  const {name,theme,accent,fps,sound}=movie;
  const {surface,draw}=stage(movie,dir);
  const thumbs=[],scenes=[];
  for (const [id,s] of movie.scenes.entries()) {
    await draw(id,.88);
    thumbs.push(jpeg(surface,192));
    scenes.push({id,caption:s.caption,seconds:s.seconds,kind:s.kind || 'walkthrough',
      subtitle:s.subtitle || '',transition:s.transition || '',enabled:true,
      origin:s.center, zoom:s.steps || s.camera ? null : s.zoom});
  }
  return {thumbs,edits:take.edits || {name,theme,accent,fps,sound,scenes,aspect:movie.aspect || 'wide',brief:''}};
}
async function preview(take,{edits,time}) {
  const signature=JSON.stringify(edits);
  if (take.preview?.signature !== signature) {
    const movie=edit(take.movie,edits);
    const plan=schedule(movie);
    const scenes=movie.scenes.map((s,i)=>({...s,seconds:plan.lengths[i]/plan.fps}));
    take.preview={signature,plan, ...stage({...movie,scenes},take.dir,plan)};
  }
  const {surface,draw,plan,warnings}=take.preview;
  const frame=Math.min(plan.count-1,Math.max(0,Math.round(time*plan.fps)));
  const i=plan.cuts.findLastIndex(c=>c<=frame);
  await draw(i,(frame-plan.cuts[i])/(plan.lengths[i]-1));
  return {image:jpeg(surface,surface.height>surface.width ? 540 : 1120),cuts:plan.cuts.map(c=>c/plan.fps),warnings};
}
module.exports={start,projects,reopen,edit,save,describe,preview};
