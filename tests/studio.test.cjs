const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { launchStudio } = require('../scripts/studio.cjs');

test('Studio opens the offline example with a real, editable preview', async t=>{
  const {browser,page}=await launchStudio({headless:true});
  t.after(()=>browser.close());
  page.setDefaultTimeout(20000);
  await page.click('#new');
  await page.click('#sample');
  await page.waitForFunction(()=>document.body.innerText.includes('Scenario must be an object') ||
    (document.querySelector('#image')?.naturalWidth && !document.querySelector('dialog[open]')));
  assert.equal((await page.locator('body').innerText()).includes('Scenario must be an object'),false,'Scenario must be an object');
  assert.equal(await page.locator('.shot').count(),5);
  assert.equal(await page.inputValue('#name'),'Grove Analytics');
  await page.click('#dup');
  assert.equal(await page.locator('.shot').count(),6);
  await page.click('#undo');
  assert.equal(await page.locator('.shot').count(),5);
  await page.click('#redo');
  assert.equal(await page.locator('.shot').count(),6);
  await page.click('#undo');
  await page.click('[data-tab=sound]');
  await page.click('[data-music=lofi]');
  assert.match(await page.innerText('#mix'),/Lo-fi/);
  await page.click('#play');
  await page.waitForFunction(()=>document.querySelector('#player').currentTime>0);
  await page.click('#play');
  assert.equal(await page.locator('#mix em').count(),180);
  for (const width of [1360,1024,390]) {
    await page.setViewportSize({width,height:820});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    await page.click('[data-tab=video]');
    await page.click('[data-aspect=square]');
    await page.waitForFunction(()=>document.querySelector('#image').naturalHeight===1120);
  }
});

const http = require('node:http');
const { once } = require('node:events');
const { suggest, fit } = require('../studio/story.js');
const { models, menu } = require('../scripts/models.cjs');

test('duration and priorities work with mixed languages and non-integral seconds', ()=>{
  const items=['Home','Contact','Compare 30 days','Pricing','Start'].map((caption,i)=>({
    caption,kind:['intro','walkthrough','walkthrough','feature','outro'][i]
  }));
  const {scenes,missing}=suggest(items,'Bảng giá, so sánh, bỏ liên hệ, weather');
  assert.deepEqual(missing,['weather']);
  assert.deepEqual(scenes.filter(i=>i.enabled).map(i=>i.caption),['Home','Pricing','Compare 30 days','Start']);
  for (const fps of [24,30,60]) {
    fit(scenes,35.27,fps);
    assert.equal(scenes.filter(s=>s.enabled).reduce((n,s)=>n+Math.round(s.seconds*fps),0),Math.round(35.27*fps));
    assert.ok(scenes[1].seconds>scenes[0].seconds);
    assert.throws(()=>fit(scenes,3,fps),/Duration/);
  }
});

test('model config exposes only a public menu and rejects embedded secrets', ()=>{
  const options={baseURL:'https://example.org/v1',apiKey:'{env:KEY}'};
  const config={provider:{demo:{options,models:{writer:{modelID:'planner'}}}}};
  const m=menu(models(config,{KEY:'fake-test-value'}))[0];
  assert.equal(m.hasKey,true);
  assert.equal(m.key,undefined);
  assert.equal(m.upstream,'planner');
  assert.equal(menu(models(config))[0].hasKey,false);
  options.apiKey='fake-test-value';
  assert.throws(()=>models(config),/raw key/);
});

async function fixture(t,handler) {
  const server=http.createServer(handler).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'studio-e2e-'));
  t.after(()=>fs.rmSync(root,{force:true,recursive:true}));
  const {browser,page}=await launchStudio({headless:true,root});
  t.after(()=>browser.close());
  page.setDefaultTimeout(25000);
  await page.waitForFunction(()=>document.querySelector('#image').naturalWidth>0);
  return {page,root,url:'http://127.0.0.1:'+server.address().port};
}

test('Studio captures a real URL, hides topics, edits and reopens the saved project', async t=>{
  const {page:p,url,root}=await fixture(t,(_,res)=>{
    res.setHeader('content-type','text/html');
    res.end('<title>Local demo</title><main><h1>Overview</h1><h2>Pricing</h2><h2>Contact</h2></main>');
  });
  await p.click('#new');
  await p.fill('#url',url);
  await p.fill('#request','Pricing, -Contact');
  await p.click('#capture');
  await p.waitForSelector('#modal',{state:'hidden'});
  await p.waitForFunction(()=>document.querySelector('#name').value==='Local demo');
  assert.equal(await p.locator('.shot.excluded').count(),1);
  assert.equal(await p.locator('#seek').getAttribute('max'),'35');
  await p.locator('.shot .clip').nth(1).click();
  await p.fill('#caption','Cost overview');
  await p.click('#dup');
  await p.click('#remove');
  await p.click('[data-tab="video"]');
  await p.click('[data-aspect="tall"]');
  await p.waitForFunction(()=>!document.querySelector('#problem').hidden ||
    document.querySelector('#image').naturalHeight===960);
  assert.equal(await p.innerText('#problem'),'');
  await p.click('#save');
  await p.waitForSelector('#busy',{state:'hidden'});
  const dir=path.join(root,'web-demo-output');
  assert.ok(fs.existsSync(path.join(dir,'project.json')));
  await p.click('#open');
  await p.click('[data-open="0"]');
  await p.waitForSelector('#modal',{state:'hidden'});
  assert.match(await p.innerText('#scenes'),/Cost overview/);
  assert.match(await p.innerText('#resolution'),/1080 × 1920/);
  assert.equal(await p.locator('.shot.excluded').count(),1);
  await p.click('#new');
  await p.click('#jsonMode');
  await p.fill('#scenario',JSON.stringify({url,scenes:[{caption:'Plan',focus:'h2:first-of-type'}]}));
  await p.click('#capture');
  await p.waitForSelector('#modal',{state:'hidden'});
  await p.waitForFunction(()=>document.querySelector('#image').naturalWidth===1120);
  assert.equal(await p.locator('.shot').count(),1);
  assert.equal(await p.inputValue('#caption'),'Plan');
});

test('Timeline drag, model opt-in, square framing and MP4 verification', async t=>{
  let request;
  const {page:p,url,root}=await fixture(t,async(req,res)=>{
    let data='';
    for await (const part of req) data+=part;
    request={auth:req.headers.authorization,url:req.url,data:JSON.parse(data)};
    const content=JSON.stringify({scenes:[{id:1,caption:'New plan',priority:true}]});
    res.end(JSON.stringify({choices:[{message:{content}}]}));
  });
  const second=await p.locator('.clip b').nth(1).innerText();
  await p.locator('#clips button').nth(1).dragTo(p.locator('#clips button').first());
  assert.equal(await p.locator('.clip b').first().innerText(),second);
  await p.click('#plan');
  await p.fill('#brief','Test outline');
  await p.click('#ai summary');
  const config={providers:{local:{settings:{baseURL:url+'/v1'},models:{demo:{}}}}};
  await p.fill('#providers',JSON.stringify(config));
  await p.click('#models');
  await p.fill('#key','test-key');
  assert.equal(request,undefined);
  await p.click('#send');
  await p.waitForSelector('#proposed li');
  assert.equal(request.url,'/v1/chat/completions');
  assert.equal(request.auth,'Bearer test-key');
  assert.deepEqual(Object.keys(JSON.parse(request.data.messages[1].content)),['brief','titles']);
  await p.fill('#seconds','1.5');
  await p.click('#apply');
  assert.equal(await p.inputValue('#caption'),'New plan');
  assert.equal(await p.locator('.shot.excluded').count(),4);
  await p.click('[data-tab="video"]');
  await p.click('[data-aspect="square"]');
  await p.click('#export');
  await p.waitForSelector('#file',{timeout:60000});
  const dir=path.join(root,'web-demo-output');
  const report=JSON.parse(fs.readFileSync(path.join(dir,'square-quality.json'),'utf8'));
  assert.deepEqual([report.width,report.height,report.frames,report.audio],[1080,1080,45,'aac']);
  assert.doesNotMatch(fs.readFileSync(path.join(dir,'project.json'),'utf8'),/test-key|chat\/completions/);
});

test('Portrait detail keeps both click and result visible at their respective times',()=>{
  const {detailView}=require('../scripts/director.cjs');
  const step={center:[.35,.5],pointer:[.93,.1]};
  const event={step,at:12,typing:[]};
  for (const [frame,[x,y]] of [[12,step.pointer],[48,step.center]]) {
    const v=detailView({},event,{z:1},frame,30,1.35);
    assert.ok(v.x>=0 && v.x+1<=v.z && v.y>=0 && v.y+1.35<=v.z);
    assert.ok(x*v.z-v.x>0 && x*v.z-v.x<1 && y*v.z-v.y>0 && y*v.z-v.y<1.35);
  }
});
