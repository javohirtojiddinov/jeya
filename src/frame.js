/* Orthogonal frame in local building metres. These are geometric takeoffs.
   Sections, loads and reinforcement are inputs, never design recommendations. */
(() => {
  'use strict';
  const slab=.18, density=7850, eps=1e-8;
  const maxMembers=1800, maxTies=40000;
  const fields=['xs','ys','cw','cd','bw','bh','cover','columnDia','beamDia','tieDia','spacing','load'];
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const between=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;

  function defaults(b){
    // A complete square grid of n bays has (n+1)(3n+1) members per storey.
    const cap=Math.max(1,Math.floor((Math.sqrt(1+3*maxMembers/(b.floors||1))-2)/3));
    const axes=size=>{
      const margin=Math.min(.4,Math.max(.18,(size-.44)/2));
      const bays=Math.max(1,Math.min(6,Math.ceil(size/5),cap));
      return Array.from({length:bays+1},(_,i)=>+(margin+i*(size-2*margin)/bays).toFixed(3));
    };
    // The sample's lines clear the stair opening and door positions.
    const chinor=b.width===14&&b.depth===10&&cap>=3;
    return {xs:chinor?[.4,6.2,9.65,13.45]:axes(b.width),ys:chinor?[.4,6.05,9.6]:axes(b.depth),
      cw:.35,cd:.35,bw:.25,bh:.42,cover:35,columnDia:16,beamDia:16,tieDia:8,spacing:180,load:10};
  }

  function validate(b,f){
    check(between(b.width,.1,10000)&&between(b.depth,.1,10000)&&between(b.levelHeight,2,12)&&
      Number.isInteger(b.floors)&&between(b.floors,1,100),'Karkas uchun bino o‘lchamlari va qavatlarini tekshiring.');
    check(typeof f==='object'&&!Array.isArray(f)&&Object.keys(f).length===fields.length&&
      fields.every(k=>Object.hasOwn(f,k)),'Karkas parametrlari to‘liq berilmagan yoki noma’lum maydon bor.');
    const {xs,ys,cw,cd,bw,bh,cover,columnDia,beamDia,tieDia,spacing,load}=f;
    check([cw,cd,bw,bh].every(n=>between(n,.1,5)),'Ustun va rigel kesimlarini 0,1–5 m oralig‘ida kiriting.');
    check(bw<=Math.min(cw,cd),'Rigel eni ustun kesimining ikkala o‘lchamiga ham sig‘ishi kerak.');
    check(bh<=b.levelHeight-slab,'Rigel balandligi plita ustidagi bo‘shliqqa sig‘madi.');
    check(between(cover,1,500),'Himoya qatlamini 1–500 mm oralig‘ida kiriting.');
    check([columnDia,beamDia,tieDia].every(n=>between(n,1,100)),
      'Armatura diametrlarini 1–100 mm oralig‘ida kiriting.');
    check(between(spacing,1,2000)&&spacing>=tieDia,'Xomut qadami diametridan kichik yoki 2000 mm dan katta.');
    check(between(load,0,100000),'Rigel yukini 0–100 000 kN/m oralig‘ida kiriting.');
    for(const [name,w,h,dia] of [['Ustun',cw,cd,columnDia],['Rigel',bw,bh,beamDia]]){
      check(Math.min(w,h)*1000>2*(cover+tieDia+dia),
        name+' kesimiga himoya qatlami, xomut va to‘rtta bo‘ylama sterjen sig‘madi.');
    }
    for(const [key,values,limit,side] of [['X',xs,b.width,cw],['Y',ys,b.depth,cd]]){
      check(Array.isArray(values)&&between(values.length,2,12),key+' bo‘yicha 2–12 ta o‘q kiriting.');
      for(let i=0;i<values.length;i++){
        check(between(values[i],0,limit),key+' o‘q koordinatasi bino gabaritidan tashqarida.');
        if(i)check(values[i]-values[i-1]>side+eps,
          key+' o‘qlarni o‘sish tartibida kiriting. Ustunlar orasida rigel uchun joy qoldiring.');
      }
    }
  }

  // All storeys share a footprint. Retain grid indices in the IDs even if
  // a notch removes an earlier support. Never bridge across a missing node.
  function layout(b,f){
    const {xs,ys,cw,cd,bw}=f;
    const shell=JeyaArch.outline(b);
    const inside=points=>JeyaArch.contains(shell,points);
    const box=JeyaArch.rectangle, columns=[],beams=[],skipped=[];
    const nodes=ys.map((y,j)=>xs.map((x,i)=>{
      const key='U'+(i+1)+'-'+(j+1);
      const points=box(x-cw/2,y-cd/2,cw,cd);
      if(!inside(points)){
        skipped.push({key,message:'X'+(i+1)+' / Y'+(j+1)+' kesishmasida ustun konturga sig‘madi.'});
        return null;
      }
      const col={key,x,y,points,label:'U-'+(columns.length+1)};
      columns.push(col);
      return col;
    }));
    function join(i,j,axis,to){
      const from=nodes[j][i];
      if(!from||!to)return;
      const alongX=axis==='X', key='R'+axis+(i+1)+'-'+(j+1);
      const x=from.x+(alongX?cw/2:0), y=from.y+(alongX?0:cd/2);
      const length=alongX?to.x-from.x-cw:to.y-from.y-cd;
      const points=alongX?box(x,y-bw/2,length,bw):box(x-bw/2,y,bw,length);
      if(!inside(points)){
        skipped.push({key,message:from.label+' va '+to.label+' orasidagi rigel konturdan chiqadi.'});
        return;
      }
      beams.push({key,axis,x,y,points,length,from:from.key,to:to.key,label:'R-'+(beams.length+1)});
    }
    for(let j=0;j<ys.length;j++)for(let i=0;i<xs.length;i++){
      join(i,j,'X',nodes[j][i+1]);
      join(i,j,'Y',nodes[j+1]?.[i]);
    }
    check(columns.length&&beams.length,'Kontur ichida tutash ustun va rigel hosil bo‘lmadi. O‘qlarni siljiting.');
    check((columns.length+beams.length)*b.floors<=maxMembers,
      'Karkasda 1800 tadan ortiq element bor. Qavatlar yoki o‘qlar sonini kamaytiring.');
    return {columns,beams,skipped};
  }

  function storey(grid,b,f,floor){
    const prefix='F'+floor+'-', base=(floor-1)*b.levelHeight+slab, top=floor*b.levelHeight;
    const members=grid.columns.map(({key,x,y,points,label})=>({
      id:prefix+key,kind:'column',axis:'Z',floor,points,z:base,height:top-base,
      volume:f.cw*f.cd*(top-base),width:f.cw,depth:f.cd,length:top-base,
      start:[x,y,base],end:[x,y,top],label
    }));
    for(const {key,axis,x,y,points,length,from,to,label} of grid.beams){
      const center=top-f.bh/2;
      members.push({id:prefix+key,kind:'beam',axis,floor,points,z:top-f.bh,height:f.bh,
        volume:f.bw*f.bh*length,width:f.bw,depth:f.bh,length,
        start:[x,y,center],end:[axis==='X'?x+length:x,axis==='Y'?y+length:y,center],
        supports:[prefix+from,prefix+to],label});
    }
    return members;
  }

  // Cover is measured to the bar surface. Ties are closed centre-line
  // rectangles, without hooks or bend allowances. Main bars stop at cover
  // on both end faces. No splices, anchorage or cutting waste are included.
  function cage(member,f,result,paths){
    const {id,floor,axis,width,depth,length,start:[x,y,z]}=member;
    const dia=axis==='Z'?f.columnDia:f.beamDia;
    const cover=f.cover/1000, tieOffset=cover+f.tieDia/2000;
    const mainOffset=cover+f.tieDia/1000+dia/2000;
    const distance=length-2*tieOffset;
    const bays=Math.max(1,Math.ceil(distance*1000/f.spacing-1e-10));
    const pitch=distance/bays;
    check(pitch+eps>=f.tieDia/1000,member.label+' uchun xomutlar sig‘madi. Oraliq va diametrni tekshiring.');
    const tieCount=bays+1;
    check(result.tieCount+tieCount<=maxTies,
      'Karkasda 40 000 tadan ortiq xomut bor. Modelni kichraytiring yoki qadamni tekshiring.');
    result.tieCount+=tieCount;
    // Cross-section coordinates u,v map to XY (column), YZ or XZ (beam).
    function point(u,v,t){
      if(axis==='Z')return [x+u,y+v,z+t];
      if(axis==='X')return [x+t,y+u,z+v];
      return [x+u,y+t,z+v];
    }
    function group(role,dia,count,each){
      const total=each*count, kg=total*Math.PI*(dia/2000)**2*density;
      const row={id:id+'-'+role,memberId:id,floor,dia,role,count,each,length:total,kg,paths:[]};
      result.bars.push(row);
      result.totals.barLength+=total;
      result.totals.steel+=kg;
      return row;
    }
    const main=group('main',dia,4,length-2*cover);
    const w=width/2-tieOffset, h=depth/2-tieOffset;
    const ties=group('tie',f.tieDia,tieCount,4*(w+h));
    if(!paths)return;
    const u=width/2-mainOffset, v=depth/2-mainOffset;
    for(const a of [-u,u])for(const b of [-v,v]){
      main.paths.push([point(a,b,cover),point(a,b,length-cover)]);
    }
    for(let i=0;i<=bays;i++){
      const t=tieOffset+i*pitch;
      ties.paths.push([point(-w,-h,t),point(w,-h,t),point(w,h,t),point(-w,h,t),point(-w,-h,t)]);
    }
  }

  function build(b,{paths=true}={}){
    const f=b?.arch?.engineering?.frame;
    const totals={columns:0,beams:0,concrete:0,steel:0,barLength:0};
    const result={members:[],bars:[],totals,issues:[]};
    if(f==null)return result;
    validate(b,f);
    const grid=layout(b,f);
    totals.columns=grid.columns.length*b.floors;
    totals.beams=grid.beams.length*b.floors;
    const schedule={totals,bars:result.bars,tieCount:0};
    for(let floor=1;floor<=b.floors;floor++){
      for(const {key,message} of grid.skipped)result.issues.push({id:'F'+floor+'-'+key,floor,message});
      for(const m of storey(grid,b,f,floor)){
        result.members.push(m);
        totals.concrete+=m.volume;
        cage(m,f,schedule,paths);
      }
    }
    return result;
  }
  globalThis.JeyaFrame=Object.freeze({defaults,build});
})();
