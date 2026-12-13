'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','rules','supervisor','store','revision','frame','mep',
  'engineering','space','resistance','analysis'])require('../src/'+key+'.js');
const p=JeyaAnalysis.defaults(),project=JeyaEngineering.demo(),b=project.cad[1][0],r=JeyaAnalysis.run(b,p);
const item=JeyaRevision.buildings(JeyaEngine.preview(project,1))[0];
const close=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<=tol*Math.max(1,Math.abs(y)),x+' vs '+y);
const sum=(items,fn)=>items.reduce((a,b)=>a+fn(b),0);
const copy=()=>structuredClone(p);

test('Chinor centres, exact area, tributary gravity, nodal masses and storey forces balance',()=>{
  assert.equal(r.members.length,52);assert.equal(r.input.nodes.length,33);
  assert.equal(r.raw.freeDofs,132);assert.equal(r.combos.length,9);
  close(r.area,129.5);close(r.dead,21.2709*25+259*6);close(r.live,259*2);
  close(r.weight,r.dead+.3*r.live);close(r.baseX,179.2938);
  close(sum(Object.values(r.input.masses),v=>v)*9.80665,r.weight);
  close(r.levels[0].fx,r.baseX/3);close(r.levels[1].fy,2*r.baseY/3);
  close(r.levels[0].vx,r.baseX);close(r.levels[1].vy,r.levels[1].fy);
  close(sum(r.members,m=>-r.input.cases[0].distributed[m.id][2]*m.length),r.dead);
  close(sum(r.members,m=>-r.input.cases[1].distributed[m.id][2]*m.length),r.live);
  for(const c of r.combos){
    for(const [i,v] of [-c.X*r.baseX,-c.Y*r.baseY,c.G*r.dead+c.Q*r.live].entries())
      close(sum(Object.values(c.reactions),a=>a[i]),v);
    assert.ok(c.residual<1e-8);
  }
});

test('Independent Chinor regression values, bending peak, column axial sign, signed cut endpoints',()=>{
  close(r.raw.modes[0].period,.4083058824);close(r.levels[1].uy,4.75490297454);
  const v=r.members.find(m=>m.kind==='column').results.GQ;
  assert.ok(v.start.N>v.end.N&&v.end.N>0);
  for(const m of r.members)for(const c of r.combos){
    const f=m.results[c.id];
    const d=JeyaAnalysis.at(m,c.id,m.length);
    for(const [i,key] of ['N','Vy','Vz','T','My','Mz'].entries()){
      close(d[key],-sum(['G','Q','X','Y'],k=>c[k]*r.raw.cases[k].forces[m.id][i+6]));
      assert.ok(m.envelope[key]>=Math.abs(d[key])-1e-8);
    }
    if(m.kind==='beam'&&f.q&&f.start.Vz/f.q>0&&f.start.Vz/f.q<m.length){
      const point=JeyaAnalysis.at(m,c.id,f.start.Vz/f.q);
      close(point.Vz,0);assert.ok(Math.abs(point.My)<=m.envelope.My+1e-8);
    }
  }
  assert.throws(()=>JeyaAnalysis.at(r.members[0],'unknown',0));
  assert.throws(()=>JeyaAnalysis.at(r.members[0],'GQ',-1));
});

test('Changing stiffness or seismic exponent invalidates original drifts and period without mutating inputs',()=>{
  const a=copy();a.E*=2;a.combos=[{id:'reverse',G:0,Q:0,X:-1,Y:0}];
  const q=JeyaAnalysis.run(b,a);
  close(q.levels[1].ux*2,r.levels[1].ux);close(q.raw.modes[0].period*Math.SQRT2,r.raw.modes[0].period);
  close(q.combos[0].ux,q.levels[1].ux);assert.equal(q.canApply,false);
  a.k=2;a.cy=0;
  const s=JeyaAnalysis.model(b,a);
  close(s.levels[1].fx,4*s.levels[0].fx);close(s.baseY,0);
  assert.deepEqual(p,JeyaAnalysis.defaults());assert.equal(r.params.E,30);
});

test('No invented approval for missing direction, axial overload, missing frame or disconnected grid',()=>{
  for(const mod of [a=>a.cx=0,a=>a.combos=a.combos.slice(1),a=>a.combos=a.combos.filter(c=>c.Y>=0),
    a=>{a.dead=100;a.cx=1}]){
    const a=copy();mod(a);const q=JeyaAnalysis.run(b,a);
    assert.equal(q.canApply,false);
    const draft=JeyaEngineering.create(item);
    assert.throws(()=>draft.setAnalysis(a,true));
    assert.deepEqual(draft.value,b);
  }
  const bad=structuredClone(b);
  delete bad.arch.engineering.frame;assert.throws(()=>JeyaAnalysis.model(bad,p));
  const other=structuredClone(b);
  other.arch.outline=JeyaDesign.profiles.U;
  Object.assign(other.arch.engineering.frame,{xs:[1,2,12,13],ys:[1,2]});
  assert.throws(()=>JeyaAnalysis.model(other,p),/uzilgan/);
});

test('Persist only validated inputs and apply a common diameter in a single reversible transaction',()=>{
  const draft=JeyaEngineering.create(item);
  assert.equal(r.canApply,true);
  assert.equal(r.members.filter(m=>!m.design.currentOK).length,25);
  for(const m of r.members)assert.ok(m.design.passing.includes(r.suggestion[m.kind+'Dia']));
  draft.setAnalysis(p,true);
  assert.deepEqual(draft.spec.analysis,p);
  assert.equal(draft.spec.frame.columnDia,r.suggestion.columnDia);
  assert.equal(draft.spec.frame.beamDia,r.suggestion.beamDia);
  assert.ok(JeyaAnalysis.run(draft.value).members.every(m=>m.design.currentOK));
  assert.equal(b.arch.engineering.analysis,undefined);
  const revision=JeyaRevision.create(project,1,b.id);revision.update(draft.value);
  const reopened=JeyaRevision.buildings(JeyaEngine.preview(JSON.parse(JSON.stringify(revision.project)),1))[0];
  assert.deepEqual(reopened.arch.engineering,draft.spec);
  assert.deepEqual(reopened.arch.engineering.routes,b.arch.engineering.routes);
  assert.match(JeyaDesign.changes(b.arch,reopened.arch).join(' '),/hisobi/);
  draft.undo();assert.deepEqual(draft.value,b);
  draft.redo();draft.setFrame(null);assert.equal(draft.spec.analysis,undefined);
  draft.undo();assert.deepEqual(draft.spec.analysis,p);
});

test('Reject tampered JSON and ambiguous combinations at the draft boundary',()=>{
  const draft=JeyaEngineering.create(item);
  for(const mod of [a=>a.E=-1,a=>a.nu=.5,a=>a.fcd=NaN,a=>a.psi=null,a=>a.raw={},a=>a.combos=[],
    a=>a.combos[0].id='<svg>',a=>a.combos[1].id=a.combos[0].id,a=>a.combos[0].G=-.1,
    a=>a.combos[0].X='2',a=>a.combos[0].Q=Infinity,a=>a.combos[0].forces={},
    a=>a.combos[0]={id:'Z',G:0,Q:0,X:0,Y:0}]){
    const a=copy();mod(a);
    assert.throws(()=>draft.setAnalysis(a));
    assert.deepEqual(draft.value,b);
  }
  assert.equal(draft.undoable,false);
});
