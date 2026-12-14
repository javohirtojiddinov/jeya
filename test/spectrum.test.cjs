'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','spectrum'])require('../src/'+key+'.js');
const spectrum=JeyaSpectrum;
const E=30e6,w=.3,d=.5,H=3.4,g=9.80665,Iz=d*w**3/12,Iy=w*d**3/12;
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol*Math.max(1,Math.abs(b)),a+' vs '+b);
function tower(masses){
  const nodes=[0,...masses].map((_,i)=>({id:'n'+i,x:0,y:0,z:H*i,fixed:i===0}));
  const elements=masses.map((_,i)=>({id:'c'+i,a:'n'+i,b:'n'+(i+1),width:w,depth:d}));
  const input={E,nu:.2,nodes,elements,masses:Object.fromEntries(masses.map((m,k)=>['n'+(k+1),m]))};
  return {input,members:elements.map((e,i)=>({...e,length:H,kind:'column',floor:i+1})),
    levels:masses.map((_,i)=>({floor:i+1,z:H*(i+1)}))};
}
const flat={...spectrum.defaults(),points:[[0,.21],[8,.21]]};

test('Interpolated Sa and cantilever periods, shears, base moments, displacements and drift match closed form',()=>{
  const m=13,r=tower([m]),curve={...flat,points:[[0,.08],[.02,.12],[1.02,.42]]};
  const original=structuredClone(r),s=spectrum.run(r,curve);
  assert.deepEqual(r,original);
  assert.equal(s.covered,true);assert.equal(s.modes.length,2);
  for(const [index,axis,I] of [[0,'X',Iz],[1,'Y',Iy]]){
    const compliance=H**3/(3*E*I),period=2*Math.PI*Math.sqrt(m*compliance);
    const sa=.12+.3*(period-.02),V=m*g*sa;
    near(s.modes[index].period,period);near(s.modes[index].sa,sa);
    near(s['mass'+axis],1);near(s['base'+axis],V);
    near(s.reactions[axis].n0[index],V);
    near(s.reactions[axis].n0[4-index],V*H);
    near(s.reactions[axis].n0[1-index],0);
    near(s.displacements[axis].n1[index],V*compliance);
    near(s.levels[0]['u'+axis.toLowerCase()],V*compliance*1000);
    near(s.levels[0]['drift'+axis],V*compliance/H);
    near(s.levels[0]['v'+axis.toLowerCase()],V);
  }
});

// Independent two-mass solution. Cantilever compliance at the two elevations
// is H³/(6 EI) [[2,5],[5,16]]. Diagonalize the mass-scaled 2×2 matrix directly.
function expectedX(m1,m2,config){
  const a=2*m1,b=5*Math.sqrt(m1*m2),c=16*m2,scale=H**3/(6*E*Iz);
  const modes=[1,-1].map(sign=>{
    const eig=(a+c+sign*Math.hypot(c-a,2*b))/2,l=eig*scale;
    const den=Math.hypot(b,eig-a),p=b*Math.sqrt(m1)/den,q=(eig-a)*Math.sqrt(m2)/den;
    const factor=(p+q)*config.points[0][1]*g;
    const f1=p*factor,f2=q*factor;
    return {u1:f1*l/m1,u2:f2*l/m2,f1,f2,V:f1+f2,M:H*(f1+2*f2),omega:1/Math.sqrt(l)};
  });
  const z=config.damping,r=modes[0].omega/modes[1].omega;
  const rho=config.method==='CQC'?8*z*z*(1+r)*r**1.5/((1-r*r)**2+4*z*z*r*(1+r)**2):0;
  return fn=>{
    const [x,y]=modes.map(fn);
    return Math.sqrt(x*x+y*y+2*rho*x*y);
  };
}
test('Two-mass tower combines signed floor forces, cut shears and interstorey differences in each mode before peaks',()=>{
  const r=tower([25,11]);
  for(const method of ['SRSS','CQC']){
    const config={...flat,method,damping:.23};
    const s=spectrum.run(r,config),calc=expectedX(25,11,config),[lower,upper]=s.levels;
    near(lower.fx,calc(m=>m.f1));near(upper.fx,calc(m=>m.f2));
    near(lower.vx,calc(m=>m.V));near(upper.vx,calc(m=>m.f2));
    near(s.baseX,calc(m=>m.V));near(s.reactions.X.n0[4],calc(m=>m.M));
    near(lower.ux,1000*calc(m=>m.u1));near(upper.ux,1000*calc(m=>m.u2));
    near(upper.driftX,calc(m=>m.u2-m.u1)/H);
    assert.ok(Math.abs(lower.fx+upper.fx-lower.vx)>.1);
    assert.ok(Math.abs(upper.driftX-(upper.ux-lower.ux)/1000/H)>1e-7);
  }
});

test('A repeated mode group needs both modes; orthogonal inputs remain separate',()=>{
  const r=tower([12]);r.input.elements[0].width=d;
  const one=spectrum.run(r,{...flat,count:1});
  assert.equal(one.covered,false);assert.ok(one.warnings.some(t=>t.includes('teng davrli')));
  const both=spectrum.run(r,flat);
  near(both.baseX,12*g*.21);near(both.baseY,12*g*.21);
  assert.equal(both.covered,true);
  const srss=spectrum.run(r,{...flat,method:'SRSS'});
  assert.ok(srss.warnings.some(t=>t.includes('SRSS')));
});

test('Invalid or out-of-range pseudo-acceleration curves, stale output fields and bad masses fail closed',()=>{
  const r=tower([12]);
  for(const patch of [{points:[]},{points:[[0,1],[1,0],[1,.5]]},{points:[[0,0],[1,0]]},
    {points:[[0,.1],[.3,-1]]},{points:[[0,.2],[.4,NaN]]},{points:[[0,'1'],[1,1]]},
    {points:[[0,.1],[1,.3,1]]},{points:new Array(3)},{damping:0},{damping:1},{count:0},
    {method:'abs'},{target:1.2},{count:2.5},{count:49},{count:'6'},{baseX:1},{massX:.8}])
    assert.throws(()=>spectrum.validate({...flat,...patch}),RangeError);
  assert.throws(()=>spectrum.run(r,{...flat,points:[[1,1],[2,1]]}),/diapazoni/);
  assert.throws(()=>spectrum.run(r,{...flat,points:[[0,1],[.01,1]]}),/diapazoni/);
  r.input.masses.n1=0;
  assert.throws(()=>spectrum.run(r,flat),/massa/);
});

test('Chinor catches insufficient effective mass, scales all linear peaks and never mutates the six-mode static report',()=>{
  const r=JeyaAnalysis.run(JeyaEngineering.demo().cad[1][0]),original=JSON.stringify(r);
  const s=spectrum.run(r),low=spectrum.run(r,{...s.config,count:6});
  assert.equal(s.covered,true);assert.equal(low.covered,false);
  assert.ok(low.massX>.9&&low.massY<.9);
  assert.ok(low.warnings.some(t=>t.startsWith('Y ')));
  const k=1.7,double=spectrum.run(r,{...s.config,points:s.config.points.map(([t,sa])=>[t,k*sa])});
  for(const dir of ['X','Y']){
    near(double['base'+dir],k*s['base'+dir]);
    near(s['base'+dir],s.levels[0]['v'+dir.toLowerCase()]);
    near(double['mass'+dir],s['mass'+dir]);
    for(const [id,values] of Object.entries(s.reactions[dir]))
      values.forEach((v,j)=>near(double.reactions[dir][id][j],v*k));
    const axis=dir==='X'?0:1;
    assert.ok(Object.values(s.reactions[dir]).reduce((a,v)=>a+v[axis],0)>s['base'+dir]);
  }
  for(const [i,l] of s.levels.entries())for(const key of ['fx','fy','vx','vy','ux','uy','driftX','driftY'])
    near(double.levels[i][key],k*l[key]);
  assert.equal(original,JSON.stringify(r));assert.equal(r.raw.modes.length,6);
  assert.equal(s.modes.length,12);
  assert.equal(spectrum.run(r,{...s.config,count:48}).modes.length,44);
});
