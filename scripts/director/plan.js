// Web Demo Director. Read an editorial brief and write an exact, auditable cut.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const bpm = {'soft-tech':90, technology:90, corporate:108, cinematic:76, lofi:82,
  energetic:128, drift:68, bounce:116, off:0};
function check(ok,msg) { if (!ok) throw Error(msg); }
function clean(s) {return String(s).replace(/\s+/g,' ').trim();}
function compile(brief) {
  require('../auto-mock.cjs').validateMock(brief);
  const {duration=35, fps=30, scenes, must=[], avoid=[], mode='launch'}=brief;
  check([24,30,60].includes(fps) && Number.isFinite(duration) && duration>=3 && duration<=180,'Choose 3–180 seconds and 24/30/60 fps');
  check(['launch','tutorial','proof'].includes(mode),'Choose launch, tutorial or proof');
  check(Array.isArray(scenes) && scenes.length && scenes.length<=60,'Supply 1–60 scene candidates');
  const name=clean(brief.name || '');
  check(name && name.length<=48,'Use a short product name');
  const sound={music:'soft-tech',musicVolume:58,sfxVolume:35,seed:17,...brief.sound};
  check(Object.hasOwn(bpm,sound.music) && Number.isInteger(sound.seed) && sound.seed>0 &&
    [sound.sfxVolume,sound.musicVolume].every(n=>Number.isFinite(n)&&n>=0&&n<=100),'Check music, seed and levels');
  const accent=brief.accent || '#98f6cb';
  check(/^#[0-9a-f]{6}$/i.test(accent),'Use a six digit accent color');
  const ids=new Map();
  const weights={
    launch:{hook:1.1,action:1,proof:1.6,close:.8},
    tutorial:{hook:.7,action:1.65,proof:1.25,close:.8},
    proof:{hook:.75,action:.95,proof:2,close:.75}
  }[mode];
  const candidates=scenes.map((s,i)=>{
    const {id, role, caption, after=[], priority=2, action='view'}=s;
    check(/^[\w-]{1,48}$/.test(id || '') && !ids.has(id),'Duplicate or invalid scene id '+id);
    check(Object.hasOwn(weights,role) && typeof caption==='string' && clean(caption) && caption.length<=100,'Check role and caption in '+id);
    check(Number.isInteger(priority) && priority>=1 && priority<=5 && Array.isArray(after) && after.every(k=>ids.has(k)),id+' needs priority 1..5 and earlier prerequisites');
    check(['view','click','type','hover','scroll'].includes(action) && (role!=='close'||action==='view'),'Invalid action for '+id);
    if (action!=='view') check(typeof s.selector==='string' && s.selector.trim(),'Missing selector in '+id);
    if (action==='type') check(typeof s.value==='string' && s.value.length && s.value.length<=32,'Use 1–32 demo characters in '+id);
    const words=clean(caption).split(' ').length;
    const reading=Math.max(words/3.35,Array.from(caption).length/18);
    const interaction=action==='type'?1.6+Array.from(s.value).length*.11:action==='click'?2.45:1.75;
    const min=Math.ceil(fps*Math.max(reading+.45,interaction,role==='proof'?2.7:2));
    const row={...s,caption:clean(caption),action,after,priority,min,weight:weights[role]*(.7+priority*.2),i};
    ids.set(id,row);
    return row;
  });
  check(Array.isArray(avoid) && Array.isArray(must),'Use arrays for must and avoid');
  for(const id of [...must,...avoid]) check(ids.has(id),'Missing request '+id);
  const reasons=new Map(), keep=new Set(), banned=new Set(avoid);
  const budget=Math.round(duration*fps);
  function group(id,set=new Set()) {
    if (!keep.has(id) && !set.has(id)) {
      set.add(id);
      for (const dep of ids.get(id).after) group(dep,set);
    }
    return set;
  }
  function cost(g) {return [...g].reduce((n,id)=>n+ids.get(id).min,0);}
  for(const id of must) {
    for(const key of group(id)){
      check(!banned.has(key),'Required chain conflicts with avoid: '+key);
      keep.add(key);
      reasons.set(key,must.includes(key)?'requested':'needed for '+id);
    }
  }
  check(cost(keep)<=budget,'Requested chain needs at least '+(cost(keep)/fps).toFixed(2)+' seconds');
  for(const s of [...candidates].sort((a,b)=>b.weight-a.weight || a.i-b.i)) {
    if(keep.has(s.id)) continue;
    const chain=group(s.id);
    if([...chain].some(k=>banned.has(k))) { reasons.set(s.id,'excluded or depends on excluded scene'); continue; }
    if(cost(keep)+cost(chain)>budget) {reasons.set(s.id,'reading time would exceed budget');continue;}
    for(const id of chain) {keep.add(id);reasons.set(id,id===s.id?mode+' priority '+s.priority:'needed for '+s.id);}
  }
  check(keep.size,'No scene fits. Shorten captions or review exclusions.');
  const shots=candidates.filter(s=>keep.has(s.id));
  let remaining=budget-cost(keep), weight=shots.reduce((n,s)=>n+s.weight,0);
  let frame=0;
  const warnings=[], cues=[];
  for (const [i,s] of shots.entries()) {
    const extra=i===shots.length-1?remaining:Math.round(remaining*s.weight/weight);
    remaining-=extra; weight-=s.weight;
    s.frames=s.min+extra; s.start=frame; s.contact=Math.round(.27*s.frames);
    s.reason=reasons.get(s.id);
    if(s.frames>fps*10) warnings.push(s.id+' holds over 10s, consider a second angle');
    if(i) cues.push({type:'whoosh',frame,pan:0});
    if(['click','type'].includes(s.action)) cues.push({type:'click',frame:frame+s.contact,pan:0});
    if(s.action==='type') {
      const n=Array.from(s.value).length;
      s.keys=Array.from({length:n},(_,k)=>s.contact+Math.round((k+1)/n*Math.min(.42*s.frames,fps*n*.11)));
      for(const at of s.keys) cues.push({type:'key',frame:frame+at,pan:0});
    }
    if(s.role==='proof') cues.push({type:'ping',frame:frame+Math.round(.68*s.frames),pan:0});
    frame+=s.frames;
  }
  if(!shots.some(s=>s.role==='proof')) warnings.push('No proof shot selected. Check the promised outcome.');
  return {name,mode,url:brief.url,
    ...(brief.autoMock ? { autoMock: brief.autoMock } : {}),
    masks:brief.masks || [],accent,fps,count:frame,duration:frame/fps,
    sound,bpm:bpm[sound.music],cues,shots,warnings,omitted:candidates.filter(s=>!keep.has(s.id)).map(s=>({id:s.id,reason:reasons.get(s.id)}))};
}

function stamp(n,fps) {
  return new Date(Math.round(n*1000/fps)).toISOString().slice(11,23).replace('.',',');
}
function write(brief,dir) {
  const plan=compile(brief);
  const {shots,fps}=plan;
  const srt=shots.map((s,i)=>[i+1,stamp(s.start,fps)+' --> '+stamp(s.start+s.frames,fps),s.caption,''].join('\n')).join('\n');
  const lines=shots.map(s=>[stamp(s.start,fps),s.id,s.role,s.caption,s.reason].join('  |  '));
  const log=['# '+plan.name,plan.duration+'s at '+fps+' fps',...lines,'## Omitted',...plan.omitted.map(s=>s.id+' — '+s.reason),'## Checks',...plan.warnings];
  fs.mkdirSync(dir);
  for(const [file,content] of Object.entries({'plan.json':JSON.stringify(plan,null,2),'captions.srt':srt,'shot-list.md':log.join('\n\n')}))
    fs.writeFileSync(path.join(dir,file),content+'\n',{flag:'wx'});
  console.log(lines.join('\n'),plan.warnings);
}
if (require.main===module) {
  const [input,dir]=process.argv.slice(2);
  check(input && dir,'node plan.js brief.json NEW_FOLDER');
  write(JSON.parse(fs.readFileSync(input,'utf8').replace(/^\uFEFF/,'')),dir);
}
module.exports={compile,write};
