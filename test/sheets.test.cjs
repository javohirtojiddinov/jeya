'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/engine.js');
require('../src/sheets.js');

const project={width:60,depth:80,type:'house',floors:2,modelId:'P-32',name:'Hovli',location:'Toshkent'};
const item={id:'b1',kind:'building',name:'Asosiy uy',floors:3,height:9.9,levelHeight:3.3,
  width:18,depth:12,x:21,y:26,angle:90,points:[[27,17],[27,35],[15,35],[15,17]]};
const plan={index:1,items:[item],name:'Hovlili uy'};
const sheet=(building=item,p=project,m=plan)=>JeyaSheets.svg(p,m,building);
const attr=(source,name)=>Number(source.match(new RegExp(' '+name+'="([^"]+)"'))[1]);
const close=(a,b)=>assert.ok(Math.abs(a-b)<.00001,a+' differs from '+b);
const role=(source,name)=>source.match(new RegExp('<rect [^>]+data-role="'+name+'"[^>]*/>'))[0];

test('A3 plan retains local dimensions, exact wall inset, grid and rotated north',()=>{
  const file=sheet();
  assert.match(file,/width="420mm" height="297mm" viewBox="0 0 420 297"/);
  assert.match(file,/rotate\(-90\)/);
  assert.match(file,/Burilish 90°/);
  assert.match(file,/Shartli shimol/);
  assert.match(sheet(item,{...project,site:{crs:'WGS84'}}),/Shimol · WGS 84/);
  const planBlock=file.match(/<g id="[^"]+-plan" data-scale="\d+">/)[0];
  const k=1000/attr(planBlock,'data-scale');
  const outer=role(file,'footprint'),inner=role(file,'wall-inset');
  for (const [key,metres] of [['width',18],['height',12]]) {
    close(attr(outer,key),metres*k);
    close(attr(inner,key),(metres-.4)*k);
  }
  close(attr(inner,'x')-attr(outer,'x'),.2*k);
  close(attr(inner,'y')-attr(outer,'y'),.2*k);
  assert.match(file,/>18 000</);
  assert.match(file,/>12 000</);
  assert.match(file,/>648 m²</);
  assert.match(file,/Qurilish uchun yaroqsiz/);
  assert.doesNotMatch(file,/NaN|undefined|Infinity|<image|<foreignObject/);
});

test('Section uses a bottom slab at every level, preserving all 100 storeys without tag collisions',()=>{
  for(const floors of [1,3,100]) {
    const file=sheet({...item,floors,height:3.3*floors});
    const k=1000/attr(file.match(/<g id="[^"]+-section" data-scale="\d+">/)[0],'data-scale');
    const slabs=[...file.matchAll(/<rect [^>]+data-role="slab"[^>]*\/>/g)].map(m=>m[0]);
    assert.equal(slabs.length,floors);
    slabs.forEach((rect,i)=>{
      close(attr(rect,'height'),.18*k);
      close(attr(rect,'width'),18*k);
      close(attr(slabs[0],'y')-attr(rect,'y'),i*3.3*k);
    });
    const labels=file.match(/<g id="[^"]+-section-levels">(.+?)<\/g>/)[1];
    assert.match(labels,/±0,000/);
    assert.ok(labels.includes('+'+(3.3*floors).toFixed(3).replace('.',',')));
    const ys=[...labels.matchAll(/<text x="[^"]+" y="([^"]+)"/g)].map(m=>Number(m[1]));
    assert.ok(ys.length>=2);
    for(let i=1;i<ys.length;i++) assert.ok(ys[i-1]-ys[i]>=5.999);
  }
});

test('Two sheets can coexist with unique SVG IDs and inert, quoted user input',()=>{
  const attack='</text><script>x()</script>&"\'\x00';
  const file=sheet({...item,name:attack,id:attack},{...project,name:attack,location:attack,modelId:attack},
    {...plan,name:attack});
  assert.doesNotMatch(file,/<script|<\/script|\x00/);
  assert.match(file,/&lt;script&gt;x\(\)&lt;\/script&gt;&amp;&quot;&apos;/);
  const ids=[...(file+sheet()).matchAll(/ id="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const [,id] of file.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id));
  assert.doesNotMatch(file,/<style|<script|<a |href=/);
});

test('Engine-generated plans share the same building data, reject inconsistent geometry and levels',()=>{
  for(const p of JeyaEngine.generate(project)) {
    const selected=p.items.find(i=>i.kind==='building');
    const file=sheet(selected,project,p);
    assert.ok(file.includes(selected.name));
    assert.equal(file.match(/data-role="slab"/g).length,selected.floors);
  }
  for(const patch of [{kind:'tree'},{points:[]},{points:[[0,0],[1,1],[1,2],[0,1]]},
      {floors:0},{floors:101},{levelHeight:4},{width:40},{height:Infinity},{angle:NaN}]) {
    assert.throws(()=>sheet({...item,...patch}));
  }
});
