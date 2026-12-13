'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['engine','architecture','archcheck','design','store','rules','floorplan'])require('../src/'+name+'.js');
const demo=()=>JeyaDesign.demo().cad[1][0];
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' ≠ '+y);
function render(b,options={},clientWidth=850,clientHeight=580){
  const labels=[];
  const ctx=new Proxy({measureText:t=>({width:t.length*6}),fillText:t=>labels.push(t)},
    {get:(o,k)=>o[k]??(()=>{})});
  const canvas={clientWidth,clientHeight,getContext:()=>ctx};
  const view=JeyaFloorplan.draw(canvas,b,options);
  const at=q=>view.hit(view.pixel(q));
  return {...view,at,labels};
}

test('Local projection and contour handles follow pan, zoom, rotation-independent local metres and winding',()=>{
  const b=demo();
  const view=render(b,{type:'shape',offset:[-113,54],zoom:1.75,vertex:2});
  JeyaArch.outline(b).forEach((q,index)=>{
    assert.deepEqual(view.at(q),{type:'vertex',index});
    view.world(view.pixel(q)).forEach((v,i)=>near(v,q[i]));
  });
  assert.equal(view.at([12,1]),null);
  const e=view.at([4.4,10]);
  assert.equal(e.type,'edge');assert.equal(e.edge,4);assert.equal(e.roomId,'');near(e.offset,9.6);
  assert.ok(view.labels.includes('14 m'));
  assert.ok(view.labels.includes('1  ·  10,5 m'));
  assert.deepEqual(render(b,{type:'room'}).at([2,2]),{type:'room',id:'living'});
});

test('Picking honours opening jambs in both leaves, door swing, floor and wall priorities',()=>{
  const b=demo();
  const v=render(b,{type:'window',zoom:6});
  for(const pt of [[3,0],[3,.27]])assert.deepEqual(v.at(pt),{type:'window',id:'w1'});
  for(const pt of [[6,3],[5.25,2.6]])assert.deepEqual(v.at(pt),{type:'door',id:'d1'});
  assert.deepEqual(v.at([8,4]),{type:'stair',id:'s1'});
  assert.deepEqual(v.at([8,10]),{type:'door',id:'entry'});
  const edge=v.at([5.95,1.4]);
  assert.equal(edge.type,'edge');assert.equal(edge.edge,1);assert.equal(edge.roomId,'living');near(edge.offset,1.2);
  assert.deepEqual(render(b,{type:'room'}).at([5.95,1.4]),{type:'room',id:'living'});
  const above=render(b,{type:'door',floor:2,light:true},375,340);
  assert.deepEqual(above.at([8,10]),{type:'window',id:'w6'});
  assert.equal(above.at([8,4]),null);
});

test('A plan label deducts partition thickness and the stair opening from the storey below',()=>{
  const b=demo();
  const r={id:'upper',name:'Zal',x:6.5,y:1,width:3,depth:6};
  b.arch.levels[2]={rooms:[r],stairs:[],openings:[]};
  near(JeyaEngine.roomArea(b,1,r),16.24);
  near(JeyaEngine.roomArea(b,2,r),10.74);
  assert.ok(render(b,{floor:2}).labels.some(t=>t.startsWith('10,74 m²')));
});

test('Sketch, shell and live previews are independent of saved geometry',()=>{
  const b=demo(),before=structuredClone(b),level=b.arch.levels[1];
  const points=[[0,0],[3,5],[5,0],[0,5]];
  const overlays=[{type:'shape',points},{type:'room',item:level.rooms[1]},
    {type:'stair',item:level.stairs[0]},...level.openings.map(item=>({type:item.kind,item}))];
  for(const ghost of overlays)render(b,{type:ghost.type,ghost},375,260);
  for(const sketch of [[],[[3,3]],points])render(b,{type:'shape',sketch});
  for(const type of ['roof','foundation']){
    assert.equal(render(b,{type}).at([2,2]),null);
    const legacy={...b};delete legacy.arch;
    assert.equal(render(legacy,{type}).at([2,2]),null);
  }
  assert.deepEqual(b,before);
});
