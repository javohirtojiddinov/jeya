'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','padrc',
  'bearing','stability','site','working','padpages','joint','stabpages'])require('../src/'+key+'.js');

const b=JeyaSite.stabilityDemo().cad[1][0],v=JeyaSite.run(b);
const pages=JeyaStabPages.sheets(v,'<script> & test');
const count=(svg,role)=>svg.split('data-role="'+role+'"').length-1;
const fmt=JeyaWorking.paper.fmt;

test('ZT sheets distinguish frame flexibility from spectrum peaks and compare matching service reactions',()=>{
  assert.deepEqual(JeyaStabPages.sheets({}),[]);
  assert.deepEqual(pages.map(p=>p.code),['ZT-01','ZT-02','ZT-03','ZT-04']);
  for(const {svg,title,code} of pages){
    assert.match(svg,/^<svg [^>]*width="420mm" height="297mm" viewBox="0 0 420 297"/);
    assert.ok(svg.includes(code)&&svg.includes(title));
    assert.match(svg,/Qurilish uchun yaroqsiz/);
    assert.match(svg,/&lt;script&gt; &amp; test/);
    assert.doesNotMatch(svg,/<script|undefined|NaN|Infinity|…|href=/);
  }
  const [summary,service]=pages.map(p=>p.svg);
  assert.equal(count(summary,'frame-peak'),2);
  assert.match(summary,/Spektr hisobi qattiq tayanchda alohida/);
  assert.ok(summary.includes(fmt(v.stability.ks)));
  assert.equal(count(service,'support-compare'),v.ground.pads.length);
  for(const p of v.ground.pads){
    const fixed=v.stability.fixedGround.pads.find(q=>q.id===p.id);
    const row=service.split('data-id="'+p.id+'">')[1].split('</g>')[0];
    for(const x of [p.reaction[2],fixed.reaction[2],p.reaction[2]-fixed.reaction[2]]){
      assert.ok(row.includes('>'+fmt(x)+'</text>'));
    }
  }
});

test('ZT preserves four independently governing cases and traces the vertical resistance',()=>{
  const [env,summary]=pages.slice(2).map(p=>p.svg);
  assert.equal(count(env,'stability-envelope'),v.stability.pads.length);
  for(const p of v.stability.pads){
    const row=env.split('data-id="'+p.id+'">')[1].split('</g>')[0];
    for(const id of [p.controlB,p.controlS,p.controlX,p.controlY])assert.ok(row.includes('>'+id+'</text>'));
    const c=p.cases.find(c=>c.id===p.controlB);
    assert.ok(c.gravity&&row.includes('>'+fmt(c.capacity)+'</text>'));
  }
  const pad=v.stability.pads.reduce((x,y)=>x.bearing>=y.bearing?x:y);
  const c=pad.cases.find(t=>t.id===pad.controlB);
  assert.ok(summary.includes('data-role="bearing-trace" data-id="'+pad.id+'"'));
  for(const x of [c.ng,c.nq,c.nc,c.bEff,c.lEff])assert.ok(summary.includes('>'+fmt(x,4)+'</text>'));
  assert.equal(count(summary,'lateral-trace'),3);
});

test('ZT suppresses unavailable checks and escapes the source of soil parameters',()=>{
  const copy=structuredClone(b);
  Object.assign(copy.arch.engineering.siteStudy.stability,{confirmed:false,source:'<script>& soil'});
  const study=JeyaSite.run(copy);
  const svg=JeyaStabPages.sheets(study).map(p=>p.svg).join('');
  assert.match(svg,/&lt;script&gt;&amp; soil/);
  assert.match(svg,/Tekshiring/);
  assert.match(svg,/Tasdiqlanmagan/);
  assert.doesNotMatch(svg,/bearing-trace|<script|undefined|NaN|Infinity/);
  assert.equal(count(svg,'stability-envelope'),study.stability.pads.length);
});

test('ZT preserves all pad rows and warning pages and rejects mismatched supports',()=>{
  const copy=structuredClone(v),z=copy.stability;
  for(const pads of [z.pads,z.fixedGround.pads,copy.ground.pads]){
    const base=pads[0];
    for(let i=12;i<=14;i++)pads.push({...base,id:'extra'+i,label:'P-'+i});
  }
  for(const c of Object.values(copy.report.raw.cases)){
    for(let i=12;i<=14;i++)c.displacements['extra'+i]=[0,0,0,0,0,0];
  }
  for(let i=0;i<42;i++)z.warnings.push('Review '+i);
  const results=JeyaStabPages.sheets(copy);
  const svg=results.map(p=>p.svg).join('');
  assert.equal(count(svg,'support-compare'),14);
  assert.equal(count(svg,'stability-envelope'),14);
  assert.match(results.at(-1).svg,/Review 41/);
  z.fixedGround.pads[0].x+=1;
  assert.throws(()=>JeyaStabPages.sheets(copy),/Hisobni yangilang/);
});
