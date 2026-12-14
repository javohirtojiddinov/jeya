'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','padrc',
  'bearing','stability','site','working','joint'])require('../src/'+key+'.js');
const b=JeyaSite.stabilityDemo().cad[1][0],v=JeyaSite.run(b);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' != '+b);
const sample=edit=>{
  const x=structuredClone(b),e=x.arch.engineering;
  edit(e.siteStudy.stability,e.siteStudy.ground,e.analysis);
  return JeyaSite.run(x);
};

test('An elastic solve redistributes loads, reproduces net settlement and keeps modal input fixed',()=>{
  const {report:r,stability:z,ground:g}=v;
  const settings=structuredClone(v.settings);delete settings.stability;
  const fixed=JeyaSite.run(b,settings);
  assert.deepEqual(v.spectrum,fixed.spectrum);
  assert.deepEqual(z.fixed.combos,fixed.report.combos);
  assert.notDeepEqual(z.fixed.combos,r.combos);
  assert.deepEqual(r.raw.modes,[]);
  assert.equal(r.raw.freeDofs,r.input.nodes.length*6);
  for(const p of g.pads){
    const q=r.raw.cases,uz=q.G.displacements[p.id][2]+g.config.liveFactor*q.Q.displacements[p.id][2];
    near(p.settlement,-1000*uz);
    near(-uz*z.k[2],p.N-g.area*g.overburden);
  }
  for(const c of r.combos)assert.ok(c.residual<1e-7);
  for(const p of z.pads){
    assert.equal(p.cases.length,9);
    assert.equal(p.controlB,'GQ');
    assert.equal(p.status,'within');
    for(const c of p.cases)assert.equal(c.capacity!==null,c.gravity);
  }
  const manual=sample(c=>{c.mode='manual';c.ks=17000});
  near(manual.stability.k[2],17000*g.area);
  assert.notEqual(manual.ground.maxPressure,g.maxPressure);
  assert.deepEqual(manual.spectrum,v.spectrum);
});

test('Closed-form concentric load, water change, both dimensions and contact boundary',()=>{
  const {stability:z,ground:g}=v,{width:B}=g.config;
  const p=g.pads[0],N=600;
  const calc=(e,h=0,base=z,ground=g)=>JeyaStability.scenario(base,ground,p,{
    id:'G1',X:0,Y:0,G:1,reactions:{[p.id]:[h,0,N-g.addWeight,0,-N*e-h*g.config.depth,0]}});
  const a=calc(0);
  near(a.capacity,B*B*(12.39*.75*B*(20-9.81)+18.4*2.5*27.6)/1.2);
  near(a.slide,0);near(a.bearing,N/a.capacity);
  near(calc(.1).edgeX,.2/B);
  near(calc(.1,20).ex,.1);
  near(calc(.1,20).slide,20*1.2/(600*Math.tan(Math.PI/9)));
  for(const e of [-B/6,B/6,B/2]){
    const c=calc(e);assert.equal(c.contact,false);assert.equal(c.capacity,null);assert.equal(c.slide,null);
  }
  assert.equal(calc(0,N*.5).capacity,null);
  assert.equal(calc(0,20,{...z,config:{...z.config,phi:5}}).capacity,null);
  const strip=calc(0,0,z,{...g,config:{...g.config,length:6*B}});
  assert.equal(strip.axis,'X');near(strip.xg,1);near(strip.xq,1);near(strip.xc,1);
  const dry=sample((_,c)=>c.water=8);
  near(dry.stability.gamma,18);
  assert.ok(dry.stability.pads[0].cases[0].capacity>z.pads[0].cases[0].capacity);
});

test('Unsupported domains have no resistance or reinforcement and are not silently included in maxima',()=>{
  for(const edit of [c=>c.confirmed=false,c=>c.source=' ',(_,g)=>g.layers[1].thickness=2.5]){
    const u=sample(edit);
    assert.ok(u.stability.pads.every(p=>p.bearing===null&&p.slide===null&&p.issues.length));
    assert.equal(u.joint.drawn,0);assert.equal(u.rc.drawn,0);
  }
  assert.throws(()=>sample((_,g)=>g.layers.splice(2)),/kesimi/);
  const lost=sample((_,g,a)=>{a.cx=.2;a.cy=.12});
  assert.equal(lost.stability.invalid,true);
  assert.ok(lost.stability.pads.some(p=>p.slide===null&&p.controlS===null));
  assert.equal(lost.joint.drawn,0);assert.equal(lost.rc.drawn,0);
  const slide=sample(c=>c.friction=.2);
  assert.ok(slide.stability.pads.some(p=>p.slide>1&&p.status==='review'));
  const partial=sample((_,g,a)=>a.combos.splice(1));
  assert.equal(partial.joint.drawn,0);
  assert.ok(partial.stability.pads.every(p=>p.status==='review'));
});

test('Trial pad widths rebuild the stiffness, reactions and mat design without altering saved inputs',()=>{
  const u=sample((_,g)=>g.width=g.length=1.5),initial=structuredClone(u.settings);
  const rows=JeyaSite.compare(u);
  assert.ok(rows.length&&rows[0].width>1.5);
  const {width,length,dia,mass,pressure}=rows[0],s=structuredClone(u.settings);
  Object.assign(s.ground,{width,length});s.rc.dia=dia;
  const next=JeyaSite.run(b,s);
  near(next.rc.mass,mass);near(next.ground.maxPressure,pressure);
  assert.notEqual(next.stability.ks,u.stability.ks);
  assert.deepEqual(initial,u.settings);
});

test('Only validated inputs round-trip through engineering history, older drafts remain fixed',()=>{
  const d=JeyaEngineering.create(JeyaRevision.buildings(JeyaEngine.preview(JeyaSite.padDemo(),1))[0]);
  const old=structuredClone(d.spec.siteStudy),s={...old,stability:JeyaStability.defaults()};
  d.setSite(s);
  assert.deepEqual(JeyaSite.changes(old,d.spec.siteStudy),['Zamin turg‘unligi o‘zgardi']);
  d.undo();assert.deepEqual(d.spec.siteStudy,old);
  d.redo();assert.deepEqual(JSON.parse(JSON.stringify(d.spec.siteStudy)),s);
  for(const patch of [{mode:'oops'},{ks:NaN},{kh:0},{phi:40},{friction:31},{confirmed:1},{source:'x\n'},
    {cohesion:-1},{soilType:'rock'},{category:1},{capacity:42},{pads:[]}]){
    assert.throws(()=>JeyaSite.validate({...s,stability:{...s.stability,...patch}}));
  }
  const noRC=structuredClone(s);delete noRC.rc;
  assert.throws(()=>JeyaSite.validate(noRC),/armaturasi/);
  assert.equal(JeyaSite.run(JeyaSite.demo().cad[1][0]).stability,undefined);
});
