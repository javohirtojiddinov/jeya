'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['engine','architecture','archcheck','design','store','rules','revision','frame']){
  require('../src/'+name+'.js');
}

function example(){
  const b=JeyaDesign.demo().cad[1][0];
  b.arch.engineering={frame:JeyaFrame.defaults(b),routes:[]};
  return b;
}
function block(){
  const b={width:8,depth:7,levelHeight:3.18,floors:1,arch:JeyaArch.defaults()};
  b.arch.engineering={frame:{...JeyaFrame.defaults(b),xs:[1,7],ys:[1,6],cw:.4,cd:.5,bw:.3,bh:.55},routes:[]};
  return b;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);
const lengthOf=p=>p.slice(1).reduce((sum,q,i)=>sum+Math.hypot(...q.map((v,k)=>v-p[i][k])),0);

test('Absent and disabled frames give empty schedules without mutating the architecture',()=>{
  const b=block();
  const noFrame={members:[],bars:[],issues:[],totals:{columns:0,beams:0,concrete:0,steel:0,barLength:0}};
  b.arch.engineering.frame=null;
  assert.deepEqual(JeyaFrame.build(b),noFrame);
  delete b.arch.engineering;
  assert.deepEqual(JeyaFrame.build(b),noFrame);
  assert.deepEqual(JeyaFrame.build({}),noFrame);
});

test('Column height excludes the floor slab and beams stop at the faces of both columns',()=>{
  const b=block(), before=structuredClone(b);
  const {members,totals}=JeyaFrame.build(b);
  assert.deepEqual(b,before);
  assert.equal(totals.columns,4);assert.equal(totals.beams,4);
  near(totals.concrete,4*.4*.5*3+2*.3*.55*(5.6+4.5));
  for(const m of members){
    near(m.volume,JeyaArch.signed(m.points)*m.height);
    near(m.length,lengthOf([m.start,m.end]));
    near(m.z+m.height,b.levelHeight);
    if(m.kind==='column'){
      near(m.z,.18);near(m.length,3);
    }else{
      const axis=m.axis==='X'?0:1;
      const [a,c]=m.supports.map(id=>members.find(o=>o.id===id));
      near(m.start[axis],a.points[2][axis]);
      near(m.end[axis],c.points[0][axis]);
      near(m.length,axis===0?5.6:4.5);
      near(m.height,.55);
    }
  }
});

test('Bars respect surface cover in all three orientations, tie spacing and schedule mass',()=>{
  const b=block(), f=b.arch.engineering.frame;
  Object.assign(f,{columnDia:20,beamDia:18,tieDia:10,cover:40,spacing:175});
  const {members,bars,totals}=JeyaFrame.build(b);
  assert.equal(bars.length,2*members.length);
  let kg=0,metres=0;
  for(const group of bars){
    const m=members.find(o=>o.id===group.memberId),dir='XYZ'.indexOf(m.axis);
    const min=[...m.points[0],m.z],max=[...m.points[2],m.z+m.height];
    assert.equal(group.paths.length,group.count);
    const inset=group.role==='main' ? .04+.01+group.dia/2000 : .045;
    if(group.role==='main'){
      assert.equal(group.count,4);assert.equal(group.dia,dir===2?20:18);
      near(group.each,m.length-.08);
    }else{
      near(group.each,2*(m.width+m.depth-.18));
      assert.equal(group.count,Math.ceil((m.length-.09)/.175)+1);
    }
    for(const [i,path] of group.paths.entries()){
      near(group.each,lengthOf(path));
      if(group.role==='tie'){
        assert.deepEqual(path[0],path.at(-1));
        if(i)assert.ok(path[0][dir]-group.paths[i-1][0][dir]<=.175+1e-9);
      }
      for(const p of path){
        for(let j=0;j<3;j++){
          const d=Math.min(p[j]-min[j],max[j]-p[j]);
          if(j!==dir)near(d,inset);
          else if(group.role==='main')near(d,.04);
          else if(i===0||i===group.count-1)near(d,.045);
        }
      }
    }
    near(group.length,group.each*group.count);
    near(group.kg,group.length*7850*Math.PI*group.dia**2/4000000);
    metres+=group.length;kg+=group.kg;
  }
  near(metres,totals.barLength);near(kg,totals.steel);
});

test('Chinor L contour omits unsupported nodes while preserving floor IDs, geometry and quantities',()=>{
  const b=example(), result=JeyaFrame.build(b);
  assert.equal(result.totals.columns,22);assert.equal(result.totals.beams,30);
  near(result.totals.concrete,21.2709);near(result.totals.barLength,1912.784);
  assert.deepEqual(result.issues.map(o=>o.id),['F1-U4-1','F2-U4-1']);
  const all=[...result.members,...result.bars];
  assert.equal(new Set(all.map(o=>o.id)).size,all.length);
  for(const m of result.members){
    assert.ok(JeyaArch.contains(JeyaArch.outline(b),m.points));
    if(m.floor===2){
      const lower=result.members.find(o=>o.id===m.id.replace('F2-','F1-'));
      near(m.z-lower.z,3.3);
      assert.deepEqual(m.points,lower.points);
    }
  }
  const light=JeyaFrame.build(b,{paths:false});
  assert.deepEqual(light,{...result,bars:result.bars.map(o=>({...o,paths:[]}))});
  assert.deepEqual(JeyaFrame.build({...b,x:100,y:89,angle:-52}),result);
});

test('A beam crossing a re-entrant edge is not placed even with both supports in the footprint',()=>{
  const b=block();
  b.arch.outline=structuredClone(JeyaDesign.profiles.U);
  const r=JeyaFrame.build(b);
  assert.equal(r.totals.columns,4);
  assert.equal(r.totals.beams,3);
  assert.equal(r.issues.length,1);
  assert.match(r.issues[0].message,/rigel/);
  assert.ok(r.members.every(m=>JeyaArch.contains(JeyaArch.outline(b),m.points)));
});

test('A compact high-rise starts with a grid within the model budget',()=>{
  const b=block();
  b.floors=100;
  b.arch.engineering.frame=JeyaFrame.defaults(b);
  const result=JeyaFrame.build(b,{paths:false});
  assert.equal(result.totals.columns,400);
  assert.equal(result.totals.beams,400);
  assert.equal(result.members.at(-1).floor,100);
});

test('Reject malformed, overlapping, non-fitting and oversized frame inputs',()=>{
  for(const patch of [{xs:[1,1]},{ys:[4,1]},{xs:[-1,2]},{ys:[1,9]},{xs:[1,,3]},
    {ys:[1]},{xs:Array(13).fill(1)},{extra:true},{cw:'0.4'},{bw:.7},{bh:3.1},{cover:0},
    {beamDia:0},{cover:120,beamDia:40},{tieDia:20,spacing:15},{columnDia:Infinity},
    {load:-1},{load:NaN},{xs:[2,2.44]},{ys:[0,7]}]){
    const b=block();Object.assign(b.arch.engineering.frame,patch);
    assert.throws(()=>JeyaFrame.build(b),RangeError,JSON.stringify(patch));
  }
  const b=block(),f=b.arch.engineering.frame;
  b.floors=100;
  f.xs=[1,2,3,4,5];
  assert.throws(()=>JeyaFrame.build(b),/1800/);
  f.xs=[1,7];f.spacing=40;
  assert.throws(()=>JeyaFrame.build(b,{paths:false}),/40 000/);
});
