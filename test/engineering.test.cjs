'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['architecture','archcheck','engine','store','rules','supervisor','revision','design','frame','mep','engineering'])require('../src/'+m+'.js');
const first=p=>JeyaRevision.buildings(JeyaEngine.preview(p,1))[0];

test('Simple span has balanced reactions, symmetric moments, and the correct end shears',()=>{
  const at=x=>JeyaEngineering.statics(6,12,x);
  assert.deepEqual(at(0),{reaction:36,maxMoment:54,shear:36,moment:0});
  assert.equal(at(6).moment,0);
  assert.equal(at(6).shear,-36);
  assert.equal(at(3).shear,0);
  assert.equal(at(3).moment,54);
  assert.equal(at(1.25).moment,at(4.75).moment);
  assert.equal(JeyaEngineering.statics(6,0).reaction,0);
  for(const args of [[0,1],[-1,10],[6,null],[6,-1],[6,10,6.1],[Infinity,1],[2,NaN]])assert.throws(()=>JeyaEngineering.statics(...args));
});

test('Engineering edits isolate the source building, roll back invalid changes and survive revision undo and JSON',()=>{
  const p=JeyaDesign.demo(),b=first(p),model=JeyaEngineering.create(b);
  assert.equal(model.dirty,false);
  model.initialize(true);
  assert.equal(model.spec.routes.length,5);
  const f=structuredClone(model.spec.frame);
  assert.throws(()=>model.setFrame({...f,cw:.001}));
  assert.deepEqual(model.spec.frame,f);
  model.setFrame({...f,cw:.38,columnDia:20,load:12});
  model.removeRoute('sample-power');model.undo();assert.equal(model.spec.routes.length,5);
  model.redo();assert.equal(model.spec.routes.length,4);
  assert.equal(b.arch.engineering,undefined);
  const rev=JeyaRevision.create(p,1,b.id);
  rev.update(model.value);
  const saved=JSON.parse(JSON.stringify(rev.project));
  const restored=first(saved);
  assert.deepEqual(restored.arch.engineering,model.spec);
  assert.equal(restored.arch.levels[1].rooms[0].name,'Mehmonxona');
  const diff=JeyaDesign.changes(b.arch,restored.arch);
  assert.equal(diff.length,5);assert.match(diff[0],/Karkas/);
  rev.undo();assert.equal(rev.selection.arch.engineering,undefined);
  rev.redo();assert.deepEqual(rev.selection.arch.engineering,model.spec);
  const second=JeyaEngineering.create(restored);
  second.setFrame({...second.spec.frame,load:7});
  assert.match(JeyaDesign.changes(restored.arch,second.value.arch).join(' '),/12 → 7 kN\/m/);
});

test('Architecture validations cover live engineering coordinates after contour and floor edits',()=>{
  const b=first(JeyaEngineering.demo()),d=JeyaDesign.create(b);
  const before=structuredClone(d.value);
  assert.throws(()=>d.edit(v=>{v.width=8;v.arch.levels={}}));
  assert.throws(()=>d.edit(v=>{v.arch.engineering.routes[0].floor=3}));
  assert.throws(()=>d.edit(v=>{v.arch.engineering.extra=[]}));
  assert.throws(()=>d.edit(v=>{v.arch.engineering.frame=false}));
  assert.deepEqual(d.value,before);
  d.set(2,'room',{...b.arch.levels[2].rooms[0],name:'Sinov'});
  assert.deepEqual(d.value.arch.engineering,b.arch.engineering);
});

test('MEP-only, structure-only and cleared drafts are valid without inserting other components',()=>{
  const d=JeyaEngineering.create(first(JeyaDesign.demo()));
  const route=JeyaMEP.demo(d.value)[0];
  d.setRoute(route);
  assert.equal(JeyaEngineering.build(d.value).members.length,0);
  d.setFrame(JeyaFrame.defaults(d.value));d.removeRoute(route.id);
  assert.equal(JeyaEngineering.build(d.value).segments.length,0);
  d.setFrame(null);
  assert.equal(Object.hasOwn(d.value.arch,'engineering'),false);
  assert.equal(d.dirty,false);
});

test('The supervisor distinguishes skipped notch positions from physical conflicts',()=>{
  const p=JeyaEngineering.demo(),b=p.cad[1][0];
  const audit=()=>JeyaSupervisor.review(p,JeyaEngine.generate(p),1).issues;
  assert.ok(audit().some(i=>i.level==='info'&&i.title.startsWith('Karkas')));
  assert.ok(!audit().some(i=>i.title.startsWith('Muhandislik')));
  b.arch.engineering.routes[0].points=[[.25,.4,1],[1,.4,1]];
  assert.ok(audit().some(i=>i.level==='warn'&&i.title.startsWith('Muhandislik')));
});
