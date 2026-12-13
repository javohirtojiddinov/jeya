'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for (const m of ['engine','store','rules','supervisor','drafting','revision','model','exports','sheets'])require('../src/'+m+'.js');
const {create,buildings,compare}=JeyaRevision;
const sample=()=>JeyaStore.current(JeyaStore.createBook()).p;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
const ids=s=>Array.from(s.matchAll(/=IFCBUILDING\('([^']+)'/g),m=>m[1]);
test('A commit is isolated to its variant; undo, redo and rejection leave the original untouched',()=>{
  const p=sample(),before=structuredClone(p),s=create(p,0);
  const base=JeyaEngine.parameters(s.selection);
  const old=s.plan.floorArea;
  s.update({...base,floors:4,levelHeight:3.5,name:'Yangi kafe'});
  near(s.plan.floorArea,old+base.width*base.depth*3);
  assert.ok(s.dirty&&s.canUndo&&!s.canRedo);
  const changed=s.plan;
  assert.throws(()=>s.update({...base,x:-12}));
  assert.equal(s.plan,changed);
  assert.deepEqual(s.differences[0].fields.sort(),['floors','levelHeight','name']);
  s.undo();assert.equal(s.dirty,false);assert.ok(s.canRedo);near(s.plan.floorArea,old);
  s.redo();near(s.selection.height,14);
  assert.deepEqual(p,before);
  assert.deepEqual(JeyaEngine.preview(s.project,1),JeyaEngine.preview(p,1));
  const restored=create(JSON.parse(JSON.stringify(s.project)),0);
  assert.equal(restored.selection.name,'Yangi kafe');
  assert.deepEqual(restored.plan,changed);
  assert.deepEqual(compare(restored.plan,s.plan),[]);
  s.undo();s.update({...base,name:'Kafe B'});assert.equal(s.canRedo,false);
});
test('Delete, add, reset and undo use explicit identities, not array positions',()=>{
  const p=sample(),s=create(p,0),b=JeyaEngine.parameters(s.selection);
  s.remove(b.id);
  assert.equal(buildings(s.plan).length,2);
  s.update({...b,id:'custom-test'});
  assert.equal(s.selection.id,'custom-test');assert.equal(s.differences.length,2);
  s.remove('custom-test');assert.equal(s.count,1);
  s.reset();assert.equal(s.count,0);assert.equal(s.dirty,false);
  s.undo();assert.equal(s.count,1);s.undo();assert.equal(s.selection.id,'custom-test');
});
test('Rules are shared across variants, trigger recommendations and remain labelled as user input',()=>{
  const p=sample(),s=create(p,0);
  s.update({...JeyaEngine.parameters(s.selection),floors:12});
  s.limits({height:10,source:'Topshiriq 4.2'});
  for(const index of [0,1,2]){
    const checks=JeyaRules.check(s.project,JeyaEngine.preview(s.project,index)).checks;
    assert.equal(checks.find(c=>c.key==='height').pass,index!==0);
  }
  const report=JeyaSupervisor.review(s.project,JeyaEngine.generate(s.project),0);
  assert.ok(report.issues.some(i=>i.detail.includes('Topshiriq 4.2')));
  assert.notEqual(report.recommendation,0);
  s.undo();assert.equal(s.rules.height,null);assert.equal(s.selection.floors,12);
  s.redo();assert.equal(s.rules.height,10);
});
test('Report includes supplied limits, unavailable distances and escaped sources',()=>{
  const p={...JeyaStore.empty('house'),name:'Uy'};
  const s=create(p,1);
  s.limits({height:12,gap:3,coverage:0,source:'Topshiriq <b>4</b>'});
  const html=JeyaExport.report(s.project,s.plan);
  for(const label of ['Topshiriq &lt;b&gt;4&lt;/b&gt;','≤ 12 m','≥ 3 m','Bajarildi','Bajarilmadi','Aniqlanmadi'])
    assert.ok(html.includes(label),label);
  assert.ok(!html.includes('Topshiriq <b>'));
});
test('Comparable failures are ranked by relative deviation before cost',()=>{
  const p={...sample(),greenTarget:0,budget:0},s=create(p,1);
  s.update({...JeyaEngine.parameters(s.selection),levelHeight:12});
  s.limits({height:3});
  const audit=JeyaSupervisor.review(s.project,JeyaEngine.generate(s.project),1);
  assert.notEqual(audit.recommendation,1);
  assert.ok(audit.reasons[0].includes('1 ta'));
});
test('A rotated building keeps the opposite handle fixed at every angle and zoom',()=>{
  const b=JeyaEngine.parameters(create(sample(),0).selection);
  for(const angle of [-160,-45,0,45,72,90,270,360]){
    const obj={...b,angle};
    for(let i=0;i<4;i++){
      const points=JeyaDraft.corners(obj);
      const next=JeyaDraft.resize(obj,i,[points[i][0]+2.13,points[i][1]-.538],.1);
      const opposite=(i+2)%4;
      const result=JeyaDraft.corners(next);
      for(const k of [0,1])near(points[opposite][k],result[opposite][k]);
      near(next.width*10,Math.round(next.width*10));
      near(next.depth*10,Math.round(next.depth*10));
      const transform=JeyaDraft.frame(700,520,sample(),{x:20,y:50,zoom:12});
      const xy=transform.world(transform.pixel(points[i]));
      for(const k of [0,1])near(points[i][k],xy[k]);
    }
  }
});
test('Edited geometry drives SVG, AR, IFC, GLB, CSV, estimate and the approval reset',()=>{
  const book=JeyaStore.createBook(),project=JeyaStore.current(book).p;
  JeyaStore.record(book,project,0,'Tanlov',{approve:true});
  const signed=JeyaStore.current(book).p;
  const s=create(signed,0),base=s.plan,entity=s.selection;
  const oldIds=ids(JeyaModel.ifc(project,base));
  s.update({...JeyaEngine.parameters(entity),name:'Sinov 7',floors:3,levelHeight:3.6,width:12,angle:12});
  const q=s.plan,p=s.project;
  assert.notEqual(q.totalCost,base.totalCost);assert.notEqual(q.floorArea,base.floorArea);
  assert.equal(signed.approved,true);
  assert.equal(JeyaStore.record(book,p,0,'CAD').p.approved,false);
  const step=JeyaModel.ifc(p,q);
  assert.deepEqual(ids(step),oldIds);assert.ok(step.includes('Sinov 7'));
  const buf=Buffer.from(JeyaModel.glb(p,q));
  const gltf=JSON.parse(buf.subarray(20,20+buf.readUInt32LE(12)).toString());
  assert.equal(gltf.nodes.find(n=>n.extras?.id===entity.id).extras.floors,3);
  assert.ok(JeyaSheets.svg(p,q,s.selection).includes('Sinov 7'));
  assert.ok(JeyaExport.report(p,q).includes('Sinov 7'));
  for(const fn of ['svg','dxf','csv'])assert.notEqual(JeyaExport[fn](p,q),JeyaExport[fn](project,base));
});
test('An empty house can be saved as a draft, but cannot be approved or ranked as the cheapest design',()=>{
  const p={...JeyaStore.empty('house'),name:'Uy',rate:80000};
  const book=JeyaStore.createBook();
  const s=create(p,1);s.remove(s.selection.id);
  const next=s.project,plans=JeyaEngine.generate(next);
  assert.equal(plans[1].builtArea,0);
  JeyaStore.record(book,next,1,'Saqlash',{newProject:true});
  assert.throws(()=>JeyaStore.record(book,next,1,'Tanlov',{approve:true}),/bino/);
  const result=JeyaSupervisor.review(next,plans,1);
  assert.ok(result.incomplete);
  assert.notEqual(result.recommendation,1);
  assert.notEqual(JeyaSupervisor.ask('Eng arzon variantni tanla',next,plans,1).index,1);
  for(const i of [0,2]){
    next.cad[i]=buildings(plans[i]).map(b=>({id:b.id,deleted:true}));
  }
  const empty=JeyaEngine.generate(next);
  assert.equal(JeyaSupervisor.review(next,empty,0).recommendation,null);
  assert.match(JeyaSupervisor.ask('Tavsiya ber',next,empty,0).reply,/bino/);
  assert.ok(!JeyaSupervisor.review({...next,type:'park'},empty,0).incomplete);
});
test('BIM CSV lists actual IFC IDs, protects text cells, separates proxy volumes and uses local decimals',()=>{
  const p={...JeyaStore.empty('house'),name:'=DEMO'};
  const s=create(p,1);
  s.update({...JeyaEngine.parameters(s.selection),name:'@Uy',width:10,depth:9,floors:2});
  const file=JeyaExport.quantities(s.project,s.plan);
  const rows=file.trimEnd().split('\r\n');
  assert.equal(rows.length,11);
  assert.ok(rows[1].includes("'=DEMO")&&rows[1].includes("'@Uy"));
  assert.ok(rows[1].includes('0,18;16,2;'));
  const step=JeyaModel.ifc(s.project,s.plan);
  for(const row of rows.slice(1)){
    const cells=row.split(';');
    assert.equal(cells.length,13);
    assert.ok(step.includes("('"+cells[7].slice(1,-1)+"',"));
  }
  s.update({...JeyaEngine.parameters(s.selection),depth:.2});
  const proxy=JeyaExport.quantities(s.project,s.plan);
  assert.ok(proxy.includes('Tashqi hajm')&&!proxy.includes('IfcSlab'));
});
test('Exploded drawing uses actual IFC extents in local axes and highlights each storey part',()=>{
  require('../src/assembly.js');
  const p={...JeyaStore.empty('house'),name:'Uy',width:30,depth:40};
  const s=create(p,1);
  s.update({...JeyaEngine.parameters(s.selection),width:14,depth:10,angle:12,levelHeight:3.3});
  const pieces=JeyaModel.assembly(s.project,s.plan,s.selection.id,2);
  const schedule=JeyaModel.quantities(s.project,s.plan).filter(r=>r.storey===2);
  assert.equal(pieces.length,5);
  assert.deepEqual(pieces.map(p=>p.guid),schedule.map(p=>p.guid));
  const images=new Set();
  for(const p of pieces){
    const [x,y,z]=p.origin,[dx,dy,dz]=p.size;
    assert.ok(Math.min(x,y,z)>-1e-8&&x+dx<=14.00001&&y+dy<=10.00001&&z+dz<=3.30001);
    near(dx*dy*dz,p.volume);
    const svg=JeyaAssembly.svg(pieces,p.guid);
    assert.equal(svg.match(/data-piece=/g).length,5);
    assert.doesNotMatch(svg,/Infinity|NaN/);
    images.add(svg);
  }
  assert.equal(images.size,5);
  assert.throws(()=>JeyaModel.assembly(s.project,s.plan,s.selection.id,3));
});
