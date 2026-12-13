'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['engine','architecture','archcheck','rules','revision','drafting'])require('../src/'+name+'.js');
const {preview,area,inside,anchor,parameters}=JeyaEngine;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b);
const site={width:200,depth:100,type:'road',pathWidth:2,rate:80000,floors:2};
const box={id:'custom-L',name:'Uy',x:30,y:15,width:20,depth:10,floors:2,levelHeight:3.3,angle:0};
const outline=[[0,0],[1,0],[1,.3],[.35,.3],[.35,1],[0,1]];
const shape=(extra={})=>({...box,arch:{...JeyaArch.defaults(),outline:structuredClone(outline)},...extra});
const plan=(items,p=site)=>preview({...p,cad:{0:items}},0);
const buildings=JeyaRevision.buildings;

test('A concave outline supplies the footprint, FAR, estimate, roof height and setback',()=>{
  const record=shape(),q=plan([record]),[b]=buildings(q);
  assert.deepEqual(b.points,[[20,10],[40,10],[40,13],[27,13],[27,20],[20,20]]);
  assert.ok(!inside([b.x,b.y],b.points));
  assert.ok(inside(anchor(b.points),b.points));
  near(area(b.points),109);
  near(q.builtArea,109);near(q.floorArea,218);
  near(q.costLines.find(c=>c.name==='Bino qavatlari').quantity,218);
  near(b.height,6.8);
  const rules=JeyaRules.check({...site,rules:{height:6.7}},q);
  near(rules.metrics.setback,10);
  near(rules.metrics.far,218/20000);
  near(rules.metrics.coverage,109/200);
  assert.equal(rules.checks.find(c=>c.key==='height').pass,false);
  const saved=parameters(b);
  assert.deepEqual(saved,record);
  saved.arch.roof.rise=1;
  record.arch.outline[1][0]=.9;
  near(b.arch.roof.rise,.2);near(b.arch.outline[1][0],1);
});

test('A second footprint can sit inside a notch or touch it, but any intrusion fails in either order',()=>{
  for(const angle of [0,12,90,-28]){
    const a=shape({angle});
    const insert=(x,y)=>{
      const [east,south]=JeyaArch.world(a,[x,y]);
      return {...box,id:'custom-B',x:east,y:south,width:5,depth:4,angle};
    };
    const b=insert(15,7);
    near(JeyaRules.check(site,plan([a,b])).metrics.gap,2);
    const touch=insert(9.5,5);
    near(plan([touch,a]).builtArea,129);
    near(plan([a,touch]).builtArea,129);
    for(const other of [insert(9.499,5),insert(9.5,4.999),insert(3,5),{...a,id:'custom-same'}]){
      assert.throws(()=>plan([a,other]),/ustma-ust/);
      assert.throws(()=>plan([other,a]),/ustma-ust/);
    }
  }
});

test('A site notch can contain a U-shaped building whose bounding centre is outside the parcel',()=>{
  const a=shape({y:16,depth:12});
  a.arch.outline=[[0,0],[.3,0],[.3,.7],[.7,.7],[.7,0],[1,0],[1,1],[0,1]];
  const boundary=[[0,0],[26,0],[26,18.4],[34,18.4],[34,0],[200,0],[200,100],[0,100]];
  assert.ok(!inside([a.x,a.y],boundary));
  near(plan([a],{...site,boundary}).builtArea,240-8*8.4);
  assert.throws(()=>plan([{...a,y:15.999}],{...site,boundary}),/chegara/);
  const slit=[[0,0],[29,0],[29,14],[29.01,14],[29.01,0],[200,0],[200,100],[0,100]];
  assert.ok(buildings(plan([shape()]))[0].points.every(pt=>inside(pt,slit)));
  assert.throws(()=>plan([shape()],{...site,boundary:slit}),/chegara/);
});

test('Architectural history sees addition, nested revisions and removal but ignores object key order',()=>{
  const s=JeyaRevision.create({...site,cad:{0:[box]}},0);
  const arch=shape();
  arch.arch.levels[1]={rooms:[{id:'R1',x:1,y:1,width:4,depth:4,name:'Xona'}],openings:[],stairs:[]};
  s.update(arch);
  const q=s.plan;
  assert.deepEqual(s.differences[0].fields,['arch']);
  assert.deepEqual(JeyaRevision.compare(q,s.original)[0].fields,['arch']);
  const clone=parameters(s.selection);
  clone.arch.roof={rise:.2,type:'flat'};
  assert.deepEqual(JeyaRevision.compare(q,plan([clone])),[]);
  clone.arch.levels[1].rooms[0].name='Mehmonxona';
  s.update(clone);
  assert.deepEqual(JeyaRevision.compare(q,s.plan)[0].fields,['arch']);
  assert.equal(buildings(q)[0].arch.levels[1].rooms[0].name,'Xona');
  const valid=s.plan;
  assert.throws(()=>s.update({...clone,width:5}));
  assert.equal(s.plan,valid);
  s.undo();assert.deepEqual(s.plan,q);
  s.redo();assert.deepEqual(s.plan,valid);
  const reloaded=JSON.parse(JSON.stringify(s.project));
  assert.deepEqual(preview(reloaded,0),valid);
  assert.deepEqual(preview(reloaded,1),preview(site,1));
  assert.throws(()=>plan([{...box,arch:null}]));
});

test('Rotated CAD resize uses the bounding box, while selection and drag previews use the polygon',()=>{
  const a=shape({angle:20}), q=plan([a]),[b]=buildings(q);
  const opposite=JeyaDraft.corners(a)[2];
  const expanded=JeyaDraft.resize(a,0,JeyaArch.world(a,[-2,-1]),.1);
  near(expanded.width,22);near(expanded.depth,11);
  JeyaDraft.corners(expanded)[2].forEach((v,i)=>near(v,opposite[i]));
  const previewPoints=JeyaDraft.outline(expanded),saved=buildings(plan([expanded]))[0];
  assert.deepEqual(previewPoints,saved.points);
  near(area(saved.points),109*22*11/200);
  const ctx=new Proxy({measureText:()=>({width:18})},{get:(o,k)=>o[k]??(()=>{})});
  const canvas={width:640,height:480,clientWidth:640,clientHeight:480,getContext:()=>ctx};
  const before=globalThis.devicePixelRatio;
  try{
    globalThis.devicePixelRatio=1;
    const view=JeyaDraft.draw(canvas,site,q,{x:b.x,y:b.y,zoom:7},{active:b.id,dimensions:true});
    assert.equal(view.pick(view.pixel([b.x,b.y])),null);
    assert.equal(view.pick(view.pixel(anchor(b.points))).id,b.id);
    assert.equal(view.pick(view.pixel(JeyaDraft.corners(b)[2])).type,'resize');
  }finally{
    if(before===undefined)delete globalThis.devicePixelRatio;
    else globalThis.devicePixelRatio=before;
  }
});
