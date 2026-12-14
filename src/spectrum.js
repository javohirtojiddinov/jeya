/* Elastic horizontal response spectrum, using the fixed-base frame and nodal
   masses from JeyaAnalysis. Sa is pseudo-acceleration in g at the stipulated
   damping. No building-code spectrum, reduction factor or minimum shear is
   inferred. The two input directions are never combined into a load case. */
(() => {
  'use strict';
  const g=9.80665;
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const between=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  function defaults(){
    // Synthetic demonstration only. No site or soil class is implied.
    return {method:'CQC',count:12,damping:.05,target:.9,
      points:[[0,.1],[.1,.25],[.4,.25],[.8,.125],[1.6,.0625],[3.2,.03125],[6,.015],[12,.006]]};
  }
  function validate(config){
    const fields=['points','method','count','damping','target'];
    check(config&&typeof config==='object'&&!Array.isArray(config)&&Object.keys(config).length===fields.length&&
      fields.every(k=>Object.hasOwn(config,k)),'Spektr parametrlari to‘liq emas yoki ortiqcha maydon bor.');
    const {points,method,count,damping,target}=config;
    check(method==='CQC'||method==='SRSS','Shakllarni birlashtirish uchun CQC yoki SRSS ni tanlang.');
    check(Number.isInteger(count)&&between(count,1,48),'Tebranish shakllari soni 1–48 ta bo‘lsin.');
    check(between(damping,.001,.3),'So‘nish nisbati 0,1–30% oralig‘ida bo‘lsin.');
    check(between(target,.5,1),'Massa qamrovi uchun 50–100% oralig‘ida qiymat kiriting.');
    check(Array.isArray(points)&&between(points.length,2,256),'Spektr uchun 2–256 ta nuqta kiriting.');
    let prev=-1,positive=false;
    for(const pt of points){
      check(Array.isArray(pt)&&pt.length===2&&between(pt[0],0,120)&&between(pt[1],0,10),
        'Spektrda davr 0–120 s va tezlanish 0–10 g oralig‘ida bo‘lsin.');
      check(pt[0]>prev,'Spektrdagi davrlar takrorlanmasdan o‘sib borishi kerak.');
      prev=pt[0];positive||=pt[1]>0;
    }
    check(positive,'Spektrda kamida bitta musbat tezlanish kerak.');
  }

  // Interpolate in period and Sa, not frequency or logarithms. Permit only
  // machine roundoff at endpoints; never silently extrapolate a design curve.
  function ordinate(points,T){
    const [lo,v0]=points[0],[hi,v1]=points.at(-1);
    const tolerance=16*Number.EPSILON*Math.max(1,T);
    check(between(T,lo-tolerance,hi+tolerance),'Spektr diapazoni T = '+String(+T.toPrecision(8)).replace('.',',')+
      ' s davrni qamramaydi. Spektr chegaralarini tekshiring.');
    if(T<=lo)return v0;
    if(T>=hi)return v1;
    let i=1;
    while(points[i][0]<T)i++;
    const [a,v]=points[i-1],[b,w]=points[i];
    return v+(w-v)*(T-a)/(b-a);
  }

  // NASA-HDBK-7005, (5.31)–(5.32), equal viscous damping. Symmetric in
  // frequency ratio, so use the smaller period divided by the larger one.
  function correlation(a,b,damping){
    const r=Math.min(a,b)/Math.max(a,b),z2=damping*damping;
    return 8*z2*r**1.5/((1+r)*((1-r)**2+4*z2*r));
  }
  function combiner(modes,config){
    const rho=config.method==='SRSS'?null:modes.map((m,i)=>
      modes.slice(0,i).map(o=>correlation(m.period,o.period,config.damping)));
    return values=>{
      let square=0,cross=0;
      for(let i=0;i<values.length;i++){
        const v=values[i];
        square+=v*v;
        if(rho)for(let j=0;j<i;j++)cross+=2*rho[i][j]*v*values[j];
      }
      const total=square+cross;
      check(Number.isFinite(total)&&total>=-1e-10*square,'Spektral javobni birlashtirishda xatolik.');
      return Math.sqrt(Math.max(0,total));
    };
  }

  function run(report,config=defaults()){
    validate(config);
    const {input,members,levels}=report;
    check(input?.masses&&Array.isArray(members)&&Array.isArray(levels)&&levels.length,
      'Spektral tahlil uchun avval karkasni hisoblang.');
    const units=JeyaSpace.modalResponses(input,config.count);
    const warnings=[];
    const modes=units.map((m,i)=>{
      const sa=ordinate(config.points,m.period);
      const base=axis=>m.participation[axis]**2*sa*g;
      return {index:i+1,period:m.period,sa,massX:m.massX,massY:m.massY,baseX:base(0),baseY:base(1)};
    });
    const combine=combiner(modes,config);
    const result={config:structuredClone(config),modes,levels:levels.map(({floor,z})=>({floor,z})),
      reactions:{},displacements:{},warnings};
    const columns=members.filter(m=>m.kind==='column');
    const groups=result.levels.map(l=>columns.filter(v=>v.floor===l.floor));
    check(groups.every(c=>c.length)&&groups.reduce((s,c)=>s+c.length,0)===Object.keys(input.masses).length,
      'Hisobdagi qavatlar va massa tugunlarini tekshiring.');
    if(config.method==='SRSS'&&modes.some((m,i)=>i&&m.period>=.9*modes[i-1].period))
      warnings.push('Yaqin tebranish davrlari bor. SRSS shakllar o‘rtasidagi bog‘liqlikni hisobga olmaydi. CQC bilan solishtiring.');
    if(units.at(-1).split)
      warnings.push('Tanlangan son teng davrli shakllar guruhini bo‘ladi. Shakllar sonini oshiring.');
    for(const [axis,direction] of ['X','Y'].entries()){
      // Unit response solves K u_i = M φ_i. Multiplying by Γ_i Sa_i gives
      // u_i = φ_i Γ_i Sa_i / ω_i² and the signed support reactions. Never
      // take absolute values before a linear quantity is formed per mode.
      const scales=units.map((m,i)=>m.participation[axis]*modes[i].sa*g);
      const response=fn=>combine(units.map((m,i)=>scales[i]*fn(m)));
      const nodes=result.displacements[direction]=Object.create(null);
      const supports=result.reactions[direction]=Object.create(null);
      for(const {id,fixed} of input.nodes){
        nodes[id]=Array.from({length:6},(_,j)=>response(m=>m.displacements[id][j]));
        if(fixed)supports[id]=Array.from({length:6},(_,j)=>response(m=>m.reactions[id][j]));
      }
      // Storey displacements and drifts are peaks in the excitation direction.
      // Different column lines, storeys and supports need not peak together.
      const suffix=direction.toLowerCase(),shears=units.map(()=>0);
      for(let i=groups.length-1;i>=0;i--){
        const level=result.levels[i],here=groups[i];
        const forces=units.map((m,k)=>scales[k]*here.reduce((v,c)=>v+m.nodal[c.b][axis],0));
        for(let k=0;k<forces.length;k++)shears[k]+=forces[k];
        level['f'+suffix]=combine(forces);
        level['v'+suffix]=combine(shears);
        level['u'+suffix]=1000*Math.max(...here.map(c=>nodes[c.b][axis]));
        level['drift'+direction]=Math.max(...here.map(c=>response(m=>
          (m.displacements[c.b][axis]-m.displacements[c.a][axis])/c.length)));
      }
      for(const [i,u] of units.entries()){
        const support=Object.values(u.reactions).reduce((s,r)=>s+r[axis],0)*scales[i];
        const v=modes[i]['base'+direction];
        check(Math.max(Math.abs(shears[i]-v),Math.abs(support+v))<=1e-6*Math.max(1,v),
          'Spektral kuchlar tayanch reaksiyalariga mos kelmadi.');
      }
      const base=result['base'+direction]=combine(modes.map(m=>m['base'+direction]));
      const mass=result['mass'+direction]=Math.min(1,modes.reduce((s,m)=>s+m['mass'+direction],0));
      if(mass+1e-10<config.target)
        warnings.push(direction+' yo‘nalishidagi samarali massa ulushi belgilangan chegaradan kam. Shakllar sonini oshiring.');
      if(!base)warnings.push(direction+' yo‘nalishida spektral javob nolga teng. Shakllar va spektrni tekshiring.');
    }
    result.covered=Math.min(result.massX,result.massY)+1e-10>=config.target;
    return result;
  }
  globalThis.JeyaSpectrum=Object.freeze({defaults,validate,run});
})();
