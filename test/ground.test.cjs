'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','engine','design','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','ground'])require('../src/'+name+'.js');
const G=JeyaGround,zero=()=>Array(6).fill(0);
function single(g,q=zero()){
  return {frame:{cw:.4,cd:.5},params:{density:25},input:{nodes:[{id:'a',fixed:true,x:0,y:0,z:0}]},
    raw:{cases:{G:{reactions:{a:g}},Q:{reactions:{a:q}}}}};
}
const close=(v,ref,tol=1e-8)=>assert.ok(Number.isFinite(v)&&Math.abs(v-ref)<=tol*Math.max(1,Math.abs(ref)),v+' vs '+ref);
const soil=(thickness,modulus=20)=>({name:'Qum',thickness,gamma:18,gammaSat:20,modulus,bearing:200});
const setup=()=>({...G.defaults(),depth:1,water:99,layers:[soil(11)]});

test('Dead and live service loads plus stem, backfill, base and in-situ stress have consistent units',()=>{
  const r=single([0,0,200,0,0,0],[0,0,40,0,0,0]),c={...setup(),liveFactor:.5};
  const copy=structuredClone([r,c]),o=G.run(r,c),p=o.pads[0];
  // Area 4, stem 0.2, soil cover 0.5. Selfweight 52.5 kN, backfill 34.2 kN.
  close(o.concreteVolume,2.1);close(o.addWeight,86.7);close(o.overburden,18);
  close(p.N,306.7);close(p.qavg,76.675);close(p.qnet,58.675);close(p.ratio,76.675/200);
  close(p.settlement,58.675*(2-4/12)/20);
  assert.deepEqual(p.corners,[p.qavg,p.qavg,p.qavg,p.qavg]);
  assert.equal(p.status,'within');assert.deepEqual([r,c],copy);
  o.config.layers[0].bearing=99;assert.deepEqual([r,c],copy);
});

test('Horizontal forces are transferred to base elevation before resolving signed biaxial eccentricity',()=>{
  const c={...setup(),length:3,liveFactor:.5};
  const r=single([12,4,300,10,-4,0],[2,2,40,4,-2,3]),p=G.run(r,c).pads[0];
  // Rx=13, Ry=5, Rz=320, corrected Mx=12−5, My=−5+13. N=320+77.5+52.2.
  close(p.N,449.7);close(p.Mx,7);close(p.My,8);close(p.ex,-8/449.7);close(p.ey,7/449.7);
  const avg=449.7/6;
  const ref=[avg+4-7/3,avg-4-7/3,avg-4+7/3,avg+4+7/3];
  p.corners.forEach((v,i)=>close(v,ref[i]));close(p.qmin,ref[1]);close(p.qmax,ref[3]);
  close(p.settlement,(avg-18)*6*Math.log(36/26)/20);
});

test('Water table cuts the first layer and the contact exactly on a layer interface uses the next one',()=>{
  const c={...setup(),water:.25,layers:[soil(1,8),soil(3,12),soil(7,25)]};
  c.layers[1].bearing=190;
  const r=G.run(single([0,0,240,0,0,0]),c),p=r.pads[0];
  close(r.pore,.75*9.81);close(r.overburden,.25*18+.75*(20-9.81));
  close(r.backfill,3.8*(.25*18+.25*20));close(r.uplift,.75*9.81*4);
  close(p.N,240+52.5+3.8*9.5-3*9.81);close(p.qnet,p.N/4-r.overburden);
  assert.equal(r.layerIndex,1);assert.equal(p.bearing,190);
  close(p.contributions[0],0);close(p.contributions[1],p.qnet*(2-4/5)/12);
  close(p.contributions[2],p.qnet*(4/5-4/12)/25);
  close(p.settlement,p.contributions[1]+p.contributions[2]);assert.ok(r.warnings.some(s=>s.includes('suv')));
});

test('Layered compression integral is stable for near-square and transposed rectangles',()=>{
  const r=single([0,0,330,0,0,0]);
  const calc=(width,length)=>G.run(r,{...setup(),width,length}).maxSettlement;
  close(calc(2,2+1e-12),calc(2,2),1e-10);close(calc(3,2),calc(2,3),1e-10);
  const c={...setup(),layers:[soil(.25),soil(1.5),soil(2),soil(7.25)]};
  close(G.run(r,c).maxSettlement,calc(2,2));
});

test('Uplift, zero pressure edge and biaxial loss of contact never yield usable bearing or settlement values',()=>{
  for(const g of [[0,0,-210,0,0,0],[0,0,-1,0,0,0],[0,0,213.3,100,0,0],[0,0,213.3,60,60,0]]){
    const result=G.run(single(g),setup()),p=result.pads[0];
    assert.equal(p.contact,false);assert.equal(p.status,'review');assert.ok(p.issues.length);
    for(const k of ['qmin','qmax','qavg','qnet','settlement','ratio'])assert.equal(p[k],null);
    assert.equal(result.maxPressure,null);assert.equal(result.maxSettlement,null);
  }
});

test('Shallow profiles and net unloading withhold settlement instead of suggesting zero',()=>{
  const r=single([0,0,20,0,0,0]);
  const shallow=G.run(r,{...setup(),layers:[soil(2)]});
  assert.ok(shallow.maxPressure>0);assert.equal(shallow.maxSettlement,null);
  assert.match(shallow.warnings.join(' '),/10%/);
  r.params.density=2;
  const u=G.run(r,setup()).pads[0];
  assert.ok(u.qnet<0);assert.equal(u.settlement,null);assert.equal(u.status,'review');
});

test('Overlapping supports suppress results only for affected pads and no partial maximum is reported',()=>{
  const r=single([0,0,300,0,0,0]);
  for(const [id,x] of [['b',1.5],['c',5]]){
    r.input.nodes.push({fixed:true,x,y:0,z:0,id});
    for(const k of ['G','Q'])r.raw.cases[k].reactions[id]=r.raw.cases[k].reactions.a;
  }
  const o=G.run(r,setup());
  assert.deepEqual(o.overlaps,[['a','b']]);assert.equal(o.maxPressure,null);
  assert.equal(o.maxSettlement,null);
  assert.deepEqual(o.pads.map(p=>p.overlap),[true,true,false]);
  assert.equal(o.pads[0].qmax,null);assert.equal(o.pads[1].contact,false);
  assert.ok(o.pads[2].qmax>0);
  r.input.nodes[1].x=2.01;assert.equal(G.run(r,setup()).overlaps.length,0);
});

test('False JSON, out-of-bounds and incomplete support inputs fail validation',()=>{
  for(const f of [c=>c.width=null,c=>c.depth=.2,c=>c.thickness=0,c=>c.length=Infinity,c=>c.limit=0,
    c=>c.liveFactor=1.1,c=>c.layers=[],c=>c.water=-1,c=>c.water=NaN,c=>c.bearing=99,c=>c.layers[0].bearing='50',
    c=>c.layers[0].thickness=.5,c=>c.layers[0].name='  ',c=>c.layers[0].modulus=-2,
    c=>c.layers[0].gammaSat=10,c=>c.layers=Array(13).fill(soil(30))]){
    const v=setup();f(v);assert.throws(()=>G.validate(v));
  }
  for(const f of [r=>r.input.nodes[0].z=2,r=>r.input.nodes=[],r=>r.frame.cw=3,
    r=>r.raw.cases.Q.reactions.a[1]=NaN,r=>r.raw.cases.G.reactions.a=[]]){
    const bad=single(zero());f(bad);assert.throws(()=>G.run(bad,setup()));
  }
});

test('Chinor service checks are independent of IV strength combinations and highlight P-5',()=>{
  const a=JeyaAnalysis.run(JeyaEngineering.demo().cad[1][0]);
  const x=G.run(a);
  assert.equal(x.pads.length,11);assert.equal(x.overlaps.length,0);
  close(x.overburden,27.6);close(x.maxPressure,163.88036098);close(x.maxSettlement,10.80957093);
  assert.deepEqual(x.pads.filter(p=>p.status==='review').map(p=>p.label),['P-5']);
  a.combos=[];assert.deepEqual(G.run(a),x);
  const strict=G.run(a,{...G.defaults(),limit:1});
  assert.ok(strict.pads.every(p=>p.status==='review'&&p.issues.some(s=>s.includes('cho‘kish'))));
});
