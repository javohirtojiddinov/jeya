/* Each decision is a snapshot of one concept. Source files stay on the device.
   IndexedDB structured cloning also keeps small reference previews out of URLs. */
(() => {
  'use strict';
  const types={park:'Bog‘ va landshaft',house:'Yakka tartibdagi uy',housing:'Turar joy majmuasi',public:'Jamoat binosi',industry:'Sanoat binosi',road:'Yo‘l va infratuzilma',district:'Shaharcha'};
  const limits={width:[5,10000],depth:[5,10000],pathWidth:[.5,30],floors:[1,100],greenTarget:[0,100],budget:[0,1e15],rate:[0,1e9]};
  const templates={park:[200,150,1,3,65],house:[20,30,2,1.5,30],housing:[150,120,7,2.5,35],public:[85,70,3,2.5,30],industry:[240,160,1,3,20],road:[500,70,1,3,30],district:[450,320,5,3,40]};
  // Some local HTTP deployments have getRandomValues but no randomUUID.
  const uid=()=>crypto.randomUUID?.()??Array.from(crypto.getRandomValues(new Uint8Array(16)),
    n=>n.toString(16).padStart(2,'0')).join('');
  function empty(type='park'){
    const [width,depth,floors,pathWidth,greenTarget]=templates[type];
    return {modelId:uid(),name:'',location:'',brief:'',type,width,depth,floors,pathWidth,greenTarget,budget:0,rate:0,files:[],approved:false};
  }
  const sample={...empty(),name:'Chinor bog‘i',location:'Toshkent viloyati',sample:true,rate:80000,budget:2400000000,
    brief:'200 × 150 m maydonda ko‘l, sayr yo‘laklari va kichik pavilonli park. Yashil hudud kamida 65%.',exampleRate:true};
  function validate(p){
    if(!Object.hasOwn(types,p.type)||!p.name?.trim())throw Error('Loyiha nomi va obyekt turini kiriting.');
    for(let [key,[min,max]] of Object.entries(limits)){
      const v=p[key];
      if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max||key==='floors'&&!Number.isInteger(v))
        throw Error('Parametrni tekshiring. Ruxsat etilgan oraliq '+min+' – '+max+'.');
    }
    if(!Array.isArray(p.files))throw Error('Fayllar ro‘yxatini tekshiring.');
    return p;
  }
  function createBook(){
    return {active:0,projects:[{history:[{at:Date.now(),why:'Namuna yaratildi',p:{...structuredClone(sample),modelId:uid()},index:0}]}]};
  }
  function starter(){
    const book=createBook();
    if(globalThis.JeyaDesign){
      book.projects.push({history:[{at:Date.now(),why:'Uy namunasi',p:JeyaDesign.demo(),index:1}]});
      book.active=1;
    }
    return book;
  }
  function current(book){return book.projects[book.active].history.at(-1)}
  function record(book,p,index,why,options={}){
    const now=Date.now(),snapshot={at:now,why,p:structuredClone(validate(p)),index};
    if(![0,1,2].includes(index))throw Error('Variantni tanlang.');
    snapshot.p.approved=false;delete snapshot.p.approvedAt;
    if(options.approve){
      if(options.newProject)throw Error('Yangi loyihada avval konsepsiyani yarating.');
      const prev=current(book);
      if(index!==prev.index||JSON.stringify(p)!==JSON.stringify(prev.p))throw Error('O‘zgarishlarni saqlang va qayta tanlang.');
      const plans=JeyaEngine.generate(p);
      const review=JeyaSupervisor.review(p,plans,index);
      if(review.incomplete)throw Error('Tasdiqlash uchun avval bino qo‘shing.');
      if(review.issues.some(x=>x.level==='error'))throw Error('Avval nazoratdagi xatolarni tuzating.');
      snapshot.p.approved=true;snapshot.p.approvedAt=now;
    }
    if(options.newProject){book.active=book.projects.length;book.projects.push({history:[]})}
    const history=book.projects[book.active].history;
    history.push(snapshot);
    if(history.length>40)history.shift();
    return snapshot;
  }
  let db;
  async function open(){
    db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open('jeya-design',1);
      req.onupgradeneeded=()=>req.result.createObjectStore('studio');
      req.onerror=()=>reject(req.error);req.onblocked=()=>reject(new Error('Storage busy'));
      req.onsuccess=()=>resolve(req.result);
    });
    return new Promise((resolve,reject)=>{
      const req=db.transaction('studio').objectStore('studio').get('book-v1');
      req.onsuccess=()=>{
        const book=req.result||starter();
        for(const project of book.projects){
          const id=project.history.at(-1).p.modelId||uid();
          for(const item of project.history)item.p.modelId??=id;
        }
        resolve(book);
      };
      req.onerror=()=>{db=undefined;reject(req.error)};
    });
  }
  async function save(book){
    if(!db)throw Error('Saqlashga ruxsat yo‘q.');
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('studio','readwrite');
      tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
      tx.objectStore('studio').put(book,'book-v1');
    });
  }
  globalThis.JeyaStore={types,limits,templates,uid,empty,validate,current,createBook,starter,record,open,save};
})();
