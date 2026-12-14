/* Conceptual IFC4, GLB and quantity schedules. Local metres, x east, y south.
   Architecture uses the editor's solids, not a second set of inferred walls. */
(() => {
  'use strict';
  const notice = 'Dastlabki konsepsiya. Balandliklar shartli. Qurilish uchun yaroqsiz.';
  // Illustrative envelope dimensions only, not structural specifications.
  const wall = .20, slab = .18;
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
  function rectangle(points) {
    if (points.length !== 4) return null;
    const [[x,y],[a,b],[c,d],[e,f]] = points;
    const width=Math.hypot(a-x,b-y), depth=Math.hypot(e-x,f-y);
    const ux=(a-x)/width, uy=(b-y)/width;
    // Verify all four corners against a true rectangle before using profiles.
    if (Math.hypot(e-x+uy*depth,f-y-ux*depth)>1e-7 ||
        Math.hypot(c-a+uy*depth,d-b-ux*depth)>1e-7) return null;
    return {width,depth,ux,uy};
  }
  // Append the same solids used by the engineering editor. Bars are a
  // schedule on their host, never additional concrete or duplicate meshes.
  function appendEngineering(f) {
    const {frame,routes}=f.arch.engineering;
    if(frame) {
      const {members,bars}=JeyaFrame.build(f,{paths:false});
      const byId=new Map();
      for(const bar of bars) {
        if(!byId.has(bar.memberId))byId.set(bar.memberId,{steelKg:0,coverMm:frame.cover,spacingMm:frame.spacing});
        const schedule=byId.get(bar.memberId);
        schedule[bar.role+'Count']=bar.count;
        schedule[bar.role+'DiaMm']=bar.dia;
        schedule.steelKg+=bar.kg;
      }
      for(const m of members)f.components.push({...m,rebar:byId.get(m.id)});
    }
    if(routes.length)for(const s of JeyaMEP.build(f).segments)f.components.push(s);
  }
  function prepare(project, plan) {
    const {width:w, depth:d} = project;
    const boundary = ring(plan.boundary ?? project.boundary ?? [[0,0],[w,0],[w,d],[0,d]]);
    const used = new Set();
    let next = 0;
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
      const rise=item.arch ? positive(item.arch.roof.rise) : 0;
      const levelHeight=positive(item.levelHeight ?? (item.height == null ? 3.2 : (item.height-rise)/floors));
      const height=positive(item.height ?? floors*levelHeight+rise);
      if (Math.abs(height-floors*levelHeight-rise)>1e-6) bad();
      const id = String(item.id ?? 'legacy-'+(++next));
      if (used.has(id)) throw new Error('Bino identifikatori takrorlangan.');
      used.add(id);
      const rect=rectangle(points);
      const proxy = !rect ? 'Kontur to‘g‘ri to‘rtburchak emas' :
        Math.min(rect.width,rect.depth)<=2*wall+1e-6 || levelHeight<=slab+1e-6 ?
        'O‘lchamlar shartli qobiq uchun kichik' : null;
      const footprintArea=points.reduce((s,a,i)=>s+cross(points[0],a,points[(i+1)%points.length]),0)/2;
      const f={...item,id,points,floors,levelHeight,height,rect,proxy,footprintArea};
      if (f.arch) {
        f.angle=check(f.angle??0);
        f.proxy=null;
        f.components=JeyaArch.build(f);
        if(f.arch.engineering)appendEngineering(f);
        const expected=JeyaArch.outline(f).map(p=>JeyaArch.world(f,p));
        if(expected.length!==points.length || expected.some(([x,y],i)=>
          !Number.isFinite(x+y)||Math.hypot(x-points[i][0],y-points[i][1])>1e-6))bad();
      }
      return f;
    });
    const modelId=String(project.modelId || project.id || project.name || 'JEYA');
    const variant=plan.index ?? 0;
    return {boundary,items,modelId,variant,idFor:(...key)=>guid([modelId,variant,...key])};
  }

  // Custom UUIDv8: FNV-1a-128 of semantic keys, not record order, geometry
  // or display names. This is a persistent object identity, not a signature.
  function guid(key) {
    let n = 0x6c62272e07bb014262b821756295c58dn;
    for (const byte of new TextEncoder().encode(JSON.stringify(key)))
      n = BigInt.asUintN(128,(n^BigInt(byte))*0x1000000000000000000013bn);
    n = (n & ~(15n<<76n | 3n<<62n)) | (8n<<76n) | (2n<<62n);
    const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$';
    let out = '';
    for (let i=0;i<22;i++,n>>=6n) out = alphabet[Number(n&63n)]+out;
    return out;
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
  const real = n => (Number.isFinite(n) && Math.abs(n)<1e20 ? n : bad())
    .toFixed(9).replace(/0+$/,'').replace(/^-0\.$/,'0.');
  // Both the IFC writer and the quantity schedule consume the same local
  // sections, offsets and semantic object keys. Return walls fit between the
  // full-length walls. The slab occupies the first 0.18 m of each storey.
  function storeyParts(f) {
    const {width:w,depth:d}=f.rect || {};
    if (f.proxy) return [{kind:'IfcBuildingElementProxy',code:'P',label:'Proxy / '+f.proxy,
      length:w ?? null,width:d ?? null,height:f.levelHeight,area:f.footprintArea}];
    const centres=[[w/2,-wall/2],[w-wall/2,-d/2],[w/2,-d+wall/2],[wall/2,-d/2]];
    return [
      {kind:'IfcSlab',code:'S',label:'Plita',length:w,width:d,height:slab,position:[w/2,-d/2,0]},
      ...centres.map(([x,y],j)=>{
        const turn=j%2;
        return {kind:'IfcWall',code:'W'+(j+1),label:'Devor '+(j+1),length:turn?d-2*wall:w,
          width:wall,height:f.levelHeight-slab,position:[x,y,slab,1-turn,turn]};
      })
    ];
  }
  function measure(f,storey,part,idFor) {
    const {kind,code,length,width,height}=part;
    const key=[f.id,storey,code];
    return {buildingId:f.id,buildingName:f.name || 'Bino',storey,
      guid:idFor(kind.slice(3).toUpperCase(),...key),kind,tag:key.join('-'),
      length,width,height,volume:(part.area ?? length*width)*height};
  }
  const classes = {
    wall:'IfcWall', partition:'IfcWall', slab:'IfcSlab', window:'IfcWindow',
    door:'IfcDoor', stair:'IfcStairFlight', roof:'IfcRoof', foundation:'IfcFooting',
    column:'IfcColumn',beam:'IfcBeam',service:'IfcBuildingElementProxy'
  };
  const names = {
    wall:'Tashqi devor',partition:'Ichki devor',slab:'Plita',window:'Deraza',
    door:'Eshik',stair:'Zinapoya',roof:'Tom',foundation:'Poydevor',
    column:'Ustun',beam:'Rigel',service:'Tarmoq qamrovi'
  };
  const engineeringRole=role=>role==='column'||role==='beam'||role==='service';
  const materialKey=row=>row.role==='service'?'service-'+row.system:row.role;
  function engineeringData(p) {
    const axis={axis:p.axis,axisLength:p.length};
    if(p.kind!=='service')return {...axis,label:p.label,rebar:p.rebar};
    const systemLabel=JeyaMEP.systems[p.system].label;
    return {...axis,system:p.system,systemLabel,routeId:p.routeId,routeName:p.name,
      sizeMm:p.size,label:systemLabel+' / '+p.name,proxy:'square-envelope'};
  }
  const rectPoints=({x,y,width:w,depth:d})=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
  function spaces(f,floor,idFor) {
    return (f.arch.levels[floor]?.rooms||[]).map(r=>({
      ...r,storey:floor,guid:idFor('SPACE',f.id,floor,r.id),grossArea:r.width*r.depth
    }));
  }
  // A perforated wall, flight of stairs or slab around a shaft may comprise
  // multiple non-overlapping prisms. Keep one GUID per logical product.
  function architecture(f,idFor) {
    const floors=Array.from({length:f.floors},()=>new Map());
    for(const p of f.components) {
      const role=p.kind;
      const code=(role==='wall'||role==='partition')?p.hostId:
        (role==='door'||role==='window')?p.openingId:role==='stair'?p.stairId:
        engineeringRole(role)?p.id:'';
      if(code==null||!classes[role])bad();
      const key=role+(code===''?'':'-'+code);
      const level=floors[p.floor-1];
      if(!level)bad();
      if(!level.has(key))level.set(key,[]);
      level.get(key).push(p);
    }
    return floors.map((groups,index)=>Array.from(groups,([key,parts])=>{
      const first=parts[0],storey=index+1,role=first.kind;
      const kind=classes[role],tag=[f.id,storey,key].join('-');
      let minX=Infinity,minY=Infinity,minZ=Infinity,maxX=-Infinity,maxY=-Infinity,maxZ=-Infinity;
      let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity,volume=0;
      const loop=first.roomId?rectPoints(f.arch.levels[storey].rooms.find(r=>r.id===first.roomId)):JeyaArch.outline(f);
      const edge=first.edge;
      const alongY=engineeringRole(role)&&first.axis==='Y';
      let u=alongY?0:1,v=alongY?1:0;
      if(Number.isInteger(edge)&&role!=='foundation') {
        const [x,y]=loop[edge], [a,b]=loop[(edge+1)%loop.length];
        const len=positive(Math.hypot(a-x,b-y));
        u=(a-x)/len; v=(b-y)/len;
      }
      for(const p of parts) {
        for(const [x,y] of p.points) {
          minX=Math.min(x,minX); minY=Math.min(y,minY); maxX=Math.max(x,maxX); maxY=Math.max(y,maxY);
          minU=Math.min(minU,u*x+v*y); maxU=Math.max(maxU,u*x+v*y);
          minV=Math.min(minV,u*y-v*x); maxV=Math.max(maxV,u*y-v*x);
        }
        minZ=Math.min(minZ,p.z);maxZ=Math.max(maxZ,p.z+p.height);
        if(!Number.isFinite(p.volume)||p.volume<=0)bad();
        volume+=p.volume;
      }
      const guid=idFor(kind.slice(3).toUpperCase(),f.id,storey,key);
      const row={buildingId:f.id,buildingName:f.name||'Bino',storey,kind,tag,guid,role,
        length:maxU-minU,width:maxV-minV,height:maxZ-minZ,volume,pieceIds:parts.map(p=>p.id)};
      if(engineeringRole(role))Object.assign(row,engineeringData(first));
      // Elbows can trim or extend the square visualization. Schedule the
      // original centreline length, while retaining the actual proxy volume.
      if(role==='service') {
        row.length=first.length;
        row.width=row.height=first.size/1000;
      }
      return {row,key,parts,origin:[minX,minY,minZ-index*f.levelHeight],size:[maxX-minX,maxY-minY,maxZ-minZ]};
    }));
  }
  function quantities(project,plan) {
    const {items,idFor}=prepare(project,plan), rows=[];
    for (const f of items) {
      if (f.kind!=='building') continue;
      if(f.arch) {
        for(const level of architecture(f,idFor))for(const {row} of level)rows.push(row);
        continue;
      }
      const parts=storeyParts(f);
      for (let storey=1;storey<=f.floors;storey++)
        for (const part of parts) rows.push(measure(f,storey,part,idFor));
    }
    return rows;
  }
  // Unrotated, local plan axes. Keep floor inspection independent of the
  // visual spacing used in an exploded drawing and of any site rotation.
  function assembly(project,plan,id,storey) {
    const {items,idFor}=prepare(project,plan), f=items.find(o=>o.kind==='building'&&o.id===id);
    if(!f||!Number.isInteger(storey)||storey<1||storey>f.floors)bad();
    if(f.arch)return architecture(f,idFor)[storey-1].map(({row,origin,size})=>({...row,origin,size}));
    if(f.proxy)return [];
    return storeyParts(f).map(part=>{
      const [x,y,z]=part.position, turn=part.position[4]===1;
      const dx=turn?part.width:part.length, dy=turn?part.length:part.width;
      return {...measure(f,storey,part,idFor),origin:[x-dx/2,-y-dy/2,z],size:[dx,dy,part.height]};
    });
  }
  // Construct a closed shell once for both glTF and IFC tessellation. Mapping
  // the local positive ring to [x,-y,z] or [x,z,y] reverses the top winding.
  function shell(p) {
    const n=p.points.length,vertices=[],faces=[];
    for(const [x,y] of p.points)vertices.push([x,y,p.z]);
    p.points.forEach(([x,y],i)=>vertices.push([x,y,p.top?p.top[i]:p.z+p.height]));
    for(const [a,b,c] of JeyaArch.triangles(p.points))faces.push([a,b,c],[a+n,c+n,b+n]);
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      faces.push([i,i+n,j+n],[i,j+n,j]);
    }
    return {vertices,faces};
  }
  const roofType={flat:'.FLAT_ROOF.',shed:'.SHED_ROOF.',gable:'.GABLE_ROOF.'};
  function ifc(project, plan) {
    const {boundary,items,idFor} = prepare(project,plan);
    const data = [];
    function entity(name, ...args) {
      const id = '#'+(data.length+1);
      data.push(id+'=IFC'+name+'('+args.join(',')+');');
      return id;
    }
    const list = a => '('+a.join(',')+')';
    const uid = (...key) => quote(idFor(...key));
    const root = (name,key,label,...args) => entity(name,uid(name,...key),'$',quote(label),'$',...args);
    const point = (...coords) => entity('CARTESIANPOINT',list(coords.map(real)));
    const axis = (x=0,y=0,z=0) => entity('AXIS2PLACEMENT3D',point(x,y,z),'$','$');
    const zero = axis();
    const local = (rel,z=0) => entity('LOCALPLACEMENT',rel,z===0 ? zero : axis(0,0,z));
    const up = entity('DIRECTION','(0.,0.,1.)');
    function placed(parent,x,y,z,ux=1,uy=0) {
      const dir=entity('DIRECTION',list([real(ux),real(uy),'0.']));
      return entity('LOCALPLACEMENT',parent,entity('AXIS2PLACEMENT3D',point(x,y,z),up,dir));
    }
    const ctx = entity('GEOMETRICREPRESENTATIONCONTEXT',"'Model'","'Model'",3,'1.E-7',zero,'$');
    const kg=items.some(f=>f.arch?.engineering?.frame)
      ?entity('SIUNIT','*','.MASSUNIT.','.KILO.','.GRAM.'):null;
    const units = entity('UNITASSIGNMENT',list(['LENGTHUNIT','AREAUNIT','VOLUMEUNIT'].map((u,i) =>
      entity('SIUNIT','*','.'+u+'.','$','.'+['METRE','SQUARE_METRE','CUBIC_METRE'][i]+'.')).concat(kg?[kg]:[])));
    const label = project.name || 'JEYA Project';
    const job = entity('PROJECT',uid('PROJECT'),'$',quote(label),quote(notice),'$',quote(plan.name),"'Konsepsiya'",list([ctx]),units);
    const shape = (id,type,geometry) => entity('PRODUCTDEFINITIONSHAPE','$','$',list([
      entity('SHAPEREPRESENTATION',ctx,quote(id),quote(type),list([geometry].flat()))]));
    function outline(points,profile=false) {
      // IFC XY is east/north. Reverse winding to keep the profile CCW.
      const ids = points.slice().reverse().map(([x,y]) => profile ? point(x,-y) : point(x,-y,0));
      return entity('POLYLINE',list([...ids,ids[0]]));
    }
    const curves = (id,lines) => shape(id,'GeometricCurveSet',entity('GEOMETRICCURVESET',list(lines)));
    const base = local('$');
    const site = root('SITE',[],project.location || label,'$',base,curves('FootPrint',[outline(boundary)]),'$','.ELEMENT.','$','$','$','$','$');
    const aggregate = (key,parent,children) => {
      if (children.length) entity('RELAGGREGATES',uid('aggregate',...key),'$','$','$',parent,list(children));
    };
    const contain = (key,container,children) => {
      if (children.length) entity('RELCONTAINEDINSPATIALSTRUCTURE',uid('contain',...key),'$','$','$',list(children),container);
    };
    const relate = (key,obj,pset) => entity('RELDEFINESBYPROPERTIES',uid('properties',...key),'$','$','$',list([obj]),pset);
    const prop = (name,type,value) => entity('PROPERTYSINGLEVALUE',quote(name),'$','IFC'+type+'('+value+')','$');
    function areas(key,obj,type,values) {
      const quantities=Object.entries(values).map(([name,value])=>entity('QUANTITYAREA',quote(name),'$','$',real(value),'$'));
      const set = root('ELEMENTQUANTITY',key,'Qto_'+type+'BaseQuantities','$',list(quantities));
      relate(['area',...key],obj,set);
    }
    const profile2D=entity('AXIS2PLACEMENT2D',point(0,0),'$');
    const box = (w,d) => entity('RECTANGLEPROFILEDEF','.AREA.','$',profile2D,real(w),real(d));
    const styles=new Map();
    function style(item,role) {
      if(!styles.has(role)) {
        const [name,...rgb]=appearance(role);
        const colour=entity('COLOURRGB','$',...rgb.map(real));
        const shading=entity('SURFACESTYLESHADING',colour,role==='window'?'0.55':'0.');
        styles.set(role,entity('SURFACESTYLE',quote(name),'.BOTH.',list([shading])));
      }
      entity('STYLEDITEM',item,list([styles.get(role)]),'$');
      return item;
    }
    function sweep(p,baseZ) {
      const profile=entity('ARBITRARYCLOSEDPROFILEDEF','.AREA.','$',outline(p.points,true));
      return entity('EXTRUDEDAREASOLID',profile,axis(0,0,p.z-baseZ),up,real(p.height));
    }
    function tessellate(p,baseZ) {
      const {vertices,faces}=shell(p);
      const coords=vertices.map(([x,y,z])=>list([x,-y,z-baseZ].map(real)));
      const points=entity('CARTESIANPOINTLIST3D',list(coords));
      return entity('TRIANGULATEDFACESET',points,'$','.T.',list(faces.map(face=>list(face.map(i=>i+1)))),'$');
    }
    function engineeringProperties(row,obj,key) {
      const mm=(label,n)=>prop(label,'LENGTHMEASURE',real(n/1000));
      const props=[prop('LocalAxis','LABEL',quote(row.axis))];
      if(row.role==='service'){
        props.push(prop('RouteId','IDENTIFIER',quote(row.routeId)),
          prop('RouteName','LABEL',quote(row.routeName)),
          prop('SystemCode','IDENTIFIER',quote(row.system)),
          prop('SystemName','LABEL',quote(row.systemLabel)),
          prop('Representation','LABEL',quote(row.proxy)),mm('EnvelopeSize',row.sizeMm));
      }else{
        const r=row.rebar;
        props.push(prop('MemberMark','IDENTIFIER',quote(row.label)),
          mm('Cover',r.coverMm),mm('MainBarDiameter',r.mainDiaMm),
          prop('MainBarCount','INTEGER',r.mainCount),mm('TieDiameter',r.tieDiaMm),
          prop('TieCount','INTEGER',r.tieCount),mm('NominalTieSpacing',r.spacingMm));
      }
      relate(key,obj,root('PROPERTYSET',key,'JEYA_Engineering',list(props)));
    }
    function writeLevel(f,groups,index,storey,level) {
      const number=index+1, baseZ=index*f.levelHeight, hosts=new Map(), inserts=[], products=[];
      let floorSlab;
      for(const {row,parts,key} of groups){
        const role=row.role,p=parts[0],tess=parts.some(q=>q.top);
        const solids=parts.map(q=>style(tess?tessellate(q,baseZ):sweep(q,baseZ),materialKey(row)));
        const body=shape('Body',tess?'Tessellation':'SweptSolid',solids);
        let extra;
        switch(role) {
          case 'door':case 'window':
            extra=[real(row.height),real(p.width),role==='door'?'.DOOR.':'.WINDOW.','.NOTDEFINED.','$'];break;
          case 'stair': {
            const stair=f.arch.levels[number].stairs.find(s=>s.id===p.stairId);
            extra=[stair.steps,stair.steps,real(f.levelHeight/stair.steps),real(stair.depth/stair.steps),'.STRAIGHT.'];break;
          }
          case 'slab':extra=['.FLOOR.'];break;
          case 'roof':extra=[roofType[f.arch.roof.type]];break;
          case 'foundation':extra=[f.arch.foundation.type==='strip'?'.STRIP_FOOTING.':'.NOTDEFINED.'];break;
          case 'partition':extra=['.PARTITIONING.'];break;
          case 'column':extra=['.COLUMN.'];break;
          case 'beam':extra=['.BEAM.'];break;
          default:extra=['.NOTDEFINED.'];
        }
        const loc=local(level);
        const proxy=role==='service';
        const obj=entity(row.kind.slice(3).toUpperCase(),quote(row.guid),'$',
          quote(names[role]+' / '+number+' / '+(row.label||key)),'$',
          proxy?quote('MEP proxy / '+row.system):"'Konsepsiya'",loc,body,quote(row.tag),...extra);
        products.push(obj);
        const q=[entity('QUANTITYVOLUME',proxy?"'EnvelopeVolume'":"'ModelVolume'",'$','$',real(row.volume),'$')];
        if(engineeringRole(role)){
          q.push(entity('QUANTITYLENGTH',"'AxisLength'",'$','$',real(row.axisLength),'$'));
          if(row.rebar)q.push(entity('QUANTITYWEIGHT',"'NominalRebarWeight'",'$',kg,real(row.rebar.steelKg),'$'));
        }
        const keys=['element',f.id,number,key];
        relate(keys,obj,root('ELEMENTQUANTITY',keys,'JEYA_ModelQuantities','$',list(q)));
        if(engineeringRole(role))engineeringProperties(row,obj,['engineering',f.id,number,key]);
        if(role==='partition'||role==='wall')hosts.set(p.hostId,{obj,loc});
        if(role==='slab')floorSlab={obj,loc};
        if(role==='door'||role==='window')inserts.push({obj,p,key});
      }
      // The wall or upper slab is already cut. A Reference representation
      // records the opening without subtracting it twice.
      function openingAt(host,p,key,filling){
        if(!host)return;
        const keys=[f.id,number,key];
        const opening=root('OPENINGELEMENT',keys,'O‘rin / '+key,'$',local(host.loc),
          shape('Reference','SweptSolid',sweep(p,baseZ)),quote(keys.join('-')+'-O'),'.OPENING.');
        entity('RELVOIDSELEMENT',uid('void',...keys),'$','$','$',host.obj,opening);
        if(filling)entity('RELFILLSELEMENT',uid('fill',...keys),'$','$','$',opening,filling);
      }
      for(const {obj,p,key} of inserts)openingAt(hosts.get(p.hostId),p,key,obj);
      for(const stair of f.arch.levels[number-1]?.stairs||[]){
        openingAt(floorSlab,{points:rectPoints(stair),height:slab,z:baseZ},'shaft-'+stair.id);
      }
      const rooms=spaces(f,number,idFor).map(r=>{
        const key=['room',f.id,number,r.id];
        // Gross footprint only. This space does not count as another solid
        // in the material schedule or obscure the interior in the GLB.
        const footprint=curves('FootPrint',[outline(rectPoints(r))]);
        const room=entity('SPACE',quote(r.guid),'$',quote(r.name),'$','$',local(level,slab),
          footprint,quote(r.name),'.ELEMENT.','.INTERNAL.','$');
        areas(key,room,'Space',{GrossFloorArea:r.grossArea});
        return room;
      });
      aggregate(['spaces',f.id,number],storey,rooms);
      contain(['storey',f.id,number],storey,products);
    }
    aggregate(['job'],job,[site]);
    const buildings = [], annotations = [], layers = new Map();
    for (const f of items) {
      if (f.kind !== 'building') {
        const layer = f.kind;
        if (!layers.has(layer)) layers.set(layer,{name:f.name || layer,lines:[]});
        layers.get(layer).lines.push(f.kind === 'tree'
          ? entity('CIRCLE',axis(f.x,-f.y),real(f.radius)) : outline(f.points));
        continue;
      }
      const [x,y]=f.arch?JeyaArch.world(f,[0,0]):f.points[0], title=f.name || 'Bino';
      const {width:w,depth:d,ux,uy}=f.arch?
        {width:f.width,depth:f.depth,ux:Math.cos(f.angle*Math.PI/180),uy:Math.sin(f.angle*Math.PI/180)}:f.rect || {};
      const placement = f.proxy ? placed(base,x,-y,0) : placed(base,x,-y,0,ux,-uy);
      const building = root('BUILDING',[f.id],title,'$',placement,'$','$','.ELEMENT.','$','$','$');
      buildings.push(building);
      const props = [
        prop('BuildingId','IDENTIFIER',quote(f.id)),
        prop('Stage','TEXT',quote(notice)),
        prop('Floors','INTEGER',f.floors),
        prop('LevelHeight','LENGTHMEASURE',real(f.levelHeight)),
        prop('Height','LENGTHMEASURE',real(f.height)),
        prop('Representation','LABEL',quote(f.arch?'Arxitektura':f.proxy ? 'Proxy / '+f.proxy : 'Shartli qobiq'))
      ];
      if (f.rect||f.arch) props.push(prop('Width','LENGTHMEASURE',real(w)),prop('Depth','LENGTHMEASURE',real(d)));
      if (f.arch) props.push(prop('RoofType','LABEL',quote(f.arch.roof.type)),
        prop('RoofRise','LENGTHMEASURE',real(f.arch.roof.rise)),
        prop('FoundationType','LABEL',quote(f.arch.foundation.type)));
      if (!f.proxy) props.push(prop('IllustrativeWallThickness','LENGTHMEASURE',real(wall)),
        prop('IllustrativeSlabThickness','LENGTHMEASURE',real(slab)));
      relate(['model',f.id],building,root('PROPERTYSET',[f.id],'JEYA_Concept',list(props)));
      areas([f.id],building,'Building',{GrossFootprintArea:f.footprintArea,GrossFloorArea:f.footprintArea*f.floors});
      const storeys = [], step = f.levelHeight;
      // In building-local IFC axes, the footprint spans [0,w] × [-d,0].
      const levels=f.arch?architecture(f,idFor):null;
      const parts=f.arch?[]:storeyParts(f), profiles=new Map();
      for (const part of parts) {
        const key=part.length+'x'+part.width;
        if (!profiles.has(key)) profiles.set(key,f.proxy
          ? entity('ARBITRARYCLOSEDPROFILEDEF','.AREA.','$',outline(f.points.map(([a,b])=>[a-x,b-y]),true))
          : box(part.length,part.width));
        part.profile=profiles.get(key);
      }
      for (let i=0;i<f.floors;i++) {
        const key=[f.id,i+1];
        const level = local(placement,step*i);
        const storey = root('BUILDINGSTOREY',key,(i+1)+'-qavat','$',level,'$','$','.ELEMENT.',real(step*i));
        storeys.push(storey);
        areas(key,storey,'BuildingStorey',{GrossFloorArea:f.footprintArea});
        if(levels){
          writeLevel(f,levels[i],i,storey,level);
          continue;
        }
        const pieces=parts.map(part=>{
          const row=measure(f,i+1,part,idFor);
          const loc=part.position ? placed(level,...part.position) : local(level);
          const solid=entity('EXTRUDEDAREASOLID',part.profile,zero,up,real(row.height));
          return entity(row.kind.slice(3).toUpperCase(),quote(row.guid),'$',
            quote(row.buildingName+' / '+row.storey+' / '+part.label),'$',"'Konsepsiya'",
            loc,shape('Body','SweptSolid',solid),quote(row.tag),row.kind==='IfcSlab'?'.FLOOR.':'.NOTDEFINED.');
        });
        contain(['storey',...key],storey,pieces);
      }
      aggregate(['building',f.id],building,storeys);
    }
    for (const [kind,{name,lines}] of layers) {
      annotations.push(root('ANNOTATION',[kind],name,'$',local(base),curves('Annotation',lines)));
    }
    aggregate(['site'],site,buildings);
    contain(['site'],site,annotations);
    return ['ISO-10303-21;','HEADER;',
      "FILE_DESCRIPTION(('JEYA conceptual envelopes and massing'),'2;1');",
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
    column:['Ustun',.47,.54,.61],beam:['Rigel',.30,.37,.45],
    wall:['Tashqi devor',.83,.74,.56],partition:['Ichki devor',.67,.76,.73],
    window:['Deraza',.12,.52,.65],door:['Eshik',.52,.24,.09],stair:['Zinapoya',.71,.43,.22],
    slab:['Plita',.38,.44,.49],foundation:['Poydevor',.21,.24,.28],
    roof:['Tom',.86,.84,.74], path:['Yo‘lak',.77,.67,.49], plaza:['Maydon',.71,.65,.55],
    water:['Suv',.045,.39,.55], road:['Yo‘l',.19,.22,.25], sport:['Sport',.63,.25,.14],
    bed:['Gulzor',.53,.68,.17], trunk:['Tana',.24,.13,.055], crown:['Barglar',.07,.33,.095]
  };
  function appearance(kind) {
    if(!kind.startsWith('service-'))return palette[kind];
    const {label,color}=JeyaMEP.systems[kind.slice(8)];
    return [label,...[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255)];
  }
  function glb(project,plan) {
    const {boundary,items,modelId,variant,idFor} = prepare(project,plan);
    const doc = {asset:{version:'2.0',generator:'JEYA Project',extras:{notice,modelId,variant,units:'m'}},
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
          const [label,...rgb] = appearance(kind);
          const glass=kind==='window';
          materials.set(kind,doc.materials.push({name:label,...(glass?{alphaMode:'BLEND'}:{}),pbrMetallicRoughness:{
            baseColorFactor:[...rgb,glass?.45:1],metallicFactor:0,roughnessFactor:kind==='water'||glass?.19:.83}})-1);
        }
        return {attributes:{POSITION:attribute(xyz,true),NORMAL:attribute(normals)},material:materials.get(kind)};
      });
      return doc.meshes.push({name,primitives})-1;
    }
    function add(name,mesh,properties={}) {
      doc.scenes[0].nodes.push(doc.nodes.push({name,mesh,...properties})-1);
    }
    const part = kind => ({kind,xyz:[],normals:[]});
    function detailed(f,name,extras){
      // Keep mesh coordinates close to the origin to retain precision on
      // large parcels. The transform maps local +Z to site south, +Y up.
      const [x,y]=JeyaArch.world(f,[0,0]),half=f.angle*Math.PI/360;
      const children=[];
      add(name,undefined,{translation:[x,0,y],rotation:[0,-Math.sin(half),0,Math.cos(half)],children,
        extras:{...extras,ifcGuid:idFor('BUILDING',f.id),floors:f.floors,height:f.height,
          levelHeight:f.levelHeight,width:f.width,depth:f.depth,x:f.x,y:f.y,rotationDeg:f.angle,
          footprintArea:f.footprintArea,grossFloorArea:f.footprintArea*f.floors,
          roof:f.arch.roof,foundation:f.arch.foundation}});
      architecture(f,idFor).forEach((groups,i)=>{
        const z=i*f.levelHeight,contents=[];
        children.push(doc.nodes.push({name:(i+1)+'-qavat',translation:[0,z,0],children:contents,
          extras:{kind:'IfcBuildingStorey',storey:i+1,ifcGuid:idFor('BUILDINGSTOREY',f.id,i+1),
            spaces:spaces(f,i+1,idFor)}})-1);
        for(const {row,parts} of groups){
          const geometry=part(materialKey(row)),label=names[row.role]+' · '+(row.label||row.tag);
          for(const p of parts) {
            const {vertices,faces}=shell(p);
            const points=vertices.map(([x,y,h])=>[x,h-z,y]);
            for(const [a,b,c] of faces)triangle(geometry,points[a],points[b],points[c]);
          }
          contents.push(doc.nodes.push({name:label,mesh:mesh(label,geometry),
            extras:{kind:row.kind,role:row.role,ifcGuid:row.guid,tag:row.tag,
              storey:row.storey,volume:row.volume,pieceIds:row.pieceIds,
              ...(engineeringRole(row.role)?engineeringData(parts[0]):{})}})-1);
        }
      });
    }
    const ground = part('site'), edge = part('base');
    surface(ground,boundary,0,edge,-.35);
    add('Hudud',mesh('Hudud',ground,edge),{extras:{ifcGuid:idFor('SITE'),kind:'site'}});
    let plant;
    items.forEach((f,i)=>{
      const name = (f.name || f.kind)+' · '+(f.id ?? i+1);
      const extras={id:f.id ?? i+1,kind:f.kind};
      if (f.kind==='tree') {
        if (plant===undefined) {
          const trunk=part('trunk'), crown=part('crown');
          tree(trunk,crown);
          plant=mesh('Daraxt',trunk,crown);
        }
        add(name,plant,{translation:[f.x,0,f.y],scale:[f.radius,f.height,f.radius],
          extras:{...extras,radius:f.radius,height:f.height}});
      } else if (f.kind==='building') {
        if(f.arch)return detailed(f,name,extras);
        const roof=part('roof'), walls=part('building');
        surface(roof,f.points,f.height,walls);
        add(name,mesh(name,roof,walls),{extras:{...extras,ifcGuid:idFor('BUILDING',f.id),floors:f.floors,
          height:f.height,levelHeight:f.levelHeight,footprintArea:f.footprintArea,grossFloorArea:f.footprintArea*f.floors,
          ...(f.rect ? {width:f.rect.width,depth:f.rect.depth,
            x:(f.points[0][0]+f.points[2][0])/2,y:(f.points[0][1]+f.points[2][1])/2,
            rotationDeg:Number.isFinite(f.angle) ? f.angle : Math.atan2(f.rect.uy,f.rect.ux)*180/Math.PI} : {})}});
      } else {
        if (!Object.hasOwn(palette,f.kind)) bad();
        const layer=part(f.kind);
        // Thin display offsets preserve plan draw order at intersections.
        surface(layer,f.points,.008+.05*i/items.length);
        add(name,mesh(name,layer),{extras});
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
  globalThis.JeyaModel=Object.freeze({ifc,glb,quantities,assembly});
})();
