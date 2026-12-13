const { test } = require('node:test')
const assert = require('node:assert/strict')
const zlib = require('node:zlib')
require('../src/imports.js')

const input = (ext,data) => JeyaIO.read(new File([data], 'site.'+ext))
const ring = [[69,41],[69.001,41],[69.001,41.001],[69,41.001],[69,41]]
const geo = (points = ring) => ({type:'Polygon',coordinates:[points]})
const json = obj => input('geojson',JSON.stringify(obj))
const kml = '<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>'+
  ring.map(p => p.join(',')+',0').join('\n')+'</coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>'

test('GeoJSON and KML share the local metric frame, north at y = 0', async () => {
  const result = await json({type:'FeatureCollection',features:[
    {type:'Feature',geometry:{type:'Point',coordinates:ring[0]}},
    {type:'Feature',geometry:geo()}
  ]})
  const { site } = result
  assert.equal(result.kind,'GEOJSON')
  assert.equal(site.boundary.length,4)
  assert.deepEqual(site.origin,[69,41.001])
  assert.deepEqual(site.boundary[3],[0,0])
  assert.deepEqual(site.boundary[1],[site.width,site.depth])
  assert.ok(Math.abs(site.width-84.135)<0.1)
  assert.ok(Math.abs(site.depth-111.054)<0.1)
  assert.ok(Math.abs(site.area - site.width*site.depth)<1e-5)
  assert.deepEqual((await input('kml',kml)).site,site)
  assert.ok(result.warning)
})

test('rejects open, crossing, repeated, overlapping, oversized or non-geographic rings', async () => {
  const [a,b,c,d] = ring
  for (const malformed of [
    [a,b,c,d],[a,c,b,d,a],[a,b,b,c,d,a],[a,b,[69.0005,41],d,a],
    [a,b,[200,41],d,a],[a,b,[69,500],d,a],[a,b,[69,null],d,a],[a,b,c,a,d,a],
    [a,b,c,d,...Array(1500).fill(a)]
  ]) await assert.rejects(json(geo(malformed)))
  await assert.rejects(json({...geo(),coordinates:[ring,ring]}),/Ichki/)
  await assert.rejects(json({type:'MultiPolygon',coordinates:[[ring],[ring]]}),/poligon/)
  await assert.rejects(json({...geo(),crs:{properties:{name:'EPSG:3857'}}}),/WGS 84/)
  await assert.rejects(input('kml',kml.replace('</Polygon>','<innerBoundaryIs/></Polygon>')),/Ichki/)
  await assert.rejects(input('kml','<!DOCTYPE kml>'+kml),/DTD/)
})

// Build an actual one-entry ZIP in memory. Exercises both raw DEFLATE and store.
function zip(text,compress = true) {
  const name = Buffer.from('folder/doc.kml'), data = Buffer.from(text)
  const body = compress ? zlib.deflateRawSync(data) : data
  const local = Buffer.alloc(30), dir = Buffer.alloc(46), end = Buffer.alloc(22)
  local.writeUInt32LE(0x04034b50)
  local.writeUInt16LE(20,4)
  local.writeUInt16LE(compress ? 8 : 0,8)
  local.writeUInt32LE(zlib.crc32(data),14)
  local.writeUInt32LE(body.length,18)
  local.writeUInt32LE(data.length,22)
  local.writeUInt16LE(name.length,26)
  dir.writeUInt32LE(0x02014b50)
  local.copy(dir,6,4,30)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(1,8)
  end.writeUInt16LE(1,10)
  end.writeUInt32LE(dir.length+name.length,12)
  end.writeUInt32LE(local.length+name.length+body.length,16)
  return Buffer.concat([local,name,body,dir,name,end])
}
test('KMZ extracts stored and deflated KML and rejects corrupt or oversized data', async () => {
  const { site } = await input('kml',kml)
  for (const compress of [false,true]) assert.deepEqual((await input('KMZ',zip(kml,compress))).site,site)
  const corrupt = zip(kml,false)
  corrupt[50] ^= 1
  await assert.rejects(input('kmz',corrupt),/shikastlangan/)
  const oversized = zip(kml)
  oversized.writeUInt32LE(20*1024*1024,oversized.length-22-46-14+24)
  await assert.rejects(input('kmz',oversized),/6 MB/)
  await assert.rejects(input('kmz',Buffer.from('broken')))
})

function dxf(entity,units = 4) {
  const header = [0,'SECTION',2,'HEADER',9,'$INSUNITS',70,units,0,'ENDSEC']
  return [...header,0,'SECTION',2,'ENTITIES',...entity,0,'ENDSEC',0,'EOF'].join('\r\n')
}
const vertices = [[-1000,0],[9000,0],[9000,5000],[-1000,5000]]
const coords = vertices.flatMap(([x,y]) => [10,x,20,y])
test('DXF polyline formats honor INSUNITS, unclosed last segment flag and offsets',async () => {
  const light = [0,'LWPOLYLINE',90,4,70,1,...coords]
  const classic = [0,'POLYLINE',70,1,10,0,20,0,...vertices.flatMap(([x,y])=>[0,'VERTEX',10,x,20,y]),0,'SEQEND']
  const explicit = [0,'LWPOLYLINE',90,5,70,0,...coords,10,-1000,20,0]
  for (const entity of [light,classic,explicit]) {
    const {site} = await input('dxf',dxf(entity))
    assert.deepEqual(site.boundary,[[0,5],[10,5],[10,0],[0,0]])
    assert.equal(site.area,50)
    assert.deepEqual(site.origin,[-1000,5000])
    assert.equal(site.crs,'DXF')
  }
  const unknown = await input('dxf',dxf(light,0))
  assert.match(unknown.warning,/Masshtab/)
  assert.equal(unknown.site.area,50000000)
  await assert.rejects(input('dxf',dxf([0,'LWPOLYLINE',70,0,...coords])),/yopiq/)
  await assert.rejects(input('dxf',dxf([...light,42,1])),/yoylarsiz/)
  await assert.rejects(input('dxf',dxf([...light,...light])),/bitta/)
})

test('PDF reads literal plain and flate text only, labels unsupported inputs honestly',async () => {
  const plain = 'BT /F1 8 Tf (Park 4 ga) Tj ET'
  const pdf = Buffer.concat([
    Buffer.from('%PDF-1.7\n1 0 obj <</Type/Page>> endobj\n2 0 obj <</Length 29>>\nstream\n'+plain+'\nendstream\nendobj\n'),
    Buffer.from('3 0 obj <</Filter/FlateDecode>>\nstream\n'),
    zlib.deflateSync(Buffer.from('BT [(Eni ) 10 (200 m)] TJ ET')),
    Buffer.from('\nendstream\nendobj\n%%EOF')
  ])
  const result = await input('PDF',pdf)
  assert.equal(result.text,'Park 4 ga Eni 200 m')
  assert.equal(result.site,undefined)
  assert.ok(result.warning)
  const encrypted = await input('PDF','%PDF-1.7\n/Encrypt\nstream\n'+plain+'\nendstream')
  assert.equal(encrypted.text,undefined)
  assert.match(encrypted.warning,/Parolli/)
  const dwg = await input('DWG','AC1032')
  assert.equal(dwg.site,undefined)
  assert.match(dwg.summary,/AC1032/)
  assert.match(dwg.warning,/DXF/)
  await assert.rejects(input('dwg','abc123'))
  await assert.rejects(input('pdf','abc123'))
})

test('image header sizing and local input limits',async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+Xw5zIQAAAABJRU5ErkJggg==','base64')
  const {summary,site} = await input('png',png)
  assert.match(summary,/1 × 1 px/)
  assert.equal(site,undefined)
  png.writeUInt32BE(99999,16)
  await assert.rejects(input('png',png),/megapiksel/)
  await assert.rejects(input('jpg','bad image'))
  await assert.rejects(input('txt',''))
  await assert.rejects(input('zip','123'))
  await assert.rejects(JeyaIO.read({size:33*1024*1024}),/32 MB/)
  assert.equal((await input('txt','Ko‘chatxona 4 ga')).text,'Ko‘chatxona 4 ga')
})
