'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','frame','mep','engineering','model','exports'])
  require('../src/'+name+'.js');

const project={modelId:'E01',name:'Uy',width:40,depth:40};
function example(){
  const b={kind:'building',name:'Asosiy uy',id:'b1',x:17,y:15,angle:25,width:10,depth:8,
    levelHeight:3.25,floors:2,arch:JeyaArch.defaults()};
  b.points=JeyaArch.outline(b).map(p=>JeyaArch.world(b,p));
  b.arch.engineering={
    frame:{...JeyaFrame.defaults(b),xs:[.5,4.5,9.5],ys:[1.5,7.25],cd:.4,beamDia:18},
    routes:[
      {id:'rw',name:"Suv 'A' · Б",system:'water',size:80,floor:2,
        points:[[1,1,2.25],[4,1,2.25],[4,3,2.25],[4,3,.75]]},
      {id:'rp',name:'Kabel',system:'power',size:40,floor:1,points:[[7,6,2.5],[1,6,2.5]]}
    ]
  };
  return {index:1,name:'Uy',items:[b]};
}
const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<tolerance,a+' ≈ '+b);
const engineering=rows=>rows.filter(r=>r.axisLength!=null);

test('Engineering IFC classes, schedules, steel and route envelope semantics agree with CSV',()=>{
  const q=example(),before=structuredClone(q);
  const frame=JeyaFrame.build(q.items[0]),routes=JeyaMEP.build(q.items[0]);
  const rows=JeyaModel.quantities(project,q),model=JeyaModel.ifc(project,q),csv=JeyaExport.quantities(project,q);
  assert.deepEqual(q,before);
  assert.doesNotMatch(model,/[^\x00-\x7f]|NaN|undefined|Infinity/);
  assert.match(model,/Suv ''A''/);
  assert.match(model,/IFCSIUNIT\(\*,\.MASSUNIT\.,\.KILO\.,\.GRAM\.\)/);
  assert.match(model,/IFCPROPERTYSINGLEVALUE\('MainBarDiameter',\$,IFCLENGTHMEASURE\(0\.018\)/);
  assert.match(model,/IFCPROPERTYSINGLEVALUE\('SystemCode',\$,IFCIDENTIFIER\('water'\)/);
  assert.match(model,/IFCPROPERTYSINGLEVALUE\('EnvelopeSize',\$,IFCLENGTHMEASURE\(0\.08\)/);
  assert.equal((model.match(/'EnvelopeVolume'/g)||[]).length,routes.segments.length);
  assert.equal((model.match(/IFCCOLUMN\(/g)||[]).length,12);
  assert.equal((model.match(/IFCBEAM\(/g)||[]).length,14);
  assert.equal((model.match(/IFCBUILDINGELEMENTPROXY\(/g)||[]).length,4);
  const weights=[...model.matchAll(/IFCQUANTITYWEIGHT\('NominalRebarWeight',\$,#\d+,([\d.]+),\$\)/g)];
  assert.equal(weights.length,frame.members.length);
  near(weights.reduce((s,x)=>s+Number(x[1]),0),frame.totals.steel);
  const ids=[...model.matchAll(/=IFC\w+\('([0-3][\w$]{21})',/g)].map(x=>x[1]);
  assert.equal(new Set(ids).size,ids.length);
  const members=rows.filter(r=>r.rebar),networks=rows.filter(r=>r.role==='service');
  near(members.reduce((s,r)=>s+r.volume,0),frame.totals.concrete);
  near(networks.reduce((s,r)=>s+r.length,0),12.5);
  for(const r of engineering(rows)){
    assert.ok(model.includes(r.kind.toUpperCase()+"('"+r.guid+"'"));
    assert.ok(csv.includes('"'+r.tag+'";"'+r.guid+'"'));
    if(r.role==='service'){
      assert.ok(csv.includes(r.systemLabel+' · '+r.routeName+' · '+r.sizeMm+' mm'));
      assert.equal(r.proxy,'square-envelope');
    }else{
      near(r.length*r.width*r.height,r.volume);
      assert.equal(r.rebar.mainCount,4);
      assert.equal(r.rebar.mainDiaMm,r.role==='beam'?18:16);
    }
  }
});

test('GLB triangles match physical frame solids and trimmed route proxies on the right storeys',()=>{
  const q=example(),b=q.items[0];
  const source=[...JeyaFrame.build(b).members,...JeyaMEP.build(b).segments];
  const rows=engineering(JeyaModel.quantities(project,q));
  const data=Buffer.from(JeyaModel.glb(project,q)),len=data.readUInt32LE(12);
  const doc=JSON.parse(data.toString('utf8',20,20+len));
  const root=doc.nodes.find(n=>n.extras?.kind==='building');
  assert.equal(source.length,rows.length);
  const seen=new Set();
  for(const storeyId of root.children){
    const floor=doc.nodes[storeyId];
    for(const i of floor.children){
      const node=doc.nodes[i],meta=node.extras;
      if(!meta.axisLength)continue;
      const row=rows.find(r=>r.guid===meta.ifcGuid);
      const src=source.find(p=>p.id===meta.pieceIds[0]);
      seen.add(src.id);
      assert.equal(meta.storey,src.floor);
      assert.equal(meta.storey,floor.extras.storey);
      assert.equal(row.tag,meta.tag);
      near(meta.axisLength,src.length);
      const primitive=doc.meshes[node.mesh].primitives[0];
      if(meta.role==='service'){
        assert.equal(meta.routeName,src.name);
        assert.equal(doc.materials[primitive.material].name,JeyaMEP.systems[src.system].label);
      }else assert.deepEqual(meta.rebar,row.rebar);
      const a=doc.accessors[primitive.attributes.POSITION];
      near(a.min[1]+floor.translation[1],src.z,1e-6);
      near(a.max[1]+floor.translation[1],src.z+src.height,1e-6);
      const start=28+len+doc.bufferViews[a.bufferView].byteOffset;
      let sum=0;
      for(let j=0;j<a.count;j+=3){
        const [x,y,z,u,v,w,l,m,n]=Array.from({length:9},(_,k)=>data.readFloatLE(start+12*j+4*k));
        sum+=x*(v*n-w*m)+y*(w*l-u*n)+z*(u*m-v*l);
      }
      near(sum/6,src.volume,2e-6);
      near(meta.volume,src.volume);
    }
  }
  assert.equal(seen.size,source.length);
});

test('Changing reinforcement or route order retains IDs; removing systems leaves architecture intact',()=>{
  const q=example(),b=q.items[0],e=b.arch.engineering;
  const first=JeyaModel.quantities(project,q);
  e.frame.beamDia=20;
  e.routes.reverse();
  e.routes[0].name='Yangi nom';
  for(const row of JeyaModel.quantities(project,q)){
    const prior=first.find(p=>p.guid===row.guid);
    assert.equal(row.tag,prior.tag);
    if(row.role==='beam')assert.ok(row.rebar.steelKg>prior.rebar.steelKg);
  }
  e.frame=null;
  assert.ok(engineering(JeyaModel.quantities(project,q)).every(r=>r.role==='service'));
  e.routes=[];
  const empty=JeyaModel.quantities(project,q);
  delete b.arch.engineering;
  assert.deepEqual(JeyaModel.quantities(project,q),empty);
  assert.deepEqual(first.filter(r=>r.axisLength==null),empty);
});
