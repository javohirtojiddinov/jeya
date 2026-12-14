// Local inputs. Only an unambiguous, validated outer ring produces a site.
(() => {
  'use strict'
  const MB = 1024 * 1024, MAX_TEXT = 6 * MB, MAX_POINTS = 1500
  const utf8 = new TextDecoder(), latin = new TextDecoder('windows-1252')
  const check = (ok, message = 'Fayl tuzilishi noto‘g‘ri yoki to‘liq emas.') => {
    if (!ok) throw new Error(message)
  }
  const oneRing = 'Bitta yopiq tashqi poligonni alohida faylda bering.'
  const noHoles = 'Ichki konturli poligonni hozircha hisoblab bo‘lmaydi.'
  const wgs = 'Chegarani WGS 84 uzunlik va kenglik koordinatalarida bering.'
  const approx = 'Mahalliy tekislikdagi taxminiy o‘lchamlar. Geodezist tekshiruvi zarur.'
  const eq = (a, b) => a[0] === b[0] && a[1] === b[1]
  const turn = (a, b, c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
  function intersects(a,b,c,d) {
    for (let i = 0; i < 2; i++) {
      if (Math.max(a[i],b[i]) < Math.min(c[i],d[i]) ||
          Math.max(c[i],d[i]) < Math.min(a[i],b[i])) return false
    }
    return turn(a,b,c)*turn(a,b,d) <= 0 && turn(c,d,a)*turn(c,d,b) <= 0
  }

  function siteFrom(points, geographic = true, metres = 1) {
    check(Array.isArray(points) && points.length >= 4 && points.length <= MAX_POINTS+1,
      'Chegarada 3–1500 ta cho‘qqi bo‘lishi kerak.')
    for (const p of points) {
      check(Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]), 'Koordinata noto‘g‘ri.')
      if (geographic) check(Math.abs(p[0]) <= 180 && Math.abs(p[1]) <= 90, wgs)
    }
    check(eq(points[0],points.at(-1)), 'Poligon yopilmagan. Birinchi va oxirgi nuqtalar bir xil bo‘lishi kerak.')
    const ring = points.slice(0,-1)
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1])
    const west = Math.min(...xs), north = Math.max(...ys)
    let sx = metres, sy = metres
    if (geographic) {
      check(Math.max(...xs)-west < 5, 'Chegara juda keng yoki 180° meridianni kesib o‘tgan.')
      // First-order WGS 84 tangent approximation, scaled at the mean latitude.
      const rad = Math.PI/180, lat = (Math.min(...ys)+north)/2*rad
      const a = 6378137, e2 = 0.00669437999014, d = 1-e2*Math.sin(lat)**2
      sx = rad*a*Math.cos(lat)/Math.sqrt(d)
      sy = rad*a*(1-e2)/d**1.5
    }
    const width = (Math.max(...xs)-west)*sx, depth = (north-Math.min(...ys))*sy
    check(width >= 0.5 && depth >= 0.5 && width <= 100000 && depth <= 100000,
      'Hudud eni va bo‘yi 0,5 m dan 100 km gacha bo‘lishi kerak. Birliklarni tekshiring.')
    const boundary = ring.map(([x,y]) => [(x-west)*sx,(north-y)*sy])
    const n = boundary.length
    let area = 0
    for (let i = 0; i < n; i++) {
      const a = boundary[i], b = boundary[(i+1)%n], c = boundary[(i+2)%n]
      check(!eq(a,b), 'Ketma-ket bir xil nuqtalar bor.')
      const folds = (b[0]-a[0])*(c[0]-b[0]) + (b[1]-a[1])*(c[1]-b[1]) < 0
      check(!folds || Math.abs(turn(a,b,c)) > 1e-9,'Chegaraning ikki qirrasi ustma-ust tushgan.')
      area += a[0]*b[1] - a[1]*b[0]
      for (let j = i+2; j < n; j++) {
        if (i === 0 && j === n-1) continue
        check(!intersects(a,b,boundary[j],boundary[(j+1)%n]),'Poligon o‘zini kesib o‘tadi.')
      }
    }
    area = Math.abs(area)/2
    check(area >= 0.25,'Poligon maydoni juda kichik.')
    return {width,depth,boundary,area, origin:[west,north],scale:[sx,sy],crs:geographic?'WGS84':'DXF'}
  }

  function geoJSON(text) {
    let root
    try { root = JSON.parse(text) } catch { throw new Error('GeoJSON tuzilishi noto‘g‘ri.') }
    const rings = []
    let selected = false
    function visit(g, level) {
      if (!g) return
      check(level <= 10)
      if (g.crs) check(/(?:EPSG[:/]+4326|CRS84)$/i.test(g.crs.properties?.name || ''), wgs)
      switch (g.type) {
        case 'FeatureCollection': case 'GeometryCollection': {
          const collection = g.type === 'FeatureCollection' ? g.features : g.geometries
          check(Array.isArray(collection) && collection.length <= 10000)
          if (!level && g.type === 'FeatureCollection' && collection.length > 1) {
            const boundary = collection.filter(feature => feature?.properties?.kind === 'boundary')
            if (boundary.length) {
              check(boundary.length === 1,oneRing)
              selected = true
              visit(boundary[0],level+1)
              break
            }
          }
          for (const item of collection) visit(item,level+1)
          break
        }
        case 'Feature': visit(g.geometry,level+1); break
        case 'MultiPolygon':
          check(g.coordinates?.length === 1,oneRing)
          visit({type:'Polygon',coordinates:g.coordinates[0]},level+1)
          break
        case 'Polygon':
          check(g.coordinates?.length === 1,noHoles)
          rings.push(g.coordinates[0])
      }
    }
    visit(root,0)
    check(rings.length === 1,oneRing)
    return {site:siteFrom(rings[0]),warning:selected
      ? approx+' Faqat «boundary» chegarasi olindi. Qolgan obyektlar hisobga olinmadi.' : approx}
  }

  function kml(xml) {
    check(!/<!DOCTYPE|<!ENTITY/i.test(xml), 'KML ichida DTD yoki tashqi havola bor.')
    // Only local polygon coordinates are read. NetworkLink and styles are never loaded.
    let value
    if (typeof DOMParser !== 'undefined') {
      const doc = new DOMParser().parseFromString(xml,'application/xml')
      const tags = (node,name) => node.getElementsByTagNameNS('*',name)
      check(!tags(doc,'parsererror').length,'KML tuzilishi noto‘g‘ri.')
      const polygons = tags(doc,'Polygon')
      check(polygons.length === 1,oneRing)
      const poly = polygons[0]
      check(!tags(poly,'innerBoundaryIs').length,noHoles)
      const outer = tags(poly,'outerBoundaryIs')
      check(outer.length === 1 && tags(outer[0],'LinearRing').length === 1 && tags(poly,'coordinates').length === 1,oneRing)
      value = tags(tags(outer[0],'LinearRing')[0],'coordinates')[0]?.textContent
    } else {
      // Small XML subset for Node's file checks where DOMParser is unavailable.
      const src = xml.replace(/<!--[\s\S]*?-->/g,'').replace(/(<\/?)[\w.-]+:/g,'$1')
      check((src.match(/<Polygon\b/g)||[]).length === 1,oneRing)
      check(!/<innerBoundaryIs\b/.test(src),noHoles)
      const section = (s,tag) => {
        const start = s.indexOf('<'+tag), open = s.indexOf('>',start), end = s.indexOf('</'+tag+'>',open)
        check(start >= 0 && open > start && end > open,oneRing)
        return s.slice(open+1,end)
      }
      value = ['Polygon','outerBoundaryIs','LinearRing','coordinates'].reduce(section,src)
    }
    check(value && value.length <= 250000,oneRing)
    const tuples = value.trim().split(/\s+/,MAX_POINTS+2)
    return siteFrom(tuples.map(v => {
      const pair = v.split(',',4)
      check(pair.length >= 2 && pair.length <= 3 && pair[0] && pair[1],wgs)
      return [+pair[0],+pair[1]]
    }))
  }

  async function inflate(bytes,format,limit) {
    check(typeof DecompressionStream === 'function','Arxivni ochish uchun yangi brauzer yoki KML kerak.')
    const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader()
    let length = 0
    const chunks = []
    try {
      while (true) {
        const {value,done} = await reader.read()
        if (done) break
        length += value.length
        check(length <= limit,'Ochilgan fayl hajmi ruxsat etilgan chegaradan katta.')
        chunks.push(value)
      }
      return new Uint8Array(await new Blob(chunks).arrayBuffer())
    } finally {
      await reader.cancel().catch(()=>{})
    }
  }

  function crc32(bytes) {
    let crc = -1
    for (const byte of bytes) {
      crc ^= byte
      for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0)
    }
    return ~crc >>> 0
  }

  async function kmz(bytes) {
    const view = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    const u16 = i => view.getUint16(i,true), u32 = i => view.getUint32(i,true)
    let end = bytes.length-22
    while (end >= Math.max(0,bytes.length-65557) && u32(end) !== 0x06054b50) end--
    check(end >= 0 && u32(end) === 0x06054b50 && end+22+u16(end+20) === bytes.length,'KMZ arxivi noto‘g‘ri.')
    const count = u16(end+10)
    check(count > 0 && count <= 2048 && !u32(end+4),'KMZ tarkibini soddalashtiring.')
    let position = u32(end+16), entry
    for (let i = 0; i < count; i++) {
      check(position+46 <= end && u32(position) === 0x02014b50)
      const nameLength = u16(position+28)
      const name = utf8.decode(bytes.subarray(position+46,position+46+nameLength))
      if (/\.kml$/i.test(name) && !name.startsWith('__MACOSX/')) {
        check(!entry,'KMZ ichida bir nechta KML bor. Kerakli faylni ajratib yuklang.')
        check(!(u16(position+8)&1),'Parolli KMZ qo‘llanmaydi.')
        entry = {method:u16(position+10),crc:u32(position+16),length:u32(position+20),
          size:u32(position+24),start:u32(position+42)}
      }
      position += 46 + nameLength + u16(position+30) + u16(position+32)
    }
    check(entry,'KMZ ichida KML yo‘q.')
    const {method,crc,length,size,start} = entry
    check(size <= MAX_TEXT && [0,8].includes(method),'KML 6 MB dan katta yoki siqish usuli qo‘llanmaydi.')
    check(start+30 <= end && u32(start) === 0x04034b50 && u16(start+8) === method)
    const offset = start+30+u16(start+26)+u16(start+28)
    check(offset+length <= u32(end+16))
    const data = bytes.subarray(offset,offset+length)
    const content = method === 8 ? await inflate(data,'deflate-raw',size) : data
    check(content.length === size && crc32(content) === crc,'KMZ ma’lumotlari shikastlangan.')
    return kml(utf8.decode(content))
  }

  function dxf(text) {
    const lines = text.trim().split(/\r\n|\n|\r/,500001)
    check(lines.length < 500001 && lines.length%2 === 0 && !text.includes('\0'),'ASCII DXF kerak. Kerakli chegarani alohida saqlang.')
    let section = '', units = 0, entity = '', flags = 0, bad = false, ring = [], inPoly = false, current, layer = ''
    const rings = []
    const numeric = val => {
      check(val !== '' && Number.isFinite(Number(val)),'DXF koordinatasida xato.')
      return Number(val)
    }
    function finish() {
      if (current) {
        check(current.length === 2 && current[1] !== undefined)
        ring.push(current)
        current = null
      }
    }
    function close() {
      finish()
      if (ring.length >= 3 && (flags&1 || eq(ring[0],ring.at(-1)))) {
        if (!eq(ring[0],ring.at(-1))) ring.push(ring[0])
        rings.push({ring,layer,bad:bad || Boolean(flags & 126)})
      }
      flags = 0; inPoly = false; bad = false; ring = []; layer = ''
    }
    for (let i = 0; i < lines.length; i += 2) {
      const code = numeric(lines[i].trim()), val = lines[i+1].trim().toUpperCase()
      if (code === 0) {
        if (entity === 'LWPOLYLINE') close()
        if (inPoly) {
          finish()
          check(val === 'VERTEX' || val === 'SEQEND','POLYLINE tugallanmagan.')
          if (val === 'SEQEND') close()
        }
        entity = val
        if (val === 'ENDSEC') section = ''
        if (section === 'ENTITIES' && val === 'POLYLINE') inPoly = true
      } else if (entity === 'SECTION' && code === 2) section = val
      if (section === 'HEADER' && code === 9 && val === '$INSUNITS') {
        check(lines[i+2]?.trim() === '70')
        units = numeric(lines[i+3].trim())
      }
      if (section !== 'ENTITIES' || !(inPoly || entity === 'LWPOLYLINE')) continue
      if (code === 8 && entity !== 'VERTEX') layer = val
      if (code === 70 && entity !== 'VERTEX') flags = numeric(val)
      if ((code === 42 || code === 210 || code === 220 || code === 67) && numeric(val) !== 0) bad = true
      if (code === 230 && numeric(val) !== 1) bad = true
      if (entity !== 'POLYLINE') {
        if (code === 10) { finish(); current = [numeric(val)] }
        if (code === 20) { check(current && current.length === 1); current.push(numeric(val)) }
      }
    }
    const selected = rings.length > 1 ? rings.filter(item => item.layer === 'BOUNDARY') : rings
    check(!inPoly && selected.length === 1,'DXF faylida bitta yopiq LWPOLYLINE yoki POLYLINE kerak.')
    check(!selected[0].bad,'DXF uchun XY tekisligida yoylarsiz oddiy poliliniya kerak.')
    const scale = {0:1,1:0.0254,2:0.3048,4:0.001,5:0.01,6:1,7:1000,10:0.9144,14:0.1}[units]
    check(scale,'DXF birligini metrga o‘tkazing.')
    let warning = units
      ? 'Tekislikdagi DXF chegarasi. Joylashuvi va o‘lchamlarini tekshiring.'
      : 'DXF birligi belgilanmagan. Shartli ravishda 1 birlik = 1 metr olindi. Masshtabni tekshiring.'
    if (rings.length > 1) warning += ' Faqat BOUNDARY qatlamidagi chegara olindi. Boshqa konturlar hisobga olinmadi.'
    return {site:siteFrom(selected[0].ring,false,scale),warning}
  }

  // Plain literal text in a PDF content stream. This is not an OCR or font decoder.
  function pdfText(source) {
    const ops = /\bBT\b|\bET\b|\((?:[^\\()]|\\[\s\S]){1,4096}\)|\bT[Jj]\b/g
    let inside = false, pending = '', out = ''
    for (const [token] of source.matchAll(ops)) {
      if (token === 'BT' || token === 'ET') {
        inside = token === 'BT'
        pending = ''
      } else if (inside && token[0] === '(') {
        const s = token.slice(1,-1).replace(/\\([0-7]{1,3}|.)/g,(_,v) =>
          /^[0-7]/.test(v) ? String.fromCharCode(parseInt(v,8)) : 'nrtbf'.includes(v) ? ' ' : v)
        if (!/[\x00-\x08\x0e-\x1f]/.test(s)) pending += s
        if (pending.length > 8000) break
      } else if (inside && token[0] === 'T') {
        out += pending+' '
        pending = ''
        if (out.length > 8000) break
      }
    }
    return out.trim()
  }
  async function pdf(bytes) {
    const src = latin.decode(bytes.subarray(0,8*MB))
    const version = src.match(/^%PDF-(\d\.\d)/)?.[1]
    check(version,'PDF sarlavhasi topilmadi.')
    const pages = src.match(/\/Type\s*\/Page\b/g)?.length
    const base = 'PDF '+version+(pages?' · '+pages+' ta sahifa belgisi':'')
    if (/\/Encrypt\b/.test(src)) return {summary:base,warning:'Parolli PDF matni o‘qilmadi.'}
    let text = '', budget = 4*MB
    const headers = /\bstream(?:\r\n|\n|\r)/g
    for (let i = 0; i < 64 && text.length < 8000 && budget > 0; i++) {
      const m = headers.exec(src)
      if (!m) break
      const start = headers.lastIndex, end = src.indexOf('endstream',start)
      if (end < 0) break
      headers.lastIndex = end + 9
      const before = src.slice(Math.max(0,m.index-2048),m.index).split(/\bobj\b/).at(-1)
      if (/\/Subtype\s*\/Image\b/.test(before)) continue
      const declared = Number(before.match(/\/Length\s+(\d+)\b(?!\s+\d+\s+R)/)?.[1])
      const stop = declared > 0 && start + declared <= end ? start+declared
        : src[end-1] === '\n' && src[end-2] === '\r' ? end-2
        : /[\r\n]/.test(src[end-1]) ? end-1 : end
      let data = bytes.subarray(start,stop)
      if (/\/FlateDecode\b/.test(before)) {
        try {
          data = await inflate(data,'deflate',budget)
        } catch {
          // No further inflation after a failed or oversized stream.
          break
        }
      } else if (/\/Filter\b/.test(before)) continue
      if (data.length > budget) break
      budget -= data.length
      text += ' '+pdfText(latin.decode(data))
    }
    text = text.replace(/\s+/g,' ').trim().slice(0,8000)
    return text
      ? {summary:base+' · '+text.length+' belgi olindi',text,
        warning:'Oddiy PDF matnidan parcha. Asl nusxa bilan solishtiring. Chizma va skanlar tahlil qilinmadi.'}
      : {summary:base,warning:'Ochiq matn topilmadi. PDF chizmasi va skanlar uchun o‘lchamlarni qo‘lda kiriting.'}
  }

  function imageDimensions(bytes,png) {
    const v = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
    if (png) {
      check(bytes.length >= 33 && v.getUint32(0) === 0x89504e47 && v.getUint32(4) === 0x0d0a1a0a &&
        v.getUint32(8) === 13 && v.getUint32(12) === 0x49484452,'PNG sarlavhasi noto‘g‘ri.')
      return [v.getUint32(16),v.getUint32(20)]
    }
    check(bytes.length > 10 && v.getUint16(0) === 0xffd8,'JPEG sarlavhasi noto‘g‘ri.')
    let i = 2
    while (i+9 < bytes.length && i < 4*MB) {
      check(bytes[i] === 255)
      while (bytes[i] === 255) i++
      const marker = bytes[i++]
      if (marker === 0xda || marker === 0xd9) break
      const len = v.getUint16(i)
      check(len >= 2 && i+len <= bytes.length)
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4,0xc8,0xcc].includes(marker)) {
        check(len >= 8)
        return [v.getUint16(i+5),v.getUint16(i+3)]
      }
      i += len
    }
    throw new Error('JPEG o‘lchamini o‘qib bo‘lmadi.')
  }

  async function image(file,bytes,png) {
    const [width,height] = imageDimensions(bytes,png)
    check(width && height && width*height <= 40000000 && Math.max(width,height) <= 16000,
      'Rasm 40 megapiksel va har tomoni 16 000 pikseldan oshmasligi kerak.')
    let summary = width+' × '+height+' px'
    if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
      return {summary,warning:'Faqat tasvir o‘lchami o‘qildi. Masshtab noma’lum.'}
    }
    const bitmap = await createImageBitmap(file)
    try {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1,480/Math.max(bitmap.width,bitmap.height))
      const w = canvas.width = Math.max(1,Math.round(bitmap.width*scale))
      const h = canvas.height = Math.max(1,Math.round(bitmap.height*scale))
      const ctx = canvas.getContext('2d')
      ctx.drawImage(bitmap,0,0,w,h)
      const pixels = ctx.getImageData(0,0,w,h).data
      let brightness = 0, green = 0, count = 0
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i+3] < 128) continue
        const r = pixels[i], g = pixels[i+1], b = pixels[i+2]
        brightness += (0.2126*r+0.7152*g+0.0722*b)/255
        if (g-r > 12 && g-b > 12) green++
        count++
      }
      if (count) summary += ' · yorqinlik '+Math.round(brightness*100/count)+'% · yashil piksellar '+Math.round(green*100/count)+'%'
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0,0,w,h)
      return {summary,preview:canvas.toDataURL('image/jpeg',0.82),
        warning:'Ranglar maydon o‘lchovini bermaydi. Chegara va masshtabni alohida kiriting.'}
    } finally { bitmap.close() }
  }

  async function read(file) {
    check(file && file.size > 0 && file.size <= 32*MB,'Fayl bo‘sh yoki 32 MB dan katta.')
    const name = file.name, kind = name.split('.').at(-1).toUpperCase()
    const base = {name,kind}
    if (['KML','JSON','GEOJSON','DXF','TXT'].includes(kind)) {
      check(file.size <= MAX_TEXT,'Matnli fayl hajmi 6 MB dan oshmasligi kerak.')
    }
    const bytes = new Uint8Array(await file.arrayBuffer())
    try {
      switch (kind) {
        case 'GEOJSON': case 'JSON': case 'KML': case 'KMZ': case 'DXF': {
          let site,warning = approx
          if (kind === 'KMZ') site = await kmz(bytes)
          else if (kind === 'DXF') ({site,warning} = dxf(utf8.decode(bytes)))
          else if (kind === 'KML') site = kml(utf8.decode(bytes))
          else ({site,warning} = geoJSON(utf8.decode(bytes)))
          return {...base,site,warning,summary:site.boundary.length+' ta nuqta · '+site.area.toLocaleString('uz-UZ',{maximumFractionDigits:2})+' m² · '+site.crs}
        }
        case 'TXT': {
          const text = utf8.decode(bytes).trim()
          check(text && !text.includes('\0'),'UTF-8 matn kerak.')
          return {...base,text:text.slice(0,8000),summary:text.length+' belgi',
            ...(text.length > 8000 ? {warning:'Dastlabki 8000 belgi o‘qildi.'}:{})}
        }
        case 'PNG': case 'JPG': case 'JPEG':
          return {...base,...await image(file,bytes,kind === 'PNG')}
        case 'PDF': return {...base,...await pdf(bytes)}
        case 'DWG': {
          const sig = latin.decode(bytes.subarray(0,6))
          check(/^AC\d{4}$/.test(sig),'DWG sarlavhasi noto‘g‘ri.')
          const v = {AC1015:'2000',AC1018:'2004',AC1021:'2007',AC1024:'2010',AC1027:'2013',AC1032:'2018'}[sig]
          return {...base,summary:'DWG '+sig+(v?' · '+v+' formati':''),
            warning:'Faqat DWG sarlavhasi o‘qildi. Chegarani yopiq poliliniya sifatida ASCII DXF ga eksport qiling.'}
        }
        case 'IFC': {
          const header = latin.decode(bytes.subarray(0,32768))
          check(header.includes('ISO-10303-21'),'IFC STEP sarlavhasi noto‘g‘ri.')
          const schema = header.match(/FILE_SCHEMA\s*\(\s*\(\s*'(\w+)'/i)?.[1]
          return {...base,summary:schema || 'IFC STEP',warning:'Faqat IFC sarlavhasi o‘qildi. BIM modeli import qilinmadi.'}
        }
        case 'SHP': {
          const view = new DataView(bytes.buffer)
          check(bytes.length >= 100 && view.getUint32(0) === 9994,'SHP sarlavhasi noto‘g‘ri.')
          return {...base,summary:'SHP · geometriya kodi '+view.getUint32(32,true),
            warning:'Faqat SHP sarlavhasi o‘qildi. Chegarani WGS 84 GeoJSON shaklida yuklang.'}
        }
        default: throw new Error('Ushbu fayl turi qo‘llanmaydi.')
      }
    } catch (error) {
      if (error.constructor === Error) throw error
      throw new Error(kind+' faylini o‘qib bo‘lmadi. Fayl tuzilishi va formatini tekshiring.')
    }
  }
  globalThis.JeyaIO = Object.freeze({read})
})()
