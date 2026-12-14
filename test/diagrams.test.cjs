'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['architecture','archcheck','engine','design','imports','rules','supervisor',
  'store','revision','frame','mep','engineering','space','resistance','analysis','diagrams'])
  require('../src/'+m+'.js');

const b=JeyaEngineering.demo().cad[1][0];
const analysis=JeyaAnalysis.run(b,JeyaAnalysis.defaults());
const {frame,seismic,member}=JeyaDiagrams;
function valid(s){
  assert.match(s,/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" viewBox="0 0 720 440"/);
  assert.match(s,/<\/svg>$/);
  assert.doesNotMatch(s,/NaN|Infinity|undefined|<script|onload=|href=|foreignObject/);
}

test('Frame plots preserve one hit target per element and show joint displacements in mm',()=>{
  const c=analysis.combos.find(c=>c.X>0),m=analysis.members[0];
  const svg=frame(analysis,c.id,m.id);
  valid(svg);
  const hits=Array.from(svg.matchAll(/data-member="([^"]+)"/g),a=>a[1]);
  assert.deepEqual(hits.sort(),analysis.members.map(e=>e.id).sort());
  const mm=1000*Math.max(...Object.values(c.displacements).map(d=>Math.hypot(...d.slice(0,3))));
  assert.ok(svg.includes(String(+mm.toFixed(3)).replace('.',',')+' mm'));
  assert.ok(svg.includes(m.label));
  assert.match(svg,/Siljish ×/);
  assert.throws(()=>frame(analysis,'?'));
});

test('Steel overlay uses the current cage across all combinations, including overloads and ineligible bars',()=>{
  const heavy=JeyaAnalysis.run(b,{...JeyaAnalysis.defaults(),dead:200});
  const id=heavy.members.at(-1).id;
  assert.ok(heavy.members.some(m=>!m.design.dia));
  const svg=frame(heavy,heavy.combos[0].id,id,'steel');
  valid(svg);
  assert.equal(svg,frame(heavy,heavy.combos.at(-1).id,id,'steel'));
  assert.doesNotMatch(svg,/Siljish ×/);
  assert.match(svg,/stroke="#b03636"/);
  const first=heavy.members[0];
  first.design.currentRatio=null;
  first.design.currentReason='<script> & "';
  const escaped=frame(heavy,heavy.combos[0].id,null,'steel');
  valid(escaped);
  assert.ok(escaped.includes('&lt;script&gt; &amp; &quot;'));
});

test('A lateral case with no applied load keeps plots finite including the zero drift scale',()=>{
  const zero=JeyaAnalysis.run(b,{...JeyaAnalysis.defaults(),cx:0,cy:0,combos:[{id:'X',X:1,Y:0,G:0,Q:0}]});
  const shape=frame(zero,'X');
  valid(shape);
  assert.match(shape,/Siljish × 1</);
  assert.match(shape,/0 mm/);
  valid(member(zero,zero.members[0].id,'X'));
  valid(seismic(zero));
});

test('Seismic axes plot applied force, not cumulative storey shear, and drift as a percent',()=>{
  const svg=seismic(analysis);
  valid(svg);
  const l=analysis.levels[0];
  const fmt=(v,d)=>String(+v.toFixed(d)).replace('.',',');
  assert.ok(l.fx<l.vx);
  assert.ok(svg.includes('1-qavat · X · '+fmt(l.fx,2)+' kN'));
  assert.ok(svg.includes('1-qavat · Y · '+fmt(l.driftY*100,4)+' %'));
  assert.equal((svg.match(/<title>/g)||[]).length,4*analysis.levels.length);
  valid(seismic({levels:Array.from({length:40},(_,i)=>({...l,floor:i+1,z:3*(i+1)})),baseX:30,baseY:15}));
});

test('Member SVG includes signed end forces and the exact off-grid Vz=0 station',()=>{
  const m={kind:'beam',id:'R',length:5,label:'R-1',floor:1,results:{
    c:{start:{N:31,My:-5,Mz:2,Vy:1,Vz:13,T:0},q:7}}};
  const svg=member({members:[m]},'R','c');
  valid(svg);
  assert.match(svg,/>\+31</);
  assert.match(svg,/>-5</);
  assert.match(svg,/>-3</);
  assert.match(svg,/>\+7,07 · 1,857 m</);
  for(const v of [analysis.members[0],analysis.members.at(-1)])for(const c of analysis.combos){
    valid(member(analysis,v.id,c.id));
  }
  assert.throws(()=>member(analysis,'unknown','GQ'));
});
