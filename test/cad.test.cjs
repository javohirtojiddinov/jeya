'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/engine.js');
const {parameters,generate,preview,inside,area}=globalThis.JeyaEngine;
const site={type:'road',width:200,depth:100,pathWidth:2,rate:80000,floors:1};
const building={id:'custom-1',name:'Kafe',x:25,y:12,width:12,depth:6,angle:0,floors:2,levelHeight:3.5};
const edited=(edits,index=0,p=site)=>({...p,cad:{[index]:edits}});
const blocks=m=>m.items.filter(obj=>obj.kind==='building');
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' ≠ '+b);

test('Creating a rotated footprint updates planting, all areas and estimate for that variant only',()=>{
  const initial=generate(site);
  const tree=initial[0].items.find(t=>t.kind==='tree' && t.points[0][1]<22 &&
    t.points[0][1]>8 && t.points[0][0]>10 && t.points[0][0]<190);
  const [[x,y]]=tree.points;
  const spec={...building,x,y,angle:90,id:'custom-56436492-5b66-4a87-86ba-78b394162077'};
  const p=edited([spec]), copy=structuredClone(p), result=generate(p);
  assert.deepEqual(p,copy);
  assert.deepEqual(result.slice(1),initial.slice(1));
  const m=result[0], [item]=blocks(m);
  assert.deepEqual(preview(p,0),m);
  assert.deepEqual(parameters(item),spec);
  assert.equal(item.edited,true);
  close(item.points[0][0],x+3);
  close(item.points[0][1],y-6);
  close(item.height,7);
  close(area(item.points),72);
  close(m.builtArea,72);
  close(m.floorArea,144);
  close(m.greenArea,initial[0].greenArea-72);
  close(m.pathArea,initial[0].pathArea);
  assert.equal(m.totalCost,m.costLines.reduce((sum,l)=>sum+l.amount,0));
  assert.ok(m.totalCost>initial[0].totalCost);
  assert.ok(m.items.filter(t=>t.kind==='tree').every(t=>!inside(t.points[0],item.points)));
  const descriptor=parameters(item);
  descriptor.width=1;
  assert.equal(item.width,12);
  assert.throws(()=>parameters(tree),RangeError);
});

test('Generated buildings are independently replaceable and deletable, including adjacent wings',()=>{
  const house={...site,type:'house'};
  const before=preview(house,0);
  const [a,b]=blocks(before).map(parameters);
  assert.deepEqual([a.id,b.id],['b1','b2']);
  assert.deepEqual(blocks(preview({...house,pathWidth:25},0)).map(u=>u.id),[a.id,b.id]);
  const moved={...a,name:'Yangi bino',x:b.x,y:b.y,width:b.width,depth:b.depth,floors:4,levelHeight:3.1};
  const changes=[moved,{id:b.id,deleted:true}];
  const result=preview(edited(changes,0,house),0);
  assert.deepEqual(blocks(result).map(parameters),[moved]);
  assert.deepEqual(result,preview(edited([...changes].reverse(),0,house),0));
  close(blocks(result)[0].height,12.4);
  close(result.builtArea,b.width*b.depth);
  close(result.floorArea,4*result.builtArea);
  assert.throws(()=>preview(edited([moved],0,house),0),/ustma-ust/);
  const swapped=preview(edited([{...a,id:b.id},{...b,id:a.id}],0,house),0);
  close(swapped.builtArea,before.builtArea);
});

test('Local angle and metre dimensions round-trip for a rotated parcel',()=>{
  const p={...site,type:'housing',depth:150,boundary:[[0,45],[150,0],[180,100],[30,145]]};
  const m=preview(p,0), edits=blocks(m).map(parameters);
  assert.ok(Math.abs(edits[0].angle)>10);
  const restored=preview(edited(edits,0,p),0);
  close(restored.builtArea,m.builtArea);
  blocks(m).forEach((item,i)=>item.points.forEach(([x,y],j)=>{
    const q=blocks(restored)[i].points[j];
    close(x,q[0]);close(y,q[1]);
  }));
});

test('Checks crossing edges as well as corners, and allows boundary contact',()=>{
  const notch=[[0,0],[26,0],[26,25],[26.01,25],[26.01,0],[200,0],[200,100],[0,100]];
  const m=preview(edited([building]),0);
  assert.ok(blocks(m)[0].points.every(pt=>inside(pt,notch)));
  assert.ok(inside([building.x,building.y],notch));
  assert.throws(()=>preview(edited([building],0,{...site,boundary:notch}),0),/chegara/);
  const touching={...building,x:6,y:3};
  assert.doesNotThrow(()=>preview(edited([touching]),0));
  assert.throws(()=>preview(edited([{...touching,angle:1}]),0),/chegara/);
  assert.throws(()=>preview(edited([{...touching,x:5.9999}]),0),/chegara/);
});

test('Coincident, contained, crossing and slightly overlapping footprints fail; touching walls pass',()=>{
  const b={...building,id:'custom-test-2'};
  for(const patch of [{},{width:.1,depth:.1},{width:24,depth:20},{angle:90},{x:36.9999}]){
    assert.throws(()=>preview(edited([building,{...b,...patch}]),0),/ustma-ust/);
  }
  const a={...building,angle:30};
  const adjacent={...b,angle:30,x:a.x+12*Math.cos(Math.PI/6),y:a.y+6};
  close(preview(edited([a,adjacent]),0).builtArea,144);
});

test('A road or lake blocks construction; a path contact is reported and net cover is updated',()=>{
  assert.throws(()=>preview(edited([{...building,y:42}]),0),/avtomobil/);
  assert.throws(()=>preview(edited([{...building,x:100,y:48}],1,{...site,type:'park'}),1),/suv/);
  const p=edited([{...building,y:32}]);
  const m=preview(p,0);
  assert.ok(m.warnings.some(s=>s.includes('piyoda')));
  close(m.pathArea,preview(site,0).pathArea-building.width*site.pathWidth*1.25);
  close(m.area,m.greenArea+m.builtArea+m.pathArea+m.waterArea);
});

test('Rejects malformed or duplicate ids, incomplete records, unsafe numeric values and invalid plan keys',()=>{
  const bad=record=>assert.throws(()=>preview(edited([record]),0),RangeError);
  for(const id of [null,1,'','b1','__proto__','1-1','custom-','custom-3--5','custom-!','custom-'+ 'a'.repeat(74)]) bad({...building,id});
  for(const name of [false,' ','a'.repeat(71),'a\nb']) bad({...building,name});
  for(const key of ['width','depth','floors','angle','levelHeight','x','y']){
    for(const value of ['1',undefined,null,NaN,Infinity,-Infinity]) bad({...building,[key]:value});
  }
  for(const patch of [{width:.09},{depth:10001},{angle:-361},{angle:361},{floors:0},{floors:1.5},
    {floors:101},{levelHeight:1.99},{levelHeight:12.01}]) bad({...building,...patch});
  for(const invalid of [null,{id:'custom-X'},{...building,deleted:true}]) bad(invalid);
  for(const cad of [null,[],{3:[]},{0:'x'},{0:[building,building]},{1:[{id:'b5',deleted:true}]}])
    assert.throws(()=>generate({...site,cad}),RangeError);
  for(const index of [-1,3,'2',NaN]) assert.throws(()=>preview(site,index),RangeError);
});

test('Valid endpoints and sixty edits per variant are supported',()=>{
  const edits=Array.from({length:60},(_,i)=>({...building,id:'custom-plot-'+i,x:1+i,y:5,
    width:.1,depth:.1,floors:i%2?1:100,angle:i%2?-360:360,levelHeight:i%2?2:12}));
  const m=preview(edited(edits,2),2);
  assert.equal(blocks(m).length,60);
  close(m.builtArea,.6);
  assert.throws(()=>preview(edited([...edits,building],2),2),/60/);
});
