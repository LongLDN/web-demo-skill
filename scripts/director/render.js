// Web Demo Director. Build the review sheet first, then encode either aspect from the same captures.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const local=require;
const {createCanvas,loadImage,Path2D}=local('@napi-rs/canvas');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
function camera(rect,aspect,scale) {
  const [x,y,w,h]=rect;
  const cropW=Math.min(1,aspect*9/16),cropH=Math.min(1,16/(9*aspect));
  const zoom=Math.max(1,Math.min(scale,cropW/(w+.044),cropH/(h+.06)));
  const width=cropW/zoom,height=cropH/zoom;
  const left=Math.max(0,Math.min(1-width,x+w/2-width/2));
  const top=Math.max(0,Math.min(1-height,y+h/2-height/2));
  return {left,top,width,height};
}
async function render(dir,format='wide',mode='preview') {
  check(['wide','tall'].includes(format)&&['preview','export','silent'].includes(mode),'Choose wide/tall and preview/export/silent');
  const tall=format==='tall', W=tall?1080:1920,H=tall?1920:1080;
  const file=n=>path.join(dir,n), out=ext=>file(format+'-'+ext);
  const plan=JSON.parse(fs.readFileSync(file('plan.json'),'utf8'));
  const capture=JSON.parse(fs.readFileSync(file('capture.json'),'utf8'));
  const {fps,shots,count,accent,name}=plan;
  check(shots.length===capture.length && shots.every((s,i)=>s.id===capture[i].id),'Shots do not match plan');
  const warnings=new Set(plan.warnings);
  const canvas=createCanvas(W,H),ctx=canvas.getContext('2d');
  const bg=createCanvas(W,H),g=bg.getContext('2d');
  g.fillStyle='#101126';g.fillRect(0,0,W,H);
  for(const [x,y,color] of [[0,H,'#5451d3'],[W,0,'#774fca'],[W,H,accent]]){
    const glow=g.createRadialGradient(x,y,10,x,y,H*.98);
    glow.addColorStop(0,color+'80');glow.addColorStop(1,color+'00');
    g.fillStyle=glow;g.fillRect(0,0,W,H);
  }
  g.fillStyle='#ffffff1c';
  for(let x=12;x<W;x+=27)for(let y=12;y<H;y+=27)g.fillRect(x,y,2,2);
  const cache=new Map();
  async function img(id){
    check(Number.isInteger(id)&&id>0,'Invalid shot');
    if(!cache.has(id)){
      cache.set(id,await loadImage(file('shots/'+id+'.png')));
      if(cache.size>4)cache.delete(cache.keys().next().value);
    }
    return cache.get(id);
  }
  function rect(x,y,w,h,r,fill){
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();
  }
  function text(str,x,y,size,max,color,align='left',lines=1){
    const words=str.split(/\s+/);
    let rows;
    while(size>10){
      ctx.font='bold '+size+'px "Segoe UI", "DejaVu Sans", Arial, sans-serif';
      rows=[''];
      for(const word of words){
        const row=(rows.at(-1)+' '+word).trim();
        if(rows.at(-1) && ctx.measureText(row).width>max)rows.push(word);
        else rows[rows.length-1]=row;
      }
      if(rows.length<=lines && rows.every(s=>ctx.measureText(s).width<=max))break;
      size-=2;
    }
    if(size<25)warnings.add('Shorten text or check font: '+str);
    ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;
    rows.forEach((s,i)=>ctx.fillText(s,x,y+(i-(rows.length-1)/2)*size*1.17,max));
  }
  const pointer=new Path2D('M0 0 L2 36 L11 27 L20 44 L29 39 L20 23 L34 21Z');
  function cursor(cx,cy,age,click){
    if(age<-.7 || age>.63)return;
    ctx.save();ctx.translate(cx+smooth(-age/.64)*78,cy+smooth(-age/.64)*78);
    ctx.globalAlpha*=smooth((age+.7)/.24)*(1-smooth((age-.26)/.37));
    if(click && age>=0 && age<.38){
      ctx.strokeStyle='#8050ff';ctx.lineWidth=6;
      ctx.beginPath();ctx.arc(0,0,6+age*103,0,2*Math.PI);ctx.stroke();
    }
    ctx.strokeStyle='white';ctx.lineWidth=5;ctx.lineJoin='round';
    ctx.stroke(pointer);ctx.fillStyle='#16152a';ctx.fill(pointer);ctx.restore();
  }
  async function draw(i,f) {
    const s=shots[i], c=capture[i], u=f/(s.frames-1);
    ctx.drawImage(bg,0,0);
    const enter=smooth(f/(fps*.32)),tail=smooth((s.frames-1-f)/(fps*.18));
    const num=String(i+1).padStart(2,'0');
    const left=tall?62:168;
    if(s.role==='close'){
      ctx.save();
      ctx.translate(W/2,H/2+40*(1-enter));
      text(name,0,tall?-260:-158,tall?48:40,W*.78,accent,'center');
      text(s.caption,0,0,tall?88:105,W*.84,'#fff','center',tall?4:2);
      rect(-56,tall?258:174,112*enter,8,4,accent);
      ctx.restore();return;
    }
    if(c.clipped)warnings.add(s.id+' focus clipped in source');
    ctx.save();ctx.globalAlpha=.9+.1*enter;
    if(tall){
      text(name,left,154,42,792,accent);
      text(num,W-left,154,42,105,'white','right');
      text(s.caption,left,361-16*enter,68,W-left*2,'#fff','left',3);
    }else{
      rect(left,43,64,52,16,accent);
      const [red,green,blue]=accent.slice(1).match(/../g).map(v=>parseInt(v,16));
      text(num,left+32,68,28,58,.3*red+.59*green+.11*blue>140?'#171937':'white','center');
      text(s.caption,left+86,68+12*(1-enter),49,1096,'white');
      text(name,W-left,68,33,348,'#e2dffc','right');
    }
    const key=s.keys?.findLastIndex(k=>k<=f);
    const id=key>=0?c.typing[key]:((s.keys||f<s.contact)&&c.before?c.before:c.shot);
    const image=await img(id);
    const age=(f-s.contact)/fps;
    const r=c.rect || [.26,.28,.48,.44];
    function panel(x,y,w,h,view,showCursor) {
      const {left,top,width,height}=view;
      ctx.save();
      rect(x-3,y-3,w+6,h+6,27,'#f2f3ff7d');
      rect(x,y,w,h,24,'white');ctx.clip();
      ctx.drawImage(image,left*image.width,top*image.height,width*image.width,height*image.height,x,y,w,h);
      if(showCursor && c.pointer)cursor(x+w*(c.pointer[0]-left)/width,y+h*(c.pointer[1]-top)/height,age,s.action!=='hover');
      ctx.restore();
    }
    const push=smooth(c.before?(age-.12)/Math.min(1.3,s.frames/fps*.37):(u-.05)/.56);
    const zoom=c.rect && s.role==='proof' && r[2]<.45?1+1.12*push:1;
    if(!tall){
      panel(left,131,1584,891,camera(r,16/9,zoom),true);
      if(c.rect && s.role==='proof' && r[2]>=.45 && push>0){
        const x=left+1584*r[0],y=131+891*r[1],w=1584*r[2],h=891*r[3];
        const factor=1+push*Math.min(.18,1560/w-1,870/h-1);
        const tx=Math.max(left+8,Math.min(left+1576-w*factor,x-w*(factor-1)/2));
        const ty=Math.max(139,Math.min(1014-h*factor,y-h*(factor-1)/2));
        ctx.save();ctx.globalAlpha=push;
        rect(left,131,1584,891,24,'#13132f91');
        rect(tx-4,ty-4,w*factor+8,h*factor+8,16,accent);
        rect(tx,ty,w*factor,h*factor,12,'white');ctx.clip();
        ctx.drawImage(image,r[0]*image.width,r[1]*image.height,r[2]*image.width,r[3]*image.height,tx,ty,w*factor,h*factor);
        ctx.restore();
      }
    }
    else{
      panel(60,556,960,540,camera(r,16/9,1),true);
      const focus=c.rect || [.15,.15,.7,.7];
      const aspect=Math.max(.98,Math.min(4,16/9*focus[2]/focus[3]));
      const w=Math.min(960,540*aspect),h=w/aspect;
      const view=camera(focus,aspect,2.3+.26*push);
      if(c.rect && focus[2]>.07 && focus[3]>.05 && Math.abs(aspect-16/9*focus[2]/focus[3])<.15) {
        Object.assign(view,{left:focus[0],top:focus[1],width:focus[2],height:focus[3]});
      }
      if(view.width<focus[2]-.001||view.height<focus[3]-.001)warnings.add(s.id+' detail cropped, check upper overview');
      panel((W-w)/2,1428-h/2,w,h,view,false);
    }
    ctx.restore();
    const unit=(W-left*2+9)/shots.length;
    for(let j=0;j<shots.length;j++){
      const x=left+unit*j,y=tall?1778:1048;
      rect(x,y,unit-9,6,3,'#ffffff36');
      if(j<i || (j===i&&u>.01))rect(x,y,(unit-9)*(j===i?u:1),6,3,accent);
    }
    if(tail<1){ctx.fillStyle='rgba(11,12,34,'+(.17*(1-tail))+')';ctx.fillRect(0,0,W,H);}
  }
  const cols=tall?Math.min(4,shots.length):Math.min(2,shots.length);
  const cw=tall?324:640,ch=tall?576:360;
  const sheet=createCanvas(cols*cw,Math.ceil(shots.length/cols)*ch);
  const sc=sheet.getContext('2d');sc.fillStyle='#15142c';sc.fillRect(0,0,sheet.width,sheet.height);
  for(const [i,s] of shots.entries()){
    await draw(i,Math.floor(s.frames*.86));
    if(!i)fs.writeFileSync(out('cover.jpg'),canvas.toBuffer('image/jpeg',95));
    sc.drawImage(canvas,i%cols*cw,Math.floor(i/cols)*ch,cw,ch);
  }
  if(shots.length%cols){
    const x=(shots.length%cols)*cw,y=sheet.height-ch,w=sheet.width-x;
    sc.textAlign='center';
    sc.fillStyle=accent;sc.font='bold 21px "Segoe UI", Arial, sans-serif';
    sc.fillText('WEB DEMO DIRECTOR',x+w/2,y+ch*.36,w-40);
    sc.fillStyle='white';sc.font='bold 32px "Segoe UI", Arial, sans-serif';
    sc.fillText(name,x+w/2,y+ch*.52,w-40);
    sc.fillStyle='#c7c5eb';sc.font='18px "Segoe UI", Arial, sans-serif';
    sc.fillText(W+' × '+H+'   /   '+Math.round(count/fps*100)/100+'s   /   '+fps+' fps',x+w/2,y+ch*.64,w-40);
  }
  fs.writeFileSync(out('preview.jpg'),sheet.toBuffer('image/jpeg',94));
  const report={width:W,height:H,frames:count,fps,seconds:count/fps,warnings:[...warnings]};
  console.log('Review',out('preview.jpg'),report);
  if(mode==='preview')return report;
  const target=out('demo.mp4');
  check(!fs.existsSync(target),'Choose a fresh folder or archive your existing export');
  const audio=mode==='export';
  if(audio)check(fs.existsSync(file('mix.wav')),'Run mix.js first or choose silent');
  const args=['-hide_banner','-loglevel','error','-n','-f','rawvideo','-pixel_format','rgba',
    '-video_size',W+'x'+H,'-framerate',String(fps),'-i','pipe:0'];
  if(audio)args.push('-i',file('mix.wav'),'-map','0:v:0','-map','1:a:0','-c:a','aac','-b:a','192k','-ar','48000');
  args.push('-t',String(count/fps),'-c:v','libx264','-preset','veryfast','-threads','6','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',target);
  const encoder=spawn(local('@ffmpeg-installer/ffmpeg').path,args,{windowsHide:true,stdio:['pipe','ignore','inherit']});
  const done=once(encoder,'close');
  let broken=false;
  encoder.stdin.on('error',()=>{broken=true;});
  try{
    for(const [i,s] of shots.entries()){
      console.log(format,s.id);
      for(let j=0;j<s.frames;j++){
        await draw(i,j);
        check(!broken&&encoder.exitCode===null,'Encoder stopped');
        if(!encoder.stdin.write(canvas.data()))await once(encoder.stdin,'drain');
      }
    }
  }finally{
    encoder.stdin.end();
    const [code]=await done;
    check(code===0,'Encoding failed');
  }
  const data=JSON.parse(execFileSync(local('@ffprobe-installer/ffprobe').path,['-v','error','-show_streams','-of','json',target],{encoding:'utf8',windowsHide:true}));
  const v=data.streams.find(t=>t.codec_type==='video'),a=data.streams.find(t=>t.codec_type==='audio');
  check(v?.codec_name==='h264' && v.width===W && v.height===H && +v.nb_frames===count && Math.abs(+v.duration-count/fps)<1/fps,'Video verification failed');
  check(audio?a?.codec_name==='aac'&&a.channels===2&&+a.sample_rate===48000&&Math.abs(+a.duration-count/fps)<.065:!a,'Audio verification failed');
  Object.assign(report,{video:v.codec_name,audio:a?.codec_name||null,bytes:fs.statSync(target).size,warnings:[...warnings]});
  fs.writeFileSync(out('quality.json'),JSON.stringify(report,null,2)+'\n');
  console.log('Verified',target,report);
  return report;
}
if(require.main===module)render(...process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={render,camera};
