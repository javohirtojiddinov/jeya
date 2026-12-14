/* Preliminary centreline model. Material properties, loads and combinations
   are user inputs. No site hazard map or implicit national design check.
   All solution and section results are transient, never trusted from JSON. */
(() => {
  'use strict';
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const range=(v,lo,hi)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const shape=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
  const cases=['G','Q','X','Y'];
  const resultKeys=['N','Vy','Vz','T','My','Mz'];
  function defaults(){
    const combos=[{id:'GQ',G:1.35,Q:1.5,X:0,Y:0}];
    for(const axis of ['X','Y'])for(const [i,[s,t]] of [[1,1],[1,-1],[-1,1],[-1,-1]].entries())
      combos.push({id:'E'+axis+(i+1),G:1,Q:.3,X:axis==='X'?s:.3*t,Y:axis==='Y'?s:.3*t});
    return {E:30,nu:.2,density:25,dead:6,live:2,psi:.3,cx:.08,cy:.08,k:1,
      fcd:17,fyd:350,minRatio:.002,gap:25,combos};
  }
  function validate(p){
    check(shape(p,Object.keys(defaults())),'Hisob parametrlari to‘liq emas yoki ortiqcha qiymat bor.');
    check(range(p.E,1,100)&&range(p.nu,0,.49)&&range(p.density,1,50),
      'E 1–100 GPa, ν 0–0,49 va hajmiy og‘irlik 1–50 kN/m³ oralig‘ida bo‘lsin.');
    check(range(p.dead,0,1000)&&range(p.live,0,1000),'Maydon yuklarini 0–1 000 kN/m² oralig‘ida kiriting.');
    check(range(p.psi,0,1)&&range(p.cx,0,2)&&range(p.cy,0,2)&&range(p.k,1,2),
      'ψ 0–1, seysmik koeffitsiyentlar 0–2 va k 1–2 oralig‘ida bo‘lsin.');
    check(range(p.fcd,1,35)&&range(p.fyd,100,600)&&range(p.minRatio,0,.1)&&range(p.gap,0,5000),
      'fcd 1–35 MPa, fyd 100–600 MPa, ulush 0–10% va sof masofa 0–5 000 mm oralig‘ida bo‘lsin.');
    check(Array.isArray(p.combos)&&range(p.combos.length,1,24),'1–24 ta kombinatsiya kiriting.');
    const ids=new Set();
    for(const c of p.combos){
      check(shape(c,['id',...cases])&&typeof c.id==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9_+-]{0,11}$/.test(c.id)&&!ids.has(c.id),
        'Kombinatsiya kodlari takrorlanmasin. Harf yoki raqam bilan boshlang, 12 tagacha lotin harfi, raqam, +, − yoki _ ishlating.');
      ids.add(c.id);
      check(range(c.G,0,10)&&range(c.Q,0,10)&&range(c.X,-10,10)&&range(c.Y,-10,10)&&cases.some(k=>c[k]!==0),
        c.id+' uchun G va Q ni 0–10, X va Y ni −10 dan 10 gacha kiriting. Kamida bitta yuk kerak.');
    }
  }

  // Allocate a tributary area by nearest centreline. Share exact ties and
  // renormalize so the applied gravity equals the polygon area times pressure.
  function tributaries(b,beams,nodes,ring,area,warnings){
    const count=80, parts=beams.map(e=>({a:nodes.get(e.a),b:nodes.get(e.b),share:0}));
    let inside=0;
    for(let i=0;i<count;i++)for(let j=0;j<count;j++){
      const x=(i+.5)*b.width/count,y=(j+.5)*b.depth/count;
      if(!JeyaArch.inside([x,y],ring))continue;
      inside++;
      let best=Infinity,closest=[];
      for(const s of parts){
        const dx=Math.max(0,s.a.x-x,x-s.b.x),dy=Math.max(0,s.a.y-y,y-s.b.y);
        const d=dx*dx+dy*dy;
        if(d<best-1e-10){best=d;closest=[s]}
        else if(d<=best+1e-10)closest.push(s);
      }
      for(const s of closest)s.share+=1/closest.length;
    }
    check(inside>=40,'Kontur juda tor. Maydon yukini taqsimlash uchun hisob to‘rini tekshiring.');
    if(parts.some(s=>s.share===0))warnings.push('Ayrim rigellarga maydon yukidan ulush tushmadi. O‘qlarni tekshiring.');
    return new Map(parts.map((s,i)=>[beams[i].id.slice(3),area*s.share/inside]));
  }

  function model(b,p){
    validate(p);
    const frame=b?.arch?.engineering?.frame;
    check(frame,'Hisob uchun avval bino karkasini yarating.');
    const structure=JeyaFrame.build(b,{paths:false}),warnings=[];
    if(structure.issues.length)warnings.push('Konturga sig‘magan '+structure.issues.length+' ta element hisobga kirmadi. O‘qlarni tekshiring.');
    const cols=structure.members.filter(m=>m.kind==='column');
    check(cols.length<=180,'Hisob uchun ko‘pi bilan 180 ta erkin tugun mumkin. O‘qlar yoki qavatlar sonini kamaytiring.');
    const ring=JeyaArch.outline(b),area=JeyaArch.area(ring);
    const nodes=[],elements=[],lookup=new Map(),sections=[];
    function add(id,x,y,floor){
      const n={id,x,y,z:floor*b.levelHeight,fixed:floor===0};
      nodes.push(n);lookup.set(id,n);
    }
    const below=m=>m.id.replace(/^F\d+-/,'F'+(m.floor-1)+'-');
    for(const m of cols)if(m.floor===1)add(below(m),m.start[0],m.start[1],0);
    for(const m of cols)add(m.id,m.start[0],m.start[1],m.floor);
    for(const m of structure.members){
      const {id,width,depth,axis,label,floor,kind,volume}=m;
      const [a,z]=m.supports||[below(m),id];
      const s=lookup.get(a),e=lookup.get(z);
      const length=Math.hypot(e.x-s.x,e.y-s.y,e.z-s.z);
      elements.push({id,a,b:z,width,depth});
      sections.push({id,a,b:z,width,depth,axis,label,floor,kind,length,volume,
        currentDia:kind==='beam'?frame.beamDia:frame.columnDia});
    }
    const first=sections.filter(m=>m.floor===1&&m.kind==='beam');
    // A disconnected group would receive a fictitious share of the floor
    // load. Check graph connectivity independently of numerical solvability.
    const seen=new Set([first[0].a]);
    for(let last=0;last!==seen.size;){
      last=seen.size;
      for(const m of first)if(seen.has(m.a)||seen.has(m.b)){seen.add(m.a);seen.add(m.b)}
    }
    check(seen.size===cols.length/b.floors,'Karkas uzilgan yoki alohida ustun bor. Barcha ustunlarni rigellar bilan bog‘lang.');
    const shares=tributaries(b,first,lookup,ring,area,warnings);
    const levels=Array.from({length:b.floors},(_,i)=>({floor:i+1,z:(i+1)*b.levelHeight,weight:0}));
    const [G,Q,X,Y]=cases.map(id=>({id,distributed:{},nodal:{}}));
    const weights={},masses={};
    let dead=0,live=0;
    for(const m of sections){
      const beam=m.kind==='beam';
      const part=beam?shares.get(m.id.replace(/^F\d+-/,'')):0;
      const g=m.volume*p.density+part*p.dead,q=part*p.live,w=g+p.psi*q;
      dead+=g;live+=q;levels[m.floor-1].weight+=w;
      G.distributed[m.id]=[0,0,-g/m.length];
      Q.distributed[m.id]=[0,0,-q/m.length];
      weights[m.b]=(weights[m.b]||0)+(beam?w/2:w);
      if(beam)weights[m.a]=(weights[m.a]||0)+w/2;
    }
    const weight=dead+p.psi*live,baseX=p.cx*weight,baseY=p.cy*weight;
    const denom=levels.reduce((v,l)=>v+l.weight*l.z**p.k,0);
    let vx=0,vy=0;
    for(const l of levels.slice().reverse()){
      const portion=l.weight*l.z**p.k/denom;
      l.fx=baseX*portion;l.fy=baseY*portion;
      l.vx=vx+=l.fx;l.vy=vy+=l.fy;
    }
    for(const m of cols){
      const level=levels[m.floor-1],fraction=weights[m.id]/level.weight;
      masses[m.id]=weights[m.id]/9.80665;
      X.nodal[m.id]=[level.fx*fraction,0,0,0,0,0];
      Y.nodal[m.id]=[0,level.fy*fraction,0,0,0,0];
    }
    const input={nodes,elements,E:p.E*1e6,nu:p.nu,cases:[G,Q,X,Y],masses};
    return {input,sections,levels,area,dead,live,baseX,baseY,weight,warnings,frame:structuredClone(frame)};
  }

  function response(columns,u,axis){
    let peak=0,drift=0;
    for(const m of columns){
      const d=u[m.b][axis];
      peak=Math.max(peak,Math.abs(d)*1000);
      drift=Math.max(drift,Math.abs(d-u[m.a][axis])/m.length);
    }
    return [peak,drift];
  }
  function combine(solutions,factors,field,id){
    const dim=field==='forces'?12:6, values=Array(dim).fill(0);
    for(const k of cases){
      const v=solutions[k][field][id];
      for(let i=0;i<dim;i++)values[i]+=factors[k]*v[i];
    }
    return values;
  }
  // Internal resultants acting on the right part of the cut. Compression +
  // along local x. Gravity acts in -local z for beams and -local x for columns.
  function at(m,caseId,x){
    check(Object.hasOwn(m.results,caseId)&&range(x,0,m.length),'Kombinatsiya yoki kesim joyi noto‘g‘ri.');
    const {start:s,q}=m.results[caseId],beam=m.kind==='beam';
    return {N:s.N-(beam?0:q*x),Vy:s.Vy,Vz:s.Vz-(beam?q*x:0),T:s.T,
      My:s.My+s.Vz*x-(beam?q*x*x/2:0),Mz:s.Mz-s.Vy*x};
  }
  function section(m,raw,input,p,frame){
    const results=Object.create(null),demands=[],envelope=Object.fromEntries(resultKeys.map(k=>[k,0]));
    const member={...m,results,envelope};
    for(const c of p.combos){
      const v=combine(raw.cases,c,'forces',m.id);
      const start=Object.fromEntries(resultKeys.map((k,i)=>[k,v[i]]));
      const q=-c.G*input.cases[0].distributed[m.id][2]-c.Q*input.cases[1].distributed[m.id][2];
      results[c.id]={start,q};
      const end=at(member,c.id,m.length);
      results[c.id].end=end;
      for(const [i,k] of resultKeys.entries())
        check(Math.abs(end[k]+v[i+6])<1e-6*Math.max(1,Math.abs(end[k]),Math.abs(v[i]),Math.abs(q*m.length**2)),
          'Kesim kuchlari muvozanati bajarilmadi. Modelni tekshiring.');
      const stations=Array.from({length:9},(_,i)=>m.length*(i/8));
      if(m.kind==='beam'&&q>0&&start.Vz/q>0&&start.Vz/q<m.length)stations.push(start.Vz/q);
      for(const x of stations){
        const d=at(member,c.id,x);
        for(const k of resultKeys)envelope[k]=Math.max(envelope[k],Math.abs(d[k]));
        const demand={x,caseId:c.id,...d};
        if(x===0&&m.kind==='beam'&&q>0){demand.span=m.length;demand.q=q}
        demands.push(demand);
      }
    }
    const design=JeyaResistance.select({width:1000*m.width,depth:1000*m.depth,currentDia:m.currentDia,
      cover:frame.cover,tieDia:frame.tieDia,fcd:p.fcd,fyd:p.fyd,minRatio:p.minRatio,gap:p.gap,demands});
    return {...member,design};
  }

  function run(b,params=b?.arch?.engineering?.analysis||defaults(),supports=null){
    const p=structuredClone(params);
    const {input,sections,levels,area,dead,live,baseX,baseY,weight,warnings,frame}=model(b,p);
    const raw=supports?JeyaSpace.elastic(input,supports):JeyaSpace.solve(input);
    if(raw.modalWarning)warnings.push(raw.modalWarning);
    const columns=sections.filter(m=>m.kind==='column');
    for(const l of levels){
      const here=columns.filter(m=>m.floor===l.floor);
      [l.ux,l.driftX]=response(here,raw.cases.X.displacements,0);
      [l.uy,l.driftY]=response(here,raw.cases.Y.displacements,1);
    }
    const combos=p.combos.map(c=>{
      const displacements={},reactions={};
      for(const n of input.nodes){
        displacements[n.id]=combine(raw.cases,c,'displacements',n.id);
        if(n.fixed)reactions[n.id]=combine(raw.cases,c,'reactions',n.id);
      }
      const [ux,driftX]=response(columns,displacements,0),[uy,driftY]=response(columns,displacements,1);
      const [uz]=response(columns,displacements,2);
      const target=[-c.X*baseX,-c.Y*baseY,c.G*dead+c.Q*live];
      let residual=0;
      for(const [i,v] of target.entries()){
        const sum=Object.values(reactions).reduce((a,r)=>a+r[i],0);
        residual=Math.max(residual,Math.abs(v-sum)/Math.max(1,Math.abs(v)));
      }
      check(residual<=1e-6,'Tayanch reaksiyalari yuklar bilan muvozanatda emas.');
      return {...c,displacements,reactions,ux,uy,uz,driftX,driftY,residual};
    });
    const members=sections.map(m=>section(m,raw,input,p,frame));
    // Select a common diameter only from the intersection of all passing
    // catalogues. A larger bar can violate the clear spacing constraint.
    const shared=kind=>JeyaResistance.diameters.find(d=>members.every(m=>m.kind!==kind||m.design.passing.includes(d)))??null;
    const suggestion={columnDia:shared('column'),beamDia:shared('beam')};
    const lacking=members.filter(m=>!m.design.currentOK).length;
    if(lacking)warnings.push(lacking+' ta elementning joriy armaturasi kesim tekshiruvidan o‘tmadi.');
    if(!suggestion.columnDia||!suggestion.beamDia)warnings.push('Barcha kesimlarga mos umumiy diametr topilmadi. Kesim yoki armaturalash sxemasini qayta ko‘ring.');
    const full=p.combos.some(c=>c.G>0&&(p.live===0||c.Q>0)&&!c.X&&!c.Y)&&
      ['X','Y'].every(k=>p['c'+k.toLowerCase()]>0&&[-1,1].every(s=>p.combos.some(c=>c.G>0&&s*c[k]>0)));
    if(!full)warnings.push('Gravitatsiya yoki ikki yo‘nalishdagi ishorali seysmik ta’sirlar to‘liq berilmagan. Armaturani qo‘llash yopiq.');
    return {params:p,frame,input,raw,area,dead,live,baseX,baseY,weight,levels,combos,members,warnings,suggestion,
      canApply:full&&!!suggestion.columnDia&&!!suggestion.beamDia};
  }
  globalThis.JeyaAnalysis=Object.freeze({defaults,validate,model,run,at});
})();
