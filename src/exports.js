// All formats use the same local metre coordinates and cost lines as the viewer.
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
    const refs = buildings(m);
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
        const shape = `<polygon id="${layer}-${i}" points="${points(item.points)}">${title}</polygon>`;
        if (kind !== 'building') return shape;
        const {anchor:[x,y],tag,span} = refs[i];
        const font = Math.min(16/scale,span/2.4);
        return shape + `<g stroke="none">${label(x,y+font*.35,tag,font,700,'#fff','middle')}</g>`;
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

  // Geometric quantities are derived from the edited footprints, never from screen extents.
  const vector = (a,b) => [b[0]-a[0],b[1]-a[1]];
  const along = (a,v,k) => [a[0]+k*v[0],a[1]+k*v[1]];
  const length = (a,b) => Math.hypot(...vector(a,b));
  function signedArea(ring) {
    return ring.reduce((sum,[x,y],i) => {
      const [u,v] = ring[(i+1)%ring.length];
      return sum + x*v - y*u;
    },0)/2;
  }
  function rect(ring) {
    if (ring.length !== 4) return null;
    const [a,b,c,d] = ring, w = length(a,b), h = length(a,d);
    if (!w || !h) return null;
    const u = vector(a,b).map(v=>v/w), v = vector(a,d).map(n=>n/h);
    if (Math.abs(u[0]*v[0]+u[1]*v[1]) > 1e-7 ||
        length(c,along(b,v,h)) > Math.min(w,h)*1e-7) return null;
    const at = (x,y) => along(along(a,u,x),v,y);
    const t = .20;
    return {w,h,inner:Math.min(w,h) > 2*t + 1e-9
      ? [at(t,t),at(w-t,t),at(w-t,h-t),at(t,h-t)] : null};
  }
  // A bounding box centre (or even a centroid) may lie in a courtyard notch.
  // Use the same interior point as the editor and scale to the nearest edge.
  function labelPosition(ring,box) {
    if(box)return {anchor:along(ring[0],vector(ring[0],ring[2]),.5),span:Math.min(box.w,box.h)};
    const anchor=globalThis.JeyaEngine?.anchor?.(ring)??ring.reduce((v,p)=>along(v,p,1/ring.length),[0,0]);
    let span=Infinity;
    for(const [index,a] of ring.entries()){
      const delta=vector(a,ring[(index+1)%ring.length]);
      const [u,v]=vector(a,anchor),[dx,dy]=delta;
      const t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy||1)));
      span=Math.min(span,2*length(anchor,along(a,delta,t)));
    }
    return {span,anchor};
  }
  function buildings(m) {
    return m.items.filter(item=>item.kind==='building').map((item,i)=>{
      let ring=item.points;
      if (ring.length > 3 && length(ring[0],ring.at(-1)) < 1e-10) ring=ring.slice(0,-1);
      if (ring.length < 3 || !(Math.abs(signedArea(ring))>0)) throw Error('Bino konturini tekshiring.');
      const tag='B'+String(i+1).padStart(2,'0'),box=rect(ring);
      return {ring,tag,box,item,...labelPosition(ring,box),area:Math.abs(signedArea(ring)),
        id:plain(item.id) || tag, name:plain(item.name) || 'Bino',
        levels:item.floors == null ? null : num(item.floors),
        height:item.height == null ? null : num(item.height)};
    });
  }

  // R2000 ASCII DXF. Keep user data in a single group, escaping CAD control sequences.
  function cadChunks(value) {
    const parts=[];
    let out='';
    for (const char of plain(value)) {
      const part = char.replace(/[^\x20-\x7e]|[\\%]/g,
        c=>'\\U+'+c.charCodeAt(0).toString(16).padStart(4,'0').toUpperCase());
      if (out.length + part.length > 250) {parts.push(out);out='';}
      out+=part;
    }
    return [...parts,out];
  }
  const cadText = value => cadChunks(value)[0];
  function dxf(p, m) {
    const [w,h] = bounds(p);
    const data = [];
    const put = (...pairs) => data.push(...pairs);
    const point = n => +num(n).toFixed(9);
    const cad = ([x,y]) => [point(x),point(h-y)];
    const layers = [['0',7],['BOUNDARY',1],['NOTE',7],['SITE_DIM',2],['BLDG_DIM',4],
      ['BLDG_LABEL',7],['WALL_INNER',5],...kinds.map(k => [styles[k][1],styles[k][4]])];
    const size = Math.min(w,h) / 100;
    let handle = 256;
    const next = () => (handle++).toString(16).toUpperCase();
    const dims = [], list = buildings(m);
    const advanced=list.filter(b=>b.item.arch);
    const engineered=advanced.filter(b=>b.item.arch.engineering);
    const engLayer=(group,floor,role)=>group+'_'+String(floor).padStart(2,'0')+'_'+role.toUpperCase();
    if(engineered.length){
      const count=Math.max(...engineered.map(b=>b.levels));
      // Keep the architectural plan readable. CAD users can isolate each discipline.
      const palettes={KR:{axis:8,column:3,beam:5,rebar:30},MEP:{water:4,drain:93,heat:1,power:2,air:6}};
      for(let f=1;f<=count;f++)for(const [group,colors] of Object.entries(palettes)){
        for(const [key,color] of Object.entries(colors))layers.push([engLayer(group,f,key),-color]);
      }
    }
    const layerFor=(level,kind)=>'AR_'+String(level).padStart(2,'0')+'_'+kind;
    if(advanced.length){
      layers.push(['AR_ROOF',-30],['AR_FOUNDATION',-8]);
      const count=Math.max(...advanced.map(b=>b.levels));
      for(let floor=1;floor<=count;floor++){
        for(const [kind,color] of Object.entries({WALL:7,ROOM:3,DOOR:30,WINDOW:4,STAIR:2,TEXT:7})){
          layers.push([layerFor(floor,kind),floor===1?color:-color]);
        }
      }
    }
    // True aligned measurements. Use the outer normal of each edge so either winding works.
    function measure(ring,box,building) {
      const layer = building ? 'BLDG_DIM' : 'SITE_DIM';
      const direction = signedArea(ring)>0 ? -1 : 1;
      const count = box ? 2 : ring.length;
      for (let i=0;i<count;i++) {
        const a=ring[i], b=ring[(i+1)%ring.length], len=length(a,b);
        if (len < 1e-8) continue;
        const u=vector(a,b).map(n=>n/len), v=[-direction*u[1],direction*u[0]];
        const font = Math.min(size*(building ? .7 : 1),len/10);
        const start=along(a,v,3*font), end=along(b,v,3*font);
        const label=along(along(start,u,len/2),v,font);
        const angle=Math.atan2(u[1],u[0])*180/Math.PI;
        dims.push({id:next(),name:'*D'+(dims.length+1),a,b,start,end,u,v,angle,label,len,font,layer,building});
      }
    }
    const site=boundary(p).map(cad);
    const siteBox=rect(site);
    // Imported sites can have thousands of edges. Use two overall extents for irregular sites.
    if (siteBox) measure(site,siteBox);
    else {
      const xs=site.map(a=>a[0]),ys=site.map(a=>a[1]);
      const x1=Math.min(...xs),x2=Math.max(...xs),y1=Math.min(...ys),y2=Math.max(...ys);
      const box=[[x1,y2],[x2,y2],[x2,y1],[x1,y1]];
      measure(box,rect(box));
    }
    for (const b of list) measure(b.ring.map(cad),b.box,b);

    put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,
      9,'$HANDSEED',5,'SEED',9,'$MEASUREMENT',70,1,
      9,'$EXTMIN',10,point(-5*size),20,point(-8*size),30,0,
      9,'$EXTMAX',10,point(w+size*5),20,point(h+5*size),30,0,0,'ENDSEC');
    const table = (name,id,count) => put(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,count);
    const record = (name,id,owner,type) => put(0,name,name==='DIMSTYLE'?105:5,id,330,owner,
      100,'AcDbSymbolTableRecord',100,type);
    put(0,'SECTION',2,'TABLES');
    table('LTYPE','1',1);
    record('LTYPE','2','1','AcDbLinetypeTableRecord');
    put(2,'CONTINUOUS',70,0,3,'Solid line',72,65,73,0,40,0,0,'ENDTAB');
    table('LAYER','3',layers.length);
    for (const [name,color] of layers) {
      record('LAYER',next(),'3','AcDbLayerTableRecord');
      put(2,name,70,0,62,color,6,'CONTINUOUS');
    }
    put(0,'ENDTAB');
    table('STYLE','7',1);
    record('STYLE','8','7','AcDbTextStyleTableRecord');
    put(2,'Standard',70,0,40,0,41,1,50,0,71,0,42,point(size),3,'arial.ttf',4,'',0,'ENDTAB');
    table('APPID','9',1);
    record('APPID','A','9','AcDbRegAppTableRecord');
    put(2,'JEYA',70,0,0,'ENDTAB');
    table('DIMSTYLE','B',1);
    put(100,'AcDbDimStyleTable');
    record('DIMSTYLE','C','B','AcDbDimStyleTableRecord');
    put(2,'Standard',70,0,3,'<> m',40,1,41,point(size*.45),42,point(size*.3),
      44,point(size*.45),140,point(size*.7),147,point(size*.3),77,1,271,3,277,2,340,'8',0,'ENDTAB');
    const blocks = [{id:'5',name:'*Model_Space'},{id:'6',name:'*Paper_Space'},...dims];
    table('BLOCK_RECORD','4',blocks.length);
    for (const {id,name} of blocks) {
      record('BLOCK_RECORD',id,'4','AcDbBlockTableRecord');
      put(2,name);
    }
    put(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS');

    let owner='5';
    const entity = (kind,layer,subclass) => put(0,kind,5,next(),330,owner,
      100,'AcDbEntity',8,layer,100,subclass);
    const pos = (code,[x,y]) => put(code,point(x),code+10,point(y),code+20,0);
    function link(b) {
      if (!b) return;
      put(1001,'JEYA',1000,cadText(b.id));
      for (const chunk of cadChunks(b.name)) put(1000,chunk);
      if (b.levels != null) put(1070,b.levels);
      if (b.height != null) put(1040,point(b.height));
    }
    function text(layer,at,label,font,angle=0,center=true) {
      entity('TEXT',layer,'AcDbText');
      pos(10,at);
      put(40,point(font),1,cadText(label),50,point(angle),7,'Standard');
      if (center) {put(72,1);pos(11,at);}
      put(100,'AcDbText',73,center?2:0);
    }
    function line(a,b) {
      entity('LINE','0','AcDbLine');
      pos(10,a);pos(11,b);
    }
    const upright = a => ((a+270)%180)-90;
    // Supply anonymous dimension blocks as well as the native dimension entities.
    for (const block of blocks) {
      const {id,name,font,u,v,start,end,a,b,label,len,angle}=block;
      owner=id;
      entity('BLOCK','0','AcDbBlockBegin');
      put(2,name,70,font?1:0,10,0,20,0,30,0,3,name,1,'');
      if (font) {
        line(start,end);
        for (const [base,tip] of [[a,start],[b,end]]) {
          line(along(base,v,.25*font),along(tip,v,.5*font));
          const slash=[u[0]+v[0],u[1]+v[1]];
          line(along(tip,slash,-.34*font),along(tip,slash,.34*font));
        }
        text('0',label,len.toFixed(3)+' m',font,upright(angle));
      }
      entity('ENDBLK','0','AcDbBlockEnd');
    }
    owner='5';
    put(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
    function poly(layer,pts,closed=true) {
      entity('LWPOLYLINE',layer,'AcDbPolyline');
      put(90,pts.length,70,closed?1:0);
      for (const [x,y] of pts) put(10,point(x),20,point(h-y));
    }
    function architecture(b) {
      const item=b.item,world=pt=>JeyaArch.world(item,pt);
      function shape(layer,ring,id,closed=true){
        poly(layer,ring.map(world),closed);link(b);put(1000,cadText(id));
      }
      for(const part of JeyaArch.build(item)){
        const {kind,points,id,floor}=part;
        if(kind==='slab')continue;
        if(kind==='roof'||kind==='foundation'){shape('AR_'+kind.toUpperCase(),points,id);continue;}
        if(kind==='wall'||kind==='partition'){
          // Sill and lintel profiles coincide with an opening. Only pass full
          // height sections to the wall layer so the aperture remains open.
          if(Math.abs(part.height-(item.levelHeight-.18))<1e-8)
            shape(layerFor(floor,'WALL'),points,id);
          continue;
        }
        const layer=layerFor(floor,kind.toUpperCase());
        shape(layer,points,id);
        const [a,c,d,e]=points;
        if(kind==='door'){
          const axis=vector(a,c),normal=[-axis[1],axis[0]],swing=[e];
          for(let i=0;i<=16;i++){
            const angle=Math.PI*i/32;
            swing.push(along(along(e,normal,Math.cos(angle)),axis,Math.sin(angle)));
          }
          shape(layer,swing,id,false);
        }else if(kind==='window'){
          shape(layer,[along(a,vector(a,e),.5),along(c,vector(c,d),.5)],id,false);
        }
      }
      for(const [level,data] of Object.entries(item.arch.levels)){
        const f=Number(level);
        for(const r of data.rooms){
          shape(layerFor(f,'ROOM'),JeyaArch.rectangle(r.x,r.y,r.width,r.depth),r.id);
          const label=r.name+' / '+display(JeyaEngine.roomArea(item,f,r),2)+' m2';
          const font=Math.min(.22,r.depth*.22,r.width/Math.max(1,label.length));
          text(layerFor(f,'TEXT'),cad(world([r.x+r.width/2,r.y+r.depth/2])),label,font,upright(-item.angle));
          link(b);put(1000,cadText(r.id));
        }
        for(const stair of data.stairs){
          const opening=JeyaArch.rectangle(stair.x,stair.y,stair.width,stair.depth);
          shape(layerFor(f+1,'STAIR'),opening,stair.id);
          const x=stair.x+stair.width/2,y=stair.y+stair.depth*.13,s=Math.min(stair.width*.25,stair.depth*.12);
          shape(layerFor(f,'STAIR'),[[x,stair.y+stair.depth*.87],[x,y],[x-s,y+s],[x,y],[x+s,y+s]],stair.id,false);
        }
      }
    }
    function engineering(b){
      const item=b.item,frame=item.arch.engineering.frame;
      const {members,bars,segments}=JeyaEngineering.build(item);
      const world=pt=>JeyaArch.world(item,pt);
      function line3(layer,a,z){
        entity('LINE',layer,'AcDbLine');
        const [x,y]=cad(world(a)),[u,v]=cad(world(z));
        put(10,x,20,y,30,point(a[2]),11,u,21,v,31,point(z[2]));
      }
      if(frame)for(let f=1;f<=b.levels;f++){
        const layer=engLayer('KR',f,'axis'),z=(f-1)*item.levelHeight;
        const axis=(a,c,id)=>{
          line3(layer,[...a,z],[...c,z]);link(b);put(1000,id);
          text(layer,cad(world(a)),id,Math.min(.18,item.width/80,item.depth/80),upright(-item.angle));
        };
        frame.xs.forEach((x,i)=>axis([x,-.5],[x,item.depth+.5],String(i+1)));
        frame.ys.forEach((y,i)=>axis([-.5,y],[item.width+.5,y],String.fromCharCode(65+i)));
      }
      for(const r of members){
        poly(engLayer('KR',r.floor,r.kind),r.points.map(world));
        // An elevated closed footprint with thickness represents the full prism.
        put(38,point(r.z),39,point(r.height));link(b);
        put(1000,cadText(r.id),1000,cadText(r.label),1040,point(r.volume));
      }
      for(const s of segments){
        const layer=engLayer('MEP',s.floor,s.system);
        line3(layer,s.start,s.end);link(b);
        put(1000,cadText(s.id),1000,cadText(s.routeId),1040,point(s.size/1000));
        for(const chunk of cadChunks(s.name))put(1000,chunk);
        // A vertical centreline otherwise projects to a single point on plan.
        if(s.axis==='Z'){
          const [x,y]=cad(world(s.start));
          entity('CIRCLE',layer,'AcDbCircle');
          put(10,x,20,y,30,point(s.start[2]),40,point(s.size/2000));
          link(b);put(1000,cadText(s.id));
        }
      }
      // Rebar centrelines retain their actual Z heights. Compact each group
      // before appending another to bound the group-code array on large grids.
      for(const group of bars){
        const first=data.length,layer=engLayer('KR',group.floor,'rebar');
        for(const path of group.paths)for(let k=1;k<path.length;k++){
          line3(layer,path[k-1],path[k]);
          put(1001,'JEYA',1000,cadText(b.id),1000,cadText(group.id),1000,cadText(group.memberId),
            1000,group.role,1040,point(group.dia/1000));
        }
        if(data.length>first)data.push(data.splice(first).join('\r\n'));
      }
    }
    poly('BOUNDARY',boundary(p));
    let index=0;
    for (const item of m.items) {
      if (!kinds.includes(item.kind)) continue;
      const layer = styles[item.kind][1];
      if (item.kind === 'tree') {
        const [[x,y]] = item.points;
        entity('CIRCLE',layer,'AcDbCircle');
        put(10,point(x),20,point(h-y),30,0,40,point(item.radius ?? 1.5));
      } else poly(layer,item.points);
      if (item.kind !== 'building') continue;
      const b=list[index++];
      link(b);
      if(item.arch)architecture(b);
      else if (b.box?.inner) { poly('WALL_INNER',b.box.inner); link(b); }
      if(item.arch?.engineering)engineering(b);
      const ring=b.ring.map(cad);
      const center=cad(b.anchor);
      const lines=[b.tag+' / '+b.id, ...Array.from(b.name).reduce((rows,c)=>{
        if (Array.from(rows.at(-1)).length >= 17) rows.push('');
        rows[rows.length-1]+=c;
        return rows;
      },['']), (b.levels ?? '-')+' qavat / H '+(b.height==null?'-':point(b.height))+' m'];
      const first=ring[0], second=b.box && b.box.h>b.box.w ? ring[3] : ring[1];
      const [dx,dy]=vector(first,second);
      const angle=upright(Math.atan2(dy,dx)*180/Math.PI);
      const up=[-Math.sin(angle*Math.PI/180),Math.cos(angle*Math.PI/180)];
      const font=Math.min(.7*size,(b.box?Math.hypot(dx,dy):b.span)/Math.max(...lines.map(l=>l.length),1),
        b.span/(2*lines.length+1));
      lines.forEach((label,i)=>{
        text('BLDG_LABEL',along(center,up,((lines.length-1)/2-i)*font*1.65),label,font,angle);
        link(b);
      });
    }
    for (const dim of dims) {
      entity('DIMENSION',dim.layer,'AcDbDimension');
      put(2,dim.name,3,'Standard');
      pos(10,dim.end);pos(11,dim.label);
      put(70,32,71,5,42,point(dim.len),1,'<>',100,'AcDbAlignedDimension');
      pos(13,dim.a);pos(14,dim.b);
      put(50,point(dim.angle),100,'AcDbRotatedDimension');
      link(dim.building);
    }
    text('NOTE',[0,-6*size],'JEYA PROJECT   /   DASTLABKI KONSEPSIYA   /   QURILISH UCHUN YAROQSIZ   /   METR',size,0,false);
    if (list.some(b=>!b.item.arch&&b.box?.inner)) text('NOTE',[0,-7.6*size],
      'WALL_INNER   /   0.20 m shartli ichki kontur. Devor qalinligi tekshirilmagan.',size*.7,0,false);
    if(advanced.length)text('NOTE',[0,-9*size],
      'AR_01 = 1-qavat. Boshqa qavatlar, tom va poydevor qatlamlarini alohida yoqing. Eshik ochilishi shartli.',size*.7,0,false);
    if(engineered.length)text('NOTE',[0,-10.4*size],
      'KR_01 va MEP_01 qatlamlarini yoqing. Armatura va tarmoqlar fazoviy o‘q chiziqlarida berilgan.',size*.7,0,false);
    put(0,'ENDSEC',0,'EOF');
    data[data.indexOf('SEED')] = handle.toString(16).toUpperCase();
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

  function cell(v) {
    if (typeof v === 'number') return String(num(v)).replace('.',',');
    let value = plain(v);
    if (/^[\s\u200b-\u200f\uFEFF]*[=+@\-＝＋＠－]/u.test(value)) value = "'" + value;
    return '"' + value.replaceAll('"','""') + '"';
  }
  function quantities(p,m){
    const headers=['Loyiha','Variant','Bino ID','Bino','Qavat','Element','Belgi','IFC GlobalId',
      'Uzunlik (m)','Eni (m)','Balandlik (m)','Hajm (m³)','Izoh'];
    const value=n=>n==null?'':+n.toFixed(9);
    const detailed=new Set(m.items.filter(i=>i.kind==='building'&&i.arch).map(i=>i.id));
    const rows=JeyaModel.quantities(p,m).map(r=>[p.name,'ABC'[m.index],r.buildingId,r.buildingName,r.storey,
      r.kind,r.tag,r.guid,value(r.length),value(r.width),value(r.height),value(r.volume),
      r.role==='service'?'Tarmoq · '+r.systemLabel+' · '+r.routeName+' · '+r.sizeMm+' mm. Hajm shartli kvadrat qamrovga tegishli.':
      r.role==='column'||r.role==='beam'?r.label+' · Karkasning geometrik hajmi. Qurilish uchun yaroqsiz.':
      detailed.has(r.buildingId)?'Element hajmi model bo‘yicha. O‘lchamlar qamrov chegaralari. Qurilish uchun yaroqsiz.':
      r.kind==='IfcBuildingElementProxy'?'Tashqi hajm. Material miqdori hisoblanmagan.':
        'Shartli qobiq. Eshik va deraza o‘rinlari ayrilmagan. Qurilish uchun yaroqsiz.']);
    return '\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(';')).join('\r\n')+'\r\n';
  }
  function csv(p, m) {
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

  function schedule(m) {
    const rows = buildings(m);
    if (!rows.length) return '';
    const value = n => n == null ? '—' : display(n,2);
    const sum = rows.reduce((v,b)=>v+b.area,0);
    const allKnown = rows.every(b=>b.levels!=null);
    const floorArea = allKnown ? rows.reduce((v,b)=>v+b.area*b.levels,0) : null;
    return `<div class="buildings"><h2>Binolar ro‘yxati</h2>
<table><thead><tr><th>Belgi va bino nomi</th><th>Asos, m²</th><th>Qavat</th><th>Balandlik, m</th><th>Jami, m²</th></tr></thead>
<tbody>${rows.map(b=>`<tr><td><b>${b.tag}</b> · ${esc(b.name)}<br><small>ID ${esc(b.id)}</small></td>
<td>${value(b.area)}</td><td>${value(b.levels)}</td><td>${value(b.height)}</td>
<td>${value(b.levels==null ? null : b.area*b.levels)}</td></tr>`).join('')}</tbody>
<tfoot><tr><th>Jami</th><th>${value(sum)}</th><th colspan="2"></th><th>${value(floorArea)}</th></tr></tfoot></table>
<p><small>Qavatlar maydoni bino tashqi konturi bo‘yicha hisoblangan. Har bir qavatning maydoni bir xil deb olindi.</small></p>
${rows.some(b=>!b.item.arch&&b.box?.inner) ? '<p><small>DXF chizmasidagi 0,20 m ichki kontur shartli. Devor qalinligini konstruktor belgilaydi.</small></p>' : ''}
</div>`;
  }

  function roomSchedule(m){
    return buildings(m).filter(b=>b.item.arch).map(({item,tag})=>{
      const {levels,roof,foundation}=item.arch;
      const roofType={flat:'tekis',gable:'ikki nishabli',shed:'bir nishabli'}[roof.type];
      const foot={none:'berilmagan',slab:'plita',strip:'tasma'}[foundation.type];
      const rows=[];
      for(const [level,{rooms,openings,stairs}] of Object.entries(levels)){
        const count=(kind,id)=>openings.filter(o=>o.kind===kind&&o.roomId===id).length;
        rows.push('<tr><th>'+level+'-qavat · tashqi devorlar</th><td>—</td><td>—</td><td>'+
          count('door','')+'</td><td>'+count('window','')+'</td><td>'+(stairs[0]?.steps??'—')+'</td></tr>');
        for(const [i,r] of rooms.entries())rows.push('<tr><td>'+(i+1)+' · '+esc(r.name)+'</td><td>'+
          display(r.width,3)+' × '+display(r.depth,3)+'</td><td>'+display(JeyaEngine.roomArea(item,+level,r),2)+'</td><td>'+
          count('door',r.id)+'</td><td>'+count('window',r.id)+'</td><td>—</td></tr>');
      }
      return '<h2>'+tag+' · '+esc(item.name)+'</h2><p>Tom — '+roofType+' ('+display(roof.rise,3)+
        ' m). Poydevor — '+foot+(foundation.type==='none'?'':' ('+display(foundation.depth,3)+' m)')+'.</p>'+
        (rows.length?'<table><thead><tr><th>Qavat va xona</th><th>Tashqi o‘lchami, m</th><th>Sof maydon, m²</th>'+
        '<th>Eshiklar</th><th>Derazalar</th><th>Zina pog‘onalari</th></tr></thead><tbody>'+rows.join('')+
        '</tbody></table><p><small>Sof xona maydonidan devor va pastki qavatdan chiqish teshigi ayrilgan. Har bir eshik va deraza o‘zi kiritilgan devorda sanaladi.</small></p>':'');
    }).join('');
  }

  function limitSchedule(p,m) {
    if (!p.rules || !globalThis.JeyaRules) return '';
    const active=JeyaRules.check(p,m).checks.filter(c=>c.limit!==null);
    if (!active.length) return '';
    const rows=active.map(c=>{
      const sense=['setback','gap'].includes(c.key)?'≥':'≤';
      const status=c.pass===null?'Aniqlanmadi':c.pass?'Bajarildi':'Bajarilmadi';
      return '<tr><td>'+esc(c.label)+'</td><td>'+sense+' '+display(c.limit,6)+' '+c.unit+
        '</td><td>'+(c.value===null?'—':display(c.value,6)+' '+c.unit)+'</td><td>'+status+'</td></tr>';
    });
    return '<h2>Topshiriq bo‘yicha tekshiruv</h2><p>Foydalanuvchi kiritgan manba va band — '+
      esc(active[0].source||'ko‘rsatilmagan')+'.</p><table><thead><tr><th>Ko‘rsatkich</th>'+
      '<th>Chegara</th><th>Hisob</th><th>Natija</th></tr></thead><tbody>'+rows.join('')+'</tbody></table>';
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
.tables{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,550px),1fr));gap:28px}.tables>div{min-width:0}
.buildings small{font-size:.87em}th{vertical-align:bottom}td small{font-variant-numeric:tabular-nums}
@media print{body{background:white;print-color-adjust:exact;-webkit-print-color-adjust:exact}button{display:none}main,section{margin:0;width:100%}main{break-after:page}main svg{width:420mm;height:296.8mm}section{padding:13mm 16mm;font-size:12pt;box-decoration-break:clone;-webkit-box-decoration-break:clone}th,td{padding:6px 8px}h2{margin-top:16px}}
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
<div class="tables">
${schedule(m)}
<div>
<h2>Taxminiy xarajatlar</h2>
<p>${p.rate > 0 ? 'Bazaviy narx — ' + money(p.rate) + '/m².' : 'Bazaviy narx kiritilmagan.'} ${p.budget > 0 ? 'Budjet — ' + money(p.budget) + '.' : 'Budjet kiritilmagan.'} ${esc(m.costBasis)}</p>
<table><thead><tr><th>Ish turi</th><th>Miqdor</th><th>Birlik</th><th>Koeffitsiyent</th><th>Jami, so‘m</th></tr></thead><tbody>
${(m.costLines || []).map(i => `<tr><td>${esc(i.name)}</td><td>${display(i.quantity,3)}</td><td>${esc(i.unit)}</td><td>${display(i.factor,5)}</td><td>${p.rate > 0 ? display(i.amount,0) : '—'}</td></tr>`).join('')}
</tbody><tfoot><tr><th colspan="4">Taxminiy jami</th><th>${p.rate > 0 ? display(m.totalCost,0) : '—'}</th></tr></tfoot></table>
</div></div>
${roomSchedule(m)}
${limitSchedule(p,m)}
<h2>Tekshiruv va cheklovlar</h2><p>${notice}</p>
${list.length ? '<ul>' + list.map(s => '<li>' + esc(s) + '</li>').join('') + '</ul>' : ''}
</section></html>`;
  }
  globalThis.JeyaExport = Object.freeze({svg,dxf,geojson,csv,quantities,report});
})();
