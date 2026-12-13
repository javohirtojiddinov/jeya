'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/model.js');
const {ifc,quantities}=globalThis.JeyaModel;
const project={modelId:'QTO-1',name:'Majmua',width:150,depth:100};
const rect={id:'rot-1',kind:'building',name:'Ofis',floors:2,levelHeight:3.6,
  points:[[20,10],[26,18],[22,21],[16,13]]};
const proxy={id:'p1',kind:'building',name:'Zal',floors:3,height:12,
  points:[[30,10],[39,10],[39,15],[36,15],[36,12],[30,12]]};
const plan={index:2,name:'Sinov',items:[rect,proxy,{kind:'tree',points:[[4,2]]}]};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,'Expected '+a+' ≈ '+b);

// Independent check of STEP geometry. Follow each physical element through its
// product shape and representation to the actual swept profile and depth.
function solids(file) {
  const entities=new Map();
  for(const [,id,kind,args] of file.matchAll(/^(#\d+)=(IFC\w+)\((.*)\);/gm))
    entities.set(id,{kind,args,refs:args.match(/#\d+/g)||[]});
  function read(id,kind) {
    const e=entities.get(id);
    assert.equal(e.kind,kind);
    return e;
  }
  const result=new Map();
  for(const {kind,args,refs} of entities.values()) {
    if(!['IFCWALL','IFCSLAB','IFCBUILDINGELEMENTPROXY'].includes(kind)) continue;
    const guid=args.match(/^'([^']+)'/)[1];
    const tag=args.match(/,'([^']+)',\.\w+\.$/)[1];
    const shape=read(refs[1],'IFCPRODUCTDEFINITIONSHAPE');
    const representation=read(shape.refs[0],'IFCSHAPEREPRESENTATION');
    const solid=read(representation.refs[1],'IFCEXTRUDEDAREASOLID');
    const height=Number(solid.args.split(',').at(-1));
    const profile=entities.get(solid.refs[0]);
    let length,width,area;
    if(profile.kind==='IFCRECTANGLEPROFILEDEF') {
      [length,width]=profile.args.split(',').slice(-2).map(Number);
      area=length*width;
    } else {
      assert.equal(profile.kind,'IFCARBITRARYCLOSEDPROFILEDEF');
      const points=read(profile.refs[0],'IFCPOLYLINE').refs.map(id=>
        read(id,'IFCCARTESIANPOINT').args.slice(1,-1).split(',').map(Number));
      assert.deepEqual(points[0],points.at(-1));
      area=Math.abs(points.slice(1).reduce((s,[x,y],i)=>s+points[i][0]*y-points[i][1]*x,0))/2;
    }
    assert.ok(!result.has(guid));
    result.set(guid,{tag,kind,length,width,height,volume:area*height});
  }
  return result;
}

test('quantity rows reconcile one-to-one with actual IFC tags, GUIDs and swept volumes',()=>{
  const before=JSON.stringify(plan);
  const rows=quantities(project,plan), model=solids(ifc(project,plan));
  assert.equal(rows.length,13);
  assert.equal(model.size,rows.length);
  for(const row of rows) {
    const element=model.get(row.guid);
    assert.ok(element);
    assert.equal(row.tag,element.tag);
    assert.equal(row.kind.toUpperCase(),element.kind);
    close(row.height,element.height);
    close(row.volume,element.volume);
    if(row.kind==='IfcBuildingElementProxy') {
      assert.equal(row.length,null);
      assert.equal(row.width,null);
      assert.equal(row.buildingName,'Zal');
      close(row.volume,27*4);
    } else {
      close(row.length,element.length);
      close(row.width,element.width);
      assert.equal(row.buildingName,'Ofis');
    }
    model.delete(row.guid);
  }
  assert.equal(model.size,0);
  assert.equal(JSON.stringify(plan),before);
});

test('rotated returns do not double count corners, slabs or proxy volumes',()=>{
  const rows=quantities(project,plan);
  const shell=rows.filter(r=>r.buildingId==='rot-1');
  for(const level of [1,2]) {
    const floor=shell.filter(r=>r.storey===level);
    assert.equal(floor.length,5);
    assert.equal(floor[0].kind,'IfcSlab');
    close(floor[0].volume,10*5*.18);
    const walls=floor.filter(r=>r.kind==='IfcWall');
    assert.equal(walls.length,4);
    close(walls.reduce((s,r)=>s+r.volume,0),(50-9.6*4.6)*(3.6-.18));
  }
  assert.deepEqual(rows.filter(r=>r.buildingId==='p1').map(r=>r.storey),[1,2,3]);
});

test('height edits keep GUIDs while changing volume, empty and narrow plots remain explicit',()=>{
  const old=quantities(project,plan);
  const changed=quantities(project,{...plan,items:[{...rect,levelHeight:4.7,name:'Bino B'}]});
  assert.equal(changed[1].guid,old[1].guid);
  assert.equal(changed[1].buildingName,'Bino B');
  close(changed[1].volume-old[1].volume,10*.2*1.1);
  assert.deepEqual(quantities(project,{items:[plan.items[2]]}),[]);
  const thin={...rect,points:[[0,0],[6,0],[6,.3],[0,.3]],floors:1};
  const [row]=quantities(project,{items:[thin]});
  assert.equal(row.kind,'IfcBuildingElementProxy');
  close(row.length,6);
  close(row.width,.3);
  close(row.volume,6*.3*3.6);
});
