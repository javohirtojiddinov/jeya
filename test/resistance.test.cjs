'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/resistance.js');

const select=JeyaResistance.select;
const near=(actual,expected,tol=1e-8)=>{
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tol,actual+' vs '+expected);
};
const d=(N=0,My=0,Mz=0,caseId='G',x=0)=>({N,My,Mz,caseId,x});
const section=(...demands)=>({width:350,depth:500,cover:30,tieDia:8,
  fcd:17,fyd:435,minRatio:.002,gap:25,currentDia:20,demands});
const As=Math.PI*400;
const compression=((350*500-As)*17+As*350)/1000;
const tension=As*435/1000;

test('N–My curve matches direct force equilibrium at half-depth, with yielded layers',()=>{
  // c=250 mm, 200 mm stress block, one layer displaces concrete.
  const N=17*(350*200-As/2)/1000;
  const M=(17*(350*200*150-As/2*202)+435*As*202)/1e6;
  const t=select(section(d(N,-.9*M)));
  near(t.currentCritical.MyRd,M);
  near(t.currentRatio,.9);
  assert.ok(t.currentOK);
  assert.ok(!select(section(d(N,1.001*M))).currentOK);
});

test('A block through a row centre subtracts two semicircles and their first moments',()=>{
  // c=60 mm, block=48 mm, near steel +140 MPa, far steel -435 MPa.
  const N=(17*(350*48-As/4)+As/2*(140-435))/1000;
  const M=(17*(350*48*226-As/4*202-4*10**3/3)+As/2*(140+435)*202)/1e6;
  const t=select(section(d(N,M*.5)));
  near(t.currentCritical.MyRd,M);
  near(t.currentRatio,.5);
});

test('N–M tail interpolates from the far-face neutral axis to uniform compression',()=>{
  // c=500 mm, near steel +435 MPa, far steel +67.2 MPa.
  const N=(17*(350*400-As/2)+As/2*(435+67.2))/1000;
  const M=(17*(350*400*50-As/2*202)+As/2*(435-67.2)*202)/1e6;
  const t=select(section(d((compression+N)/2,1)));
  near(t.currentCritical.MyRd,M/2);
  assert.ok(t.currentOK);
});

test('Concentric force bounds and loss of flexural reserve at either axial limit',()=>{
  for(const N of [compression,-tension]){
    const t=select(section(d(N)));
    near(t.currentRatio,1);
    assert.ok(t.currentOK);
    const tooMuch=select(section(d(N*1.01)));
    near(tooMuch.currentRatio,1.01);
    assert.equal(tooMuch.currentOK,false);
    assert.equal(tooMuch.currentCritical.bending,null);
    const eccentric=select(section(d(N,.001)));
    assert.equal(eccentric.currentOK,false);
    assert.equal(eccentric.currentRatio,null);
    assert.ok(eccentric.currentReason);
  }
});

test('Biaxial ratios use concurrent actions, both signs and the correct local bending depth',()=>{
  const {MyRd,MzRd}=select(section(d())).currentCritical;
  assert.ok(MyRd>MzRd);
  const a=d(0,.7*MyRd,0,'A',1),b=d(0,0,-.8*MzRd,'B',2);
  const separate=select(section(a,b));
  near(separate.currentRatio,.8);
  assert.equal(separate.currentCritical.caseId,'B');
  assert.equal(separate.currentCritical.x,2);
  const combined=select(section(d(0,-.7*MyRd,.8*MzRd)));
  near(combined.currentRatio,1.5);
  assert.equal(combined.currentOK,false);
  const rotated=select({...section(d(0,.8*MzRd,-.7*MyRd)),width:500,depth:350});
  near(rotated.currentRatio,combined.currentRatio);
  assert.equal(rotated.dia,combined.dia);
});

test('Smallest eligible four-bar cage, minimum gross ratio, millimetre spacing, no frame mutation',()=>{
  const p={...section(d(0,52)),width:250,depth:420,cover:35,currentDia:14};
  const copy=structuredClone(p),t=select(p);
  assert.deepEqual(p,copy);
  assert.equal(t.dia,16);
  near(t.area,Math.PI*16**2);
  assert.equal(t.currentOK,false);
  assert.ok(t.currentRatio>1&&t.ratio<1);
  assert.deepEqual(t.passing,[16,18,20,22,25,28,32]);
  const min=select({...p,minRatio:.013});
  assert.equal(min.dia,22);
  assert.equal(min.currentRatio,null);
  assert.ok(min.currentReason);
  // 250 - 2*(35+8) - 2*16 = 132 mm.
  assert.deepEqual(select({...p,gap:132}).passing,[16]);
  assert.equal(select({...p,gap:133}).dia,null);
});

test('Overload, insufficient area or an unsuitable cage never returns a substitute diameter',()=>{
  for(const p of [section(d(-4000)),section(d(9000)),section(d(0,10000)),
      {...section(d()),minRatio:.05},{...section(d()),width:100,depth:100}]){
    const t=select(p);
    assert.equal(t.dia,null);
    assert.equal(t.ratio,null);
    assert.equal(t.area,null);
    assert.equal(t.critical,null);
    assert.deepEqual(t.passing,[]);
    assert.ok(t.reason&&t.currentReason);
  }
});

test('Sections reject missing, invalid or unbounded design inputs and demands',()=>{
  for(const invalid of [{demands:[]},{demands:[d(NaN)]},{demands:[d(1,Infinity)]},
    {demands:[d(0,0,0,'')]},{demands:[d(0,0,0,'G',-1)]},{demands:[{}]},
    {cover:0},{tieDia:-1},{width:0},{depth:Infinity},{fcd:36},{fyd:0},
    {minRatio:.5},{gap:-1},{currentDia:NaN}]){
    assert.throws(()=>select({...section(d()),...invalid}),RangeError);
  }
});

test('Exact biaxial beam peak can fail between regular stations and the My extremum',()=>{
  const N=50,{MyRd,MzRd}=select(section(d(N))).currentCritical;
  for(const sign of [-1,1]){
    // My/MyRd = 0.867 - 0.05(x-4)² and Mz/MzRd = 0.13 ± 0.03(x-4).
    const samples=Array.from({length:9},(_,x)=>d(N,(.867-.05*(x-4)**2)*MyRd,
      (.13+sign*.03*(x-4))*MzRd,'GQ',x));
    const coarse=select(section(...samples));
    assert.ok(coarse.currentOK);
    near(coarse.currentRatio,.997);
    Object.assign(samples[0],{span:8,q:.1*MyRd,Vz:.4*MyRd,Vy:-sign*.03*MzRd});
    const exact=select(section(...samples));
    assert.equal(exact.currentOK,false);
    assert.ok(!exact.passing.includes(20));
    near(exact.currentCritical.x,4+sign*.3);
    near(exact.currentCritical.My,.8625*MyRd);
    near(exact.currentCritical.Mz,.139*MzRd);
    near(exact.currentRatio,1.0015);
  }
});

test('A beam with q=0 checks both ends and an axial-limit span cannot conceal bending',()=>{
  const linear=select(section({...d(),span:4,q:0,Vz:0,Vy:8}));
  near(linear.currentCritical.x,4);
  near(linear.currentCritical.Mz,-32);
  const full=select(section({...d(compression),span:4,q:10,Vz:20,Vy:0}));
  assert.equal(full.currentOK,false);
  near(full.currentCritical.x,2);
  near(full.currentCritical.My,20);
  for(const bad of [{q:-1},{span:0},{Vy:NaN},{Vz:undefined},{q:undefined},{x:1}])
    assert.throws(()=>select(section({...d(),span:4,q:0,Vz:0,Vy:0,...bad})),RangeError);
});
