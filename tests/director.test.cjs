const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const { validatePlan, readTimeline } = require('../scripts/config.cjs');
const { direct, cameraAt, spotlightBox } = require('../scripts/director.cjs');
const { schedule } = require('../scripts/timing.cjs');
const { stage } = require('../scripts/stage.cjs');
const { capture, preflight } = require('../scripts/capture.cjs');

test('reject ambiguous actions and invalid timing before opening a browser', () => {
  for (const scene of [
    {steps:[]}, {steps:[{click:'#a',hover:'#a'}]}, {steps:[{click:'#x'}],click:'#y'},
    {steps:[{type:'#s'}]}, {steps:[{at:.7},{at:.4}]}, {steps:[{goto:'https://different.invalid'}]},
    {focus:'#x',spotlight:'#y'}, {camera:[]}, {camera:[{at:.3,center:[-.1,.4],zoom:1.5}]},
    {kind:'outro',click:'#x'}, {kind:'outro',caption:'one\ntwo\nthree'}, {kind:'outro',steps:[{}]}
  ]) {
    assert.throws(()=>validatePlan({url:'https://a.invalid',scenes:[{caption:'A',...scene}]}));
  }
});
test('impossible type timing fails before browser startup',()=>{
  const plan=validatePlan({url:'https://test.invalid',fps:24,scenes:[
    {caption:'Type',seconds:1.5,at:.9,type:'#input',value:'too many letters'}
  ]});
  assert.throws(()=>preflight(plan),/more frames/);
});

test('pan is clamped to the viewport and click and text cues follow the camera through beat sync', () => {
  const camera=[{at:0,center:[0,0],zoom:2},{at:1,center:[1,1],zoom:2}];
  assert.deepEqual(cameraAt(camera,.5),{x:.5,y:.5,z:2});
  assert.deepEqual(cameraAt(camera,1),{x:1,y:1,z:2});
  const scene={seconds:4, camera, steps:[
    {at:.16, pointer:[.1,.1], click:true, action:'type', before:1, shot:4, typing:[2,3,4]},
    {at:.84, pointer:[.93,.93], click:true, action:'click', before:5, shot:6}
  ]};
  for (const fps of [24,30,60]) {
    const plan=schedule({fps,sound:{music:'soft-tech',beatSync:true}, scenes:[{seconds:3},scene,{seconds:2}]});
    const track=plan.tracks[1], dir=direct(scene,track,plan.lengths[1],fps);
    assert.deepEqual(dir.warnings,[]);
    assert.equal(dir.state(track[0].at).shot,1);
    for (const {frame,shot} of track[0].typing) {
      assert.equal(dir.state(frame).shot,shot);
      assert.ok(plan.cues.some(c=>c.type==='key'&&c.frame===frame+plan.cuts[1]));
    }
    for (const {step,at} of track) {
      const p=dir.state(at).cursor;
      assert.ok(Math.abs(p.x-step.pointer[0])<1e-6 && Math.abs(p.y-step.pointer[1])<1e-6);
      assert.ok(plan.cues.some(c=>c.type==='click' && c.frame===at+plan.cuts[1]));
    }
    assert.equal(plan.count,9*fps);
  }
});
test('spotlight stays inside the frame at every phase, including side panels',()=>{
  for (const region of [[.76,.2,.24,.28],[0,0,.28,.43],[.3,.78,.5,.22],[0,0,1,1]]) {
    for(let i=0;i<=60;i++){
      const [x,y,w,h]=spotlightBox({region,reveal:i/60,z:1,x:0,y:0},1664,936);
      assert.ok(x>=0 && y>=0 && x+w<=1664.001 && y+h<=936.001);
      assert.ok(Math.abs(w/h - 1664*region[2]/(936*region[3])) < .001);
    }
  }
});
test('flags a clipped focus, a hidden cursor and a short result', () => {
  const s={seconds:2, camera:[{at:0,center:[1,1],zoom:2}],at:.95,confirm:true,
    pointer:[.1,.1],target:[0,0,.2,.2]};
  const plan=schedule({fps:30,scenes:[s]});
  const dir=direct(s,plan.tracks[0],60,30);
  assert.equal(dir.warnings.length,3);
});
test('multi-action capture, Unicode typing, masked intermediates, title card and offline playback',async t=>{
  const root=fs.realpathSync(os.tmpdir());
  const dir=fs.mkdtempSync(path.join(root,'web-demo-test-'));
  t.after(()=>{
    assert.equal(path.dirname(fs.realpathSync(dir)),root);
    assert.match(path.basename(dir),/^web-demo-test-[a-z0-9]+$/i);
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const base=require('../assets/sample.json');
  const plan=validatePlan({...base,theme:'paper',masks:['#query'],scenes:[
    {caption:'Filter the report',seconds:5,steps:[
      {at:.15,click:'#month',waitFor:'#month.active'},
      {at:.4,type:'#query',value:'e\u0301🍀'},
      {at:.79,fill:'#query',value:'blog',focus:'#pages'}
    ]},
    {caption:'Compare',kind:'feature',click:'tr:first-child button',spotlight:'#detail'},
    {caption:'Done',kind:'outro'}
  ]});
  await capture(plan,dir,true);
  const movie=readTimeline(dir);
  const [month,typed,filled]=movie.scenes[0].steps;
  assert.equal(typed.typing.length,2);
  assert.ok(typed.before>month.shot && filled.before>typed.shot);
  assert.ok(!JSON.stringify(movie).includes('🍀'));
  assert.equal(filled.keys,0);
  const {surface,draw}=stage(movie,dir);
  for (const [i,t] of [[0,.22],[0,.59],[1,.95],[2,.9]]) {
    await draw(i,t);
    assert.ok(surface.toBuffer('image/jpeg',80).length>8192);
  }
  const legacy={...movie,version:1,scenes:[{...month,caption:'Original',seconds:2}]};
  const file=path.join(dir,'timeline.json');
  fs.writeFileSync(file,JSON.stringify(legacy));
  await stage(readTimeline(dir),dir).draw(0,.9);
  typed.typing[1]='../invalid';
  fs.writeFileSync(file,JSON.stringify(movie));
  assert.throws(()=>readTimeline(dir),/missing capture/);
});
