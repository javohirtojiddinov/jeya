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
    if (/^(?:PROJECT|SITE|BUILDING.*|REL.*|ANNOTATION)$/.test(kind)) {
      const [,guid] = args.match(/^'([0-3][a-zA-Z0-9_$]{21})',/);
      assert.ok(!guids.has(guid));
      guids.add(guid);
    }
  }
  assert.equal(file.match(/=IFCBUILDINGSTOREY\(/g).length,3);
  assert.equal(file.match(/=IFCBUILDINGELEMENTPROXY\(/g).length,3);
  assert.equal(file.match(/=IFCEXTRUDEDAREASOLID\(.+,3\.\);/g).length,3);
  assert.equal(file.match(/=IFCCIRCLE\(/g).length,2);
  assert.match(file,/IFCCARTESIANPOINT\(\(0\.,0\.,6\.\)\)/);
  assert.match(file,/IFCCARTESIANPOINT\(\(12\.,-4\.,0\.\)\)/);
  assert.equal(file.match(/=IFCRELCONTAINEDINSPATIALSTRUCTURE/g).length,4);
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
