'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/architecture.js');
require('../src/archcheck.js');
require('../src/axono.js');
require('../src/scene.js');

function render(opts){
  const c=new Proxy({
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    createLinearGradient:()=>({addColorStop(){}})
  },{get:(o,k)=>o[k]??(()=>{})});
  const canvas={clientWidth:360,clientHeight:320,getContext:()=>c};
  const b={kind:'building',x:10,y:10,width:10,depth:8,floors:2,levelHeight:3,
    height:6.6,arch:JeyaArch.defaults(),angle:90};
  b.arch.outline=[[0,0],[.6,0],[.6,.5],[1,.5],[1,1],[0,1]];
  b.arch.roof={type:'gable',rise:.6};
  b.arch.levels[1]={rooms:[],stairs:[],openings:[{kind:'window',id:'w1',roomId:'',edge:4,offset:2,width:2,sill:.8,height:1.4}]};
  b.points=JeyaArch.outline(b).map(p=>JeyaArch.world(b,p));
  const {document,window}=globalThis;
  try{
    globalThis.document={createElement:()=>canvas};globalThis.window={devicePixelRatio:1};
    if(opts.site)return JeyaScene.draw(canvas,{width:20,depth:20},{items:[b],boundary:JeyaArch.rectangle(0,0,20,20)},{mini:true,flat:true});
    return JeyaAxono.draw(canvas,b,{pitch:Math.PI/2,yaw:0,...opts});
  }finally{globalThis.document=document;globalThis.window=window}
}
test('concave roofs conceal the slabs and leave the notch clear',()=>{
  const view=render({mode:'all'});
  assert.equal(view.pick(view.project([2,3])).kind,'roof');
  assert.equal(view.pick(view.project([8,2])),null);
});
test('cutaway and single floor respect the active level',()=>{
  for(const [mode,floor] of [['cut',1],['cut',2],['floor',2]]){
    const view=render({mode,floor}),part=view.pick(view.project([2,3]));
    assert.equal(part.kind,'slab');assert.equal(part.floor,floor);
  }
});
test('a real window is selectable on its host wall',()=>{
  const view=render({mode:'all',pitch:.32});
  assert.equal(view.pick(view.project([7,8],1.5)).openingId,'w1');
  assert.equal(view.pick(view.project([5,8],1.5)).kind,'wall');
});
test('site overview follows the rotated L-shaped footprint',()=>{
  const view=render({site:true});
  assert.equal(view.hit(view.screen([11,7])).kind,'building');
  assert.equal(view.hit(view.screen([12,13])),undefined);
});
