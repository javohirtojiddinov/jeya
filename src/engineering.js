/* Structural and services drafts are part of the building. A plan revision is
   the only persistence boundary. Derived solids and reactions never enter JSON. */
(() => {
  'use strict';
  function checkShape(e){
    if(e===null||typeof e!=='object'||Array.isArray(e)||Object.keys(e).some(k=>!['frame','routes','analysis','siteStudy'].includes(k))||
        !Object.hasOwn(e,'frame')||!Object.hasOwn(e,'routes')||!Array.isArray(e.routes)||
        (e.frame!==null&&(!e.frame||typeof e.frame!=='object'||Array.isArray(e.frame))))
      throw Error('Karkas va tarmoqlar ma’lumotlari noto‘g‘ri.');
    if(Object.hasOwn(e,'analysis')){
      if(!e.frame||!globalThis.JeyaAnalysis)throw Error('Hisob uchun karkas va hisob moduli kerak.');
      JeyaAnalysis.validate(e.analysis);
    }
    if(Object.hasOwn(e,'siteStudy')){
      if(!e.frame||!e.analysis||!globalThis.JeyaSite)throw Error('Zamin tahlili uchun karkas va yuklar kerak.');
      JeyaSite.validate(e.siteStudy);
    }
  }
  function validate(b){
    checkShape(b.arch.engineering);
    JeyaFrame.build(b,{paths:false});
    JeyaMEP.build(b);
  }
  function build(b,options={}){
    if(Object.hasOwn(b.arch,'engineering'))checkShape(b.arch.engineering);
    const structure=JeyaFrame.build(b,options);
    const {segments,totals:systems,length}=JeyaMEP.build(b);
    const issues=[...structure.issues,...JeyaMEP.clashes(b,structure.members,segments)];
    return {...structure,segments,systems,length,issues};
  }
  // Simply supported span between idealized supports at the clear faces.
  // No load combinations, stiffness assumptions or strength checks.
  function statics(L,q,x=L/2){
    if(![L,q,x].every(Number.isFinite)||L<=0||L>10000||q<0||q>100000||x<0||x>L)
      throw Error('Oraliq, chiziqli yuk va kesim joyini tekshiring.');
    return {reaction:q*L/2,maxMoment:q*L*L/8,shear:q*(L/2-x),moment:q*x*(L-x)/2};
  }
  function demo(){
    const p=JeyaDesign.demo(),b=p.cad[1][0];
    p.name='Chinor · Muhandislik';
    b.arch.engineering={frame:JeyaFrame.defaults(b),routes:JeyaMEP.demo(b)};
    JeyaArchCheck.validate(b);
    return p;
  }
  function changes(a,b){
    const notes=[],prev=a?.frame,next=b?.frame;
    if(!!prev!==!!next)notes.push(next?'Karkas qo‘shildi':'Karkas olib tashlandi');
    else if(prev&&next){
      const labels={xs:'X o‘qlari',ys:'Y o‘qlari',cw:'Ustun eni',cd:'Ustun bo‘yi',bw:'Rigel eni',
        bh:'Rigel balandligi',cover:'Himoya qatlami',columnDia:'Ustun armaturasi',beamDia:'Rigel armaturasi',
        tieDia:'Xomut diametri',spacing:'Xomut qadami',load:'Rigel chiziqli yuki'};
      for(const [key,title] of Object.entries(labels)){
        if(String(prev[key])!==String(next[key]))notes.push(title+' · '+prev[key]+' → '+next[key]+
          (key==='load'?' kN/m':['xs','ys','cw','cd','bw','bh'].includes(key)?' m':' mm'));
      }
    }
    if(JSON.stringify(a?.analysis)!==JSON.stringify(b?.analysis)){
      const x=a?.analysis,y=b?.analysis;
      if(!x||!y)notes.push(y?'Karkas hisobi parametrlari qo‘shildi':'Karkas hisobi parametrlari olib tashlandi');
      else{
        const names={E:'E',nu:'ν',density:'Hajmiy og‘irlik',dead:'Doimiy yuk',live:'Vaqtinchalik yuk',
          psi:'ψ',cx:'Cs X',cy:'Cs Y',k:'k',fcd:'fcd',fyd:'fyd',minRatio:'Armatura ulushi',gap:'Sof masofa'};
        for(const [k,label] of Object.entries(names))if(x[k]!==y[k])notes.push(label+' · '+x[k]+' → '+y[k]);
        if(JSON.stringify(x.combos)!==JSON.stringify(y.combos))notes.push('Yuk kombinatsiyalari o‘zgardi');
      }
    }
    if(a?.siteStudy||b?.siteStudy)notes.push(...JeyaSite.changes(a?.siteStudy,b?.siteStudy));
    const byId=e=>new Map((e?.routes||[]).map(r=>[r.id,r]));
    const before=byId(a),after=byId(b);
    for(const id of new Set([...before.keys(),...after.keys()])){
      const l=before.get(id),r=after.get(id);
      if(JSON.stringify(l)===JSON.stringify(r))continue;
      const label=o=>o.floor+'-qavat · '+o.name+' · '+JeyaMEP.systems[o.system].label+' '+o.size+' mm';
      notes.push(!l?label(r)+' qo‘shildi':!r?label(l)+' olib tashlandi':
        label(l)+' → '+label(r)+(JSON.stringify(l.points)===JSON.stringify(r.points)?'':' · yo‘nalish o‘zgardi'));
    }
    return notes;
  }
  // Building edits are all-or-nothing, including linked route geometry.
  function create(item){
    const draft=JeyaDesign.create(item);
    const get=()=>draft.value.arch.engineering??{frame:null,routes:[]};
    function edit(fn){
      draft.edit(b=>{
        const e=b.arch.engineering??={frame:null,routes:[]};
        fn(e);
        if(!e.frame&&!e.routes.length)delete b.arch.engineering;
      });
    }
    function setRoute(r){
      edit(e=>{
        const i=e.routes.findIndex(v=>v.id===r.id);
        if(i<0)e.routes.push(structuredClone(r));
        else e.routes[i]=structuredClone(r);
      });
    }
    return {get value(){return draft.value},get spec(){return get()},get dirty(){return draft.dirty},
      get undoable(){return draft.undoable},get redoable(){return draft.redoable},
      undo:draft.undo,redo:draft.redo,setRoute,
      setFrame(frame){edit(e=>{e.frame=structuredClone(frame);if(!frame){delete e.analysis;delete e.siteStudy}})},
      setSite(settings){
        JeyaSite.validate(settings);
        if(!JeyaSite.changes(get().siteStudy,settings).length)return;
        edit(e=>{
          if(!e.frame)throw Error('Avval karkas yarating.');
          e.analysis??=JeyaAnalysis.defaults();
          e.siteStudy=structuredClone(settings);
        });
      },
      setAnalysis(params,applyBars=false){
        // Never accept saved or caller-provided design results. Re-evaluate
        // against the current geometry before changing any bar diameters.
        const r=applyBars?JeyaAnalysis.run(draft.value,params):null;
        if(r&&!r.canApply)throw Error('Armaturani o‘tkazish uchun barcha guruhlarga mos diametr va to‘liq yuklar kerak.');
        edit(e=>{
          e.analysis=structuredClone(params);
          if(r)Object.assign(e.frame,r.suggestion);
        });
      },
      removeRoute(id){edit(e=>{e.routes=e.routes.filter(r=>r.id!==id)})},
      initialize(example){
        if(draft.value.arch.engineering)return;
        edit(e=>{
          e.frame=JeyaFrame.defaults(draft.value);
          if(example)e.routes=JeyaMEP.demo(draft.value);
        });
      }
    };
  }
  globalThis.JeyaEngineering=Object.freeze({build,validate,statics,demo,changes,create});
})();
