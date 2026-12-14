'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/archcheck.js');
require('../src/architecture.js');
const {validate}=JeyaArchCheck;
const empty=()=>({rooms:[],openings:[],stairs:[]});
const room={id:'room-A',name:'Yotoqxona',x:.2,y:.2,width:5,depth:5};
const door={id:'door_1',roomId:'',kind:'door',edge:0,offset:.2,width:1,height:2.1,sill:0};
const stair={id:'steps',x:7,y:2,width:1.2,depth:4,steps:17};
const example=()=>{
  const arch=JeyaArch.defaults();
  arch.levels={1:empty(),2:empty()};
  return {width:12,depth:10,floors:2,levelHeight:3.3,arch};
};

test('Accepts touching room boundaries and independent storeys without mutating the input',()=>{
  const b=example(),{levels}=b.arch;
  levels[1].rooms.push(room,{...room,id:'room-B',x:5.2});
  levels[1].openings.push({...door,offset:.3},{...door,id:'window',kind:'window',offset:1.3,sill:.9});
  levels[2].rooms.push(room);
  levels[2].openings.push({...door,roomId:room.id,offset:.1,width:4.8});
  const snapshot=structuredClone(b);
  assert.equal(validate(b),b.arch);
  assert.ok(JeyaArch.build(b).every(part=>part.volume>0));
  assert.deepEqual(b,snapshot);
  levels[1].rooms[1].x-=.001;
  assert.throws(()=>validate(b),/ustma-ust/);
});

test('An inward notch between four valid corners still excludes a room or stair crossing the void',()=>{
  const b=example(),l=b.arch.levels[1];
  b.arch.outline=[[0,0],[.45,0],[.45,.5],[.55,.5],[.55,0],[1,0],[1,1],[0,1]];
  const crossing={x:3,y:1,width:6,depth:2};
  for(const point of JeyaArch.rectangle(...Object.values(crossing)))
    assert.ok(JeyaArch.inside(point,JeyaArch.outline(b)));
  l.rooms.push({...room,...crossing});
  assert.throws(()=>validate(b),/tashqi devor/);
  l.rooms.length=0;
  l.stairs.push({...stair,...crossing});
  assert.throws(()=>validate(b),/tashqi devor/);
  l.stairs[0].y=5.2;
  assert.doesNotThrow(()=>validate(b));
  l.stairs[0].y-=.001;
  assert.throws(()=>validate(b),/tashqi devor/);
});

test('Rejects malformed rings, self-crossings, reversed winding and impossible inward offsets',()=>{
  for(const outline of [
    [[0,0],[1,1]],[[0,0],[1,1],[0,1],[1,0]],
    [[0,0],[0,1],[1,1],[1,0]],[[0,0],[1,0],[1,1],[0,1],[0,0]],
    [[0,0],[1,0],[1,.8],[0,.8]],[[0,0],[1,0],[NaN,1],[0,1]],
    [[0,0],[1,0],[1,1],[0,1,0]],[[0,0],[1,0],[.8,0],[1,1],[0,1]],
    [[0,0],[1,0],[1,1],[.99,1],[.99,.3],[0,.3]],Array(33).fill([0,0])
  ]){
    const b=example();b.arch.outline=outline;
    assert.throws(()=>validate(b),RangeError);
  }
  const b=example();
  b.arch.outline=[[0,0],[1,0],[0,1]];
  b.arch.foundation={type:'strip',width:.4,depth:1};
  assert.doesNotThrow(()=>validate(b));
  b.arch.foundation.width=5;
  assert.throws(()=>validate(b),/poydevor/);
});

test('Openings must fit between wall mitres, finished floor and ceiling on the chosen edge',()=>{
  const b=example(),l=b.arch.levels[1];
  l.rooms=[room];l.openings=[door];
  assert.throws(()=>validate(b),/burchagi/); // Exterior opening would cut a return of the adjacent room.
  l.rooms=[];
  for(const patch of [{kind:'wall'},{offset:-1},{offset:.19},{offset:10.81},{sill:.1},{roomId:'missing'},
    {width:0},{height:Infinity},{edge:4},{edge:.5},{kind:'window',sill:1.1},{height:3.121}]){
    l.openings=[{...door,...patch}];
    assert.throws(()=>validate(b),RangeError);
  }
  l.openings=[{...door,height:3.12}];
  assert.doesNotThrow(()=>validate(b));
  l.openings.push({...door,id:'w',offset:1.19,kind:'window',sill:2.2,height:.6});
  assert.throws(()=>validate(b),/kesishmoqda/);
  l.rooms=[{...room,y:1}];
  l.openings[1].roomId=room.id;
  assert.doesNotThrow(()=>validate(b));
  l.rooms=[];
  b.arch.outline=[[0,0],[1,0],[0,1]];
  l.openings=[{...door,edge:1}];
  assert.throws(()=>validate(b),/burchagidan/);
  l.openings[0].offset=1;
  assert.doesNotThrow(()=>validate(b));
});

test('Stair shafts are clear of walls on both floors and of the next solid flight',()=>{
  const b=example(),{levels}=b.arch;
  levels[1].stairs=[stair];
  for(const floor of [1,2]){
    levels[floor].rooms=[{...room,x:6,y:1,width:4,depth:6}];
    assert.doesNotThrow(()=>validate(b));
    levels[floor].rooms[0].x=7;
    assert.throws(()=>validate(b),new RegExp(floor+'-qavatda zinapoya'));
    levels[floor].rooms=[];
  }
  levels[2].stairs=[stair];
  assert.throws(()=>validate(b),/Oxirgi/);
  b.floors=3;
  assert.throws(()=>validate(b),/chiqish/);
  levels[2].stairs=[{...stair,x:8.2}];
  assert.doesNotThrow(()=>validate(b));
  for(const steps of [0,1,2.5,101,Infinity]){
    levels[2].stairs[0].steps=steps;
    assert.throws(()=>validate(b),/pog‘ona/);
  }
});

test('Rejects unknown schema fields, invalid floor references and duplicate or malformed local IDs',()=>{
  for(const edit of [
    b=>b.arch.extra=true,b=>b.arch.roof.type='invalid',b=>b.arch.roof.rise='1',
    b=>b.arch.foundation.depth=-1,b=>b.arch.levels=[],b=>b.arch.levels[0]=empty(),
    b=>b.arch.levels[3]=empty(),b=>b.arch.levels['01']=empty(),b=>b.arch.levels[1]=null,
    b=>delete b.arch.levels[1].rooms,b=>b.arch.levels[1].rooms=[{...room,width:.2}],
    b=>b.arch.levels[1].rooms=[{...room,name:' '}],b=>b.arch.levels[1].rooms=[{...room,name:'a\0b'}],
    b=>b.arch.levels[1].stairs=[{...stair,id:'!'}],b=>b.arch.levels[1].stairs=[stair,stair],
    b=>b.arch.levels[1].openings=[{...door,foo:1}],b=>b.arch.levels[1].openings=[{...door,id:'x'.repeat(49)}],
    b=>b.arch.levels[1]={...empty(),rooms:[room],openings:[{...door,id:room.id}]}
  ]) {
    const b=example();edit(b);
    assert.throws(()=>validate(b),RangeError,String(edit));
  }
});
