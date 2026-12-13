'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/model.js');
const {ifc,glb} = globalThis.JeyaModel;

const project = {name:"Ko‘l 'A' \\ Боғ",width:12,depth:10,location:'Toshkent'};
const plan = {
  name:'Sinov', boundary:[[0,0],[0,10],[5,10],[5,4],[12,4],[12,0],[0,0]],
  items:[
    {kind:'path',points:[[0,1],[11,1],[11,1.5],[0,1.5]]},
    {kind:'building',id:'B1',points:[[1,2],[4,2],[4,5],[1,5]],height:9,floors:3},
    {kind:'tree',points:[[2,7]],height:5,radius:1.2},
    {kind:'tree',points:[[9,3]],height:4,radius:.8}
  ]
};

test('IFC4 keeps model references local, unique IDs, escaped STEP text and storey heights',()=>{
  const file = ifc(project,plan);
  assert.match(file,/^ISO-10303-21;\r\nHEADER;/);
  assert.match(file,/END-ISO-10303-21;\r\n$/);
  assert.match(file,/FILE_SCHEMA\(\('IFC4'\)\)/);
  assert.match(file,/\.LENGTHUNIT\.,\$,\.METRE\./);
  assert.ok(file.includes("Ko\\X2\\2018\\X0\\l ''A'' \\X2\\005C\\X0\\ \\X2\\0411043E0493\\X0\\"));
  assert.doesNotMatch(file,/[^\x00-\x7f]|NaN|undefined|Infinity/);
  const ids = new Set(), guids = new Set();
  for (const line of file.split('\r\n').filter(row=>row.startsWith('#'))) {
    const [,n,kind,args] = line.match(/^#(\d+)=IFC(\w+)\((.*)\);$/);
    assert.equal(ids.has(n),false);
    const stripped = args.replace(/'(?:[^']|'')*'/g,"''");
    for (const [,ref] of stripped.matchAll(/#(\d+)/g))
      assert.ok(ids.has(ref),kind+' references an unknown entity');
    ids.add(n);
    if (/^(?:PROJECT|SITE|BUILDING.*|REL.*|ANNOTATION|SLAB|WALL|ELEMENTQUANTITY|PROPERTYSET)$/.test(kind)) {
      const [,guid] = args.match(/^'([0-3][a-zA-Z0-9_$]{21})',/);
      assert.ok(!guids.has(guid));
      guids.add(guid);
    }
  }
  assert.equal(file.match(/=IFCBUILDINGSTOREY\(/g).length,3);
  assert.doesNotMatch(file,/=IFCBUILDINGELEMENTPROXY\(/);
  assert.equal(file.match(/=IFCWALL\(/g).length,12);
  assert.equal(file.match(/=IFCSLAB\(/g).length,3);
  assert.equal(file.match(/=IFCEXTRUDEDAREASOLID\(.+,2\.82\);/g).length,12);
  assert.equal(file.match(/=IFCEXTRUDEDAREASOLID\(.+,0\.18\);/g).length,3);
  assert.match(file,/IFCQUANTITYAREA\('GrossFootprintArea',\$,\$,9\.,\$\)/);
  assert.match(file,/IFCQUANTITYAREA\('GrossFloorArea',\$,\$,27\.,\$\)/);
  assert.equal(file.match(/'Qto_BuildingStoreyBaseQuantities'/g).length,3);
  assert.match(file,/'JEYA_Concept'/);
  assert.match(file,/'IllustrativeWallThickness',\$,IFCLENGTHMEASURE\(0\.2\)/);
  assert.match(file,/'IllustrativeSlabThickness',\$,IFCLENGTHMEASURE\(0\.18\)/);
  assert.doesNotMatch(file,/LoadBearing/i);
  assert.equal(file.match(/=IFCCIRCLE\(/g).length,2);
  assert.match(file,/IFCCARTESIANPOINT\(\(0\.,0\.,6\.\)\)/);
  assert.match(file,/IFCCARTESIANPOINT\(\(12\.,-4\.,0\.\)\)/);
  assert.equal(file.match(/=IFCRELCONTAINEDINSPATIALSTRUCTURE/g).length,4);
});

test('model, variant and building identity survive renaming, relocation, floor edits and reordering',()=>{
  const p={...project,modelId:'project-1'};
  const source={...plan.items[1],name:'A blok'};
  const changed={...source,name:'Yangi blok',height:14,floors:4,points:source.points.map(([x,y])=>[x+1,y])};
  const first={...plan,index:1,items:[source]};
  const second={...plan,index:1,name:'Renamed',items:[{...source,id:'B2'},changed]};
  const ids = file=>[...file.matchAll(/=IFC\w+\('([0-3][\w$]{21})',/g)].map(m=>m[1]);
  const original=ifc(p,first);
  const revised=ifc({...p,name:'Other project title'},second);
  const old=ids(original), current=new Set(ids(revised));
  assert.ok(old.length>30);
  assert.ok(old.every(id=>current.has(id)));
  assert.doesNotMatch(revised,/A blok \/ 4/);
  assert.match(revised,/Yangi blok \/ 4 \/ Devor 4/);
  assert.ok(ids(ifc({...p,modelId:'project-2'},first)).every(id=>!current.has(id)));
  assert.ok(ids(ifc(p,{...first,index:2})).every(id=>!current.has(id)));
  const {doc}=inspect(glb(p,second));
  assert.equal(doc.asset.extras.modelId,p.modelId);
  const [site,b2,b1]=doc.nodes;
  assert.ok(revised.includes("IFCSITE('"+site.extras.ifcGuid+"'"));
  assert.notEqual(b2.extras.ifcGuid,b1.extras.ifcGuid);
  assert.ok(original.includes("IFCBUILDING('"+b1.extras.ifcGuid+"'"));
  assert.equal(b1.extras.levelHeight,3.5);
  assert.equal(b1.extras.grossFloorArea,36);
  assert.equal(b1.extras.id,'B1');
});

test('rotated 5 × 2 m shell uses local offsets with non-overlapping returns and level-height input',()=>{
  const obj={kind:'building',id:'N',name:"O'quv",floors:2,levelHeight:3.6,
    points:[[3,2],[6,6],[4.4,7.2],[1.4,3.2]]};
  const q={...plan,items:[obj]};
  const file=ifc(project,q);
  assert.match(file,/'O''quv \/ 2 \/ Plita'/);
  assert.ok(file.includes('IFCDIRECTION((0.6,-0.8,0.))'));
  for (const point of ['3.,-2.,0.','0.,0.,3.6','2.5,-1.,0.','2.5,-0.1,0.18','2.5,-1.9,0.18','0.1,-1.,0.18','4.9,-1.,0.18'])
    assert.ok(file.includes('IFCCARTESIANPOINT(('+point+'))'),point);
  const profiles=[...file.matchAll(/IFCRECTANGLEPROFILEDEF\(\.AREA\.,\$,#[0-9]+,([\d.]+),([\d.]+)\)/g)];
  assert.deepEqual(profiles.map(m=>m.slice(1).map(Number)),[[5,2],[5,.2],[1.6,.2]]);
  assert.equal(file.match(/=IFCEXTRUDEDAREASOLID\(.+,3\.42\);/g).length,8);
  const {doc}=inspect(glb(project,q));
  const {width,depth,rotationDeg,footprintArea,height}=doc.nodes[1].extras;
  assert.equal(width,5);
  assert.equal(doc.nodes[1].extras.x,3.7);
  assert.equal(doc.nodes[1].extras.y,4.6);
  assert.ok(Math.abs(depth-2)<1e-8);
  assert.ok(Math.abs(rotationDeg-53.13010235415598)<1e-8);
  assert.ok(Math.abs(footprintArea-10)<1e-8);
  assert.equal(height,7.2);
});

test('nonrectangular, thin and too-short buildings use labelled proxy masses only',()=>{
  const shapes=[
    {points:[[1,1],[5,1],[4,4],[1,4]]},
    {points:[[1,1],[5,1],[5,4],[2,4],[2,3],[1,3]]},
    {points:[[1,1],[1.4,1],[1.4,6],[1,6]]},
    {height:.54}
  ];
  for (const props of shapes) {
    const q={...plan,items:[{...plan.items[1],...props}]};
    const file=ifc(project,q);
    assert.doesNotMatch(file,/=IFC(WALL|SLAB)\(|IllustrativeWallThickness/);
    assert.match(file,/Proxy \//);
    assert.equal(file.match(/=IFCBUILDINGELEMENTPROXY\(/g).length,3);
    assert.equal(file.match(/=IFCEXTRUDEDAREASOLID\(/g).length,3);
  }
});

function inspect(bytes) {
  const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
  const read = i => view.getUint32(i,true);
  assert.equal(read(0),0x46546c67);
  assert.equal(read(4),2);
  assert.equal(read(8),bytes.length);
  const size = read(12), begin = 28+size;
  assert.equal(size%4,0);
  assert.equal(read(16),0x4e4f534a);
  const doc = JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+size)));
  assert.equal(doc.asset.version,'2.0');
  assert.equal(read(begin-8),bytes.length-begin);
  assert.equal(read(begin-4),0x004e4942);
  assert.equal(doc.buffers[0].byteLength,bytes.length-begin);
  function values(index) {
    const a=doc.accessors[index], b=doc.bufferViews[a.bufferView];
    assert.equal(a.componentType,5126);
    assert.equal(a.type,'VEC3');
    assert.equal(a.count%3,0);
    assert.equal(b.byteLength,a.count*12);
    assert.equal(b.byteOffset%4,0);
    assert.ok(begin+b.byteOffset+b.byteLength<=bytes.length);
    return new Float32Array(bytes.buffer,bytes.byteOffset+begin+b.byteOffset,a.count*3);
  }
  return {doc,values};
}

test('GLB 2.0 has bounded aligned geometry, unit normals, shared tree mesh and correct concave area',()=>{
  const {doc,values}=inspect(glb(project,plan));
  assert.equal(doc.nodes.length,plan.items.length+1);
  assert.equal(doc.scenes[0].nodes.length,doc.nodes.length);
  assert.equal(doc.nodes[3].mesh,doc.nodes[4].mesh);
  assert.deepEqual(doc.nodes[3].translation,[2,0,7]);
  assert.deepEqual(doc.nodes[3].scale,[1.2,5,1.2]);
  for (const mesh of doc.meshes) {
    for (const {attributes:a,material} of mesh.primitives) {
      assert.ok(doc.materials[material]);
      const pos=values(a.POSITION), n=values(a.NORMAL);
      assert.equal(pos.length,n.length);
      assert.ok(pos.every(Number.isFinite));
      const bounds=doc.accessors[a.POSITION];
      for(let i=0;i<n.length;i+=3) {
        assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-6);
        for(let k=0;k<3;k++)
          assert.ok(pos[i+k]>=bounds.min[k] && pos[i+k]<=bounds.max[k]);
      }
    }
  }
  const base=doc.meshes[0].primitives[0].attributes;
  const points=values(base.POSITION);
  let area=0;
  for (let i=0;i<points.length;i+=9) {
    const [x,,y,u,,v,r,,s]=points.subarray(i,i+9);
    const a=((v-y)*(r-x)-(u-x)*(s-y))/2;
    assert.ok(a>0,'top-facing winding');
    area+=a;
  }
  assert.equal(area,12*10-7*6);
  const roof=doc.meshes[doc.nodes[2].mesh].primitives[0].attributes;
  assert.deepEqual(doc.accessors[roof.POSITION].max,[4,9,5]);
  assert.deepEqual(doc.accessors[roof.POSITION].min,[1,9,2]);
});

test('zero-height or invalid geometry cannot produce a plausible handoff',()=>{
  for(const fn of [glb,ifc]) {
    assert.throws(()=>fn(project,{...plan,boundary:[[1,1],[1,1],[1,1]]}));
    assert.throws(()=>fn(project,{...plan,items:[{...plan.items[1],height:NaN}]}));
    assert.throws(()=>fn(project,{...plan,items:[{...plan.items[1],height:0}]}));
    assert.throws(()=>fn(project,{...plan,items:[{...plan.items[1],floors:2.5}]}));
    assert.throws(()=>fn(project,{...plan,items:[{...plan.items[1],levelHeight:4}]}));
    assert.throws(()=>fn(project,{...plan,items:[plan.items[1],plan.items[1]]}));
  }
});

test('all seven JEYA categories and three variants export without changing the plans',()=>{
  require('../src/engine.js');
  for(const type of ['park','house','housing','public','industry','road','district']) {
    const p={name:'JEYA',type,width:200,depth:150,pathWidth:2.2,floors:4,rate:80000};
    for(const q of JeyaEngine.generate(p)) {
      const before=JSON.stringify(q);
      const {doc}=inspect(glb(p,q));
      assert.equal(doc.nodes.length,q.items.length+1);
      const step=ifc(p,q);
      assert.equal((step.match(/=IFCBUILDING\(/g)||[]).length,q.items.filter(f=>f.kind==='building').length);
      assert.equal(JSON.stringify(q),before);
    }
  }
});
