/* JEYA Project — conceptual massing. World units are metres. The input uses
   x east and y south. No elevations, foundations or surveyed CRS are inferred. */
(() => {
  'use strict';
  const notice = 'Dastlabki konsepsiya. Balandliklar shartli. Qurilish uchun yaroqsiz.';
  const bad = () => { throw new Error('Model geometriyasini tekshiring.'); };
  const check = n => Number.isFinite(n) && Math.abs(n) <= 1e7 ? n : bad();
  const positive = n => check(n) > 0 ? n : bad();
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const near = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]) < 1e-9;
  function ring(points) {
    const p = [];
    for (const [x,y] of points) {
      const v = [check(x),check(y)];
      if (!p.length || !near(p.at(-1),v)) p.push(v);
    }
    if (p.length && near(p.at(-1),p[0])) p.pop();
    if (p.length < 3 || p.length > 4096) bad();
    const twiceArea = p.reduce((s,a,i) => s+cross(p[0],a,p[(i+1)%p.length]),0);
    if (Math.abs(twiceArea) < 1e-10) bad();
    return twiceArea > 0 ? p : p.reverse();
  }
  function prepare(project, plan) {
    const {width:w, depth:d} = project;
    const boundary = ring(plan.boundary ?? project.boundary ?? [[0,0],[w,0],[w,d],[0,d]]);
    const items = plan.items.map(item => {
      if (item.kind === 'tree') {
        const [[x,y]] = item.points;
        const radius = positive(item.radius ?? 1);
        return {...item,x:check(x),y:check(y),radius,height:positive(item.height ?? 2.5*radius)};
      }
      const points = ring(item.points);
      if (item.kind !== 'building') return {...item,points};
      const floors = item.floors ?? project.floors ?? 1;
      if (!Number.isInteger(floors) || floors < 1 || floors > 100) bad();
      return {...item,points,floors,height:positive(item.height ?? floors*3.2)};
    });
    return {boundary,items};
  }

  // IFC GlobalId encodes 128 bits using the buildingSMART alphabet.
  function guid() {
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6]&15)|64;
    b[8] = (b[8]&63)|128;
    const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
    let n = b.reduce((s,v) => s*256n + BigInt(v),0n), out = '';
    for (let i=0;i<22;i++,n>>=6n) out = alphabet[Number(n&63n)]+out;
    return "'"+out+"'";
  }
  // STEP strings remain ASCII even for Uzbek or Cyrillic project names.
  function quote(value) {
    const s = String(value ?? '');
    let out = "'", hex = '';
    function flush() {
      if (hex) out += '\\X2\\'+hex+'\\X0\\';
      hex = '';
    }
    for (let i=0;i<s.length;i++) {
      const n=s.charCodeAt(i);
      if (n < 32 || n > 126 || n === 92) hex += n.toString(16).toUpperCase().padStart(4,'0');
      else { flush(); out += n === 39 ? "''" : s[i]; }
    }
    flush();
    return out+"'";
  }
  const real = n => check(n).toFixed(9).replace(/0+$/,'').replace(/^-0\.$/,'0.');
  function ifc(project, plan) {
    const {boundary,items} = prepare(project,plan);
    const data = [];
    function entity(name, ...args) {
      const id = '#'+(data.length+1);
      data.push(id+'=IFC'+name+'('+args.join(',')+');');
      return id;
    }
    const list = a => '('+a.join(',')+')';
    const root = (name,label,...args) => entity(name,guid(),'$',quote(label),'$',...args);
    const point = (...coords) => entity('CARTESIANPOINT',list(coords.map(real)));
    const axis = (x=0,y=0,z=0) => entity('AXIS2PLACEMENT3D',point(x,y,z),'$','$');
    const zero = axis();
    const local = (rel,z=0) => entity('LOCALPLACEMENT',rel,z===0 ? zero : axis(0,0,z));
    const up = entity('DIRECTION','(0.,0.,1.)');
    const ctx = entity('GEOMETRICREPRESENTATIONCONTEXT',"'Model'","'Model'",3,'1.E-7',zero,'$');
    const units = entity('UNITASSIGNMENT',list(['LENGTHUNIT','AREAUNIT','VOLUMEUNIT'].map((u,i) =>
      entity('SIUNIT','*','.'+u+'.','$','.'+['METRE','SQUARE_METRE','CUBIC_METRE'][i]+'.'))));
    const label = project.name || 'JEYA Project';
    const job = entity('PROJECT',guid(),'$',quote(label),quote(notice),'$',quote(plan.name),"'Konsepsiya'",list([ctx]),units);
    const shape = (id,type,geometry) => entity('PRODUCTDEFINITIONSHAPE','$','$',list([
      entity('SHAPEREPRESENTATION',ctx,quote(id),quote(type),list([geometry]))]));
    function outline(points,profile=false) {
      // IFC XY is east/north. Reverse winding to keep the profile CCW.
      const ids = points.slice().reverse().map(([x,y]) => profile ? point(x,-y) : point(x,-y,0));
      return entity('POLYLINE',list([...ids,ids[0]]));
    }
    const curves = (id,lines) => shape(id,'GeometricCurveSet',entity('GEOMETRICCURVESET',list(lines)));
    const base = local('$');
    const site = root('SITE',project.location || label,'$',base,curves('FootPrint',[outline(boundary)]),'$','.ELEMENT.','$','$','$','$','$');
    const aggregate = (parent,children) => {
      if (children.length) entity('RELAGGREGATES',guid(),'$','$','$',parent,list(children));
    };
    const contain = (container,children) => {
      if (children.length) entity('RELCONTAINEDINSPATIALSTRUCTURE',guid(),'$','$','$',list(children),container);
    };
    aggregate(job,[site]);
    const buildings = [], annotations = [], layers = new Map();
    for (const f of items) {
      if (f.kind !== 'building') {
        const layer = f.kind;
        if (!layers.has(layer)) layers.set(layer,{name:f.name || layer,lines:[]});
        layers.get(layer).lines.push(f.kind === 'tree'
          ? entity('CIRCLE',axis(f.x,-f.y),real(f.radius)) : outline(f.points));
        continue;
      }
      const placement = local(base), title = f.name || 'Bino';
      const building = root('BUILDING',title,'$',placement,'$','$','.ELEMENT.','$','$','$');
      buildings.push(building);
      const profile = entity('ARBITRARYCLOSEDPROFILEDEF','.AREA.','$',outline(f.points,true));
      const storeys = [], step = f.height / f.floors;
      for (let i=0;i<f.floors;i++) {
        const level = local(placement,step*i);
        const storey = root('BUILDINGSTOREY',(i+1)+'-qavat','$',level,'$','$','.ELEMENT.',real(step*i));
        storeys.push(storey);
        // Proxy mass only. No load-bearing element or slab is asserted.
        const solid = entity('EXTRUDEDAREASOLID',profile,zero,up,real(step));
        const mass = root('BUILDINGELEMENTPROXY',title+' / '+(i+1),"'Konseptual hajm'",
          local(level),shape('Body','SweptSolid',solid),quote((f.id || title)+'-'+(i+1)),'.NOTDEFINED.');
        contain(storey,[mass]);
      }
      aggregate(building,storeys);
    }
    for (const {name,lines} of layers.values()) {
      annotations.push(root('ANNOTATION',name,'$',local(base),curves('Annotation',lines)));
    }
    aggregate(site,buildings);
    contain(site,annotations);
    return ['ISO-10303-21;','HEADER;',
      "FILE_DESCRIPTION(('JEYA conceptual massing'),'2;1');",
      "FILE_NAME('JEYA.ifc','"+new Date().toISOString().slice(0,19)+"',('JEYA'),('JEYA'),'JEYA Project','JEYA Project','');",
      "FILE_SCHEMA(('IFC4'));",'ENDSEC;','DATA;',...data,'ENDSEC;','END-ISO-10303-21;',''].join('\r\n');
  }

  // Ear clipping for one simple ring. Concave parcels must not be filled
  // with an unconstrained triangle fan. Do not bridge holes or invent edges.
  function triangles(points) {
    const p = points.slice(), faces = [], eps = 1e-11;
    let i=0, misses=0;
    while (p.length>2) {
      const n=p.length;
      i%=n;
      const a=p[(i+n-1)%n], b=p[i], c=p[(i+1)%n];
      const turn = cross(a,b,c);
      if (Math.abs(turn) <= eps) { p.splice(i,1); misses=0; continue; }
      if (turn>0 && !p.some(v => v!==a && v!==b && v!==c &&
          cross(a,b,v)>=-eps && cross(b,c,v)>=-eps && cross(c,a,v)>=-eps)) {
        faces.push([a,b,c]);
        p.splice(i,1);
        misses=0;
      } else if (++misses>n) bad();
      else i++;
    }
    return faces;
  }
  const at = ([x,z],y) => [x,y,z];
  function triangle(out,a,b,c) {
    const [u,v,w] = b.map((n,i)=>n-a[i]), [r,s,t] = c.map((n,i)=>n-a[i]);
    const normal = [v*t-w*s,w*r-u*t,u*s-v*r];
    const length = Math.hypot(...normal);
    if (!length) return;
    const unit = normal.map(n=>n/length);
    out.xyz.push(...a,...b,...c);
    out.normals.push(...unit,...unit,...unit);
  }
  function sides(out,lo,hi) {
    for (let i=0;i<lo.length;i++) {
      const j=(i+1)%lo.length;
      triangle(out,lo[i],hi[i],hi[j]);
      triangle(out,lo[i],hi[j],lo[j]);
    }
  }
  function surface(top,points,height,bottom=null,base=0) {
    for (const [a,b,c] of triangles(points)) {
      triangle(top,at(a,height),at(c,height),at(b,height));
      if (bottom) triangle(bottom,at(a,base),at(b,base),at(c,base));
    }
    if (bottom) sides(bottom,points.map(p=>at(p,base)),points.map(p=>at(p,height)));
  }
  function tree(trunk,crown) {
    // A shared one-metre-high model, scaled per tree using plan dimensions.
    const circle = radius => Array.from({length:8},(_,i)=>
      [radius*Math.cos(i*Math.PI/4),radius*Math.sin(i*Math.PI/4)]);
    surface(trunk,circle(.085),.52,trunk);
    const levels = [[0,.26],[.72,.35],[1,.61],[.69,.87],[0,1]];
    const rings = levels.map(([r,h])=>circle(r).map(p=>at(p,h)));
    for (let i=1;i<rings.length;i++) sides(crown,rings[i-1],rings[i]);
  }
  const palette = {
    site:['Yer',.36,.57,.23], base:['Zamin',.24,.21,.12], building:['Fasad',.68,.46,.28],
    roof:['Tom',.86,.84,.74], path:['Yo‘lak',.77,.67,.49], plaza:['Maydon',.71,.65,.55],
    water:['Suv',.045,.39,.55], road:['Yo‘l',.19,.22,.25], sport:['Sport',.63,.25,.14],
    bed:['Gulzor',.53,.68,.17], trunk:['Tana',.24,.13,.055], crown:['Barglar',.07,.33,.095]
  };
  function glb(project,plan) {
    const {boundary,items} = prepare(project,plan);
    const doc = {asset:{version:'2.0',generator:'JEYA Project',extras:{notice}},
      scene:0,scenes:[{name:(project.name || 'JEYA')+' / '+plan.name,nodes:[]}],
      nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]};
    const chunks = [], materials = new Map();
    let length = 0;
    function attribute(values,bounds=false) {
      if (!values.length) bad();
      const data = new Float32Array(values);
      const view = doc.bufferViews.push({buffer:0,byteOffset:length,byteLength:data.byteLength,target:34962})-1;
      const acc = {bufferView:view,componentType:5126,count:data.length/3,type:'VEC3'};
      if (bounds) {
        acc.min = [Infinity,Infinity,Infinity];
        acc.max = [-Infinity,-Infinity,-Infinity];
        data.forEach((n,i)=>{
          const k=i%3;
          acc.min[k]=Math.min(acc.min[k],n);
          acc.max[k]=Math.max(acc.max[k],n);
        });
      }
      chunks.push(new Uint8Array(data.buffer));
      length+=data.byteLength;
      return doc.accessors.push(acc)-1;
    }
    function mesh(name,...parts) {
      const primitives = parts.map(({kind,xyz,normals})=>{
        if (!materials.has(kind)) {
          const [label,...rgb] = palette[kind];
          materials.set(kind,doc.materials.push({name:label,pbrMetallicRoughness:{
            baseColorFactor:[...rgb,1],metallicFactor:0,roughnessFactor:kind==='water'?.19:.83}})-1);
        }
        return {attributes:{POSITION:attribute(xyz,true),NORMAL:attribute(normals)},material:materials.get(kind)};
      });
      return doc.meshes.push({name,primitives})-1;
    }
    function add(name,mesh,properties={}) {
      doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,...properties})-1);
    }
    const part = kind => ({kind,xyz:[],normals:[]});
    const ground = part('site'), edge = part('base');
    surface(ground,boundary,0,edge,-.35);
    add('Hudud',mesh('Hudud',ground,edge));
    let plant;
    items.forEach((f,i)=>{
      const name = (f.name || f.kind)+' · '+(f.id ?? i+1);
      if (f.kind==='tree') {
        if (plant===undefined) {
          const trunk=part('trunk'), crown=part('crown');
          tree(trunk,crown);
          plant=mesh('Daraxt',trunk,crown);
        }
        add(name,plant,{translation:[f.x,0,f.y],scale:[f.radius,f.height,f.radius]});
      } else if (f.kind==='building') {
        const roof=part('roof'), walls=part('building');
        surface(roof,f.points,f.height,walls);
        add(name,mesh(name,roof,walls),{extras:{floors:f.floors,height:f.height}});
      } else {
        if (!Object.hasOwn(palette,f.kind)) bad();
        const layer=part(f.kind);
        // Thin display offsets preserve plan draw order at intersections.
        surface(layer,f.points,.008+.05*i/items.length);
        add(name,mesh(name,layer));
      }
    });
    doc.buffers.push({byteLength:length});
    const json = new TextEncoder().encode(JSON.stringify(doc));
    const size = Math.ceil(json.byteLength/4)*4, bytes = new Uint8Array(28+size+length);
    const dv = new DataView(bytes.buffer);
    const put = (offset,n) => dv.setUint32(offset,n,true);
    put(0,0x46546c67); put(4,2); put(8,bytes.length);
    put(12,size); put(16,0x4e4f534a);
    bytes.fill(32,20,20+size);
    bytes.set(json,20);
    put(20+size,length); put(24+size,0x004e4942);
    let offset=28+size;
    for (const c of chunks) { bytes.set(c,offset); offset+=c.length; }
    return bytes;
  }
  globalThis.JeyaModel=Object.freeze({ifc,glb});
})();
