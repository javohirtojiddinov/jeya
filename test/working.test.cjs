'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const mod of ['architecture','archcheck','engine','design','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','ground','working'])require('../src/'+mod+'.js');
const b=JeyaEngineering.demo().cad[1][0],report={...JeyaAnalysis.run(b),building:b};
const ground=JeyaGround.run(report,JeyaGround.defaults());
const pages=JeyaWorking.sheets(report,ground,'<script>C & D</script>');
const count=(v,pattern)=>(v.match(pattern)||[]).length;
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8);

test('Chinor KR set contains dimensioned A3 plans, actual references and explicit draft markings',()=>{
  assert.deepEqual(pages.map(a=>a.code),['KR-01','KR-02','KR-03','KR-04','KR-05']);
  for(const {code,title,svg} of pages){
    assert.match(svg,/^<svg [^>]*width="420mm" height="297mm" viewBox="0 0 420 297"/);
    assert.match(svg,/Qurilish uchun yaroqsiz/);
    assert.ok(svg.includes(code)&&svg.includes(title));
    assert.match(svg,/&lt;script&gt;C &amp; D&lt;\/script&gt;/);
    assert.doesNotMatch(svg,/<script|NaN|Infinity|undefined|href=|onload=/i);
  }
  const [pad,a,b]=pages.map(v=>v.svg);
  assert.equal(count(pad,/data-role="pad"/g),11);
  assert.match(pad,/M 1:75/);assert.match(pad,/>13 050</);assert.match(pad,/>9 200</);
  assert.match(pad,/23,482 m³/);assert.match(pad,/−1,600/);
  assert.match(pad,/Taglik armaturasi/);
  for(const p of ground.pads)assert.ok(pad.includes('>'+p.label+'</text>'));
  assert.match(pad,/<g data-role="pad" data-id="F0-U2-2"><title>P-5 [^<]+<\/title><polygon [^>]*fill="#fff1e6"/);
  for(const [i,svg] of [a,b].entries()){
    assert.equal(count(svg,/data-role="column"/g),11);
    assert.equal(count(svg,/data-role="beam"/g),15);
    for(const m of report.members.filter(x=>x.floor===i+1)){
      assert.ok(svg.includes('data-id="'+m.id+'"'));
      assert.ok(svg.includes('>'+m.label+'</text>'));
    }
  }
  assert.match(a,/\+2,880 \/ \+3,300/);assert.match(b,/\+6,180 \/ \+6,600/);
});

test('KR steel and tie geometry comes from the current drawing, not a trial diameter',()=>{
  const detail=pages[3].svg,table=pages[4].svg;
  assert.equal(count(detail,/data-role="section"/g),2);
  assert.equal(count(detail,/data-role="cage"/g),2);
  assert.match(detail,/4 Ø16 mm/);assert.match(detail,/Ø8 mm/);
  assert.match(detail,/272 × 272 mm/);assert.match(detail,/172 × 342 mm/);
  assert.match(detail,/30 × 179,07/);assert.match(detail,/17 × 178,94/);
  assert.equal(count(detail,/<circle [^>]*r="0.8"/g),8);
  assert.equal(count(table,/data-role="quantity"/g),26);
  assert.match(table,/>1A – 2A</);assert.match(table,/1 912,784 m/);
  assert.match(table,/1 642,57 kg/);assert.match(table,/21,271 m³/);
  assert.match(table,/Material xaridi uchun yaroqsiz/);
});

test('DXF helper follows unequal pad extents in metres and catches stale axes',()=>{
  const g=JeyaGround.run(report,{...ground.config,width:2.5,length:1.7,depth:2.05,thickness:.65});
  const model=JeyaWorking.geometry(report,g);
  assert.equal(model.members.length,52);assert.equal(model.bars.length,104);assert.equal(model.pads.length,11);
  for(const p of model.pads){
    close(p.points[0][0],p.x-1.25);close(p.points[2][1],p.y+.85);
    close(p.stem[0][1],p.y-.175);close(p.stem[2][0],p.x+.175);
    close(p.bottom,-2.05);close(p.height,.65);close(p.stemBottom,-1.4);close(p.stemHeight,1.4);
    assert.ok(model.bars[0].paths.length);
  }
  const invalid=structuredClone(g);
  invalid.pads[3].x+=.3;
  assert.throws(()=>JeyaWorking.geometry(report,invalid),/Tayanch/);
  const stale=structuredClone(report);
  stale.building.arch.engineering.frame.beamDia=22;
  assert.throws(()=>JeyaWorking.sheets(stale,g),/Karkas/);
});

test('Dense layout paginates all marks and coordinates, including the last pad',()=>{
  const building=structuredClone(b);
  building.arch.outline=JeyaDesign.profiles.rect;
  building.width=building.depth=26;building.floors=1;
  const dim=Array.from({length:9},(_,i)=>1+i*3);
  Object.assign(building.arch.engineering.frame,{xs:dim,ys:dim});
  const r={...JeyaAnalysis.run(building),building};
  const drawing=JeyaWorking.sheets(r,JeyaGround.run(r),'Dense');
  const schedule=drawing.filter(v=>v.title.includes('miqdori'));
  assert.equal(schedule.length,9);
  assert.equal(schedule.reduce((s,t)=>s+count(t.svg,/data-role="quantity"/g),0),225);
  assert.match(drawing.at(-2).svg,/25 000 mm/);
  assert.match(drawing.at(-1).svg,/P-81 · 9I/);
  assert.equal(new Set(drawing.map(v=>v.code)).size,drawing.length);
});
