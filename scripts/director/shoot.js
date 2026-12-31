// Capture a reviewed plan or scout a URL without persisted login state.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const local=require;
const {chromium}=local('playwright-core');
const width=1440,height=810;
const check=(ok,msg)=>{if(!ok)throw Error(msg);};
const read=f=>JSON.parse(fs.readFileSync(f,'utf8').replace(/^\uFEFF/,''));
const put=(file,data)=>fs.writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'});
async function launch(){
  for(const channel of ['chrome','msedge',undefined]) {
    try {return await chromium.launch({channel,headless:true});} catch {}
  }
  throw Error('Install Chrome, Edge or Playwright Chromium');
}
async function settle(page,delay=380){
  await page.waitForTimeout(delay);
  await page.evaluate(()=>Promise.race([Promise.allSettled([document.fonts.ready,
    ...Array.from(document.images).filter(e=>{const b=e.getBoundingClientRect();return b.bottom>0 && b.top<innerHeight;}).map(e=>e.decode())]),
    new Promise(resolve=>setTimeout(resolve,2500))]));
}
async function scout(page,masks) {
  return page.evaluate(masks=>{
    const nodes=[...document.querySelectorAll('h1,h2,h3,[role=heading],a[href],button,input[type=search],[role=tab]')];
    const results=[];
    for(const el of nodes){
      if(results.length===60)break;
      if(masks.some(s=>el.closest(s)||el.querySelector(s))||!el.checkVisibility({opacityProperty:true,visibilityProperty:true}))continue;
      const b=el.getBoundingClientRect();
      if(b.width<=0||b.height<=0||b.right<=0||b.left>=innerWidth)continue;
      const text=(el.innerText||el.getAttribute('aria-label')||el.placeholder||'').replace(/\s+/g,' ').trim().slice(0,90);
      if(!text)continue;
      const route=[];
      for(let p=el;p;p=p.parentElement){
        if(p.id && document.querySelectorAll('#'+CSS.escape(p.id)).length===1){route.unshift('#'+CSS.escape(p.id));break;}
        const sib=[...p.parentElement?.children||[]].filter(k=>k.tagName===p.tagName);
        route.unshift(p.localName+(sib.length>1?':nth-of-type('+(sib.indexOf(p)+1)+')':''));
      }
      const selector=route.join(' > ');
      if(document.querySelector(selector)!==el)continue;
      results.push({text,selector,tag:el.localName,y:Math.round(b.top+scrollY)});
    }
    return results;
  },masks);
}
async function box(target) {
  const b=await target.boundingBox();
  check(b && b.width && b.height,'Target not visible');
  const x=Math.max(0,b.x),y=Math.max(0,b.y);
  const w=Math.min(width,b.x+b.width)-x,h=Math.min(height,b.y+b.height)-y;
  check(w>0&&h>0,'Target outside viewport');
  return {rect:[x/width,y/height,w/width,h/height],center:[(x+w/2)/width,(y+h/2)/height],clipped:w<b.width-1||h<b.height-1};
}
async function run(args){
  const scan=args[0]==='scout',dir=args[0],plan=scan?{url:args[1],masks:args.slice(3)}:read(path.join(dir,'plan.json'));
  const { validateMock, isolate } = require('../auto-mock.cjs');
  validateMock(plan);
  const url=new URL(plan.url);
  check(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password,'Use a credential-free HTTP(S) test URL');
  if(scan)check(args[2]&&!fs.existsSync(args[2]),'Supply a new inventory filename');
  else {
    check(args[1]==='--capture','After reviewing the plan use node shoot.js DIR --capture');
    fs.mkdirSync(path.join(dir,'shots'));
  }
  const browser=await launch();
  try{
    const ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:scan?1:2,
      reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:false});
    if (plan.autoMock) await isolate(ctx, plan);
    const page=await ctx.newPage();
    page.setDefaultTimeout(10000);
    const selectors=['input[type=password]',...plan.masks];
    const mask=selectors.map(s=>page.locator(s));
    const res=await page.goto(url.href,{waitUntil:'domcontentloaded',timeout:30000});
    check(res?.ok(),'Website did not respond successfully');
    await settle(page,800);
    if(scan) return put(args[2],await scout(page,selectors));
    let n=0;
    const results=[];
    async function shot(){
      await page.screenshot({path:path.join(dir,'shots',++n+'.png'),mask,maskColor:'#292643',animations:'disabled',caret:'hide'});
      return n;
    }
    for(const s of plan.shots){
      console.log(s.id,s.action);
      const out={id:s.id};
      results.push(out);
      if(s.role==='close')continue;
      if(s.action!=='view'){
        const target=page.locator(s.selector);
        await target.waitFor({state:'visible'});
        if(s.action==='scroll')await target.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
        else{
          await target.scrollIntoViewIfNeeded();
          await settle(page,150);
          out.pointer=(await box(target)).center;
          out.before=await shot();
          if(s.action==='click')await target.click();
          else if(s.action==='hover')await target.hover();
          else if(s.action==='type'){
            check(await target.evaluate(el=>el.type!=='password'),'Only type synthetic non-secret sample text');
            const letters=Array.from(s.value);
            out.typing=[];
            for(let j=1;j<=letters.length;j++){
              await target.fill(letters.slice(0,j).join(''));
              if(j<letters.length)out.typing.push(await shot());
            }
          }else throw Error('Unknown action');
        }
      }
      if(s.waitFor)await page.locator(s.waitFor).waitFor({state:'visible'});
      if(s.focus)await page.locator(s.focus).scrollIntoViewIfNeeded();
      await settle(page,s.delay??480);
      if(s.focus)Object.assign(out,await box(page.locator(s.focus)));
      out.shot=await shot();
      if(out.typing)out.typing.push(out.shot);
    }
    put(path.join(dir,'capture.json'),results);
  }finally{await browser.close();}
}
if(require.main===module)run(process.argv.slice(2)).catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={run};
