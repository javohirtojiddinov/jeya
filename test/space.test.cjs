'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/space.js');
const {solve}=JeyaSpace;
const E=30e6,nu=.2,w=.3,d=.5,A=w*d,Iy=w*d**3/12,Iz=d*w**3/12,L=6;
const node=(id,x,y,z,fixed=false)=>({id,x,y,z,fixed});
const bar=(id,a,b,width=w,depth=d)=>({id,a,b,width,depth});
const model=()=>({E,nu,nodes:[node('a',0,0,0,true),node('b',L,0,0)],
  elements:[bar('m','a','b')],cases:[{id:'test'}]});
function near(a,b){
  assert.ok(Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(b)),a+' vs '+b);
}
function vector(v,expected){
  assert.equal(v.length,expected.length);
  expected.forEach((value,i)=>near(v[i],value));
}
// Purdue ME323, Appendix E, uniform cantilever deflections and slopes, cases 3 and 5.
// https://www.purdue.edu/freeform/me323/wp-content/uploads/sites/2/2026/03/practice-exam.pdf#page=11
test('Cantilever under axial and biaxial tip loads and UDL, superposition, local end actions',()=>{
  const spec=model(),[X,Y,Z]=[85,27,-31],q=[4,-5,-7];
  const nodal={b:[X,Y,Z,0,0,0]},distributed={m:q};
  spec.cases=[{id:'P',nodal},{id:'w',distributed},{id:'both',nodal,distributed},{id:'zero'}];
  const before=structuredClone(spec);
  const {cases:{P,w,both,zero},freeDofs}=solve(spec);
  assert.deepEqual(before,spec);
  assert.equal(freeDofs,6);
  vector(P.displacements.b,[X*L/(E*A),Y*L**3/(3*E*Iz),Z*L**3/(3*E*Iy),0,-Z*L**2/(2*E*Iy),Y*L**2/(2*E*Iz)]);
  vector(P.forces.m,[-X,-Y,-Z,0,Z*L,-Y*L,X,Y,Z,0,0,0]);
  vector(w.displacements.b,[q[0]*L**2/(2*E*A),q[1]*L**4/(8*E*Iz),q[2]*L**4/(8*E*Iy),0,
    -q[2]*L**3/(6*E*Iy),q[1]*L**3/(6*E*Iz)]);
  vector(w.reactions.a,[-q[0]*L,-q[1]*L,-q[2]*L,0,q[2]*L**2/2,-q[1]*L**2/2]);
  vector(zero.forces.m,Array(12).fill(0));
  for(const field of ['displacements','reactions','forces'])for(const [id,v] of Object.entries(both[field]))
    vector(v,P[field][id].map((s,i)=>s+w[field][id][i]));
  assert.ok(both.residual<1e-12);
});

test('Both ends restrained, signs of consistent end moments, loads applied directly to a support',()=>{
  const spec=model();
  spec.nodes[1].fixed=true;
  spec.cases=[{id:'q',distributed:{m:[2,3,-9]},nodal:{a:[0,0,-12,4,0,0]}}];
  const {cases:{q},freeDofs}=solve(spec);
  assert.equal(freeDofs,0);
  vector(q.forces.m,[-6,-9,27,0,-27,-9,-6,-9,27,0,27,9]);
  vector(q.reactions.a,[-6,-9,39,-4,-27,-9]);
  vector(q.reactions.b,[-6,-9,27,0,27,9]);
  assert.equal(q.residual,0);
});

test('A continuous fixed-ended beam split into two elements recovers exact midspan and support moments',()=>{
  const spec=model(),q=12;
  spec.nodes[1].fixed=true;
  spec.nodes.push(node('c',L/2,0,0));
  spec.elements=[bar('left','a','c'),bar('right','c','b')];
  spec.cases=[{id:'G',distributed:{left:[0,0,-q],right:[0,0,-q]}}];
  const g=solve(spec).cases.G;
  vector(g.displacements.c,[0,0,-q*L**4/(384*E*Iy),0,0,0]);
  vector(g.reactions.a,[0,0,q*L/2,0,-q*L**2/12,0]);
  near(g.forces.left[10],-q*L**2/24);
  near(g.forces.right[4],q*L**2/24);
});

test('Vertical rectangular column has the expected local axes about both principal directions',()=>{
  const spec=model();
  spec.nodes[1]=node('b',0,0,L);
  spec.cases=[{id:'X',nodal:{b:[20,0,-85,0,0,0]}},{id:'Y',nodal:{b:[0,22,0,0,0,0]}}];
  const {X,Y}=solve(spec).cases;
  vector(X.displacements.b,[20*L**3/(3*E*Iz),0,-85*L/(E*A),0,20*L**2/(2*E*Iz),0]);
  vector(X.reactions.a,[-20,0,85,0,-20*L,0]);
  vector(X.forces.m,[85,-20,0,0,0,-20*L,-85,20,0,0,0,0]);
  vector(Y.displacements.b,[0,22*L**3/(3*E*Iy),0,-22*L**2/(2*E*Iy),0,0]);
  vector(Y.forces.m,[0,0,-22,0,22*L,0,0,0,22,0,0,0]);
  spec.elements[0]=bar('m','b','a');
  const reverse=solve(spec).cases;
  vector(reverse.X.displacements.b,X.displacements.b);
  vector(reverse.Y.displacements.b,Y.displacements.b);
});

test('Saint-Venant torsion of a solid square and tip bending moments',()=>{
  const spec=model(),s=.4,T=18,J=.1405770149551537*s**4,G=E/(2*(1+nu)),I=s**4/12;
  spec.elements[0]=bar('m','a','b',s,s);
  spec.cases=[{id:'M',nodal:{b:[0,0,0,T,11,-10]}}];
  const m=solve(spec).cases.M;
  vector(m.displacements.b,[0,-10*L**2/(2*E*I),-11*L**2/(2*E*I),T*L/(G*J),11*L/(E*I),-10*L/(E*I)]);
  vector(m.forces.m,[0,0,0,-T,-11,10,0,0,0,T,11,-10]);
  near(T*L/(G*m.displacements.b[3]*s**4),.1405770149551537);
});

test('Inclined member in 3D matches axial and transverse projections and global moment balance',()=>{
  const spec=model(),s=.45,P=[-11,19,-15],axis=[2/7,-3/7,6/7];
  spec.elements[0]=bar('m','a','b',s,s);
  spec.nodes[1]=node('b',2,-3,6);
  spec.cases=[{id:'P',nodal:{b:[...P,0,0,0]}}];
  const result=solve(spec).cases.P;
  const axial=P.reduce((sum,f,i)=>sum+f*axis[i],0);
  const expected=P.map((f,i)=>axial*axis[i]*7/(E*s*s)+(f-axial*axis[i])*7**3/(3*E*s**4/12));
  vector(result.displacements.b.slice(0,3),expected);
  vector(result.reactions.a,[11,-19,15,69,36,-5]);
});

test('Portal frame under gravity matches symmetric slope-deflection equations with joint translation and axial shortening',()=>{
  const H=3,q=13,s=.35,EIc=E*s**4/12,EIb=E*Iy;
  const spec={E,nu,nodes:[node('A',0,0,0,true),node('B',L,0,0,true),node('C',0,0,H),node('D',L,0,H)],
    elements:[bar('AC','A','C',s,s),bar('BD','B','D',s,s),bar('CD','C','D')],
    cases:[{id:'G',distributed:{CD:[0,0,-q]}}]};
  const {G}=solve(spec).cases;
  const ratio=(6*EIc/H**2)/(12*EIc/H**3+2*E*A/L);
  const theta=q*L**2/12/(4*EIc/H+2*EIb/L-6*EIc/H**2*ratio);
  const u=theta*ratio,v=-q*L*H/(2*E*s*s);
  vector(G.displacements.C,[u,0,v,0,theta,0]);
  vector(G.displacements.D,[-u,0,v,0,-theta,0]);
  near(G.reactions.A[0],2*E*A/L*u);
  near(G.reactions.B[0],-G.reactions.A[0]);
  near(G.reactions.B[2],q*L/2);
  near(G.forces.CD[4],-q*L**2/12+2*EIb/L*theta);
  assert.ok(G.residual<1e-12);
});

test('Invalid geometry, unsupported component, material, case and load records fail closed',()=>{
  for(const change of [
    s=>s.nodes[0].fixed=false,s=>s.nodes[0].fixed='false',s=>s.nodes.push(node('float',2,3,4)),
    s=>s.nodes.push(node('a',0,0,0)),s=>s.nodes[1].x=0,s=>s.nodes[1].z=Infinity,
    s=>s.elements[0].width=0,s=>s.elements[0].depth='2',s=>s.elements[0].b='unknown',
    s=>s.elements.push({...s.elements[0]}),s=>s.E=0,s=>s.E=NaN,s=>s.nu=.5,s=>s.nu=-1,
    s=>s.cases=[],s=>s.cases.push({id:'test'}),s=>s.cases[0].nodal={b:[1,2,3]},
    s=>s.cases[0].nodal={a:[1,0,0,0,0,NaN]},s=>s.cases[0].distributed={m:[0,0,'3']},
    s=>s.cases[0].distributed={unknown:[1,2,3]},s=>s.cases[0].distributed={m:new Array(3)},
    s=>s.cases[0].nodal={missing:[0,0,0,0,0,1]},s=>s.cases[0].nodal=null,
  ]){
    const spec=model();change(spec);
    assert.throws(()=>solve(spec),RangeError,change.toString());
  }
});

test('180 free nodes and 1080 unknowns solve together and the next free node is rejected',()=>{
  const nodes=[],elements=[],nodal={};
  for(let i=0;i<180;i++){
    const x=i%15,y=Math.floor(i/15),base='B'+i,tip='T'+i;
    nodes.push(node(base,x*4,y*5,0,true),node(tip,x*4,y*5,3));
    elements.push(bar('C'+i,base,tip));
    if(x)elements.push(bar('X'+i,'T'+(i-1),tip));
    if(y)elements.push(bar('Y'+i,'T'+(i-15),tip));
    nodal[tip]=[10,8,-21,0,0,0];
  }
  const spec={nodes,elements,E,nu,cases:[{id:'all',nodal}]};
  const {freeDofs,cases:{all}}=solve(spec);
  assert.equal(freeDofs,1080);
  assert.ok(all.residual<1e-9);
  const reactions=Object.values(all.reactions);
  for(const [k,f] of [-1800,-1440,3780].entries())near(reactions.reduce((s,v)=>s+v[k],0),f);
  nodes[0].fixed=false;
  assert.throws(()=>solve(spec),/180/);
});

test('Two horizontal modal periods of a rectangular cantilever and a repeated square-section pair',()=>{
  const spec=model(),m=13;
  spec.nodes[1]=node('b',0,0,L);
  spec.masses={b:m};
  const {modes,modalWarning}=solve(spec);
  assert.equal(modalWarning,undefined);
  assert.equal(modes.length,2);
  const period=I=>2*Math.PI*Math.sqrt(m*L**3/(3*E*I));
  near(modes[0].period,period(Iz));
  near(modes[1].period,period(Iy));
  vector(modes.map(p=>p.massX),[1,0]);
  vector(modes.map(p=>p.massY),[0,1]);
  spec.elements[0].depth=w;
  const repeated=solve(spec).modes;
  assert.equal(repeated.length,2);
  for(const mode of repeated)near(mode.period,period(w**4/12));
  // Repeated eigenvalues admit any orthonormal basis inside their eigenspace.
  for(const name of ['massX','massY'])near(repeated[0][name]+repeated[1][name],1);
});

test('Two-level cantilever with unequal floor masses matches closed-form 2×2 flexibility in both directions',()=>{
  const h=3.4,m1=25,m2=11;
  const spec={nodes:[node('A',0,0,0,true),node('B',0,0,h),node('C',0,0,2*h)],
    elements:[bar('AB','A','B'),bar('BC','B','C')],masses:{B:m1,C:m2},E,nu,cases:[{id:'G'}]};
  const {modes}=solve(spec);
  assert.equal(modes.length,4);
  // Point compliance Fij = min(zi,zj)^2 (3 max(zi,zj) - min(zi,zj)) / (6 EI).
  const a=2*m1,b=5*Math.sqrt(m1*m2),c=16*m2,expected=[];
  for(const [I,axis] of [[Iz,'massX'],[Iy,'massY']])for(const sign of [-1,1]){
    const lambda=(a+c+sign*Math.hypot(a-c,2*b))/2;
    const mass=(b*Math.sqrt(m1)+(lambda-a)*Math.sqrt(m2))**2/((m1+m2)*(b*b+(lambda-a)**2));
    expected.push({period:2*Math.PI*Math.sqrt(lambda*h**3/(6*E*I)),massX:0,massY:0,[axis]:mass});
  }
  expected.sort((a,b)=>b.period-a.period);
  for(const key of ['period','massX','massY'])vector(modes.map(m=>m[key]),expected.map(m=>m[key]));
});

test('A symmetric portal has a transverse rigid sway mode and complete mass participation',()=>{
  const spec={E,nu,nodes:[node('A',0,0,0,true),node('B',L,0,0,true),node('C',0,0,3),node('D',L,0,3)],
    elements:[bar('AC','A','C'),bar('BD','B','D'),bar('CD','C','D')],
    cases:[{id:'G'}],masses:{C:13,D:13}};
  // In-phase y translations also induce identical x rotations. No beam twist.
  const modes=solve(spec).modes;
  assert.equal(modes.length,4);
  const sway=modes.find(m=>Math.abs(m.massY-1)<1e-9);
  near(sway.period,2*Math.PI*Math.sqrt(13*3**3/(3*E*Iy)));
  for(const key of ['massX','massY'])near(modes.reduce((s,m)=>s+m[key],0),1);
});

test('Invalid modal inputs suppress frequencies with warning while leaving verified static cases intact',()=>{
  const spec=model();
  spec.cases[0].nodal={b:[0,0,-10,0,0,0]};
  for(const masses of [null,{},[],{b:0},{b:-1},{b:Infinity},{b:1,a:1},{x:1}]){
    const result=solve({...spec,masses});
    assert.deepEqual(result.modes,[]);
    assert.match(result.modalWarning,/massa/);
    near(result.cases.test.reactions.a[2],10);
  }
});
