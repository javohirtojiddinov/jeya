'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','site','working',
  'padrc','padpages'])require('../src/'+key+'.js');

const project=JeyaSite.padDemo(),building=project.cad[1][0];
const report=JeyaSite.run(building);
const pages=JeyaPadPages.sheets(report,'<script> & test');
const count=(svg,key)=>svg.split('data-role="'+key+'"').length-1;
const union=pages.map(p=>p.svg).join('');
const fmt=JeyaWorking.paper.fmt;
const study=(width,length)=>{
  const b=structuredClone(building);
  Object.assign(b.arch.engineering.siteStudy.ground,{width,length});
  return JeyaSite.run(b);
};

test('PT pads generate separate, escaped A3 details, governing combinations and schedules',()=>{
  assert.deepEqual(pages.map(p=>p.code),['PT-01','PT-02','PT-03','PT-04','PT-05']);
  for(const {svg,code,title} of pages){
    assert.match(svg,/^<svg [^>]*width="420mm" height="297mm" viewBox="0 0 420 297"/);
    assert.ok(svg.includes(code)&&svg.includes(title));
    assert.match(svg,/Qurilish uchun yaroqsiz/);
    assert.match(svg,/&lt;script&gt; &amp; test/);
    assert.doesNotMatch(svg,/<script|undefined|NaN|Infinity|…|href=/);
  }
  const detail=pages[0].svg;
  for(const role of ['plan','section','contour'])assert.equal(count(detail,role),2);
  for(const key of ['xb','yb','xt','yt']){
    assert.equal(count(detail,'mat-'+key),1);
    assert.equal(count(detail,'cut-'+key),2);
  }
  assert.equal(count(union,'envelope'),11);
  assert.equal(count(union,'schedule'),44);
  assert.ok(union.includes(fmt(report.rc.mass)+' kg'));
  assert.ok(union.includes(report.rc.bars+' dona'));
  for(const pad of report.rc.pads){
    for(const key of ['controlP','controlV','controlI','controlS'])
      assert.ok(pages[1].svg.includes('>'+pad[key]+'</text>'));
    for(const a of pad.lines)assert.ok(union.includes('data-id="'+pad.id+'-'+a.key+'"'));
  }
  assert.deepEqual(JeyaPadPages.sheets(JeyaSite.run(JeyaSite.demo().cad[1][0])),[]);
});

test('PT views plot both real meshes and physical section heights on a rectangular pad',()=>{
  const studyResult=study(2.5,2.15),p=studyResult.rc.pads[0];
  assert.ok(p.draw);
  const svg=JeyaPadPages.detail(studyResult,p);
  assert.ok(svg.includes('2 500')&&svg.includes('2 150')&&svg.includes('500'));
  for(const a of p.lines){
    const mat=svg.split('data-role="mat-'+a.key+'"')[1].split('</g>')[0];
    assert.equal((mat.match(/<path /g)||[]).length,a.count);
    assert.ok(a.axis==='X'?mat.includes('#25679b'):mat.includes('#a94b22'));
  }
  assert.equal((svg.match(/<circle /g)||[]).length,p.lines.reduce((sum,l)=>sum+l.count,0));
  const stale=structuredClone(studyResult);
  stale.ground.config.depth+=.1;
  assert.throws(()=>JeyaPadPages.sheets(stale),/Qayta hisoblang/);
  stale.ground.pads[0].x+=.2;
  assert.throws(()=>JeyaPadPages.detail(stale,p),/o‘qlari/);
});

test('No PT steel or quantity is published for failed footing checks',()=>{
  const s=study(1.2,1.4),svg=JeyaPadPages.sheets(s).map(p=>p.svg).join('');
  assert.equal(s.rc.drawn,0);assert.equal(count(svg,'schedule'),0);
  assert.equal(count(svg,'envelope'),s.rc.pads.length);
  assert.doesNotMatch(svg,/data-role="mat-|NaN|Infinity|undefined/);
  assert.match(svg,/To‘liq tutashuv/);
  const detail=JeyaPadPages.detail(s,s.rc.pads[0]);
  assert.match(detail,/Tanlov to‘xtatildi/);
  assert.doesNotMatch(detail,/data-role="mat-|data-role="cut-/);
});

test('Dense PT tables preserve every footing and every bar row across page breaks',()=>{
  const s=structuredClone(report);
  for(let i=1;i<=50;i++){
    const id='additional-'+i,label='P-'+(i+11);
    for(const model of [s.rc,s.ground])model.pads.push({...model.pads[0],id,label,x:i*3});
  }
  s.rc.drawn=61;s.rc.mass=s.rc.pads.reduce((n,p)=>n+p.mass,0);
  s.rc.bars=s.rc.pads.reduce((n,p)=>n+p.lines.reduce((a,b)=>a+b.count,0),0);
  const pages=JeyaPadPages.sheets(s),svg=pages.map(p=>p.svg).join('');
  assert.equal(count(svg,'envelope'),61);
  assert.equal(count(svg,'schedule'),244);
  assert.equal(count(svg,'plan'),2);
  assert.ok(svg.includes('data-id="additional-50-yt"'));
  for(const page of pages){
    assert.ok(count(page.svg,'envelope')<=20);
    assert.ok(count(page.svg,'schedule')<=24);
  }
});
