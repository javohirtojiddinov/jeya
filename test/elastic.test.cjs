'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/space.js');
const {elastic,solve}=JeyaSpace;
const H=3;
const column=()=>({
  E:30e6,nu:.2,
  nodes:[{id:'A',x:0,y:0,z:0,fixed:true},{id:'B',x:0,y:0,z:H}],
  elements:[{id:'AB',a:'A',b:'B',width:.4,depth:.5}],
  cases:[{id:'G'},{id:'Q'}],masses:{B:2}
});
const pad=()=>({depth:1.6,k:[11000,14000,23000,44000,55000,77000],preload:35});
function vector(actual,expected,tol=1e-9){
  assert.equal(actual.length,expected.length);
  expected.forEach((x,i)=>assert.ok(Math.abs(actual[i]-x)<=tol*Math.max(1,Math.abs(x)),
    'component '+i+' got '+actual[i]+', expected '+x));
}
const add=(a,b)=>a.map((x,i)=>x+b[i]);

test('Column transfers force and moment to pad, then translates and rotates as a rigid body plus fixed-base flexure',()=>{
  const spec=column(),supports={A:pad()};
  const [X,Y,Z,Mx,My,Mz]=[11,-13,-170,2,3,4];
  for(const c of spec.cases)c.nodal={B:[X,Y,Z,Mx,My,Mz]};
  const before=structuredClone({spec,supports});
  const fixed=solve(spec),{cases,freeDofs,modes}=elastic(spec,supports);
  assert.deepEqual({spec,supports},before);
  assert.equal(freeDofs,12);
  assert.ok(fixed.modes.length>0);
  assert.deepEqual(modes,[]);
  const {depth:D,k,preload}=supports.A;
  const rx=(Mx-(H+D)*Y)/k[3],ry=(My+(H+D)*X)/k[4],rz=Mz/k[5];
  for(const [id,c] of Object.entries(cases)){
    const z=(Z-(id==='G'?preload:0))/k[2];
    const rigid=h=>[X/k[0]+h*ry,Y/k[1]-h*rx,z,rx,ry,rz];
    vector(c.displacements.A,rigid(D));
    vector(c.displacements.B,add(rigid(D+H),fixed.cases[id].displacements.B));
    vector(c.reactions.A,[-X,-Y,-Z,H*Y-Mx,-H*X-My,-Mz]);
    vector(c.forces.AB,fixed.cases[id].forces.AB);
    assert.ok(c.residual<1e-10);
  }
});

test('Zero depth gives independent springs, signed preload only acts in G and stays outside grade reactions',()=>{
  const spec=column(),p={...pad(),depth:0,preload:-15};
  const direct=[2,3,-4,5,6,-7];
  spec.cases.push({id:'GQ',nodal:{A:direct}});
  const {G,Q,GQ}=elastic(spec,{A:p}).cases;
  vector(G.displacements.A,[0,0,15/p.k[2],0,0,0]);
  vector(G.displacements.B,G.displacements.A);
  vector(G.reactions.A,[0,0,0,0,0,0]);
  vector(Q.displacements.A,[0,0,0,0,0,0]);
  vector(GQ.displacements.A,direct.map((v,i)=>v/p.k[i]));
  vector(GQ.reactions.A,direct.map(x=>-x));
  vector(GQ.forces.AB,Array(12).fill(0));
});

function beam(){
  const spec=column();
  spec.nodes[1]={id:'B',x:4,y:3,z:0,fixed:true};
  spec.cases[0].distributed={AB:[2,-3,-15]};
  spec.cases[0].nodal={A:[11,-17,-25,9,10,8]};
  return spec;
}
test('Two unequal supports, diagonal beam and mixed loads satisfy six global and six local balances',()=>{
  const supports={A:pad(),B:{depth:.8,k:[21000,25000,12500,75000,38000,54000],preload:12}};
  const spec=beam(),g=elastic(spec,supports).cases.G;
  // Distributed load resultant acts at (2,1.5,0), the nodal load at the origin.
  const {A,B}=g.reactions;
  const total=add(add(A,B),[21,-32,-100,9-1.5*75,10+2*75,8-2*15-1.5*10]);
  vector(total,[0,0,0,-3*B[2],4*B[2],3*B[0]-4*B[1]]);
  for(const [id,{depth:D,k,preload}] of Object.entries(supports)){
    const [x,y,z,rx,ry,rz]=g.displacements[id];
    const [X,Y,Z,Mx,My,Mz]=g.reactions[id];
    vector([X,Y,Z+preload,Mx-D*Y,My+D*X,Mz],
      [x-D*ry,y+D*rx,z,rx,ry,rz].map((v,i)=>-v*k[i]));
  }
  assert.ok(g.residual<1e-10);
  // Unequal self-weight alone induces genuine redistribution between pads.
  spec.cases=[{id:'G'}];
  const r=elastic(spec,supports).cases.G.reactions;
  assert.ok(Math.abs(r.A[2])>1e-3);
  vector(r.A.slice(0,3),r.B.slice(0,3).map(x=>-x));
});

test('Increasing stiffness converges to restrained displacements, member forces and reactions',()=>{
  const spec=beam(),fixed=solve(spec).cases.G,p={...pad(),k:Array(6).fill(1e16)};
  const g=elastic(spec,{A:p,B:p}).cases.G;
  for(const field of ['displacements','forces','reactions'])for(const id of Object.keys(fixed[field]))
    vector(g[field][id],fixed[field][id],1e-7);
});

test('All fixed points require valid spring data, with no other keys or implicit return to fixed supports',()=>{
  const spec=column(),A=pad();
  for(const s of [undefined,null,{},[],new Map([['A',A]]),Object.create({A}),{B:A},{A,B:A},{A:null},
    ...[{depth:-1},{depth:Infinity},{depth:'0'},{preload:NaN},{preload:undefined},{preload:'4'},
      {k:null},{k:Array(5).fill(1)},{k:Array(7).fill(1)},{k:new Array(6)},
      ...[0,-1,Infinity,NaN,'2'].map(x=>({k:[1,1,1,1,1,x]}))].map(change=>({A:{...A,...change}}))]){
    assert.throws(()=>elastic(spec,s),RangeError);
  }
  assert.throws(()=>elastic(beam(),{A}),RangeError);
  assert.doesNotThrow(()=>elastic(spec,Object.assign(Object.create(null),{A})));
});
