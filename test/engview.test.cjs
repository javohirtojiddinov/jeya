'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const mod of ['engine','architecture','archcheck','design','store','rules',
  'revision','frame','mep','engineering','engview'])require('../src/'+mod+'.js');

function fixture(){
  const b=JeyaEngineering.demo().cad[1][0];
  const data=JeyaEngineering.build(b);
  return {b,data};
}
function draw(opts={},w=840,h=580,model=fixture()){
  const labels=[],paths=[],strokes=[];
  const ctx=new Proxy({
    measureText:t=>({width:t.length*6}),
    fillText:t=>labels.push(t),
    stroke(){strokes.push(this.strokeStyle)},
    moveTo:(x,y)=>paths.push([x,y]),
    lineTo:(x,y)=>paths.push([x,y])
  },{get:(o,k)=>o[k]??(()=>{})});
  const canvas={clientWidth:w,clientHeight:h,getContext:()=>ctx};
  const {b,data}=model;
  const view=JeyaEngView.draw(canvas,b,data,opts);
  const at=p=>view.hit(view.pixel(p));
  return {view,labels,paths,strokes,at,b,data};
}
const near=(p,q)=>assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-8);
const center=m=>m.start.map((v,i)=>(v+m.end[i])/2);

test('Floor plans keep the grid and all member picks aligned after pan and zoom',()=>{
  const {view,labels,at,data}=draw({zoom:1.65,offset:[-134,87],services:false});
  for(const p of [[0,0],[14,10],[5.95,3.25]])near(view.world(view.pixel(p)),p);
  for(const member of data.members.filter(m=>m.floor===1))assert.equal(at(center(member)),member.id);
  assert.ok(labels.includes('A')&&labels.includes('1'));
  assert.equal(at([12,1]),null);
});

test('2D routes own their visible strokes including risers, and toggles remove them from picking',()=>{
  const model=fixture();
  const {at,data}=draw({frame:false,light:true},830,590,model);
  for(const r of model.b.arch.engineering.routes){
    const first=data.segments.find(s=>s.routeId===r.id);
    assert.equal(at(center(first)),r.id);
  }
  const hidden=draw({services:false,frame:false},830,590,model);
  assert.equal(hidden.at(center(data.members[0])),null);
  assert.equal(hidden.at(center(data.segments[0])),null);
  const upper=draw({floor:2});
  assert.equal(upper.at(center(data.members[0])),data.members.find(m=>m.floor===2).id);
  assert.equal(upper.at(center(data.segments[0])),null);
});

test('3D picking follows the rendered level, yaw and a selected member',()=>{
  for(const mode of ['floor','all'])for(const yaw of [.2,1.6,3.4,5.2]){
    const {view,at,data}=draw({mode,floor:2,yaw,pitch:.69,services:false,selected:'F2-U1-1'});
    for(const p of [[1.2,3.7],[11.3,5.2]])near(view.world(view.pixel(p)),p);
    for(const member of data.members.filter(m=>m.floor===2&&m.kind==='column')){
      assert.equal(at(member.end),member.id);
    }
  }
});

test('Rebar layers use real steel paths and leave model coordinates untouched',()=>{
  const model=fixture(),before=structuredClone(model);
  const plain=draw({mode:'floor',arch:false},390,330,model);
  const steel=draw({mode:'floor',arch:false,bars:true},390,330,model);
  const group=model.data.bars.find(g=>g.floor===1&&g.role==='main');
  const sample=steel.view.pixel(group.paths[0][0]);
  assert.ok(steel.paths.some(p=>Math.hypot(p[0]-sample[0],p[1]-sample[1])<1e-8));
  assert.ok(steel.paths.length>plain.paths.length);
  assert.deepEqual(model,before);
});

test('A new polyline uses a storey-local elevation and can overlay an empty model',()=>{
  const b=JeyaDesign.demo().cad[1][0],data=JeyaEngineering.build(b);
  const sketch=[[4,1.4,.75],[5.2,1.4,.75]];
  const {paths,view,at}=draw({mode:'floor',floor:2,sketch},360,270,{b,data});
  near(paths.at(-1),view.pixel([5.2,1.4,b.levelHeight+.75]));
  assert.equal(at(sketch[0]),null);
});
