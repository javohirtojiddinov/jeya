/* Structural and services drafts are part of the building. A plan revision is
   the only persistence boundary. Derived solids and reactions never enter JSON. */
(() => {
  'use strict';
  function checkShape(e){
    if(e===null||typeof e!=='object'||Array.isArray(e)||Object.keys(e).length!==2||
        !Object.hasOwn(e,'frame')||!Object.hasOwn(e,'routes')||!Array.isArray(e.routes)||
        (e.frame!==null&&(!e.frame||typeof e.frame!=='object'||Array.isArray(e.frame))))
      throw Error('Karkas va tarmoqlar ma’lumotlari noto‘g‘ri.');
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
      setFrame(frame){edit(e=>{e.frame=structuredClone(frame)})},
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
