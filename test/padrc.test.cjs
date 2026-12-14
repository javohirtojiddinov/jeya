'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
for(const name of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','padrc','site'])
  require('../src/'+name+'.js');
const source=JeyaSite.padDemo(),b=source.cad[1][0],v=JeyaSite.run(b),cfg=v.rc.config;
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' ≠ '+b);
function run(soil={},rc={},report=v.report){
  return JeyaPadRC.run(report,JeyaGround.run(report,{...v.ground.config,...soil}),{...cfg,...rc});
}

test('Taglik checks all signed combinations, never combines envelope maxima',()=>{
  const r=v.rc;assert.equal(r.pads.length,11);assert.equal(r.drawn,11);
  assert.equal(r.bars,528);near(r.mass,1403.6932542585694);
  for(const p of r.pads){
    assert.deepEqual(p.cases.map(c=>c.id),v.report.combos.map(c=>c.id));
    assert.equal(p.punch,Math.max(...p.cases.map(c=>c.punch)));
    assert.equal(p.shear,Math.max(...p.cases.map(c=>c.shear)));
    for(const l of p.lines){
      assert.ok(l.moment<=l.capacity&&l.provided>=l.required&&l.available>=l.anchor);
      assert.equal(l.moment,Math.max(...p.cases.map(c=>c[l.key])));
      assert.equal(l.moment,p.cases.find(c=>c.id===l.combo)[l.key]);
      assert.ok(l.spacing<=cfg.pitch);
    }
  }
  const s=structuredClone(v.settings);
  s.spectrum.points=s.spectrum.points.map(([t,a])=>[t,2*a]);
  assert.deepEqual(JeyaSite.run(b,s).rc,r);
});

test('Concentric uniform pressure matches the closed form at the column and d',()=>{
  const r=structuredClone(v.report),id=v.ground.pads[0].id;
  const B=v.ground.config.width,h=(B-r.frame.cw)/2;
  for(const c of r.combos)c.reactions[id]=[0,0,529,0,0,0];
  const t=run({}, {},r),p=t.pads[0],c=p.cases[0],g=v.ground;
  const q=(529+r.combos[0].G*g.addWeight)/g.area-r.combos[0].G*
    (g.backfill/(g.area-g.stem)+r.params.density*g.config.thickness-g.pore);
  near(c.force,q*(B*B-t.ux*t.uy));near(c.mx,0);near(c.my,0);
  near(c.punch,c.force/(4*t.ux*t.d*cfg.rbt));near(c.xb,q*h*h/2);
  near(c.v,q*(h-t.dy/1000));near(c.xt,0);
});

test('Inclined-section extrema stay stable for small gradients and reversing net loads',()=>{
  for(const a of [100,-100])for(const b of [0,1e-15,-1e-15]){
    const k=JeyaPadRC.strip(a,b,1.6,400,1,17);
    near(k.critical,.8);near(k.inclined,4/15);
  }
  const s=JeyaPadRC.strip(75,-100,1,400,1,17);
  near(s.moment,25/6);near(s.internal,-25/24);
  for(const [a,b,L] of [[-23,208,1.2],[200,-230,1.8],[100,31,1.1],[-37,82,.2]]){
    const v=JeyaPadRC.strip(a,b,L,330,.91,16);
    let peak=0;
    for(let i=0;i<=30000;i++){
      const x=L*i/30000;
      peak=Math.max(peak,Math.abs((L-x)*(a+b*(L+x)/2))/(330*.91*Math.max(.6,Math.min(2.5,1.5*.33/x))));
    }
    assert.ok(v.inclined>=peak-1e-10&&v.inclined-peak<.00005);
  }
});

test('Service exceptions, contact loss, missing sign or poor anchorage suppress bar schedules',()=>{
  const t=run({width:2,length:2});
  assert.equal(t.drawn,8);
  assert.equal(t.pads.flatMap(p=>p.cases).filter(c=>!c.contact).length,2);
  for(const i of [2,4,7])assert.deepEqual(t.pads[i].lines,[]);
  assert.ok(t.pads[4].punch>0&&!t.pads[4].serviceOK);
  assert.equal(t.pads[2].punch,null);
  const r={...v.report,combos:v.report.combos.filter(c=>c.X>=0)};
  assert.equal(run({},{},r).bars,0);
  const weak={...v.report,params:{...v.report.params,fcd:5}};
  const failed=run({},{dia:25},weak);
  assert.equal(failed.bars,0);
  assert.ok(failed.pads[0].issues.some(s=>s.includes('anker')));
  assert.equal(run({},{rbt:.1}).bars,0);
  assert.equal(run({},{shearLimit:.05}).bars,0);
  assert.equal(run({width:3.5}).pads.find(p=>p.issues.some(i=>i.includes('kesishuv'))).draw,false);
});

test('Parametric search leaves the original inputs unchanged and requires full service contact',()=>{
  const g=JeyaGround.run(v.report),copy=structuredClone(g);
  const alternatives=JeyaPadRC.compare(v.report,g,cfg);
  assert.deepEqual(g,copy);
  assert.ok(alternatives.length>1);
  near(alternatives[0].width,2.05);
  for(const [i,e] of alternatives.entries()){
    assert.ok(!i||e.mass>=alternatives[i-1].mass);
    assert.equal(run({length:e.length,width:e.width},{dia:e.dia}).drawn,g.pads.length);
  }
  assert.deepEqual(JeyaPadRC.compare(v.report,JeyaGround.run(v.report,{...g.config,limit:.2}),cfg),[]);
});

test('Reject unsupported thicknesses, arbitrary fields and invalid cover, spacing or strengths',()=>{
  for(const bad of [{blinding:false},{cover:34},{dia:15},{minRatio:.0001},{rbt:0},{xiLimit:NaN},
    {pitch:0},{shearLimit:Infinity},{bars:10},{mass:1}]){
    assert.throws(()=>JeyaSite.validate({...v.settings,rc:{...cfg,...bad}}));
  }
  assert.throws(()=>run({thickness:.7}),/700/);
  assert.throws(()=>run({thickness:.13}),/masofa/);
  assert.throws(()=>run({width:.6}),/konturi/);
  assert.doesNotThrow(()=>run({},{blinding:false,cover:70}));
});

test('Site drafts migrate only on request and keep v6 compatible with undo and v7 input-only replay',()=>{
  const old=JeyaSite.demo(),d=JeyaEngineering.create(JeyaRevision.buildings(JeyaEngine.preview(old,1))[0]);
  const plain=JSON.parse(JSON.stringify(d.spec.siteStudy));
  assert.equal(plain.rc,undefined);assert.equal(JeyaSite.run(d.value).rc,null);
  d.setSite({...plain,rc:cfg});
  assert.deepEqual(d.spec.siteStudy.rc,cfg);
  assert.deepEqual(JeyaSite.changes(plain,d.spec.siteStudy),['Taglik armaturasi o‘zgardi']);
  d.undo();assert.deepEqual(d.spec.siteStudy,plain);
  d.redo();assert.equal(JeyaSite.run(d.value).rc.drawn,8);
  d.setFrame(null);assert.equal(d.spec.siteStudy,undefined);
});
