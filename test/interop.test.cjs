'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','model'])require('../src/'+name+'.js');
const project={name:'Namuna',modelId:'H-1',width:40,depth:50};
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' ≈ '+b);
function example(roof='gable',foundation='strip',angle=27) {
  const b={kind:'building',name:'Uy',id:'b1',width:12,depth:10,x:16,y:25,floors:2,angle,levelHeight:3.3,arch:{
    outline:[[0,0],[1,0],[1,.6],[.6,.6],[.6,1],[0,1]],
    foundation:{type:foundation,depth:.55,width:.45},roof:{type:roof,rise:roof==='flat'?.2:2.5},
    levels:{1:{rooms:[{id:'r',name:"Mehmonlar 'A'",x:1,y:1,width:4,depth:3}],openings:[
      {id:'d',kind:'door',roomId:'',edge:0,offset:3,width:1,height:2,sill:0},
      {id:'w',kind:'window',roomId:'',edge:1,offset:1,width:2,height:1.5,sill:.8},
      {id:'d1',kind:'door',roomId:'r',edge:2,offset:.5,width:.9,height:2.1,sill:0}
    ],stairs:[{id:'s',x:8,y:1,width:1.5,depth:4,steps:16}]},2:{rooms:[],openings:[],stairs:[]}}}};
  b.points=JeyaArch.outline(b).map(p=>JeyaArch.world(b,p));
  b.height=b.levelHeight*b.floors+b.arch.roof.rise;
  return {name:'Uy',index:1,items:[b]};
}
function parse(file){
  assert.doesNotMatch(file,/[^\x00-\x7f]|NaN|undefined|Infinity|IFCBUILDINGELEMENTPROXY/);
  const rows=new Map(),keys=new Set();
  for(const line of file.split('\r\n').filter(row=>row.startsWith('#'))){
    const [,id,kind,args]=line.match(/^(#\d+)=IFC(\w+)\((.*)\);$/);
    const refs=args.replace(/'(?:[^']|'')*'/g,"''").match(/#\d+/g)||[];
    for(const ref of refs)assert.ok(rows.has(ref),kind+' references '+ref);
    const guid=args.match(/^'([0-3][\w$]{21})',/)?.[1];
    if(guid){assert.ok(!keys.has(guid));keys.add(guid)}
    assert.ok(!rows.has(id));rows.set(id,{id,kind,args,refs,guid});
  }
  return {get:id=>rows.get(id),all:kind=>[...rows.values()].filter(r=>r.kind===kind)};
}
test('IFC cut walls, filling relations, unfilled stair shaft, room and spatial containment',()=>{
  const q=example(),before=structuredClone(q),file=JeyaModel.ifc(project,q),{all,get}=parse(file);
  assert.deepEqual(q,before);
  for(const [name,n] of Object.entries({BUILDING:1,BUILDINGSTOREY:2,SPACE:1,WALL:16,WINDOW:1,DOOR:2,
      STAIRFLIGHT:1,FOOTING:1,SLAB:2,ROOF:1,OPENINGELEMENT:4,RELVOIDSELEMENT:4,RELFILLSELEMENT:3}))
    assert.equal(all(name).length,n,name);
  assert.match(all('SPACE')[0].args,/Mehmonlar ''A''/);
  assert.match(all('STAIRFLIGHT')[0].args,/,16,16,0\.20625,0\.25,\.STRAIGHT\.$/);
  assert.match(all('FOOTING')[0].args,/STRIP_FOOTING/);
  assert.match(all('ROOF')[0].args,/GABLE_ROOF/);
  assert.match(all('WINDOW')[0].args,/,1\.5,2\.,\.WINDOW\./);
  const contained=new Set(all('RELCONTAINEDINSPATIALSTRUCTURE').flatMap(r=>r.refs.slice(0,-1)));
  const holes=new Map(all('RELVOIDSELEMENT').map(({refs:[host,opening]})=>[opening,get(host).kind]));
  assert.deepEqual([...holes.values()].sort(),['SLAB','WALL','WALL','WALL']);
  for(const hole of all('OPENINGELEMENT')){
    assert.ok(!contained.has(hole.id));
    const shape=get(hole.refs[1]);
    assert.match(get(shape.refs[0]).args,/'Reference','SweptSolid'/);
  }
  for(const {refs:[hole,insert]} of all('RELFILLSELEMENT')){
    assert.equal(holes.get(hole),'WALL');
    assert.ok(['DOOR','WINDOW'].includes(get(insert).kind));
    assert.ok(contained.has(insert));
  }
  const rows=JeyaModel.quantities(project,q);
  assert.equal(rows.length,contained.size);
  assert.equal(rows.length,all('QUANTITYVOLUME').length);
  assert.deepEqual(rows.flatMap(r=>r.pieceIds).sort(),JeyaArch.build(q.items[0]).map(p=>p.id).sort());
  near(rows.find(r=>r.role==='slab'&&r.storey===2).volume,(100.8-1.5*4)*.18);
  near(rows.find(r=>r.role==='window').volume,1.5*2*.2);
  for(const row of rows){
    const element=all(row.kind.slice(3).toUpperCase()).find(o=>o.guid===row.guid);
    assert.ok(contained.has(element.id));
    const rel=all('RELDEFINESBYPROPERTIES').find(x=>x.refs[0]===element.id);
    const volume=get(get(rel.refs[1]).refs[0]);
    near(Number(volume.args.split(',')[3]),row.volume);
  }
});
function gltf(q){
  const buffer=Buffer.from(JeyaModel.glb(project,q));
  const len=buffer.readUInt32LE(12);
  const doc=JSON.parse(buffer.toString('utf8',20,20+len));
  assert.equal(buffer.length,buffer.readUInt32LE(8));
  const coordinates=n=>{
    const a=doc.accessors[doc.meshes[n.mesh].primitives[0].attributes.POSITION];
    const start=28+len+doc.bufferViews[a.bufferView].byteOffset;
    return Array.from({length:a.count},(_,i)=>[0,4,8].map(k=>buffer.readFloatLE(start+12*i+k)));
  };
  return {doc,coordinates};
}
// Signed tetrahedral volumes from serialized glTF triangles. This checks the
// final vertex winding, sloped roof profile, corner cuts and slab void.
function volume(pts) {
  let result=0;
  for(let i=0;i<pts.length;i+=3) {
    const [a,b,c]=pts[i],[d,e,f]=pts[i+1],[g,h,j]=pts[i+2];
    result+=a*(e*j-f*h)+b*(f*g-d*j)+c*(d*h-e*g);
  }
  return result/6;
}
test('GLB element meshes have IFC identity, matching signed volumes and world transform for all roof types',()=>{
  for(const [shape,base] of [['flat','slab'],['shed','none'],['gable','strip']]){
    const q=example(shape,base),f=q.items[0],{doc,coordinates}=gltf(q);
    const step=JeyaModel.ifc(project,q),{all}=parse(step);
    const building=doc.nodes.find(n=>n.extras?.kind==='building');
    assert.equal(building.children.length,2);
    assert.equal(all('FOOTING').length,base==='none'?0:1);
    assert.equal(all('TRIANGULATEDFACESET').length>0,shape!=='flat');
    const [x,,y]=building.translation,[,r,,s]=building.rotation;
    for(const [u,v] of JeyaArch.outline(f)){
      const [east,south]=JeyaArch.world(f,[u,v]);
      near(x+u*(1-2*r*r)+2*r*s*v,east);
      near(y+v*(1-2*r*r)-2*r*s*u,south);
    }
    const rows=new Map(JeyaModel.quantities(project,q).map(row=>[row.guid,row]));
    let top=-Infinity,bottom=Infinity;
    for(const i of building.children){
      const floor=doc.nodes[i],z=floor.translation[1];
      assert.ok(step.includes("IFCBUILDINGSTOREY('"+floor.extras.ifcGuid+"'"));
      for(const space of floor.extras.spaces)assert.ok(step.includes("IFCSPACE('"+space.guid+"'"));
      for(const id of floor.children){
        const n=doc.nodes[id],row=rows.get(n.extras.ifcGuid),pts=coordinates(n);
        assert.equal(row.tag,n.extras.tag);
        near(volume(pts),row.volume,3e-5);
        assert.ok(step.includes(row.kind.toUpperCase()+"('"+row.guid+"'"));
        for(const [,h] of pts){top=Math.max(top,z+h);bottom=Math.min(bottom,z+h)}
        rows.delete(row.guid);
      }
    }
    assert.equal(rows.size,0);
    near(top,f.height,1e-6);near(bottom,base==='none'?0:-.55,1e-6);
  }
});
test('Element identity survives new wall cuts and rotations, but stale geometry is rejected',()=>{
  const q=example(),r=example('shed','strip',-42);
  r.items[0].arch.levels[1].openings.push({id:'new',kind:'door',roomId:'',edge:0,offset:6,width:1,height:2,sill:0});
  const prior=JeyaModel.quantities(project,q),next=JeyaModel.quantities(project,r);
  for(const row of prior)assert.equal(row.guid,next.find(o=>o.tag===row.tag).guid);
  const north=rows=>rows.find(r=>r.role==='wall');
  near(north(prior).volume-north(next).volume,.4);
  const allParts=[1,2].flatMap(i=>JeyaModel.assembly(project,r,'b1',i));
  assert.deepEqual(allParts.map(p=>p.guid),next.map(p=>p.guid));
  r.items[0].points[0][0]++;
  for(const fn of [JeyaModel.ifc,JeyaModel.glb,JeyaModel.quantities])assert.throws(()=>fn(project,r));
});
