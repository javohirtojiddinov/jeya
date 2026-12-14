/* Isolated base pads at grade-level frame supports. Forces kN, lengths m,
   effective pressures kPa. The input allowable pressure is a site-specific
   limit supplied by the designer, not a calculated ultimate resistance.
   FHWA GEC 6, §5.2.2 and eq. 5-17 (2V:1H stress approximation).
   This is not a normative SHNQ 2.02.01-24 settlement calculation. */
(() => {
  'use strict';
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const range=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max;
  const shape=(obj,keys)=>obj&&typeof obj==='object'&&!Array.isArray(obj)&&
    Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
  const eps=1e-9;
  const layerKeys=['name','thickness','gamma','gammaSat','modulus','bearing'];
  const settings=['width','length','depth','thickness','water','liveFactor','limit','layers'];
  function defaults(){
    return {width:2,length:2,depth:1.6,thickness:.5,water:2,liveFactor:1,limit:25,layers:[
      {name:'To‘kma grunt',thickness:1.2,gamma:17,gammaSat:19,modulus:8,bearing:90},
      {name:'Qumloq grunt',thickness:4.8,gamma:18,gammaSat:20,modulus:16,bearing:160},
      {name:'Zich qum',thickness:10,gamma:19,gammaSat:21,modulus:35,bearing:250}
    ]};
  }
  function validate(c){
    check(shape(c,settings),'Geologiya va poydevor parametrlarini tekshiring.');
    check(range(c.width,.3,30)&&range(c.length,.3,30),'Poydevor tomonlari 0,3–30 m oralig‘ida bo‘lsin.');
    check(range(c.depth,.1,20)&&range(c.thickness,.1,c.depth),
      'Taglik chuqurligi 0,1–20 m, qalinlik 0,1 m dan taglik chuqurligigacha bo‘lsin.');
    check(range(c.water,0,1000)&&range(c.liveFactor,0,1)&&range(c.limit,.1,1000),
      'Suv sathi chuqurligi 0–1 000 m, Q ulushi 0–1, cho‘kish chegarasi 0,1–1 000 mm oralig‘ida bo‘lsin.');
    check(Array.isArray(c.layers)&&range(c.layers.length,1,12),'1–12 ta grunt qatlamini kiriting.');
    let h=0;
    for(const [i,s] of c.layers.entries()){
      const tag=(i+1)+'-qatlam. ';
      check(shape(s,layerKeys)&&typeof s.name==='string'&&s.name.trim()&&s.name.length<=48&&
        !/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(s.name),tag+'Nom 1–48 belgidan iborat bo‘lsin.');
      check(range(s.thickness,.01,1000),tag+'Qalinlik 0,01–1 000 m oralig‘ida bo‘lsin.');
      check(range(s.gamma,1,40)&&range(s.gammaSat,Math.max(10,s.gamma),40),
        tag+'Hajmiy og‘irlik 1–40 kN/m³, suvga to‘yinganda 10–40 kN/m³ va tabiiy qiymatdan kam bo‘lmasin.');
      check(range(s.modulus,.01,100000)&&range(s.bearing,1,100000),
        tag+'Siqilish moduli 0,01–100 000 MPa, ruxsat etilgan bosim 1–100 000 kPa oralig‘ida bo‘lsin.');
      h+=s.thickness;
    }
    check(h>c.depth+eps,'Grunt kesimi poydevor tagligidan pastga davom etishi kerak.');
  }

  // Integral of BL/[(B+z)(L+z)] from z0 to z1. The log1p form also
  // works for nearly square pads. z is positive down from the pad base.
  function influence(B,L,z0,z1){
    const u=(z1-z0)/((B+z0)*(L+z1)),v=(L-B)*u;
    return B*L*u*(v===0?1:Math.log1p(v)/v);
  }
  function profile(c,report){
    const {width:B,length:L,depth:D,thickness:t,layers,water}=c;
    const {cw,cd}=report.frame,area=B*L,stem=cw*cd;
    const density=report.params.density;
    check(range(cw,.1,5)&&range(cd,.1,5)&&range(density,1,50),'Ustun kesimi va betonning hajmiy og‘irligini tekshiring.');
    check(B>=cw&&L>=cd,'Taglikning X va Y o‘lchamlari ustun kesimini qamrab olishi kerak.');
    let profileDepth=0;
    const parts=layers.map((s,index)=>{
      const top=profileDepth,bottom=profileDepth+=s.thickness;
      const z0=Math.max(0,top-D),z1=Math.max(0,bottom-D);
      return {top,bottom,index,influence:z1>z0?influence(B,L,z0,z1):0};
    });
    // A pad exactly on an interface bears on the layer below it.
    const layerIndex=parts.findIndex(s=>s.bottom>D+eps);
    function total(h){
      let stress=0;
      for(const {index,top,bottom} of parts){
        const finish=Math.min(h,bottom);
        if(finish<=top)break;
        const dry=Math.max(0,Math.min(finish,water)-top);
        stress+=dry*layers[index].gamma+(finish-top-dry)*layers[index].gammaSat;
      }
      return stress;
    }
    const pore=9.81*Math.max(0,D-water),overburden=total(D)-pore;
    const concreteVolume=area*t+stem*(D-t);
    const backfill=total(D-t)*(area-stem),uplift=pore*area;
    const addWeight=density*concreteVolume+backfill-uplift;
    const h=profileDepth-D,tail=area/((B+h)*(L+h));
    return {area,stem,parts,profileDepth,layerIndex,pore,overburden,concreteVolume,backfill,uplift,addWeight,tail};
  }
  function run(report,config=defaults()){
    validate(config);
    check(report?.frame&&report.params&&Array.isArray(report.input?.nodes)&&
      report.raw?.cases?.G?.reactions&&report.raw.cases.Q?.reactions,'Karkasning G va Q tayanch reaksiyalari kerak.');
    const c=structuredClone(config),{width:B,length:L,depth:D,liveFactor,layers}=c;
    const geo=profile(c,report);
    const {area,parts,addWeight,overburden,layerIndex}=geo;
    const bearing=layers[layerIndex].bearing;
    const supports=report.input.nodes.filter(n=>n.fixed);
    check(range(supports.length,1,180),'Karkas tayanchlarini tekshiring.');
    const ids=new Set(),warnings=[],overlaps=[];
    const pads=supports.map(({id,x,y,z},i)=>{
      check(typeof id==='string'&&id&&!ids.has(id)&&[x,y,z].every(Number.isFinite)&&z===0,
        'Tayanchlar takrorlanmasin va 0,000 m sathda joylashsin.');
      ids.add(id);
      const g=report.raw.cases.G.reactions[id],q=report.raw.cases.Q.reactions[id];
      check([g,q].every(a=>Array.isArray(a)&&a.length===6&&Array.from(a).every(Number.isFinite)),
        'Har bir tayanchning G va Q reaksiyalari to‘liq berilishi kerak.');
      const reaction=g.map((v,j)=>v+liveFactor*q[j]);
      const [Rx,Ry,Rz,mx,my]=reaction;
      // Support action on the frame, transported to the pad underside.
      // Upward soil resultant has moment (ey*N,-ex*N) about that point.
      const N=Rz+addWeight,Mx=mx-D*Ry,My=my+D*Rx;
      const ex=N>0?-My/N:null,ey=N>0?Mx/N:null;
      check([...reaction,N,Mx,My,ex??0,ey??0].every(Number.isFinite),'Poydevor kuchlari diapazondan tashqarida.');
      return {id,label:'P-'+(i+1),x,y,reaction,N,Mx,My,ex,ey,bearing,overlap:false,
        contact:false,corners:[],qavg:null,qmin:null,qmax:null,qnet:null,ratio:null,
        settlement:null,contributions:[],status:'review',issues:[]};
    });
    for(let i=0;i<pads.length;i++)for(let j=0;j<i;j++){
      const a=pads[j],b=pads[i];
      if(Math.abs(a.x-b.x)<B-eps&&Math.abs(a.y-b.y)<L-eps){
        overlaps.push([a.id,b.id]);
        a.overlap=b.overlap=true;
        a.issues.push(b.label+' bilan ustma-ust tushadi.');
        b.issues.push(a.label+' bilan ustma-ust tushadi.');
      }
    }
    if(overlaps.length)warnings.push('Tagliklar kesishgan juftlar soni '+overlaps.length+'. Ular uchun alohida hisob to‘xtatildi.');
    if(c.water<D)warnings.push('Yer osti suvi taglikdan yuqorida. Gidrostatik bosim ayirildi, suv sathi o‘zgarishini tekshiring.');
    // Do not claim a complete settlement estimate if >10% of the 2:1
    // stress increment remains at the end of the supplied soil profile.
    const shallow=geo.tail>.1+1e-12;
    if(shallow)warnings.push('Kesim pastida qo‘shimcha bosimning 10% dan ortig‘i saqlanadi. Cho‘kish uchun chuqurroq grunt ma’lumoti kerak.');
    if(layers.slice(layerIndex+1).some(s=>s.bearing<bearing))
      warnings.push('Taglik ostida kuchsizroq qatlam bor. Pastki qatlamning yuk ko‘tarish qobiliyatini alohida tekshiring.');
    for(const p of pads){
      const {N,ex,ey,issues}=p;
      if(p.overlap)continue;
      if(N<=0||p.reaction[2]<0){
        issues.push('Ko‘taruvchi kuch bor yoki siqilish yo‘q. Ulanish va taglikni alohida tekshiring.');
        continue;
      }
      const dx=6*ex/B,dy=6*ey/L;
      if(Math.abs(dx)+Math.abs(dy)>=1-1e-12){
        issues.push('Taglik chetida bosim nol yoki manfiy. Qisman tutashuv hisobi kerak.');
        continue;
      }
      p.contact=true;
      p.qavg=N/area;
      p.corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sy])=>p.qavg*(1+sx*dx+sy*dy));
      p.qmin=Math.min(...p.corners);p.qmax=Math.max(...p.corners);
      p.ratio=p.qmax/bearing;
      if(p.ratio>1)issues.push('Burchakdagi bosim kiritilgan chegaradan oshdi.');
      p.qnet=p.qavg-overburden;
      check([p.qavg,p.qmin,p.qmax,p.ratio,p.qnet].every(Number.isFinite),'Taglik bosimi diapazondan tashqarida.');
      if(p.qnet<0){issues.push('Sof yuk manfiy. Grunt ko‘tarilishi hisoblanmadi.');continue}
      if(shallow){issues.push('Grunt kesimi yetarlicha chuqur emas.');continue}
      // q [kPa] / constrained modulus [MPa] × influence [m] gives mm.
      p.contributions=parts.map(s=>p.qnet*s.influence/layers[s.index].modulus);
      p.settlement=p.contributions.reduce((s,x)=>s+x,0);
      check(Number.isFinite(p.settlement),'Cho‘kish qiymati diapazondan tashqarida.');
      if(p.settlement>c.limit)issues.push('Taxminiy cho‘kish kiritilgan chegaradan oshdi.');
      if(!issues.length)p.status='within';
    }
    const flagged=pads.filter(p=>p.issues.length);
    if(flagged.length)warnings.push('Qayta ko‘riladigan tayanchlar soni '+flagged.length+'.');
    const maximum=k=>pads.every(p=>p[k]!==null)?Math.max(...pads.map(p=>p[k])):null;
    return {config:c,...geo,pads,warnings,overlaps,maxPressure:maximum('qmax'),maxSettlement:maximum('settlement')};
  }
  globalThis.JeyaGround=Object.freeze({defaults,validate,run});
})();
