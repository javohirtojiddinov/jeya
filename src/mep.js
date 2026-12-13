/* A route is a centreline in storey-local metres. The square envelope is for
   spatial coordination. Its volume is not a pipe, fluid or material quantity. */
(() => {
  'use strict';
  const eps=1e-8;
  const systems=Object.freeze({
    water:Object.freeze({label:'Suv',color:'#2a9de4'}),
    drain:Object.freeze({label:'Oqova suv',color:'#ab77e8'}),
    heat:Object.freeze({label:'Isitish',color:'#ed7259'}),
    power:Object.freeze({label:'Elektr',color:'#e9b339'}),
    air:Object.freeze({label:'Ventilyatsiya',color:'#24b89d'})
  });
  function demo({width,depth,levelHeight}){
    const factors=[width/14,depth/10,levelHeight/3.3];
    const line=(system,name,size,points)=>({
      id:'sample-'+system,name,system,floor:1,size,
      points:points.map(p=>p.map((v,i)=>+(v*factors[i]).toFixed(4)))
    });
    return [
      line('water','Oshxona · sovuq suv',50,[[6.75,9,0],[6.75,9,1.05],[6.75,8.35,1.05],[1.4,8.35,1.05],[1.4,7.1,1.05]]),
      line('drain','Oshxona · oqova',110,[[1.9,7.1,.65],[1.9,7.1,.4],[1.9,8.88,.4],[6.5,8.88,.4],[6.5,8.88,0]]),
      line('heat','Mehmonxona · isitish',63,[[6.95,9.1,.58],[6.95,1.08,.58],[1.6,1.08,.58],[1.6,2.2,.58]]),
      line('power','Yoritish liniyasi',40,[[12.5,8.65,1.4],[12.5,8.65,2.68],[12.5,6.75,2.68],[3.6,6.75,2.68],[3.6,2.7,2.68]]),
      line('air','Havo kanali',250,[[1.45,4.12,2.47],[5.2,4.12,2.47],[5.2,7.68,2.47],[10.82,7.68,2.47],[10.82,4.25,2.47]])
    ];
  }
  const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
  const fields=['id','name','system','floor','size','points'];
  function legs(b,r,ids){
    check(r&&typeof r==='object'&&!Array.isArray(r)&&Object.keys(r).length===fields.length&&
      fields.every(k=>Object.hasOwn(r,k)),'Tarmoq ma’lumotlari to‘liq yoki to‘g‘ri berilmagan.');
    check(typeof r.id==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(r.id)&&!ids.has(r.id),
      'Tarmoq identifikatori noto‘g‘ri yoki takrorlangan.');
    ids.add(r.id);
    check(typeof r.name==='string'&&r.name.trim()&&r.name.length<=70&&!/[\x00-\x1f\x7f]/.test(r.name),
      'Tarmoq nomi 1–70 ta belgidan iborat bo‘lsin.');
    const label=r.name+' · ';
    check(typeof r.system==='string'&&Object.hasOwn(systems,r.system),label+'tarmoq turini tanlang.');
    check(Number.isInteger(r.floor)&&r.floor>=1&&r.floor<=b.floors,label+'mavjud qavatni tanlang.');
    check(Number.isInteger(r.size)&&r.size>=1&&r.size<=2000,label+'gabaritni 1–2000 mm oralig‘ida butun son bilan kiriting.');
    check(Array.isArray(r.points)&&r.points.length>=2&&r.points.length<=64,label+'2–64 ta nuqta kiriting.');
    const list=[];
    for(let i=0;i<r.points.length;i++){
      const p=r.points[i],a=r.points[i-1],where=label+(i+1)+'-nuqta. ';
      check(Array.isArray(p)&&p.length===3&&[0,1,2].every(j=>Number.isFinite(p[j])),
        where+'X, Y va Z son bo‘lishi kerak.');
      check(p[2]>=0&&p[2]<=b.levelHeight,where+'Z qavat oralig‘ida bo‘lsin (0–'+b.levelHeight+' m).');
      check(p[0]>=0&&p[0]<=b.width&&p[1]>=0&&p[1]<=b.depth,where+'Nuqta bino chegarasidan tashqarida.');
      if(!i)continue;
      const axes=[0,1,2].filter(j=>p[j]!==a[j]);
      check(axes.length===1,where+'Har kesmada faqat bitta koordinatani o‘zgartiring (X, Y yoki Z).');
      const axis=axes[0],delta=p[axis]-a[axis],sign=Math.sign(delta),length=Math.abs(delta);
      check(length>=.001-eps,where+'Kesma uzunligi kamida 1 mm bo‘lsin.');
      const prev=list.at(-1);
      check(prev?.axis!==axis||prev.sign===sign,where+'Kesma avvalgi yo‘ldan orqaga qaytmoqda.');
      list.push({axis,sign,length});
    }
    return list;
  }
  function build(b){
    const segments=[],ids=new Set(),totals=Object.fromEntries(Object.keys(systems).map(k=>[k,0]));
    const config=b.arch?.engineering,routes=config===undefined?[]:config?.routes;
    check(Array.isArray(routes)&&routes.length<=64,'Bir binoda 64 tagacha tarmoq kiriting.');
    let length=0;
    if(!routes.length)return {segments,totals,length};
    const outline=JeyaArch.outline(b);
    for(const route of routes){
      const list=legs(b,route,ids),{id:routeId,system,name,floor,size}=route;
      check(segments.length+list.length<=512,'Bino bo‘yicha tarmoq kesmalari soni 512 dan oshmasin.');
      const half=size/2000,base=(floor-1)*b.levelHeight;
      const world=([x,y,z])=>[x,y,z+base];
      for(const [i,{axis,sign,length:run}] of list.entries()){
        const a=route.points[i],d=route.points[i+1],where=name+' · '+(i+1)+'-kesma. ';
        // At a bend the preceding prism fills the elbow. The following
        // prism starts flush with it. Lengths still follow the centreline.
        const startTrim=i&&list[i-1].axis!==axis?half:0;
        const endExtra=i+1<list.length&&list[i+1].axis!==axis?half:0;
        check(run>Math.max(startTrim,endExtra)+eps,where+'Burilish yonidagi kesmani gabarit yarmidan uzunroq qiling.');
        const lo=a.map(v=>v-half),hi=a.map(v=>v+half);
        const first=a[axis]+sign*startTrim,last=d[axis]+sign*endExtra;
        lo[axis]=Math.min(first,last);hi[axis]=Math.max(first,last);
        const points=JeyaArch.rectangle(lo[0],lo[1],hi[0]-lo[0],hi[1]-lo[1]);
        check(lo[2]>=-eps&&hi[2]<=b.levelHeight+eps,where+'Tarmoq gabariti qavat balandligiga sig‘madi.');
        check(JeyaArch.contains(outline,points),where+'Tarmoq gabariti bino konturidan chiqmoqda.');
        const height=hi[2]-lo[2];
        segments.push({id:'MEP-'+floor+'-'+routeId+'-'+(i+1),kind:'service',routeId,system,name,floor,size,
          start:world(a),end:world(d),axis:'XYZ'[axis],length:run,points,z:lo[2]+base,height,
          volume:(hi[0]-lo[0])*(hi[1]-lo[1])*height});
        totals[system]+=run;length+=run;
      }
    }
    return {segments,totals,length};
  }

  function bounds(part){
    const xs=part.points.map(p=>p[0]),ys=part.points.map(p=>p[1]);
    return {part,x:Math.min(...xs),y:Math.min(...ys),z:part.z,
      right:Math.max(...xs),bottom:Math.max(...ys),top:part.z+part.height};
  }
  // Frame and route prisms follow local XYZ. Inserts in an angled facade
  // also need the axes of the host to reject false bounding-box overlaps.
  function overlap(a,b){
    if(a.right<=b.x+eps||b.right<=a.x+eps||a.bottom<=b.y+eps||b.bottom<=a.y+eps||
       a.top<=b.z+eps||b.top<=a.z+eps)return false;
    if(!b.axes)return true;
    for(const [u,v] of b.axes){
      const project=([x,y])=>u*x+v*y;
      const p=a.part.points.map(project),q=b.part.points.map(project);
      if(Math.max(...p)<=Math.min(...q)+eps||Math.max(...q)<=Math.min(...p)+eps)return false;
    }
    return true;
  }
  function obstacles(b,floor){
    const result=[],{levels}=b.arch,base=(floor-1)*b.levelHeight+.18;
    const level=levels[floor],hosts=new Map();
    if(level?.openings.length){
      const rooms=new Map(level.rooms.map(r=>[r.id,r]));
      for(const o of JeyaArch.openings(b,floor)){
        const wall=o.roomId?.length ? .1 : .2;
        if(!hosts.has(o.roomId)){
          const r=rooms.get(o.roomId);
          const pts=r?JeyaArch.rectangle(r.x,r.y,r.width,r.depth):JeyaArch.outline(b);
          hosts.set(o.roomId,{pts,inner:JeyaArch.inset(pts,wall)});
        }
        const {pts,inner}=hosts.get(o.roomId);
        const {at,u,normal}=JeyaArch.edge(pts,o.edge,wall,inner);
        const l=o.offset,r=l+o.width;
        const part={id:'F'+floor+'-O-'+o.id,label:(o.kind==='door'?'Eshik ':'Deraza ')+o.id,
          z:base+o.sill,height:o.height,points:[at(l),at(r),at(r,wall),at(l,wall)]};
        result.push({...bounds(part),axes:[u,normal]});
      }
    }
    // A flight's top treads can extend through the next storey's slab.
    for(const n of [floor-1,floor]){
      for(const s of levels[n]?.stairs||[]){
        const dz=b.levelHeight/s.steps,run=s.depth/s.steps,z=(n-1)*b.levelHeight+.18;
        for(let i=1;i<=s.steps;i++){
          if(z+i*dz<=(floor-1)*b.levelHeight+eps)continue;
          result.push(bounds({id:'F'+n+'-T-'+s.id,label:'Zina '+s.id,z,height:i*dz,
            points:JeyaArch.rectangle(s.x,s.y+run*(s.steps-i),s.width,run)}));
        }
      }
    }
    return result;
  }
  function isJoint(a,b){
    if(a.system!==b.system||a.axis===b.axis)return false;
    return [a.start,a.end].some(p=>[b.start,b.end].some(q=>p.every((v,i)=>Math.abs(v-q[i])<eps)));
  }
  function clashes(b,members,segments){
    const issues=[],seen=new Set(),byFloor=new Map();
    for(const part of [...segments,...members]){
      if(!byFloor.has(part.floor))byFloor.set(part.floor,[]);
      byFloor.get(part.floor).push(bounds(part));
    }
    for(const [floor,items] of byFloor){
      const fixed=obstacles(b,floor);
      function warn(a,b){
        const key=a.id+':'+b.id;
        if(seen.has(key))return;
        seen.add(key);
        const tag=o=>o.kind==='service'?o.name+' ('+o.id.split('-').at(-1)+'-kesma)':o.label;
        const issue={floor,id:a.id,otherId:b.id,message:tag(a)+' va '+tag(b)+' kesishmoqda.'};
        if(a.routeId)issue.routeId=a.routeId;
        if(b.routeId)issue.otherRouteId=b.routeId;
        issues.push(issue);
      }
      for(const [i,box] of items.entries()){
        const a=box.part;
        for(const target of fixed)if(overlap(box,target))warn(a,target.part);
        if(a.kind!=='service')continue;
        for(let j=i+1;j<items.length;j++){
          const target=items[j],other=target.part;
          if(!overlap(box,target)||other.kind==='service'&&isJoint(a,other))continue;
          warn(a,other);
        }
      }
    }
    return issues;
  }
  globalThis.JeyaMEP=Object.freeze({systems,build,clashes,demo});
})();
