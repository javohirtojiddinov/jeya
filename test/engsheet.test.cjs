'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['engine','architecture','archcheck','design','store','rules','revision','frame',
  'mep','engineering','engsheet','model','exports','imports'])require('../src/'+m+'.js');

function sample(edit){
  const p=JeyaEngineering.demo();
  edit?.(p.cad[1][0]);
  const q=JeyaEngine.preview(p,1),b=JeyaRevision.buildings(q)[0];
  return {p,q,b,data:JeyaEngineering.build(b)};
}
const count=(s,pattern)=>(s.match(pattern)||[]).length;

test('A3 shows the active storey, both bar sections, grid, route lengths and warnings',()=>{
  const {b,data}=sample();
  const a=JeyaEngSheet.svg(b,data,1,'<script> & test');
  assert.match(a,/width="420mm" height="297mm"/);
  assert.match(a,/&lt;script&gt; &amp; test/);
  assert.doesNotMatch(a,/<script|NaN|Infinity|undefined/);
  assert.equal(count(a,/data-role="column"/g),data.members.filter(m=>m.floor===1&&m.kind==='column').length);
  assert.equal(count(a,/data-role="beam"/g),data.members.filter(m=>m.floor===1&&m.kind==='beam').length);
  assert.equal(count(a,/data-role="route-/g),data.segments.filter(s=>s.floor===1).length);
  assert.equal(count(a,/data-role="section"/g),2);
  assert.match(a,/Himoya qatlami 35 mm/);
  assert.match(a,/4 Ø16 mm/);assert.match(a,/Xomut Ø8 mm/);
  assert.match(a,/>U-1</);assert.match(a,/>R-1</);
  assert.match(a,/1:75/);assert.match(a,/>14 000</);
  const next=JeyaEngSheet.svg(b,data,2);
  assert.match(next,/\+3,300 m/);
  assert.match(next,/Yotoqxona/);
  assert.doesNotMatch(next,/Mehmonxona|data-id="F1-/);
  assert.equal(count(next,/data-role="route-/g),data.segments.filter(s=>s.floor===2).length);
  assert.throws(()=>JeyaEngSheet.svg(b,data,3),/qavat/);
});

test('A routes-only draft has no inferred frame or bar prescription',()=>{
  const {b,data}=sample(o=>{o.arch.engineering.frame=null});
  const s=JeyaEngSheet.svg(b,data);
  assert.match(s,/Karkas kiritilmagan/);
  assert.doesNotMatch(s,/data-role="(column|beam|section)"|Ø/);
  assert.match(s,/data-role="route-water"/);
});

test('CSV schedules retain forces, coordinates, geometric rebar lengths and untrusted names safely',()=>{
  const {q,p,b,data}=sample(o=>{
    o.name=' @Bino';
    o.arch.engineering.routes[0].name='=1+1';
  });
  const csv=JeyaEngSheet.csv(b,data);
  assert.equal(csv.charCodeAt(0),0xFEFF);
  const [head,...rows]=csv.trimEnd().split('\r\n');
  assert.equal(rows.length,data.members.length+data.bars.length+data.segments.length+data.issues.length);
  assert.match(head,/Tayanch reaksiyasi/);
  for(const row of rows){
    assert.equal(row.split(';').length,25);
    assert.match(row,/^"'@Bino"/);
  }
  assert.match(csv,/"'=1\+1"/);
  const beam=data.members.find(m=>m.kind==='beam');
  const forces=JeyaEngineering.statics(beam.length,b.arch.engineering.frame.load);
  const row=rows.find(t=>t.includes('"'+beam.id+'"')).split(';');
  const number=k=>Number(row[k].replace(',','.'));
  assert.ok(Math.abs(number(22)-forces.reaction)<1e-6);
  assert.ok(Math.abs(number(23)-forces.maxMoment)<1e-6);
  assert.match(csv,/Ilgaklar/);
  assert.match(csv,/Xomut/);
  const modelCSV=JeyaExport.quantities(p,q);
  assert.match(modelCSV,/U-1 · Karkasning geometrik hajmi/);
  assert.match(modelCSV,/Tarmoq · Suv · =1\+1 · 50 mm/);
  assert.match(modelCSV,/kvadrat qamrov/);
});

test('DXF preserves local-to-world rotation and elevations, all route systems and every rebar centreline',async()=>{
  const {p,q,b,data}=sample();
  const dxf=JeyaExport.dxf(p,q);
  const entities=dxf.split('\r\nENTITIES\r\n')[1];
  for(const role of ['AXIS','COLUMN','BEAM','REBAR'])for(const floor of ['01','02'])
    assert.ok(entities.includes('\r\n8\r\nKR_'+floor+'_'+role+'\r\n'));
  for(const s of Object.keys(JeyaMEP.systems))
    assert.ok(entities.includes('\r\n8\r\nMEP_01_'+s.toUpperCase()+'\r\n'));
  const expected=data.bars.reduce((total,r)=>total+r.paths.reduce((sum,v)=>sum+v.length-1,0),0);
  assert.equal(count(entities,/\r\n8\r\nKR_\d+_REBAR\r\n/g),expected);
  const r=data.segments.find(s=>s.system==='water');
  const start=JeyaArch.world(b,r.start);
  const toDXF=v=>+v.toFixed(9);
  const first=entities.split('\r\n8\r\nMEP_01_WATER\r\n')[1];
  assert.ok(first.includes('10\r\n'+toDXF(start[0])+'\r\n20\r\n'+toDXF(p.depth-start[1])+'\r\n30\r\n'+toDXF(r.start[2])));
  assert.ok(first.includes('31\r\n'+toDXF(r.end[2])));
  const {site}=await JeyaIO.read(new File([dxf],'KR.dxf'));
  assert.ok(Math.abs(site.area-1200)<1e-6);
});
