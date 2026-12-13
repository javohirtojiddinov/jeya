'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/archcheck.js');
require('../src/architecture.js');
const A=JeyaArch;
const near=(n,m)=>assert.ok(Math.abs(n-m)<1e-7,n+' ≠ '+m);
const make=()=>({width:14,depth:10,x:20,y:16,angle:0,floors:2,levelHeight:3.3,arch:A.defaults()});
const level=()=>({rooms:[],stairs:[],openings:[]});
const door={id:'D1',kind:'door',edge:0,offset:1,width:1,height:2.1,sill:0,roomId:''};
const windowAt={id:'G1',kind:'window',edge:0,offset:2,width:2,height:1.3,sill:.9,roomId:''};
const sum=(solids,kind,floor)=>solids.filter(s=>s.kind===kind&&(!floor||s.floor===floor))
  .reduce((t,s)=>t+s.volume,0);
const materialAt=(solids,pt,z)=>solids.filter(s=>s.z<z&&s.z+s.height>z&&A.inside(pt,s.points));
function inspect(parts){
  assert.equal(parts.length,new Set(parts.map(s=>s.id)).size);
  for(const p of parts){
    assert.ok(A.simple(p.points)&&A.signed(p.points)>0,p.id);
    assert.ok(p.volume>0&&p.height>0&&Number.isFinite(p.z));
    if(p.top)assert.equal(p.top.length,p.points.length);
    const triangles=A.triangles(p.points);
    let area=0;
    for(const ids of triangles){
      const t=A.signed(ids.map(i=>p.points[i]));
      assert.ok(t>0);area+=t;
    }
    near(area,A.area(p.points));
  }
}

test('Local outlines and world placement keep the centre, units and clockwise angle',()=>{
  const b=make();
  assert.deepEqual(A.outline(b),A.rectangle(0,0,14,10));
  assert.deepEqual(A.outline({...b,arch:undefined}),A.outline(b));
  b.angle=90;
  near(A.world(b,[0,0])[0],25);near(A.world(b,[0,0])[1],9);
  assert.deepEqual(A.world(b,[7,5]),[20,16]);
  b.arch.outline[0][0]=.1;
  assert.equal(A.defaults().outline[0][0],0);
});

test('Two neighbouring inserts remove the actual wall volume without overlapping corner mitres',()=>{
  const b=make(),data=b.arch.levels[1]=level();
  data.openings=[{...door,offset:.2},{...windowAt,offset:1.2}];
  const snapshot=structuredClone(b),parts=A.build(b),shell=(140-13.6*9.6)*3.12;
  inspect(parts);
  near(sum(parts,'wall',1),shell-.2*(2.1+2*1.3));
  near(sum(parts,'wall',2),shell);
  near(sum(parts,'window'),.2*2*1.3);
  near(sum(parts,'door'),.2*2.1);
  assert.equal(materialAt(parts,[.5,.1],.3)[0].kind,'door');
  assert.equal(materialAt(parts,[2,.1],.3)[0].kind,'wall');
  assert.equal(materialAt(parts,[2,.1],1.5)[0].kind,'window');
  assert.equal(materialAt(parts,[2,.1],2.9)[0].kind,'wall');
  assert.deepEqual(b,snapshot);
  data.openings.reverse();
  assert.deepEqual(A.build(b),parts);
});

test('A flush exterior window and matching room door penetrate both leaves once',()=>{
  const b=make(),l=b.arch.levels[1]=level();
  l.rooms=[{id:'left',name:'Zal',x:.2,y:.2,width:5,depth:5},
    {id:'right',name:'Ofis',x:5.2,y:.2,width:6,depth:5}];
  l.openings=[windowAt,{...door,roomId:'left',edge:1}];
  const cuts=A.openings(b,1).filter(o=>o.through);
  assert.equal(cuts.length,2);
  const pass=cuts.find(o=>o.kind==='door');
  assert.equal(pass.roomId,'right');assert.equal(pass.edge,3);near(pass.offset,3);
  const parts=A.build(b);inspect(parts);
  assert.equal(parts.filter(s=>s.kind==='door'||s.kind==='window').length,2);
  assert.equal(materialAt(parts,[3,.25],1.5).length,0);
  assert.equal(materialAt(parts,[5.25,1.5],.4).length,0);
  assert.equal(materialAt(parts,[5.25,1.5],3)[0].kind,'partition');
  const gross=(25-4.8*4.8+30-5.8*4.8)*3.12;
  near(sum(parts,'partition'),gross-.1*(2*1.3+2*2.1));
  l.openings.push({...door,id:'opposite',roomId:'right',edge:3,offset:3.2});
  assert.throws(()=>A.build(b),/mos kelmadi/);
  l.openings.pop();
  l.openings[0]={...windowAt,offset:4.8};
  assert.throws(()=>A.build(b),/burchagiga/);
});

test('Stepped northbound stair reaches the upper floor, with an exact opening in a concave slab',()=>{
  const b=make(),l=b.arch.levels[1]=level();
  b.arch.outline=[[0,0],[1,0],[1,.6],[.5,.6],[.5,1],[0,1]];
  l.stairs=[{id:'A',x:4,y:3,width:1.25,depth:4,steps:16}];
  const parts=A.build(b);inspect(parts);
  const stairs=parts.filter(p=>p.kind==='stair');
  assert.equal(stairs.length,16);
  assert.ok(stairs.every((p,i)=>p.step===i+1&&p.stairId==='A'&&(!i||p.points[0][1]<stairs[i-1].points[0][1])));
  near(stairs.at(-1).z+stairs.at(-1).height,3.48);
  near(sum(parts,'slab',1),112*.18);
  near(sum(parts,'slab',2),(112-1.25*4)*.18);
  assert.ok(parts.filter(s=>s.kind==='slab'&&s.floor===2).every(p=>!A.inside([4.5,5],p.points)));
});

test('Flat, shed and double pitch prisms reach the entered rise and integrate the actual roof section',()=>{
  for(const type of ['flat','shed','gable']){
    const b=make();b.arch.roof={type,rise:2};
    const parts=A.build(b);inspect(parts);
    const roof=parts.filter(p=>p.kind==='roof');
    near(Math.max(...roof.map(p=>p.z+p.height)),8.6);
    near(sum(parts,'roof'),140*(type==='flat'?2:1.1));
    if(type==='gable'){
      for(const p of roof)p.points.forEach(([,y],i)=>near(p.top[i],y===5?8.6:6.8));
    }
  }
});

test('Strip and raft foundations, sloping roof and corner volumes work for oblique and concave outlines',()=>{
  for(const polygon of [
    [[0,0],[1,0],[0,1]],
    [[0,0],[.3,0],[1,0],[1,.45],[.55,.5],[.5,1],[0,1]],
    [[0,0],[1,0],[1,1],[.7,1],[.7,.5],[.3,.5],[.3,1],[0,1]],
    [[0,.1],[.45,0],[1,.2],[.9,1],[.1,.8]]
  ]){
    const b=make();b.arch.outline=polygon;
    b.arch.roof={type:'gable',rise:1.5};
    const pts=A.outline(b),gross=A.area(pts);
    const raft=A.build(b);inspect(raft);
    near(sum(raft,'foundation'),gross*.5);
    near(sum(raft,'wall',1),(gross-A.area(A.inset(pts,.2)))*3.12);
    b.arch.foundation.type='strip';
    const strip=A.build(b);inspect(strip);
    near(sum(strip,'foundation'),(gross-A.area(A.inset(pts,.4)))*.5);
    assert.ok(strip.filter(p=>p.kind==='foundation').every(p=>p.z===-.5&&p.floor===1));
    b.arch.foundation.type='none';
    near(sum(A.build(b),'foundation'),0);
  }
});
