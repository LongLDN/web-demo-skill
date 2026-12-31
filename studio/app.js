'use strict';
const $ = id => document.getElementById(id);
const all = (selector,root=document) => [...root.querySelectorAll(selector)];
const esc = s => String(s ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const icon = name => '<svg aria-hidden="true"><use href="/icons.svg#'+name+'"/></svg>';
const pad = n=>String(n).padStart(2,'0');
const clock = t=>pad(Math.floor(t/60))+':'+pad(Math.floor(t%60));
const round = n=>+n.toFixed(2);
let lang = 'vi';
const t = (en,vi=en)=>lang==='vi'?vi:en;
const tr = s=>t(...s.split('|'));
const selected = b=>b?' selected':'';
const checked = b=>b?' checked':'';
const kinds={intro:'Full screen|Toàn màn hình',walkthrough:'Walkthrough|Giới thiệu',feature:'Feature|Tính năng',outro:'End card|Thẻ kết'};
const styles={'soft-tech':'Soft Tech',technology:'Technology',corporate:'Corporate',cinematic:'Cinematic',lofi:'Lo-fi',energetic:'Energetic',drift:'Drift',bounce:'Bounce',custom:'WAV / MP3',off:'No music|Tắt nhạc'};
const presets=[15,30,35,45,60,90];
let project, thumbs, config, index=0, active='scene', time=0, cuts=[], playing=false, dirty=false, example=false;
let queue=Promise.resolve(), generation=0, toastTimer;
const live=()=>project.scenes.filter(s=>s.enabled);
const total=()=>live().reduce((n,s)=>n+Math.round(s.seconds*project.fps),0)/project.fps;
function translate(root=document) {
  document.documentElement.lang=lang;
  $('lang').textContent=t('VI','EN');
  for (const el of all('[data-t]',root)) el.textContent=tr(el.dataset.t);
  for (const el of all('[data-label]',root)) {
    el.title=tr(el.dataset.label);
    el.setAttribute('aria-label',el.title);
  }
  for (const el of all('[data-icon]',root)) {
    if (!el.querySelector('svg')) el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon));
  }
}
function toast(text) {
  clearTimeout(toastTimer);
  const box=$('toast');
  (document.querySelector('dialog[open]') || document.body).append(box);
  box.hidden=false;
  box.textContent=text;
  toastTimer=setTimeout(()=>box.hidden=true,5500);
}
function fail(err) {
  let msg=(err.message || String(err)).replace(/^.*?studio:\s*/,'').split('\n    at ')[0];
  if (lang==='vi') {
    const messages={
      'Provide a website URL':'Hãy nhập địa chỉ website.',
      'Enter an absolute HTTP(S) URL or a scenario JSON file':'Địa chỉ cần bắt đầu bằng http:// hoặc https://.',
      'Scenario must be an object':'Kịch bản cần là một đối tượng JSON có trường url.',
      'Select a WAV or MP3':'Hãy chọn lại tệp WAV hoặc MP3.',
      'Cannot reach the model. Check the endpoint or try offline.':'Không kết nối được model. Kiểm tra địa chỉ hoặc chọn Gợi ý ngoại tuyến.',
      'Invalid model JSON':'Model trả về JSON không hợp lệ. Bạn vẫn có thể dùng gợi ý ngoại tuyến.'
    };
    msg=messages[msg] || msg.replace(/^Duration:/,'Thời lượng hợp lệ');
  }
  toast(msg);
}
function call(task,data) {
  const work=queue.then(()=>window.studio(task,data));
  queue=work.catch(()=>{});
  return work;
}
window.showProgress=(n,length)=>{
  const p=$('busy').querySelector('progress');
  p.max=length; p.value=n;
};
$('busy').oncancel=e=>e.preventDefault();
async function run(label,fn) {
  stop();
  $('toast').hidden=true;
  $('task').textContent=label;
  $('busy').querySelector('progress').removeAttribute('value');
  $('busy').showModal();
  try { return await fn(); }
  finally { $('busy').close(); }
}
function modal(title,html) {
  stop(); $('toast').hidden=true;
  $('title').textContent=title;
  $('body').innerHTML=html;
  translate($('body'));
  if (!$('modal').open) $('modal').showModal();
  $('modal').scrollTop=0;
}
$('close').onclick=()=>$('modal').close();
$('modal').onclose=()=>{
  if (!$('modal').open) $('body').replaceChildren();
};
window.addEventListener('unhandledrejection',e=>{e.preventDefault();fail(e.reason);});
const field=(label,id,value,min,max,step=1)=>`<label>${label}<input id="${id}" type="number" min="${min}" max="${max}" step="${step}" value="${round(value)}"></label>`;
const options=(choices,value)=>Object.entries(choices).map(([k,v])=>`<option value="${k}"${selected(k==value)}>${tr(v)}</option>`).join('');
const durationInput=seconds=>`<label>${t('Total duration in seconds','Tổng thời lượng theo giây')}<input type="number" id="seconds" min="1.5" step=".1" value="${round(seconds)}"></label><div class="presets">${presets.map(n=>`<button data-sec="${n}">${n}s</button>`).join('')}</div>`;
function bindPresets(){
  for (const b of all('[data-sec]')) b.onclick=()=>{ $('seconds').value=b.dataset.sec; $('seconds').oninput(); };
  $('seconds').oninput=()=>all('[data-sec]').forEach(b=>b.classList.toggle('on',+b.dataset.sec===+$('seconds').value));
  $('seconds').oninput();
}
function setTime(n) {
  time=Math.max(0,Math.min(n,total()));
  $('time').innerHTML=`<b>${clock(time)}</b> / ${clock(total())}`;
  $('needle').style.left=100*time/total()+'%';
  $('seek').value=time;
  all('#clips button').forEach((b,i)=>b.classList.toggle('current',time>=cuts[i] && (time<cuts[i+1] || i===cuts.length-2)));
}
async function frame() {
  const stamp=++generation;
  try {
    const result=await call('frame',{edits:project,time});
    if (stamp!==generation) return;
    $('problem').hidden=true;
    $('image').src=result.image;
    $('resolution').title=result.warnings.join('\n');
    $('resolution').classList.toggle('warning',!!result.warnings.length);
    if (cuts.join()!==result.cuts.join()) {
      cuts=result.cuts;
      timeline();
    }
  } catch(e) {
    if (stamp!==generation) return;
    stop(); $('problem').hidden=false; $('problem').textContent=e.message;
  }
}
let session=0, mixKey, levels;
function stop() {
  session++;
  playing=false;
  $('player').pause();
  $('play').innerHTML=icon('play');
}
async function loadAudio(mode) {
  const key=JSON.stringify([mode,project]);
  if (mixKey===key) return true;
  mixKey=null;
  const mix=await call(mode,project);
  if (!mix) return false;
  if (mode==='play') {
    levels={key,values:mix.levels};
    drawLevels();
  }
  const audio=$('player');
  audio.src='/mix.wav?t='+Date.now();
  await new Promise((ok,fail)=>{
    audio.onloadedmetadata=ok;
    audio.onerror=()=>fail(Error(t('Audio unavailable','Không đọc được âm thanh')));
    audio.load();
  });
  mixKey=key;
  return true;
}
$('play').onclick=async()=>{
  if (playing) return stop();
  stop();
  if (time>=total()-.05) setTime(0);
  playing=true; $('play').innerHTML='<i class="spin"></i>';
  const stamp=session, audio=$('player');
  let sync=false;
  try {
    sync=await loadAudio('play');
    if (stamp!==session) return;
    if (sync) { audio.currentTime=time; await audio.play(); }
    else if (total()>180) toast(t('Visual preview only above 3 min','Trên 3 phút chỉ xem trước hình ảnh'));
  } catch(e) {
    if (stamp!==session) return;
    sync=false; fail(e);
  }
  $('play').innerHTML=icon('pause');
  const begin=performance.now()-time*1000;
  async function tick(){
    if (session!==stamp) return;
    setTime(sync?(audio.ended?total():audio.currentTime):(performance.now()-begin)/1000);
    follow();await frame();
    if (session!==stamp) return;
    if (time>=total()) stop();
    else requestAnimationFrame(tick);
  }
  await tick();
};
$('seek').oninput=()=>{
  stop();setTime(+$('seek').value);
  follow();scheduleFrame();
};
function follow(){
  const shots=live();
  const shot=shots[Math.max(0,cuts.findLastIndex(c=>c<=time))] || shots.at(-1);
  if (shot!==project.scenes[index]) {
    index=project.scenes.indexOf(shot); list();
    if(active==='scene') scenePane();
  }
}
$('expand').onclick=()=>document.fullscreenElement?document.exitFullscreen():$('viewer').requestFullscreen();
function jump(i,at=.83) {
  stop();clearTimeout(window.scrub);
  index=i;
  const k=live().indexOf(project.scenes[i]);
  setTime(cuts[k]+(cuts[k+1]-cuts[k])*at);
  list(); tab('scene'); frame();
  $('scenes').querySelector('.selected')?.scrollIntoView({block:'nearest'});
}
function step(d) {
  const items=live(), k=items.indexOf(project.scenes[index]);
  jump(project.scenes.indexOf(items[(k+d+items.length)%items.length]));
}
$('prev').onclick=()=>step(-1);
$('next').onclick=()=>step(1);
function timeline(){
  const end=total();
  $('duration').innerHTML=icon('clock')+round(end)+' s '+icon('down');
  $('resolution').textContent=dimensions[project.aspect]+'  ·  '+project.fps+' fps';
  $('seek').max=end;
  const marks=Math.min(7,Math.floor(end));
  $('ruler').innerHTML=Array.from({length:marks+1},(_,i)=>`<span>${clock(end*i/marks)}</span>`).join('');
  $('clips').innerHTML=live().map((s,i)=>`<button draggable="true" style="flex:${cuts[i+1]-cuts[i]} 1 0" title="${esc(s.caption)}">${s.id>=0?`<img src="${thumbs[s.id]}" alt="">`:''}<b>${pad(i+1)}</b><span>${esc(s.caption)}</span></button>`).join('');
  all('#clips button').forEach((b,i)=>{
    const n=project.scenes.indexOf(live()[i]);
    b.onclick=()=>jump(n);
    drag(b,n);
  });
  const music=project.sound.music;
  const muted=music==='off'||!project.sound.musicVolume;
  $('mix').innerHTML=icon(muted?'mute':'music')+tr(styles[music])+'<i></i>'+(config.tempos[music]?config.tempos[music]+' BPM':'');
  drawLevels();
  setTime(time);
}
function list() {
  $('count').textContent=live().length+' / '+project.scenes.length;
  $('scenes').innerHTML=project.scenes.map((s,i)=>`<div class="shot ${index===i?'selected':''} ${s.enabled?'':'excluded'}" draggable="true">
    <button class="use" aria-label="${t('Include scene','Dùng cảnh')} ${i+1}" aria-pressed="${s.enabled}">${s.enabled?icon('check'):''}</button>
    <button class="clip"><span class="thumb">${s.id>=0?`<img src="${thumbs[s.id]}" alt="">`:icon('pluscard')}</span>
    <span><b>${esc(s.caption)}</b><small>${s.priority?'★ ':''}${pad(i+1)} · ${round(s.seconds)}s</small></span></button></div>`).join('');
  all('.shot').forEach((el,i)=>{
    const s=project.scenes[i];
    el.querySelector('.use').onclick=()=>{
      if (s.enabled && live().length===1) return toast(t('Keep one scene','Giữ lại ít nhất một cảnh'));
      s.enabled=!s.enabled;
      change(s.enabled?i:project.scenes.findIndex(v=>v.enabled));
    };
    el.querySelector('.clip').onclick=()=>{if (!s.enabled) {s.enabled=true;change(i);} else jump(i);};
    drag(el,i);
  });
}
function drag(el,i) {
  el.ondragstart=e=>e.dataTransfer.setData('application/x-webdemo-scene',String(i));
  el.ondragover=e=>{e.preventDefault();el.classList.add('over');};
  el.ondragleave=()=>el.classList.remove('over');
  el.ondrop=e=>{
    e.preventDefault();el.classList.remove('over');
    const from=e.dataTransfer.getData('application/x-webdemo-scene');
    if (/^\d+$/.test(from) && project.scenes[+from]) move(+from,i);
  };
}
function resetCuts(){
  cuts=[0];
  for (const s of live()) cuts.push(cuts.at(-1)+Math.round(s.seconds*project.fps)/project.fps);
}
// Store editable values only. Thumbnails, video, model config and API keys never enter undo history.
let undoStack=[],redoStack=[],previous,saved,pendingControl;
function historyState(){
  $('undo').disabled=!undoStack.length;
  $('redo').disabled=!redoStack.length;
  document.querySelector('.project').classList.toggle('dirty',dirty);
}
function resetHistory(){
  undoStack=[];redoStack=[];pendingControl=null;
  previous=JSON.stringify(project);
  saved=dirty?null:previous;
  historyState();
}
function markSaved(){
  dirty=false;example=false;saved=previous;pendingControl=null;
  historyState();
}
function remember() {
  const current=JSON.stringify(project);
  if (current===previous) return;
  const el=document.activeElement;
  const combine=el.matches('textarea,input:not([type=checkbox])');
  if(!combine || pendingControl!==el) undoStack.push({state:previous,index});
  if(undoStack.length>60) undoStack.shift();
  pendingControl=combine?el:null;
  redoStack=[];previous=current;dirty=current!==saved;
  historyState();
}
document.addEventListener('focusout',()=>pendingControl=null);
document.addEventListener('pointerup',()=>pendingControl=null);
function restore(source,target) {
  if (!source.length) return;
  const snap=source.pop();
  target.push({state:previous,index});
  previous=snap.state;project=JSON.parse(previous);
  $('name').value=project.name;
  pendingControl=null;dirty=previous!==saved;
  historyState();
  const pane=active;
  resetCuts();timeline();
  jump(project.scenes[snap.index]?.enabled?snap.index:project.scenes.findIndex(s=>s.enabled));
  if (pane!=='scene') tab(pane);
}
$('undo').onclick=()=>restore(undoStack,redoStack);
$('redo').onclick=()=>restore(redoStack,undoStack);
function change(i=index) {
  remember();
  resetCuts(); timeline(); jump(i);
}
function move(from,to) {
  const items=project.scenes;
  if (to<0 || to>=items.length) return;
  const [s]=items.splice(from,1);
  items.splice(to,0,s);
  change(s.enabled ? to : items.findIndex(v=>v.enabled));
}
function tab(id) {
  active=id;
  all('[data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===id));
  all('.pane').forEach(p=>p.hidden=p.id!==id);
  ({scene:scenePane,video:videoPane,sound:soundPane})[id]();
}
for(const b of all('[data-tab]')) b.onclick=()=>tab(b.dataset.tab);
$('mix').onclick=()=>tab('sound');
$('duration').onclick=()=>{
  modal(t('Fit to duration','Chia thời lượng'),durationInput(total())+`<p>${t('Redistribute time across included scenes. Priority shots get more time.','Chia lại thời gian cho các cảnh đã chọn. Cảnh ưu tiên được giữ lâu hơn.')}</p><button class="primary wide" id="fit">${t('Apply','Áp dụng')}</button>`);
  bindPresets();
  $('fit').onclick=()=>{
    try {story.fit(project.scenes,+$('seconds').value,project.fps);}
    catch(e){return fail(e);}
    $('modal').close();change();
  };
};
const dimensions={wide:'1920 × 1080',tall:'1080 × 1920',square:'1080 × 1080'};
function drawLevels(){
  const meter=$('mix').querySelector('i');
  const sound=project.sound;
  const bpm=config.tempos[sound.music];
  const measured=levels?.key===JSON.stringify(['play',project]);
  if (!meter) return;
  if (!measured && (!bpm || !sound.musicVolume)) return;
  const beats=total()*bpm/60;
  const heights=measured?levels.values:Array.from({length:180},(_,i)=>{
    const pos=i*beats/180;
    return 18+Math.round((Math.floor(pos)%4===0?78:52)*(1-pos%1));
  });
  meter.title=measured?t('Mix levels','Mức âm thanh'):t('Beat grid · press play for levels','Vạch nhịp · nhấn phát để xem mức âm thanh');
  meter.innerHTML=heights.map(v=>'<em style="height:'+v+'%"></em>').join('');
}
const tool=(id,symbol,title)=>`<button id="${id}" class="bare" data-icon="${symbol}" data-label="${title}"></button>`;
const range=(label,id,value,min,max,step,unit)=>`<label><span class="row between">${label}<output id="${id}Out">${round(value)}${unit}</output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`;
const toggle=(label,id,on)=>`<label class="row between toggle">${label}<input type="checkbox" id="${id}"${checked(on)}></label>`;
function slider(id,unit,fn) {
  const el=$(id);
  function update() {
    $(id+'Out').textContent=el.value+unit;
    el.style.setProperty('--level',100*(el.value-el.min)/(el.max-el.min)+'%');
  }
  update();
  el.oninput=()=>{update();fn(+el.value);};
}
function scheduleFrame() {
  generation++;
  clearTimeout(window.scrub);
  window.scrub=setTimeout(frame,55);
}
function update({board=false,retime=false}={}) {
  stop(); remember();
  if (retime) {
    resetCuts();
    const k=live().indexOf(project.scenes[index]);
    time=cuts[k]+(cuts[k+1]-cuts[k])*.83;
  }
  if(board) list();
  timeline();scheduleFrame();
}
function append(s) {
  if (project.scenes.length>=80) return toast(t('Maximum 80 scenes','Tối đa 80 cảnh'));
  project.scenes.splice(index+1,0,s);
  change(index+1);
}
function scenePane() {
  const s=project.scenes[index], card=s.kind==='outro';
  const [x,y]=s.aim || s.origin || [.5,.5];
  const {outro,...types}=kinds;
  $('scene').innerHTML=`<div class="row between"><h2>${t('Scene','Cảnh')} ${pad(index+1)}</h2>
    <div class="row tools">${tool('up','up','Move up|Lên trên')+tool('down','down','Move down|Xuống dưới')+tool('dup','copy','Duplicate|Nhân đôi')+tool('remove','delete','Remove|Xóa')}</div></div>
    <label>${t('Caption','Tiêu đề')}<textarea id="caption" maxlength="140" rows="2">${esc(s.caption)}</textarea></label>
    ${card?`<label>${t('Subtitle','Dòng phụ')}<input id="subtitle" maxlength="100" value="${esc(s.subtitle)}"></label>`:''}
    <div class="split">${field(t('Duration (s)','Thời gian (s)'),'length',s.seconds,1.5,60,.01)}
    <label>${t('Transition','Chuyển cảnh')}<select id="transition">${options({'':'Auto|Tự động',cut:'Cut|Cắt',fade:'Fade|Mờ dần',sweep:'Sweep|Lướt'},s.transition)}</select></label></div>
    ${card?'':`<label>${t('Layout','Bố cục')}<select id="kind">${options(types,s.kind)}</select></label>`}
    ${toggle(t('Prioritize scene','Ưu tiên cảnh'),'priority',s.priority)}
    ${card?'':`<hr><div class="row between"><h2>${t('Camera','Máy quay')}</h2>${s.zoom==null?'':tool('reset','refresh','Reset camera|Đặt lại máy quay')}</div>
      ${s.zoom==null?`<p>${t('Camera follows the scripted actions.','Máy quay theo các bước của kịch bản.')}</p>`:
        range(t('Zoom','Thu phóng'),'zoom',s.zoom,1,2.5,.01,'×')+
        `<div class="split">${range(t('Focus X','Tâm X'),'aimX',Math.round(x*100),0,100,1,'%')+range(t('Focus Y','Tâm Y'),'aimY',Math.round(y*100),0,100,1,'%')}</div>
         <small>${t('Adjust focus above 1× zoom. Manual focus replaces spotlight.','Tâm ảnh có tác dụng khi phóng trên 1×. Đổi tâm sẽ tắt vùng nổi bật.')}</small>`}`}`;
  translate($('scene'));
  $('up').disabled=index===0;
  $('down').disabled=index===project.scenes.length-1;
  $('up').onclick=()=>move(index,index-1);
  $('down').onclick=()=>move(index,index+1);
  $('dup').onclick=()=>append(structuredClone(s));
  $('remove').disabled=live().length<2;
  $('remove').onclick=()=>{
    project.scenes.splice(index,1);
    const next=project.scenes.findIndex((v,i)=>i>=index && v.enabled);
    change(next>=0?next:project.scenes.findLastIndex(v=>v.enabled));
  };
  $('caption').oninput=e=>{
    const v=e.target.value.trim();
    if(!v || card && v.split('\n').length>2) return;
    s.caption=v;update({board:true});
  };
  $('caption').onblur=e=>e.target.value=s.caption;
  if(card) $('subtitle').oninput=e=>{s.subtitle=e.target.value;update();};
  else $('kind').onchange=e=>{s.kind=e.target.value;update();};
  $('length').onchange=e=>{
    s.seconds=Math.max(1.5,Math.min(60,+e.target.value));e.target.value=s.seconds;
    update({board:true,retime:true});
  };
  $('transition').onchange=e=>{s.transition=e.target.value;update();};
  $('priority').onchange=e=>{s.priority=e.target.checked;update({board:true});};
  if(!card && s.zoom!=null) {
    slider('zoom','×',n=>{s.zoom=n;update();});
    for (const id of ['aimX','aimY']) slider(id,'%',()=>{
      s.aim=[+$('aimX').value/100,+$('aimY').value/100];
      update();
    });
    $('reset').onclick=()=>{delete s.aim;s.zoom=s.initialZoom ?? 1;scenePane();update();};
  }
}
function videoPane() {
  $('video').innerHTML=`<h2>${t('Output format','Khung hình')}</h2>
    <div class="ratios">${Object.entries({wide:'16:9',tall:'9:16',square:'1:1'}).map(([id,ratio])=>`<button data-aspect="${id}" class="${project.aspect===id?'on':''}"><i></i>${ratio}</button>`).join('')}</div>
    <small>${dimensions[project.aspect]} px · MP4 / H.264</small>
    <label>${t('Frame rate','Tốc độ khung hình')}<select id="fps">${options({24:'24 fps',30:'30 fps',60:'60 fps'},project.fps)}</select></label>
    <hr><h2>${t('Visual style','Phong cách')}</h2>
    <div class="themes">${['midnight','paper','aurora'].map(id=>`<button data-theme="${id}" class="${project.theme===id?'on':''}"><i></i>${id}</button>`).join('')}</div>
    <label class="row between">${t('Accent color','Màu nhấn')}<input type="color" id="accent" value="${project.accent}"></label>
    <hr><button class="wide" id="timing">${icon('clock')}${t('Fit duration','Chia thời lượng')}</button>`;
  $('video').insertAdjacentHTML('beforeend','<button class="wide tint" id="capcut">'+icon('film')+t('Export for CapCut','Xuất cho CapCut')+'</button>');
  $('capcut').onclick=exportPack;
  for (const key of ['aspect','theme']) for (const b of all('[data-'+key+']')) b.onclick=()=>{
    project[key]=b.dataset[key];videoPane();update();
  };
  $('fps').onchange=e=>{project.fps=+e.target.value;update({retime:true});};
  $('accent').oninput=e=>{project.accent=e.target.value;update();};
  $('timing').onclick=$('duration').onclick;
}
function soundPane() {
  const sound=project.sound;
  $('styles').innerHTML=Object.entries(styles).map(([id,title])=>`<button data-music="${id}" class="${id===sound.music?'on':''}">${tr(title)}<small>${config.tempos[id]||icon(id==='off'?'mute':'folder')}</small></button>`).join('');
  const bpm=config.tempos[sound.music];
  $('levels').innerHTML=`${sound.music==='custom'?`<p>${esc($('track').files[0]?.name||t('Select a local track again after reopening.','Chọn lại tệp nhạc khi mở lại dự án.'))}</p>`:''}
  ${range(t('Music','Nhạc nền'),'musicVolume',sound.musicVolume,0,100,1,'%')}
  ${range(t('Sound effects','Hiệu ứng âm thanh'),'sfxVolume',sound.sfxVolume,0,100,1,'%')}
  ${bpm?toggle(t('Cut to beat','Cắt theo nhịp')+' · '+bpm+' BPM','sync',sound.beatSync)+
    `<button id="remix" class="wide">${icon('refresh')}${t('New melody','Đổi giai điệu')} · ${sound.seed}</button>`:''}`;
  for(const b of all('[data-music]')) b.onclick=()=>{
    if(b.dataset.music==='custom') return $('track').click();
    sound.music=b.dataset.music;
    if (!config.tempos[sound.music]) sound.beatSync=false;
    update();soundPane();
  };
  for(const id of ['musicVolume','sfxVolume']) slider(id,'%',n=>{sound[id]=n;update();});
  if(bpm) {
    $('sync').onchange=e=>{sound.beatSync=e.target.checked;update();};
    $('remix').onclick=()=>{sound.seed=1+Math.floor(Math.random()*999999);update();soundPane();};
  }
}
$('track').onchange=()=>{
  if (!$('track').files.length) return;
  mixKey=null;levels=null;project.sound.music='custom';project.sound.beatSync=false;update();dirty=true;resetHistory();soundPane();
};
$('listen').onclick=$('audition').onclick=async()=>{
  const a=$('player');
  if(!a.paused) return stop();
  stop();
  const stamp=session;
  const ready=await loadAudio('listen');
  if(session!==stamp) return;
  if(!ready) return toast(t('Increase a volume slider','Tăng âm lượng để nghe thử'));
  a.currentTime=0;await a.play();
};

function replaceAllowed(){
  return !dirty || confirm(t('Discard unsaved changes?','Bỏ các thay đổi chưa lưu?'));
}
async function install(task,data,seconds,brief=''){
  if (!replaceAllowed()) return;
  clearTimeout(window.scrub);generation++;
  const result=await run(t('Preparing scenes…','Đang chuẩn bị cảnh…'),()=>call(task,data));
  $('modal').close();
  $('track').value='';
  mixKey=null;levels=null;
  project=result.edits;
  thumbs=result.thumbs;
  project.aspect??='wide';
  for(const s of project.scenes) s.initialZoom??=s.zoom;
  dirty=task==='capture';
  example=task==='sample';
  $('name').value=project.name;
  let note='';
  if(brief){
    const proposal=story.suggest(project.scenes,brief);
    project.brief=brief;
    if(proposal.scenes.some(s=>s.enabled)) project.scenes=proposal.scenes;
    if(proposal.missing.length) note=t('Not found · ','Chưa tìm thấy · ')+proposal.missing.join(', ');
  }
  if(seconds!=null) {
    try {story.fit(project.scenes,seconds,project.fps);} catch(e){note=e.message;}
  }
  resetHistory();resetCuts();timeline();
  jump(example?1:project.scenes.findIndex(s=>s.enabled),example ? .68 : .15);
  if(note) toast(note);
}
$('new').onclick=()=>{
  modal(t('New project','Dự án mới'),`<div class="choice"><button id="urlMode" class="on">${icon('link')} Website</button><button id="jsonMode">${icon('film')}${t('Scenario JSON','Kịch bản JSON')}</button></div>
    <div id="automatic"><label>URL<input id="url" type="url" placeholder="http://localhost:3000"></label>
      <label>${t('What should viewers see?','Bạn muốn người xem thấy gì?')}<textarea rows="3" id="request" maxlength="2000" placeholder="${t('Show pricing, signup, -FAQ','Ưu tiên bảng giá, đăng ký, bỏ FAQ')}"></textarea></label>
      ${durationInput(35)}
      <p>${t('Auto mode scrolls without clicking. Only capture pages you can share.','Chế độ tự động chỉ cuộn trang. Hãy dùng trang có dữ liệu được phép chia sẻ.')}</p></div>
    <div id="scripted" hidden>
      <label>${t('Open or paste JSON','Mở hoặc dán JSON')}<input type="file" accept=".json" id="scenarioFile"></label>
      <textarea id="scenario" rows="8" spellcheck="false" placeholder='{"url":"http://localhost:3000","scenes":[{"caption":"Home"}]}'></textarea>
      <p>${t('Review before running. Scripts can click, type and submit forms.','Kiểm tra kỹ trước khi chạy. Kịch bản có thể bấm nút, nhập liệu và gửi biểu mẫu.')}</p></div>
    <button class="primary wide" id="capture">${icon('film')}${t('Capture website','Chụp website')}</button>
    <button id="sample" class="wide">${t('Try Grove Analytics offline','Thử mẫu Grove Analytics ngoại tuyến')}</button>`);
  bindPresets();
  for (const mode of ['urlMode','jsonMode']) $(mode).onclick=()=>{
    const auto=mode==='urlMode';
    $('urlMode').classList.toggle('on',auto);$('jsonMode').classList.toggle('on',!auto);
    $('scripted').hidden=auto;$('automatic').hidden=!auto;
  };
  $('scenarioFile').onchange=async e=>{if(e.target.files.length) $('scenario').value=await e.target.files[0].text();};
  $('sample').onclick=()=>install('sample',{lang});
  $('capture').onclick=()=>{
    const auto=$('scripted').hidden;
    try {
      const plan=auto?{url:$('url').value.trim()}:JSON.parse($('scenario').value);
      return install('capture',{plan},auto?+$('seconds').value:null,auto?$('request').value.trim():'');
    } catch(e) {fail(e);}
  };
};
$('open').onclick=async()=>{
  const rows=await call('projects');
  modal(t('Open a project','Mở dự án'),rows.map((p,i)=>`<button data-open="${i}" class="wide folder">${icon('folder')}<b>${esc(p.name)}</b><small>${p.folder}</small></button>`).join('') || `<p>${t('No saved projects in this folder.','Chưa có dự án nào được lưu tại thư mục này.')}</p>`);
  for (const el of all('[data-open]')) el.onclick=()=>install('open',{folder:rows[el.dataset.open].folder});
};
$('save').onclick=async()=>{
  const dir=await run(t('Saving…','Đang lưu…'),()=>call('save',project));
  markSaved();
  toast(t('Saved · ','Đã lưu · ')+dir);
};
async function exportPack(){
  const pack=await run(t('Preparing CapCut files…','Đang tạo gói CapCut…'),()=>call('capcut',project));
  markSaved();
  modal('CapCut Desktop',`<h2>${pack.seconds} s · ${pack.fps} fps</h2>
    <p>${t('Place video.mp4 and each WAV on separate tracks starting at 00:00.','Đặt video.mp4 và từng tệp WAV trên các lớp riêng từ giây 0.')}</p>
    <b>${['video.mp4',...pack.tracks].join(' · ')}</b>
    <p>Captions → Add Captions → Import file → captions.srt</p>
    <p>${t('Split at caption boundaries to reorder scenes.','Cắt theo mốc phụ đề để sắp xếp lại cảnh.')}</p>
    <code id="packPath">${esc(pack.folder)}</code>
    <button id="packFolder" class="primary wide">${icon('folder')}${t('Open CapCut files','Mở thư mục CapCut')}</button>`);
  $('packFolder').onclick=()=>call('packFolder');
}
$('export').onclick=async()=>{
  const r=await run(t('Rendering and verifying MP4…','Đang dựng và kiểm tra MP4…'),()=>call('export',project));
  markSaved();
  modal(t('Video ready','Video đã sẵn sàng'),`<video controls playsinline src="/result.mp4?v=${Date.now()}"></video>
    <p>${r.width} × ${r.height} · ${round(r.seconds)} s · ${r.fps} fps · ${r.audio?'AAC':'—'} · ${round(r.bytes/1e6)} MB</p>
    <code id="file">${esc(r.file)}</code>${r.warnings.map(w=>`<p>${esc(w)}</p>`).join('')}
    <button id="folder" class="wide primary">${icon('folder')}${t('Open output folder','Mở thư mục kết quả')}</button><button class="wide" id="packAfterExport">${t("Export for CapCut","Xuất cho CapCut")}</button>`);
  $('packAfterExport').onclick=exportPack;
  $('folder').onclick=()=>call('folder');
};
$('add').onclick=()=>{
  modal(t('Add scene','Thêm cảnh'),`<label>${t('Source','Nguồn')}<select id="source"><option value="-1">${t('New end card','Thẻ kết mới')}</option>
    ${project.scenes.map((s,i)=>`<option value="${i}">${pad(i+1)} · ${esc(s.caption)}</option>`).join('')}</select></label>
    <label>${t('Caption','Tiêu đề')}<input id="headline" maxlength="120" value="${esc(project.name)}"></label>
    <button id="insert" class="primary wide">${t('Insert after selection','Chèn sau cảnh đang chọn')}</button>`);
  $('source').onchange=e=>$('headline').value=project.scenes[e.target.value]?.caption || project.name;
  $('insert').onclick=()=>{
    const src=project.scenes[$('source').value];
    const caption=$('headline').value.trim() || project.name;
    $('modal').close();
    append({...structuredClone(src || {kind:'outro',id:-1,seconds:3,transition:''}),enabled:true,caption});
  };
};
$('plan').onclick=()=>{
  modal(t('Plan your story','Gợi ý kịch bản'),`<label>${t('What matters most to viewers?','Nội dung nào quan trọng nhất?')}
    <textarea id="brief" maxlength="2000" rows="3" placeholder="${t('Reports, compare, -blog','Báo cáo, so sánh, bỏ blog')}">${esc(project.brief)}</textarea></label>
    <p>${t('List priorities in order. Use a minus sign to hide a topic. Offline matching uses scene titles.','Liệt kê ưu tiên theo thứ tự. Dùng dấu trừ để bỏ một chủ đề. Chế độ ngoại tuyến so khớp tiêu đề cảnh.')}</p>
    ${durationInput(total())}
    <details id="ai"><summary>${t('Optional AI model','Dùng mô hình AI (tùy chọn)')}</summary>
      <label>${t('Model configuration','Cấu hình mô hình')}<textarea id="providers" rows="5" spellcheck="false" placeholder="studio.local.json">${config.local?'':esc(JSON.stringify(config.config,null,2))}</textarea></label>
      <input type="file" accept=".json" id="jsonFile">
      <button class="wide" id="models">${t('Read model list','Đọc danh sách model')}</button>
      <div id="modelMenu"></div></details>
    <button id="offline" class="wide">${icon('star')}${t('Suggest offline','Gợi ý ngoại tuyến')}</button>
    <div id="proposed"></div>
    <button class="primary wide" id="apply">${t('Apply to timeline','Áp dụng vào dòng thời gian')}</button>`);
  bindPresets();
  let proposal;
  function show(scenes,missing=[]) {
    proposal=scenes;
    $('proposed').innerHTML=`<ol>${scenes.filter(s=>s.enabled).map(s=>`<li>${s.priority?'★ ':''}${esc(s.caption)}</li>`).join('')}</ol>
      ${missing.length?`<p>${t('Not found','Chưa tìm thấy')} · ${esc(missing.join(', '))}</p>`:''}`;
  }
  $('offline').onclick=$('brief').oninput=()=>{
    const brief=$('brief').value.trim();
    if(!brief) return show(structuredClone(project.scenes));
    const p=story.suggest(project.scenes,brief);
    show(p.scenes,p.missing);
  };
  $('offline').click();
  $('providers').oninput=()=>$('modelMenu').replaceChildren();
  $('jsonFile').onchange=async e=>{
    if(!e.target.files.length) return;
    $('providers').value=await e.target.files[0].text();
    $('providers').oninput();
  };
  $('models').onclick=async()=>{
    $('providers').oninput();
    const json=$('providers').value.trim();
    const settings=json?JSON.parse(json):null;
    const choices=await call('models',{config:settings});
    $('modelMenu').innerHTML=`<label>Model<select id="model">${choices.map((m,i)=>`<option value="${i}"${selected(m.preferred)}>${esc(m.label)}</option>`).join('')}</select></label>
      <label>API key<input type="password" autocomplete="off" id="key"></label><p>${t('Sends your brief and scene titles to','Gửi yêu cầu và tiêu đề các cảnh tới')}</p>
      <code id="endpoint"></code><button id="send" class="wide">${t('Send to model','Gửi cho model')}</button>`;
    $('model').onchange=()=>{
      const model=choices[$('model').value];
      $('key').value='';
      $('key').placeholder=model.hasKey?t('Configured locally','Đã cấu hình cục bộ'):t('Optional','Tùy chọn');
      $('endpoint').textContent=model.endpoint+' · '+model.upstream;
    };
    $('model').onchange();
    $('send').onclick=async()=>{
      const {name,endpoint,upstream}=choices[$('model').value];
      const input={config:settings,name,endpoint,upstream,lang,key:$('key').value,
        brief:$('brief').value,titles:project.scenes.map(s=>s.caption)};
      $('key').value='';
      const picks=await run(t('Planning…','Đang lập kịch bản…'),()=>call('propose',input));
      const selected=picks.map(p=>({...project.scenes[p.id],caption:p.caption,priority:p.priority,enabled:true}));
      const omitted=project.scenes.flatMap((s,i)=>picks.some(p=>p.id===i)?[]:[{...s,enabled:false}]);
      show([...selected,...omitted]);
      $('ai').open=false;
    };
  };
  $('apply').onclick=()=>{
    try {story.fit(proposal,+$('seconds').value,project.fps);}
    catch(e){return fail(e);}
    project.scenes=proposal;
    project.brief=$('brief').value;
    $('modal').close();change(project.scenes.findIndex(s=>s.enabled));
  };
};
$('help').onclick=()=>modal(t('Quick guide','Hướng dẫn nhanh'),`<ol class="guide">${(lang==='vi'?[
  'Mở Dự án mới để chụp URL hoặc chạy kịch bản JSON đã kiểm tra. Mẫu Grove dùng dữ liệu giả.',
  'Dùng Gợi ý để chọn nội dung và thời lượng. Có thể kết nối model trong phần tùy chọn.',
  'Kéo cảnh để sắp xếp. Bỏ dấu chọn để ẩn. Chọn cảnh rồi chỉnh tiêu đề, máy quay và chuyển cảnh.',
  'Kéo trên thước để tua. Nhấn Space để phát. Chọn tỷ lệ trong Video và nghe thử trong Âm thanh.',
  'Lưu để chỉnh tiếp. Xuất MP4 cũng lưu dự án. Mỗi lần xuất cùng tỷ lệ sẽ thay tệp kết quả cũ. Nhạc riêng cần được chọn lại khi mở dự án.'
]:[
  'Use New project for a URL or reviewed scenario JSON. Grove contains fictional data.',
  'Use Plan to select topics and set duration. Model access is optional.',
  'Drag scenes to reorder and uncheck to hide. Select a scene to change its caption, camera or transition.',
  'Scrub the ruler or press Space to play. Choose a format in Video and audition tracks in Sound.',
  'Save to resume later. Export saves too. Re-exporting the same aspect replaces its output. Reselect custom music when reopening.'
]).map(v=>`<li>${v}</li>`).join('')}</ol>`);
$('name').oninput=e=>{if(e.target.value.trim()){project.name=e.target.value.trim();update();}};
$('name').onblur=e=>e.target.value=project.name;
$('lang').onclick=async()=>{
  lang=t('vi','en');translate();
  if(example&&!dirty) return install('sample',{lang});
  list();timeline();tab(active);
};
document.addEventListener('keydown',e=>{
  if(!project||e.target.closest('input,textarea,select,dialog')||document.querySelector('dialog[open]'))return;
  if ((e.metaKey || e.ctrlKey) && ['KeyZ','KeyY'].includes(e.code)) {
    e.preventDefault();
    $(e.shiftKey || e.code==='KeyY'?'redo':'undo').click();
    return;
  }
  if(e.code==='Space'){e.preventDefault();$('play').click();}
});
async function init(){
  translate();
  config=await call('init');
  await install('sample',{lang});
  $('name').disabled=$('new').disabled=false;
  for(const el of all('[inert]')) el.inert=false;
}
init();
