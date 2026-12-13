'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['store','engine','rules','archcheck','architecture','design','revision','model'])require('../src/'+m+'.js');
const house=()=>JeyaRevision.buildings(JeyaEngine.preview(JeyaDesign.demo(),1))[0];

test('The bundled JSON, first project and exported architecture share one model',()=>{
  const {project,index,jeyaVersion}=require('../examples/chinor-ar.json');
  const current=JeyaStore.current(JeyaStore.starter());
  assert.equal(index,current.index);
  assert.equal(jeyaVersion,3);
  assert.deepEqual({...current.p,modelId:project.modelId},project);
  const q=JeyaEngine.preview(project,index);
  const b=JeyaRevision.buildings(q)[0],rows=JeyaModel.quantities(project,q);
  assert.equal(new Set(rows.map(o=>o.guid)).size,59);
  assert.ok(Math.abs(JeyaEngine.area(b.points)-129.5)<1e-8);
  assert.equal(b.height,8.4);
  const openings=Object.values(b.arch.levels).flatMap(l=>l.openings);
  assert.equal(openings.filter(o=>o.kind==='window').length,11);
  assert.equal(openings.filter(o=>o.kind==='door').length,7);
});

test('Removing a room removes only its hosted inserts and preserves the undo chain',()=>{
  const b=house(),d=JeyaDesign.create(b);
  d.remove(1,'room','living');
  assert.equal(d.value.arch.levels[1].rooms.length,2);
  assert.equal(d.value.arch.levels[1].openings.length,8);
  assert.ok(d.value.arch.levels[1].openings.every(o=>o.roomId!=='living'));
  assert.deepEqual(d.value.arch.levels[2],b.arch.levels[2]);
  d.undo();assert.deepEqual(d.value.arch,b.arch);assert.equal(d.dirty,false);
  d.redo();assert.equal(d.value.arch.levels[1].rooms.length,2);
  d.undo();d.copy(1,2);
  assert.equal(d.redoable,false);
  assert.equal(d.value.arch.levels[2].stairs.length,0);
  assert.deepEqual(d.value.arch.levels[2].openings,d.value.arch.levels[1].openings);
  d.set(1,'room',{...b.arch.levels[1].rooms[0],name:'Zal'});
  assert.equal(d.value.arch.levels[2].rooms[0].name,'Mehmonxona');
  assert.match(JeyaDesign.changes(b.arch,d.value.arch).join('\n'),/Mehmonxona → Zal/);
});

test('A custom contour survives a revision and JSON reload. A crossing preserves the valid draft',()=>{
  const p=JeyaDesign.demo(),rev=JeyaRevision.create(p,1),d=JeyaDesign.create(rev.selection);
  d.edit(o=>{o.arch.levels={}});
  const points=JeyaDesign.normalize([[1,2],[1,12],[15,12],[15,5],[10,2]]);
  d.set(1,'shape',points);
  assert.throws(()=>d.set(1,'shape',[[0,0],[1,1],[0,1],[1,0]]));
  assert.deepEqual(d.value.arch.outline,points);
  rev.update(d.value);
  const restored=JeyaRevision.buildings(JeyaEngine.preview(JSON.parse(JSON.stringify(rev.project)),1))[0];
  assert.deepEqual(restored.arch.outline,points);
  assert.equal(restored.points.length,5);
  assert.ok(JeyaArch.build(restored).length>0);
  rev.undo();assert.equal(rev.selection.arch.outline.length,6);
});
