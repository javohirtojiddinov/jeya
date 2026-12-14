'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['engine','architecture','archcheck','design','store','rules','revision','frame','mep'])require('../src/'+m+'.js');

const line=(points,opts={})=>({id:'L1',system:'water',floor:1,name:'Suv',size:100,points,...opts});
const empty=()=>({rooms:[],openings:[],stairs:[]});
function building(...routes){
  const arch=JeyaArch.defaults();
  arch.engineering={routes,frame:null};
  arch.levels={1:empty(),2:empty()};
  return {width:12,depth:10,floors:2,levelHeight:3.3,arch};
}
const {build,clashes}=JeyaMEP;
const conflicts=(b,members=[])=>clashes(b,members,build(b).segments);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);

test('All five service routes fit the demo, avoid structural and opening clashes, and keep their IDs',()=>{
  const b=JeyaRevision.buildings(JeyaEngine.preview(JeyaDesign.demo(),1))[0];
  b.arch.engineering={frame:JeyaFrame.defaults(b),routes:JeyaMEP.demo(b)};
  const snapshot=structuredClone(b),q=build(b);
  assert.equal(q.segments.length,19);
  near(q.length,62.31);
  for(const [system,length] of Object.entries({water:8.30,drain:7.03,heat:14.49,power:16.13,air:16.36})){
    near(q.totals[system],length);
    assert.match(JeyaMEP.systems[system].color,/^#[0-9a-f]{6}$/i);
  }
  assert.deepEqual(clashes(b,JeyaFrame.build(b).members,q.segments),[]);
  assert.deepEqual(b,snapshot);
  const ids=q.segments.map(s=>s.id);
  assert.equal(new Set(ids).size,ids.length);
  b.arch.engineering.routes.reverse();
  b.arch.engineering.routes[0].name='Yangi nom';
  assert.deepEqual(build(b).segments.map(s=>s.id).sort(),ids.sort());
});

test('The building-local Z datum, elbow trim, orientation and volume agree for forward and reversed runs',()=>{
  const path=[[1,2,0],[1,2,2.5],[7,2,2.5],[7,5,2.5],[7,5,.5],[7,3,.5]];
  for(const points of [path,path.slice().reverse()]){
    const b=building(line(points,{floor:2,size:200})),q=build(b);
    near(q.length,15.5);
    near(q.totals.water,15.5);
    near(q.totals.air,0);
    near(q.segments.reduce((s,x)=>s+x.volume,0),q.length*.2*.2);
    q.segments.forEach((s,i)=>{
      const [x,y,z]=points[i];
      assert.deepEqual(s.start,[x,y,z+3.3]);
      assert.ok(JeyaArch.signed(s.points)>0);
      near(JeyaArch.area(s.points)*s.height,s.volume);
      assert.ok(s.z>=3.3&&s.z+s.height<=6.6);
    });
    assert.deepEqual(conflicts(b),[]);
  }
});

test('Legacy models stay empty, malformed imports and oversized models fail atomically',()=>{
  const original=line([[1,2,1],[3,2,1]]),old=building();
  delete old.arch.engineering;
  assert.deepEqual(build(old),build(building()));
  for(const patch of [{unknown:true},{name:''},{name:'x\ny'},{name:'x'.repeat(71)},{id:'!'},{id:42},{system:'toString'},
    {size:0},{size:12.9},{size:Infinity},{size:2001},{floor:1.2},{floor:3},{points:[]},{points:new Array(3)},
    {points:[[1,2,1],[1,2,1]]},{points:[[1,2,1],[2,2,2]]},{points:[[1,2,1],[1,2,4]]},
    {points:[[1,2,1],[1,2,NaN]]},{points:[[1,2,1],[1,2]]},{points:[[1,2,1],null]},
    {points:[[1,2,1],[4,2,1],[2,2,1]]},{points:[[1,2,1],[4,2,1],[4,2,1.01]]},
    {points:Array.from({length:65},(_,i)=>[i*.1+1,2,1])}
  ])assert.throws(()=>build(building({...original,...patch})),RangeError);
  assert.throws(()=>build(building(original,original)),/takrorlangan/);
  const make=n=>Array.from({length:n},(_,i)=>({...original,id:'r'+i}));
  assert.throws(()=>build(building(...make(65))),/64/);
  assert.throws(()=>build(building(...make(9).map(r=>({...r,points:Array.from({length:64},(_,i)=>[i*.1+1,2,1])})))),/512/);
});

test('The whole envelope must fit the storey and concave outline, including returns inside a notch',()=>{
  const b=building(line([[1,2,1],[8,2,1]]));
  b.arch.outline=JeyaDesign.profiles.U;
  assert.throws(()=>build(b),/kontur/);
  b.arch.engineering.routes[0].points=[[1,4.51,1],[8,4.51,1]];
  assert.throws(()=>build(b),/kontur/);
  b.arch.engineering.routes[0].points=[[1,4.55,1],[8,4.55,1]];
  assert.doesNotThrow(()=>build(b));
  assert.throws(()=>build(building(line([[1,2,3.29],[3,2,3.29]]))),/balandligiga/);
  assert.doesNotThrow(()=>build(building(line([[2,2,0],[2,2,3.3]]))));
});

test('Clashes require a positive 3D intersection; separate floors and explicit same-system joints are clear',()=>{
  const a=line([[1,2,1],[4,2,1]]);
  const other=(z,opts={})=>line([[2,1,z],[2,4,z]],{id:'L2',system:'power',...opts});
  assert.deepEqual(conflicts(building(a,other(1.1))),[]);
  assert.deepEqual(conflicts(building(a,other(1,{floor:2}))),[]);
  const hit=conflicts(building(a,other(1.099)));
  assert.equal(hit.length,1);assert.equal(hit[0].routeId,'L1');assert.equal(hit[0].otherRouteId,'L2');
  const elbow=line([[4,2,1],[4,3,1]],{id:'L2'});
  assert.deepEqual(conflicts(building(a,elbow)),[]);
  assert.equal(conflicts(building(a,{...elbow,system:'power'})).length,1);
  assert.equal(conflicts(building(a,{...a,id:'parallel'})).length,1);
  assert.equal(conflicts(building(line([[1,2,1],[4,2,1],[4,4,1],[2,4,1],[2,1,1]]))).length,1);
});

test('Columns and beams are checked at the actual route height and on the correct storey',()=>{
  const b=building(line([[1,3,1],[5,3,1]]));
  b.arch.engineering.frame={...JeyaFrame.defaults(b),xs:[1,5],ys:[3,7]};
  const {members}=JeyaFrame.build(b);
  assert.deepEqual(conflicts(b,members).map(i=>i.otherId),['F1-U1-1','F1-U2-1']);
  b.arch.engineering.routes=[line([[3,2,3],[3,5,3]])];
  assert.deepEqual(conflicts(b,members).map(i=>i.otherId),['F1-RX1-1']);
  b.arch.engineering.routes=[line([[3,2,2],[3,5,2]])];
  assert.deepEqual(conflicts(b,members),[]);
});

test('Both leaves of a through-opening and the actual height of a stair flight participate in model coordination',()=>{
  const b=building(line([[2,.23,1],[2,.28,1]],{size:20}));
  const l=b.arch.levels[1];
  l.rooms.push({id:'r',name:'Xona',x:.2,y:.2,width:5,depth:5});
  l.openings.push({id:'window',kind:'window',edge:0,roomId:'',sill:.7,width:2,offset:1,height:1.5});
  l.stairs.push({id:'stair',x:6,y:3,width:2,depth:4,steps:10});
  assert.deepEqual(conflicts(b).map(i=>i.otherId),['F1-O-window']);
  b.arch.engineering.routes=[line([[2,.01,1],[2,.4,1]])];
  assert.equal(conflicts(b).length,1);
  b.arch.engineering.routes=[line([[2,.01,.45],[2,.4,.45]])];
  assert.deepEqual(conflicts(b),[]);
  b.arch.engineering.routes=[line([[5,6.8,2],[9,6.8,2]])];
  assert.deepEqual(conflicts(b),[]);
  b.arch.engineering.routes=[line([[7,2,2],[7,8,2]])];
  assert.deepEqual(conflicts(b).map(i=>i.otherId),['F1-T-stair']);
  b.arch.engineering.routes=[line([[7,3.2,0],[7,3.2,1]],{floor:2})];
  assert.deepEqual(conflicts(b).map(i=>i.otherId),['F1-T-stair']);
});

test('Angled insert bounds do not cause false hits away from the rotated face',()=>{
  const b=building(line([[8.6,1.8,1],[8.9,1.8,1]],{size:40}));
  b.arch.outline=[[0,0],[2/3,0],[1,.4],[1,1],[0,1]];
  b.arch.levels[1].openings=[{id:'entrance',kind:'door',edge:1,roomId:'',sill:0,width:3,offset:.5,height:2.1}];
  assert.deepEqual(conflicts(b),[]);
  b.arch.engineering.routes=[line([[9,1.04,1],[9,1.35,1]],{size:40})];
  assert.deepEqual(conflicts(b).map(i=>i.otherId),['F1-O-entrance']);
});
