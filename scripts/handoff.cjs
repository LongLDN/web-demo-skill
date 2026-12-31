const fs=require('node:fs');
const path=require('node:path');
const {schedule}=require('./timing.cjs');
const {stage}=require('./stage.cjs');
const {encode}=require('./render.cjs');
const {withAudio}=require('./audio.cjs');

function timestamp(frame,fps){
  const ms=Math.round(frame*1000/fps);
  const pad=n=>String(n).padStart(2,'0');
  return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(pad).join(':')+','+String(ms%1000).padStart(3,'0');
}
async function handoff(movie,dir,audio,progress){
  const plan=schedule(movie);
  const scenes=movie.scenes.map((s,i)=>({...s,seconds:plan.lengths[i]/plan.fps,transition:'cut'}));
  const {surface,draw,warnings}=stage({...movie,scenes},dir,plan,{clean:true});
  const folder=fs.mkdtempSync(path.join(dir,'CapCut-'+movie.aspect+'-'));
  const file=name=>path.join(folder,name);
  const tracks=[];
  async function stem(name,part,input){
    await withAudio(part,input,Infinity,wav=>{
      if(wav){fs.copyFileSync(wav,file(name));tracks.push(name);}
    });
  }
  await stem('music.wav',{...plan,cues:[]},audio);
  await stem('effects.wav',{...plan,sound:{...plan.sound,musicVolume:0}});
  const time=i=>timestamp(plan.cuts[i],plan.fps);
  const captions=scenes.map((s,i)=>{
    const lines=[s.caption,s.subtitle].filter(Boolean).map(v=>v.trim().replace(/\r?\n\s*\n/g,'\n'));
    return [i+1,time(i)+' --> '+time(i+1),...lines].join('\n');
  });
  fs.writeFileSync(file('captions.srt'),captions.join('\n\n')+'\n');
  plan.warnings=warnings;
  const report=await encode(plan,null,surface,draw,progress,name=>file(name==='demo.mp4'?'video.mp4':name));
  fs.writeFileSync(file('README.txt'),[
    'CapCut Desktop • '+report.fps+' fps',
    '1. Import video.mp4 and place it at 00:00. / Đặt video.mp4 ở đầu dòng thời gian.',
    ...tracks.map(name=>name+' — separate track from 00:00 / đặt trên lớp riêng từ giây 0.'),
    '2. Captions > Add Captions > Import file > captions.srt',
    '3. Split at the caption boundaries to reorder scenes. / Cắt theo mốc phụ đề để đổi thứ tự cảnh.',
    ...captions
  ].join('\n\n'));
  return {folder,tracks,seconds:report.seconds,fps:report.fps};
}
module.exports={handoff};
