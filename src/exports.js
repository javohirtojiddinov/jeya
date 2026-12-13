// The four formats use the same local metre coordinates and cost lines as the viewer.
(() => {
  'use strict';
  const styles = {
    road: ['Avtomobil yo‘li', 'ROAD', '#a6b4b9', '#788e95', 8],
    water: ['Suv havzasi', 'WATER', '#84c9d5', '#3b98ad', 4],
    sport: ['Sport maydoni', 'SPORT', '#d79266', '#af6442', 30],
    path: ['Piyodalar yo‘lagi', 'PATH', '#f9efd9', '#c9b78e', 42],
    plaza: ['Ochiq maydon', 'PLAZA', '#e5c598', '#c3a278', 32],
    bed: ['Gulzor va butalar', 'BED', '#91b96c', '#71964e', 92],
    building: ['Bino va inshoot', 'BUILDING', '#496273', '#213f4b', 5],
    tree: ['Daraxt', 'TREE', '#46986c', '#26704d', 3],
  };
  const ink = '#103f35', muted = '#537169', pale = '#d4e4da';
  const kinds = ['bed','path','road','sport','plaza','water','building','tree'];
  const clean = str => String(str ?? '').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '');
  const esc = str => clean(str).replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'
  })[c]);
  const plain = str => clean(str).replace(/\s+/g, ' ').trim();
  function num(n) {
    if (!Number.isFinite(+n)) throw Error('Chizma o‘lchamlarini tekshiring.');
    return +n;
  }
  const display = (n, digits = 1) => num(n).toLocaleString('en-US', {
    maximumFractionDigits: digits
  }).replaceAll(',', ' ').replace('.', ',');
  const money = n => display(n, 0) + ' so‘m';
  const cost = (p,m) => p.rate > 0 ? money(m.totalCost) : 'Narx kiritilmagan';
  const pct = (n, p) => display(100 * n / p.area) + '%';
  const status = p => p.approved === true ? 'Konsepsiya ma’qullangan' : 'Ko‘rib chiqish uchun';
  const warnings = (p, m) => [...new Set([...(p.warnings || []), ...(m.warnings || [])].filter(Boolean))];
  const notice = 'Dastlabki konsepsiya. Qurilish uchun yaroqsiz. Muhandislik va me’yoriy tekshiruv talab etiladi.';
  function boundary(p) {
    const points = p.boundary ?? p.site?.boundary;
    return points?.length >= 3 ? points : [
      [0, 0], [p.width, 0], [p.width, p.depth], [0, p.depth]
    ];
  }
  const areas = m => [
    ['Yashil hudud', m.greenArea, '#64a67b'],
    ['Qurilish maydoni', m.builtArea, styles.building[2]],
    ['Yo‘l va maydonlar', m.pathArea, '#d8ae70'],
    ['Suv yuzasi', m.waterArea, styles.water[2]],
  ];
  const trees = m => m.treeCount ?? m.items.filter(i => i.kind === 'tree').length;
  function bounds(p) {
    const w = num(p.width), h = num(p.depth);
    if (w <= 0 || h <= 0) throw Error('Maydon o‘lchami musbat bo‘lishi kerak.');
    return [w, h];
  }

  // A3 at 4 drawing units / mm. Each feature is an individually editable object.
  function svg(p, m) {
    const [w, h] = bounds(p);
    const scale = Math.min(940 / w, 706 / h);
    const dx = (1160 - scale * w) / 2, dy = (1240 - scale * h) / 2;
    const coord = n => +num(n).toFixed(6);
    const points = poly => poly.map(([x,y]) => coord(x) + ',' + coord(y)).join(' ');
    const box = (x,y,width,height,fill) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" fill="${fill}"/>`;
    const line = (x,y,x2,y2,col = pale) => `<path d="M${x} ${y}L${x2} ${y2}" stroke="${col}" fill="none"/>`;
    function label(x,y,str,size = 19,weight = 400,fill = ink,anchor = 'start',max = 0) {
      const value = plain(str);
      const safe = max && value.length > max ? value.slice(0, max - 1) + '…' : value;
      const fit = max && safe.length * 0.6 > max * 0.53 ? ` textLength="${Math.round(size * max * 0.53)}" lengthAdjust="spacingAndGlyphs"` : '';
      return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}"${fit}>${esc(safe)}</text>`;
    }
    const right = (y,str,size = 20,bold = 600,max = 0) => label(1626,y,str,size,bold,ink,'end',max);
    const sub = (y,str) => label(1180,y,str,16,700,muted);
    const outline = points(boundary(p));
    const groups = kinds.filter(kind => m.items.some(i => i.kind === kind));
    const geom = groups.map(kind => {
      const [name,layer,fill,stroke] = styles[kind];
      const shapes = m.items.filter(i => i.kind === kind).map((item,i) => {
        const title = `<title>${esc(item.name || name)} · ${esc(item.id ?? i + 1)}</title>`;
        if (kind === 'tree') {
          const [[x,y]] = item.points;
          const radius = coord(item.radius ?? 1.5);
          const shade = ['#398761','#509e6d','#4e9866','#42885f'][i%4];
          return `<g><circle id="${layer}-${i}" cx="${coord(x)}" cy="${coord(y)}" r="${radius}" fill="${shade}" fill-opacity=".88">${title}</circle><circle cx="${coord(x)}" cy="${coord(y)}" r="${coord(radius*0.12)}" fill="#275c46" stroke="none"/></g>`;
        }
        return `<polygon id="${layer}-${i}" points="${points(item.points)}">${title}</polygon>`;
      });
      return `<g id="${layer}" fill="${fill}" stroke="${stroke}" stroke-width="${0.82 / scale}">${shapes.join('')}</g>`;
    }).join('\n');
    const unit = 10 ** Math.floor(Math.log10(175 / scale));
    const bar = [5,2,1].find(n => n * unit * scale <= 175) * unit;
    const half = bar * scale / 2;
    let x = 1180;
    const ratio = areas(m).map(([name,area,color],i) => {
      const y = 442 + i * 42;
      const width = area * 446 / m.area;
      const part = box(x,382,width,15,color);
      x += width;
      return part + box(1180,y-13,13,13,color) + label(1205,y,name,18)
        + label(1526,y,display(area) + ' m²',18,500,ink,'end') + right(y,pct(area,m),18);
    }).join('');
    const legend = groups.map((kind,i) => {
      const [title,,color] = styles[kind];
      const xx = 1180 + (i%2) * 228, yy = 729 + 38 * Math.floor(i/2);
      return box(xx,yy-15,22,15,color) + label(xx+32,yy,title,17);
    }).join('');
    const geographic = p.site?.crs === 'WGS84' || (!p.site && Array.isArray(p.origin) && p.crs !== 'DXF');
    const north = geographic ? `<path d="M1071 213l-10 31 10-6 10 6Z" fill="${ink}"/>${label(1071,205,'N',17,700,ink,'middle')}` : '';
    const edge = h * scale + dy + 22;
    const vertical = dx - 22;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1680 1188" width="420mm" height="297mm" font-family="Arial, sans-serif">
<title>${esc(p.name)} — ${esc(m.name)}</title><desc>${esc(m.description)} ${esc(notice)}</desc>
${box(0,0,1680,1188,'#fff')}
<g id="HEADER">
${box(52,42,8,79,'#228862')}${label(80,61,'JEYA PROJECT    /    BOSH REJA',17,700,muted)}
${label(78,115,p.name,42,700,ink,'start',45)}
${right(65,p.location || 'Joylashuv ko‘rsatilmagan',21,600,38)}${right(107,status(p),17,500)}
${line(52,149,1628,149)}
</g>
<g id="PLAN">
${box(52,176,1056,901,'#f5f8f5')}
<defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r="1" fill="#ccdcd3"/></pattern></defs>
${box(52,176,1056,901,'url(#grid)')}
<g transform="translate(${dx} ${dy}) scale(${scale})" stroke-linejoin="round">
<polygon points="${outline}" fill="#cce3c1"/>
${geom}
<polygon id="BOUNDARY" points="${outline}" stroke="#205b49" fill="none" stroke-width="${2 / scale}"/>
</g>
<g id="DIMENSIONS">
${line(dx,edge,dx+w*scale,edge,muted)}${line(dx,edge-5,dx,edge+5,muted)}${line(dx+w*scale,edge-5,dx+w*scale,edge+5,muted)}
${label(580,edge+24,display(w,2)+' m',17,600,muted,'middle')}
${line(vertical,dy,vertical,dy+h*scale,muted)}${line(vertical-5,dy,vertical+5,dy,muted)}${line(vertical-5,dy+h*scale,vertical+5,dy+h*scale,muted)}
<g transform="translate(${vertical-10} 620) rotate(-90)">${label(0,0,display(h,2)+' m',17,600,muted,'middle')}</g>
${north}
${box(78,1039,half,8,ink)}${box(78+half,1039,half,8,'#89b49b')}${label(78+2*half+12,1050,display(bar,5)+' m',16,600)}
${label(1080,1050,'Mahalliy koordinatalar   /   m',16,500,muted,'end')}
</g></g>
<g id="INDEX">
${sub(203,'TANLANGAN VARIANT')}${label(1180,248,m.name,29,700,ink,'start',28)}
${line(1180,276,1626,276)}${sub(313,'YER MAYDONI')}${right(357,display(m.area)+' m²',35)}${label(1180,355,display(m.area/10000,4)+' ga',21,500)}
${ratio}${line(1180,598,1626,598)}
${label(1180,636,'Daraxtlar',19)}${right(636,display(trees(m))+' dona')}
${sub(688,'SHARTLI BELGILAR')}${legend}
${box(1155,890,496,187,ink)}
${label(1180,930,'TAXMINIY XARAJAT',16,700,'#b4e4c6')}
${label(1180,984,cost(p,m),29,700,'#fff','start',28)}
${label(1180,1043,p.budget > 0 ? 'Budjet   /   ' + money(p.budget) : 'Budjet kiritilmagan',18,400,'#ddede3','start',45)}
</g>
${line(52,1106,1628,1106)}${label(52,1144,notice,18,500,muted)}${right(1144,'GP   /   01    ·    A3',17)}
</svg>`;
  }

  // DXF is deliberately ASCII. Convert screen Y to upward-positive engineering Y.
  function dxf(p, m) {
    const [w,h] = bounds(p);
    const data = [];
    const put = (...pairs) => data.push(...pairs);
    const point = n => +num(n).toFixed(7);
    const layers = [['0',7],['BOUNDARY',1],['NOTE',7],...kinds.map(k => [styles[k][1],styles[k][4]])];
    const size = Math.min(w,h) / 66;
    let handle = 256;
    const hex = value => value.toString(16).toUpperCase();
    put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,
      9,'$HANDSEED',5,hex(handle + m.items.length + 2),9,'$MEASUREMENT',70,1,
      9,'$EXTMIN',10,0,20,point(-2*size),30,0,9,'$EXTMAX',10,point(w),20,point(h),30,0,0,'ENDSEC');
    const table = (name,id,count) => put(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,count);
    put(0,'SECTION',2,'TABLES');
    table('LTYPE','1',1);
    put(0,'LTYPE',5,'2',330,'1',100,'AcDbSymbolTableRecord',
      100,'AcDbLinetypeTableRecord',2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB',
      0,'TABLE',2,'LAYER',5,'3',330,0,100,'AcDbSymbolTable',70,layers.length);
    for (const [index,[name,color]] of layers.entries()) {
      put(0,'LAYER',5,hex(16 + index),330,'3',100,'AcDbSymbolTableRecord',
        100,'AcDbLayerTableRecord',2,name,70,0,62,color,6,'CONTINUOUS');
    }
    put(0,'ENDTAB');
    table('BLOCK_RECORD','4',2);
    const spaces = [['5','*Model_Space'],['6','*Paper_Space']];
    for (const [id,name] of spaces) {
      put(0,'BLOCK_RECORD',5,id,330,'4',100,'AcDbSymbolTableRecord',100,'AcDbBlockTableRecord',2,name);
    }
    put(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS');
    for (const [idx,[id,name]] of spaces.entries()) {
      put(0,'BLOCK',5,hex(32 + idx*2),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockBegin',
        2,name,70,0,10,0,20,0,30,0,3,name,1,'',
        0,'ENDBLK',5,hex(33 + idx*2),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockEnd');
    }
    put(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
    const entity = (kind,layer,subclass) => put(0,kind,5,hex(handle++),330,'5',
      100,'AcDbEntity',8,layer,100,subclass);
    function poly(layer,pts) {
      entity('LWPOLYLINE',layer,'AcDbPolyline');
      put(90,pts.length,70,1);
      for (const [x,y] of pts) put(10,point(x),20,point(h-y));
    }
    poly('BOUNDARY',boundary(p));
    for (const item of m.items) {
      if (!kinds.includes(item.kind)) continue;
      const layer = styles[item.kind][1];
      if (item.kind === 'tree') {
        const [[x,y]] = item.points;
        entity('CIRCLE',layer,'AcDbCircle');
        put(10,point(x),20,point(h-y),30,0,40,point(item.radius ?? 1.5));
      } else poly(layer,item.points);
    }
    entity('TEXT','NOTE','AcDbText');
    put(10,0,20,point(-size * 2),30,0,40,point(size),1,
      'JEYA PROJECT   /   DASTLABKI KONSEPSIYA   /   QURILISH UCHUN YAROQSIZ   /   METR',100,'AcDbText',0,'ENDSEC',0,'EOF');
    return data.join('\r\n') + '\r\n';
  }

  // Invert the exact tangent-plane scale used at import. No geocoding or guessed CRS.
  function geojson(p, m) {
    const site = p.site;
    if (site?.crs !== 'WGS84' || !Array.isArray(site.origin) || !Array.isArray(site.scale)
      || !(site.scale[0] > 0 && site.scale[1] > 0)) {
      throw Error('GeoJSON uchun WGS 84 koordinatali chegara yuklang.');
    }
    function lonLat([x,y]) {
      const lon = num(site.origin[0]) + num(x) / num(site.scale[0]);
      const lat = num(site.origin[1]) - num(y) / num(site.scale[1]);
      if (Math.abs(lon) > 180 || Math.abs(lat) > 90) throw Error('WGS 84 chegarasidan tashqari nuqta.');
      return [lon,lat];
    }
    function polygon(points) {
      const ring = points.map(lonLat);
      if (ring[0][0] === ring.at(-1)[0] && ring[0][1] === ring.at(-1)[1]) ring.pop();
      // A counterclockwise outer ring in lon/lat has a negative signed area in screen XY.
      const area2 = points.reduce((sum,[x,y],i) => {
        const [u,v] = points[(i + 1) % points.length];
        return sum + x*v - y*u;
      },0);
      if (area2 > 0) ring.reverse();
      ring.push(ring[0]);
      return {type:'Polygon',coordinates:[ring]};
    }
    const features = [{
      type:'Feature', geometry:polygon(boundary(p)),
      properties:{kind:'boundary',name:p.name,variant:m.name,area_m2:m.area,notice}
    }];
    for (const item of m.items) {
      const geometry = item.kind === 'tree'
        ? {type:'Point',coordinates:lonLat(item.points[0])}
        : polygon(item.points);
      const properties = {id:item.id,kind:item.kind,name:item.name,
        radius_m:item.radius,height_m:item.height,floors:item.floors,stage:'concept'};
      features.push({type:'Feature',geometry,properties});
    }
    return JSON.stringify({type:'FeatureCollection',features});
  }

  function csv(p, m) {
    function cell(v) {
      if (typeof v === 'number') return String(num(v)).replace('.',',');
      let value = plain(v);
      if (/^[\s\u200b-\u200f\uFEFF]*[=+@\-＝＋＠－]/u.test(value)) value = "'" + value;
      return '"' + value.replaceAll('"','""') + '"';
    }
    const rows = [
      ['JEYA PROJECT', p.name], ['Variant',m.name], ['Holati',status(p)], ['Izoh',notice],
      ['Maydon (m²)',m.area], ['Bazaviy narx (so‘m/m²)',p.rate], ['Budjet (so‘m)',p.budget || 'Kiritilmagan'],
      ['Hisoblash asosi',m.costBasis], [],
      ['Ish turi','Miqdor','Birlik','Koeffitsiyent','Jami (so‘m)'],
      ...(m.costLines || []).map(i => [i.name,i.quantity,i.unit,i.factor,p.rate > 0 ? i.amount : '']),
      ['Taxminiy xarajat','','','',p.rate > 0 ? m.totalCost : 'Narx kiritilmagan'],
      ...warnings(p,m).map(s => ['Ogohlantirish',s])
    ];
    return '\uFEFF' + rows.map(row => [...row,...Array(5 - row.length).fill('')].map(cell).join(';')).join('\r\n') + '\r\n';
  }

  function report(p, m) {
    const list = warnings(p,m);
    return `<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.name)} — JEYA Project</title>
<style>
@page{size:A3 landscape;margin:0}*{box-sizing:border-box}body{margin:0;background:#e8eeea;color:#103f35;font:16px/1.45 Arial,sans-serif}
main,section{width:min(100%,420mm);background:white;margin:16px auto}main svg{width:100%;height:auto;display:block}
section{padding:3.5%;overflow-wrap:anywhere}button{display:block;margin:18px auto;padding:12px 24px;background:#103f35;color:white;border:0;border-radius:7px;font:inherit;cursor:pointer}
h1{font-size:32px;margin:0}h2{font-size:21px;margin:26px 0 8px}p,li{margin:4px 0 12px}small{color:#45695d}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;padding:8px;border-bottom:1px solid #d4e4da}th:first-child,td:first-child{text-align:left}
thead,tfoot{background:#e0efe4}tr,li{break-inside:avoid}h1,h2{break-after:avoid}
@media print{body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}button{display:none}main,section{margin:0;width:100%}main{break-after:page}main svg{width:420mm;height:296.8mm}section{padding:13mm 16mm;font-size:12pt}}
</style>
<button onclick="window.print()">Chop etish / PDF</button>
<main>${svg(p,m)}</main>
<section><small>JEYA PROJECT &nbsp; / &nbsp; DASTLABKI HISOB &nbsp; / &nbsp; ${esc(status(p))}</small>
<h1>${esc(p.name)} · ${esc(m.name)}</h1>
<p>${esc(p.location)}</p><p>${esc(m.description)}</p>
${p.brief ? `<h2>Texnik topshiriq</h2><p style="white-space:pre-wrap">${esc(p.brief)}</p>` : ''}
<h2>Maydonlar balansi</h2>
<p>${areas(m).map(([label,area]) => label + ' — ' + display(area) + ' m² (' + pct(area,m) + ')').join(' &nbsp; · &nbsp; ')}</p>
<p>${esc(m.areaMethod)}</p>
<h2>Taxminiy xarajatlar</h2>
<p>${p.rate > 0 ? 'Bazaviy narx — ' + money(p.rate) + '/m².' : 'Bazaviy narx kiritilmagan.'} ${p.budget > 0 ? 'Budjet — ' + money(p.budget) + '.' : 'Budjet kiritilmagan.'} ${esc(m.costBasis)}</p>
<table><thead><tr><th>Ish turi</th><th>Miqdor</th><th>Birlik</th><th>Koeffitsiyent</th><th>Jami, so‘m</th></tr></thead><tbody>
${(m.costLines || []).map(i => `<tr><td>${esc(i.name)}</td><td>${display(i.quantity,3)}</td><td>${esc(i.unit)}</td><td>${display(i.factor,5)}</td><td>${p.rate > 0 ? display(i.amount,0) : '—'}</td></tr>`).join('')}
</tbody><tfoot><tr><th colspan="4">Taxminiy jami</th><th>${p.rate > 0 ? display(m.totalCost,0) : '—'}</th></tr></tfoot></table>
<h2>Tekshiruv va cheklovlar</h2><p>${notice}</p>
${list.length ? '<ul>' + list.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : ''}
</section></html>`;
  }
  globalThis.JeyaExport = Object.freeze({svg,dxf,geojson,csv,report});
})();
