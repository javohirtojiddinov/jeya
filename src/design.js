/* Architectural design state. Local coordinates are metres from the upper
   left of the unrotated envelope. Only a validated draft can enter a project. */
(() => {
  'use strict';
  const level=()=>({rooms:[],openings:[],stairs:[]});
  const keys={room:'rooms',door:'openings',window:'openings',stair:'stairs'};
  const kinds={flat:'Yassi',shed:'Bir nishabli',gable:'Ikki nishabli',slab:'Plita',strip:'Lentasimon',none:'Poydevorsiz'};
  const profiles={
    rect:[[0,0],[1,0],[1,1],[0,1]],
    L:[[0,0],[.75,0],[.75,.3],[1,.3],[1,1],[0,1]],
    U:[[0,0],[.3,0],[.3,.45],[.7,.45],[.7,0],[1,0],[1,1],[0,1]],
    T:[[0,0],[1,0],[1,.35],[.7,.35],[.7,1],[.3,1],[.3,.35],[0,.35]],
    cut:[[0,0],[.74,0],[1,.32],[1,1],[0,1]]
  };
  function normalize(pts){
    if(!Array.isArray(pts)||pts.length<3||pts.length>32||pts.some(v=>!Array.isArray(v)||v.length!==2||!v.every(Number.isFinite)))
      throw Error('Konturga 3–32 ta nuqta kiriting.');
    const ranges=[0,1].map(i=>[Math.min(...pts.map(p=>p[i])),Math.max(...pts.map(p=>p[i]))]);
    if(ranges.some(([a,b])=>b-a<.01))throw Error('Konturda en va bo‘y bo‘lishi kerak.');
    const result=pts.map(p=>p.map((v,i)=>(v-ranges[i][0])/(ranges[i][1]-ranges[i][0])));
    if(JeyaArch.signed(result)<0)result.splice(1,result.length-1,...result.slice(1).reverse());
    return result;
  }
  function demo(){
    const l1=level();
    l1.rooms=[
      {id:'living',name:'Mehmonxona',x:.2,y:.2,width:5.8,depth:4.8},
      {id:'kitchen',name:'Oshxona',x:.2,y:5,width:5.8,depth:4.8},
      {id:'study',name:'Ish xonasi',x:9.9,y:3.2,width:3.9,depth:6.6}
    ];
    const door=(id,edge,offset,width,roomId='')=>({id,kind:'door',edge,offset,width,height:2.1,sill:0,roomId});
    const win=(id,edge,offset,width)=>({id,kind:'window',edge,offset,width,height:1.5,sill:.85,roomId:''});
    l1.openings=[door('entry',4,5.65,1.3),door('d1',1,2.4,1,'living'),door('d2',1,1.5,1,'kitchen'),door('d3',3,1.5,1,'study'),
      win('w1',0,1.65,2.6),win('w2',4,9.7,2.4),win('w3',3,1.7,2.2),win('w4',5,6.3,1.8),win('w5',0,7,2.3)];
    const l2=structuredClone(l1);
    l2.rooms.forEach((room,i)=>room.name=['Yotoqxona','Bolalar xonasi','Kutubxona'][i]);
    l2.openings[0]=win('w6',4,5.6,1.9);
    l1.stairs=[{id:'s1',x:7.45,y:1.3,width:1.25,depth:4.4,steps:18}];
    const arch={outline:structuredClone(profiles.L),roof:{type:'gable',rise:1.8},foundation:{type:'strip',depth:.65,width:.4},levels:{1:l1,2:l2}};
    const house={id:'b1',name:'Asosiy uy',x:15,y:19,width:14,depth:10,angle:12,floors:2,levelHeight:3.3,arch};
    const p={...JeyaStore.empty('house'),name:'Chinor hovlisi',location:'Shartli uchastka',width:30,depth:40,pathWidth:1,sample:true,
      brief:'L shaklidagi ikki qavatli uy. Har bir qavatda uchta xona, umumiy yo‘lak va zinapoya. O‘quv namunasi.',
      rules:JeyaRules.validate({height:10,setback:3,far:.8,coverage:35,source:'Namuna topshirig‘i, 1-band. Shartli qiymatlar'}),
      cad:{1:[house]},cadType:'house'};
    return p;
  }
  function summary(a){
    if(!a)return 'Oddiy kontur';
    const floors=Object.values(a.levels);
    const count=key=>floors.reduce((s,v)=>s+v[key].length,0);
    return a.outline.length+' nuqta, '+count('rooms')+' xona, '+count('openings')+' eshik va deraza, '+count('stairs')+
      ' zina, '+kinds[a.roof.type]+' tom '+a.roof.rise+' m, '+kinds[a.foundation.type]+' '+a.foundation.depth+' m';
  }
  // Record edits that leave the number of elements unchanged, e.g. moving a door.
  function changes(a,b){
    if(!a||!b)return [summary(a)+' → '+summary(b)];
    const notes=a.engineering||b.engineering?JeyaEngineering.changes(a.engineering,b.engineering):[];
    const different=(l,r)=>JSON.stringify(l)!==JSON.stringify(r);
    if(different(a.outline,b.outline))notes.push('Kontur · '+a.outline.length+' → '+b.outline.length+' nuqta');
    const roof=r=>kinds[r.type]+' · '+r.rise+' m';
    const base=r=>kinds[r.type]+(r.type==='none'?'':' · '+r.depth+' m'+(r.type==='strip'?' × '+r.width+' m':''));
    if(different(a.roof,b.roof))notes.push('Tom · '+roof(a.roof)+' → '+roof(b.roof));
    if(different(a.foundation,b.foundation))notes.push('Poydevor · '+base(a.foundation)+' → '+base(b.foundation));
    const label={name:'nomi',x:'X',y:'Y',width:'eni',depth:'bo‘yi',height:'balandlik',steps:'pog‘ona',sill:'tokcha',edge:'devor',offset:'chekinish',roomId:'manba',kind:'tur'};
    const value=(key,v,l)=>key==='edge'?v+1:key==='roomId'?l.rooms.find(o=>o.id===v)?.name||'Fasad':v;
    for(const n of new Set([...Object.keys(a.levels),...Object.keys(b.levels)])){
      const left=a.levels[n]||level(),right=b.levels[n]||level();
      for(const kind of ['rooms','stairs','openings']){
        const old=new Map(left[kind].map(o=>[o.id,o])),next=new Map(right[kind].map(o=>[o.id,o]));
        for(const id of new Set([...old.keys(),...next.keys()])){
          const x=old.get(id),y=next.get(id),o=x||y;
          const title=o.name||(o.steps?'Zina':(o.kind==='door'?'Eshik':'Deraza')+' · '+(o.edge+1)+'-devor');
          const sub=!x?'qo‘shildi':!y?'olib tashlandi':Object.keys(label)
            .filter(k=>x[k]!==y[k]).map(k=>label[k]+' '+value(k,x[k],left)+' → '+value(k,y[k],right)).join(', ');
          if(sub)notes.push(n+'-qavat · '+title+' · '+sub);
        }
      }
    }
    return notes;
  }
  function create(base){
    let state=JeyaEngine.parameters(base);
    state.arch??=JeyaArch.defaults();
    const original=JSON.stringify(state);
    const past=[],future=[];
    const record=(next)=>{
      JeyaArchCheck.validate(next);
      if(JSON.stringify(next)===JSON.stringify(state))return;
      past.push(state);if(past.length>60)past.shift();
      state=next;future.length=0;
    };
    const edit=fn=>{const b=structuredClone(state);fn(b);record(b)};
    return {
      get value(){return state},
      get changed(){return !base.arch||JSON.stringify(state)!==original},
      get dirty(){return JSON.stringify(state)!==original},
      get undoable(){return !!past.length},get redoable(){return !!future.length},
      undo(){if(past.length){future.push(state);state=past.pop()}},
      redo(){if(future.length){past.push(state);state=future.pop()}},
      edit,
      set(floor,type,value){
        edit(b=>{
          const a=b.arch;
          if(type==='shape'){a.outline=structuredClone(value);return}
          if(type==='roof'||type==='foundation'){a[type]=structuredClone(value);return}
          const l=a.levels[floor]??=level(),items=l[keys[type]];
          const idx=items.findIndex(o=>o.id===value.id);
          if(idx<0)items.push(structuredClone(value));else items[idx]=structuredClone(value);
        });
      },
      remove(floor,type,id){
        edit(b=>{
          const l=b.arch.levels[floor],key=keys[type];
          l[key]=l[key].filter(i=>i.id!==id);
          if(type==='room')l.openings=l.openings.filter(o=>o.roomId!==id);
          if(!l.openings.length&&!l.stairs.length&&!l.rooms.length)delete b.arch.levels[floor];
        });
      },
      copy(from,to){
        if(from===to||!state.arch.levels[from])throw Error('Nusxa uchun to‘ldirilgan boshqa qavatni tanlang.');
        edit(b=>{
          const l=b.arch.levels[to]??=level();
          const source=b.arch.levels[from];
          l.rooms=structuredClone(source.rooms);l.openings=structuredClone(source.openings);
        });
      }
    };
  }
  globalThis.JeyaDesign=Object.freeze({demo,create,level,keys,profiles,kinds,normalize,summary,changes});
})();
