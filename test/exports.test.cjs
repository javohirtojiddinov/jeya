const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../src/exports.js');
const {svg,dxf,geojson,csv,report} = globalThis.JeyaExport;
const project = {
  name: 'Yangi bog‘ & markaz', location: 'Toshkent',
  width: 100, depth: 80, boundary: [[0,0],[100,0],[100,60],[80,80],[0,80]],
  budget: 8000000, rate: 1000, approved: false
};
const plan = {
  name: 'Sohil', description: 'Suv bo‘yida bog‘',
  area: 7800, greenArea: 7700, builtArea: 100, pathArea: 0, waterArea: 0,
  totalCost: 8000000, costLines: [
    {name:'Bino',quantity:100,unit:'m²',factor:3,amount:300000},
    {name:'Bog‘',quantity:7700,unit:'m²',factor:1,amount:7700000}
  ],
  items: [
    {kind:'tree',points:[[12,32]],radius:2.3},
    {kind:'building',points:[[30,40],[40,40],[40,50],[30,50]]}
  ],
  warnings:['Geologiyani tekshiring.']
};

test('A3 drawing preserves true polygon and feature positions with editable layers', () => {
  const drawing = svg(project,plan);
  assert.match(drawing,/width="420mm" height="297mm"/);
  assert.match(drawing,/id="BOUNDARY" points="0,0 100,0 100,60 80,80 0,80"/);
  assert.match(drawing,/id="TREE-0" cx="12" cy="32" r="2.3"/);
  assert.match(drawing,/id="BUILDING-0" points="30,40 40,40 40,50 30,50"/);
  assert.match(drawing,/Yangi bog‘ &amp; markaz/);
  assert.match(drawing,/8 000 000 so‘m/);
  assert.doesNotMatch(drawing,/Konsepsiya ma’qullangan|NaN|Infinity|undefined|>N<|<image/);
  assert.match(svg({...project,origin:[70,41],approved:true},plan),/>N<.*Konsepsiya ma’qullangan|Konsepsiya ma’qullangan.*>N</s);
});

test('DXF carries ASCII metres, closed polylines, layers and an upward Y axis', () => {
  const file = dxf(project,plan);
  assert.doesNotMatch(file,/[^\x00-\x7f]/);
  const lines = file.trim().split('\r\n');
  assert.equal(lines.length % 2, 0);
  const pairs = [];
  for (let i = 0; i < lines.length; i += 2) {
    assert.match(lines[i],/^\d+$/);
    pairs.push(lines[i] + ':' + lines[i+1]);
  }
  assert.equal(pairs.at(-1),'0:EOF');
  const stream = pairs.join(' ');
  assert.match(stream,/9:\$INSUNITS 70:6/);
  assert.match(stream,/8:BOUNDARY 100:AcDbPolyline 90:5 70:1 10:0 20:80 10:100 20:80 10:100 20:20 10:80 20:0/);
  assert.match(stream,/8:TREE 100:AcDbCircle 10:12 20:48 30:0 40:2.3/);
  assert.match(stream,/8:BUILDING 100:AcDbPolyline 90:4 70:1 10:30 20:40/);
  assert.match(stream,/QURILISH UCHUN YAROQSIZ/);
});

test('CSV contains BOM and numeric cells, and neutralizes formula prefixes and quoted cells', () => {
  const file = csv({...project,name:'\t =SUM(3;4)"'}, {...plan,warnings:['@cmd','\n+1','-1','\u200B=1']});
  assert.equal(file.charCodeAt(0),0xfeff);
  assert.ok(file.includes(`"'=SUM(3;4)"""`));
  for (const prefix of ['@cmd','+1','-1','\u200B=1']) assert.ok(file.includes(`"'${prefix}"`));
  assert.match(file,/"Bino";100;"m²";3;300000/);
  assert.match(file,/"Taxminiy xarajat";"";"";"";8000000/);
});

test('Report escapes all user text, includes warnings and guards against construction use', () => {
  const attack = '</title><script>alert(1)</script>';
  const dirty = {...project,name:attack,brief:attack,location:attack,warnings:[attack]};
  const body = report(dirty,{...plan,description:attack,items:[{...plan.items[0],name:attack}]});
  assert.doesNotMatch(body,/<script>/);
  assert.match(body,/&lt;script&gt;/);
  assert.match(body,/Geologiyani tekshiring/);
  assert.match(body,/Qurilish uchun yaroqsiz/);
  assert.match(body,/size:A3 landscape/);
});

test('Invalid extents and non-finite coordinates cannot be exported', () => {
  for (const render of [svg,dxf]) {
    assert.throws(() => render({...project,width:0}, plan));
    assert.throws(() => render(project, {...plan,items:[{kind:'tree',points:[[NaN,2]]}]}));
  }
});

test('Missing rates cannot be mistaken for a free project', () => {
  for (const render of [svg,csv,report]) {
    const output = render({...project,rate:0,budget:0}, {...plan,totalCost:0});
    assert.match(output,/Narx kiritilmagan/);
    assert.doesNotMatch(output,/0 so‘m/);
  }
});

test('GeoJSON restores WGS 84 polygons and tree points only for a known georeference', () => {
  assert.throws(() => geojson(project,plan),/WGS 84/);
  const site = {origin:[70,41],scale:[80000,111000],crs:'WGS84'};
  assert.throws(() => geojson({...project,site:{...site,crs:'DXF'}},plan),/WGS 84/);
  const data = JSON.parse(geojson({...project,site},plan));
  assert.equal(data.type,'FeatureCollection');
  assert.equal(data.features.length,3);
  const [border,tree,building] = data.features;
  assert.equal(border.properties.kind,'boundary');
  assert.equal(tree.properties.radius_m,2.3);
  assert.deepEqual(tree.geometry,{type:'Point',coordinates:[70+12/80000,41-32/111000]});
  for (const feature of [border,building]) {
    const [ring] = feature.geometry.coordinates;
    assert.deepEqual(ring[0],ring.at(-1));
    const signed = ring.slice(1).reduce((sum,[x,y],i) => sum + ring[i][0]*y - ring[i][1]*x, 0);
    assert.ok(signed > 0);
  }
});

test('DXF round trip selects only BOUNDARY and preserves the irregular site', async () => {
  require('../src/imports.js');
  const file = new File([dxf(project,plan)], 'plan.dxf');
  const {site,warning} = await JeyaIO.read(file);
  assert.deepEqual(site.boundary,project.boundary);
  assert.equal(site.area,plan.area);
  assert.match(warning,/BOUNDARY/);
});

test('GeoJSON round trip preserves georeference and does not import buildings as sites', async () => {
  require('../src/imports.js');
  const ring = [[69,41],[69.002,41],[69.002,41.001],[69,41.001],[69,41]];
  const original = new File([JSON.stringify({type:'Polygon',coordinates:[ring]})], 'land.geojson');
  const {site} = await JeyaIO.read(original);
  const exported = geojson({...project,...site,site},plan);
  const loaded = await JeyaIO.read(new File([exported], 'plan.geojson'));
  assert.deepEqual(loaded.site.origin,site.origin);
  assert.ok(Math.abs(loaded.site.area - site.area) < 0.00001);
  assert.match(loaded.warning,/boundary/i);
});
