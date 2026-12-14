/* Static soil–frame coupling. Springs are linear, bilateral and independent.
   Loads, axes, approximations and exclusions are documented in TURGUNLIK.md.
   SHNQ 2.02.01-24 §§141, 142, 150, 151, https://lex.uz/uz/docs/-7480344 */
(()=>{
  'use strict';
  const rad=Math.PI/180;
  const check=(ok,msg)=>{if(!ok)throw new RangeError(msg)};
  const range=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
  const defaults=()=>({mode:'auto',ks:12000,kh:8000,phi:30,cohesion:0,friction:20,
    soilType:'sand',category:2,confirmed:false,source:''});
  function validate(c){
    const keys=Object.keys(defaults());
    check(c&&typeof c==='object'&&!Array.isArray(c)&&Object.keys(c).length===keys.length&&keys.every(k=>Object.hasOwn(c,k)),
      'Turg‘unlik uchun parametrlar to‘liq emas yoki ortiqcha maydon bor.');
    check(['auto','manual'].includes(c.mode)&&[c.ks,c.kh].every(x=>range(x,1,1e8)),
      'Bikrlik usuli va 1–100 000 000 kN/m³ oralig‘idagi koeffitsiyentlarni tekshiring.');
    check(range(c.phi,5,35)&&range(c.cohesion,0,1000)&&range(c.friction,.1,c.phi),
      'φI 5–35°, cI 0–1000 kPa, taglik ishqalanishi 0,1° dan φI gacha bo‘lsin.');
    check(['sand','silty'].includes(c.soilType)&&[2,3,4].includes(c.category),
      'Barqaror grunt turi va xavf-xatar toifasini tanlang.');
    check(typeof c.confirmed==='boolean'&&typeof c.source==='string'&&c.source.length<=160&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(c.source),
      'Zamin shartlarini va hisobiy parametrlar manbasini tekshiring.');
  }

  function foundation(g,config){
    validate(config);
    const {width:B,length:L,depth:D,layers,water}=g.config,A=g.area,layer=layers[g.layerIndex];
    const compliance=g.parts.reduce((s,p)=>s+p.influence/layers[p.index].modulus,0);
    check(config.mode==='manual'||g.tail<=.1+1e-12,
      'Avtomatik bikrlik uchun grunt kesimi yetarli emas. Qatlamlarni aniqlashtiring yoki kv ni kiriting.');
    const ks=config.mode==='manual'?config.ks:1000/compliance,kh=config.kh;
    check(Number.isFinite(ks)&&ks>0,'Vertikal bikrlikni hisoblab bo‘lmadi.');
    // Integral of independent normal and tangential springs over a rigid rectangle.
    const k=[kh*A,kh*A,ks*A,ks*A*L*L/12,ks*A*B*B/12,kh*A*(B*B+L*L)/12];
    const preload=g.addWeight-A*g.overburden;
    const supports=Object.fromEntries(g.pads.map(p=>[p.id,{depth:D,k,preload}]));
    const width=Math.max(B,L),wet=water<D+width;
    const gamma=wet?Math.min(layer.gamma,layer.gammaSat-9.81):layer.gamma;
    const gammaC=config.soilType==='sand'?1:.9,gammaN={2:1.2,3:1.15,4:1.1}[config.category];
    const limits=[];
    if(!config.confirmed||!config.source.trim())limits.push('Yassi taglik, bir jinsli barqaror zamin shartlari va grunt parametrlari manbasini ko‘rsating.');
    if(g.parts[g.layerIndex].bottom<D+width-1e-9)limits.push('Taglik ostida katta tomon uzunligicha bir jinsli qatlam yo‘q.');
    if(gamma<=0)limits.push('Gruntning samarali hajmiy og‘irligi musbat bo‘lishi kerak.');
    return {config:structuredClone(config),ks,kh,k,preload,supports,gamma,gammaC,gammaN,limits};
  }

  // Vertical component of limiting resistance, eqs. 29, 32–35.
  // Screen both loss directions with the entire horizontal resultant.
  function resistance(z,g,c){
    const {phi,cohesion}=z.config,{width:B,length:L}=g.config;
    if(c.H/c.N>=Math.sin(phi*rad)){
      c.issues.push('35-shart bajarilmadi. Siljish yuzalarini alohida tekshiring.');return;
    }
    const factors=JeyaBearing.at(phi,c.delta);
    if(!factors){c.issues.push('12-jadvalda to‘liq interpolatsiya oralig‘i yo‘q.');return}
    const {ng,nq,nc}=factors;
    function direction(axis,bEff,lEff){
      const eta=Math.max(1,lEff/bEff);
      const [xg,xq,xc]=eta>5?[1,1,1]:[1-.25/eta,1+1.5/eta,1+.3/eta];
      const nu=bEff*lEff*(ng*xg*bEff*z.gamma+nq*xq*g.overburden+nc*xc*cohesion);
      return {axis,bEff,lEff,eta,xg,xq,xc,nu,capacity:nu*z.gammaC/z.gammaN};
    }
    const b=B-2*Math.abs(c.ex),l=L-2*Math.abs(c.ey);
    const x=direction('X',b,l),y=direction('Y',l,b);
    Object.assign(c,factors,x.capacity<=y.capacity?x:y);
    c.bearing=c.N/c.capacity;
    if(c.bearing>1)c.issues.push('Vertikal yuk hisobiy qarshilikdan katta.');
  }
  function scenario(z,g,p,combo){
    const {depth:D,width:B,length:L}=g.config;
    const [rx,ry,rz,mx,my]=combo.reactions[p.id];
    const N=rz+combo.G*g.addWeight,H=Math.hypot(rx,ry),Mx=mx-D*ry,My=my+D*rx;
    check([N,H,Mx,My].every(Number.isFinite),'Tayanch kuchlarini tekshiring.');
    const c={id:combo.id,gravity:!combo.X&&!combo.Y,N,H,Mx,My,ex:null,ey:null,delta:null,
      contact:false,slide:null,edgeX:null,edgeY:null,bearing:null,capacity:null,axis:null,
      bEff:null,lEff:null,ng:null,nq:null,nc:null,issues:[]};
    if(p.overlap)c.issues.push('Tagliklar kesishadi.');
    if(N<=0||rz<0)c.issues.push('Siqilish yo‘q yoki ustun ko‘tariladi.');
    if(c.issues.length)return c;
    c.ex=-My/N;c.ey=Mx/N;c.delta=Math.atan2(H,N)/rad;
    c.edgeX=2*Math.abs(c.ex)/B;c.edgeY=2*Math.abs(c.ey)/L;
    c.contact=3*(c.edgeX+c.edgeY)<1-1e-12;
    if(!c.contact){
      c.issues.push(Math.max(c.edgeX,c.edgeY)>=1?'Natijaviy kuch taglik chetida yoki undan tashqarida.':'Qisman tutashuv. Chiziqli prujinalar modeli chegarasidan tashqarida.');
    }else if(!z.limits.length){
      c.slide=H*z.gammaN/(N*Math.tan(z.config.friction*rad)*z.gammaC);
      if(c.slide>1)c.issues.push('Ishqalanish bo‘yicha sirpanish nisbati 1 dan oshdi.');
      if(c.gravity)resistance(z,g,c);
    }
    check(Object.values(c).every(x=>typeof x!=='number'||Number.isFinite(x)),'Turg‘unlik qiymati sonli chegaradan tashqarida.');
    return c;
  }
  function run(z,fixed,fixedGround,report,g){
    const warnings=[...z.limits];
    const full=['X','Y'].every(axis=>report.params['c'+axis.toLowerCase()]>0&&[-1,1].every(s=>report.combos.some(c=>c.G>0&&c[axis]*s>0)))&&
      report.combos.some(c=>!c.X&&!c.Y&&c.G>0&&(!report.live||c.Q>0));
    if(!full)warnings.push('G, Q va ±X, ±Y yuk holatlari to‘liq emas.');
    const pads=g.pads.map(p=>{
      const cases=report.combos.map(c=>scenario(z,g,p,c));
      const issues=[...z.limits,...p.issues];
      if(!full)issues.push('Yuk kombinatsiyalari yetarli emas.');
      for(const c of cases)for(const issue of c.issues)issues.push(c.id+' · '+issue);
      const pad={id:p.id,label:p.label,x:p.x,y:p.y,cases,issues,status:issues.length?'review':'within'};
      for(const [key,control] of [['bearing','controlB'],['slide','controlS'],['edgeX','controlX'],['edgeY','controlY']]){
        const list=key==='bearing'?cases.filter(c=>c.gravity):cases;
        // Do not quietly drop unsupported cases from a maximum.
        const best=list.length&&list.every(c=>c[key]!==null)?list.reduce((a,b)=>a[key]>=b[key]?a:b):null;
        pad[key]=best?.[key]??null;pad[control]=best?.id??null;
      }
      return pad;
    });
    const count=pads.filter(p=>p.status==='review').length;
    if(count)warnings.push('Turg‘unlik bo‘yicha qayta ko‘riladigan tayanchlar soni '+count+'.');
    const invalid=pads.some((p,i)=>!g.pads[i].contact||p.cases.some(c=>!c.contact));
    if(invalid)warnings.push('Tutashuv to‘liq emas. Elastik modelning barcha natijalari qayta tekshiriladi. Taglik va tugun armaturasi chiqarilmadi.');
    warnings.push('Elastik tayanchlar faqat statik hisobda. Modal spektr bikr tayanchlarda hisoblandi.',
      'Yuk ko‘tarish faqat G va Q uchun. X/Y sirpanish va chet nisbatlari dastlabki baho. Seysmik zamin, yon bosim va umumiy turg‘unlik alohida hisoblanadi.');
    return {...z,fixed,fixedGround,pads,warnings,invalid};
  }
  globalThis.JeyaStability=Object.freeze({defaults,validate,foundation,scenario,run});
})();
