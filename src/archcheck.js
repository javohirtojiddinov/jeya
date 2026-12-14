/* Validate the editable, local-metre model before drafting or extrusion.
   These are geometric checks and editor limits, not building regulations. */
(() => {
  'use strict';
  const EPS=1e-8, wall=.20, partition=.10, slab=.18;
  const check=(condition,message)=>{if(!condition)throw new RangeError(message)};
  const record=v=>v!==null&&typeof v==='object'&&
    (Object.getPrototypeOf(v)===Object.prototype||Object.getPrototypeOf(v)===null);
  const number=(v,lo=0,hi=10000)=>Number.isFinite(v)&&v>=lo&&v<=hi;
  const positive=v=>number(v)&&v>EPS;
  const count=(v,lo,hi)=>Number.isInteger(v)&&v>=lo&&v<=hi;
  function fields(obj,keys,label){
    check(record(obj)&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k)),
      label+' ma’lumotlari to‘liq yoki to‘g‘ri berilmagan.');
  }
  const overlaps=(a,b)=>a.x<b.x+b.width-EPS&&b.x<a.x+a.width-EPS&&
    a.y<b.y+b.depth-EPS&&b.y<a.y+a.depth-EPS;
  function envelope(b){
    const {outline,roof,foundation}=b.arch;
    check(Array.isArray(outline)&&count(outline.length,3,32),'Bino konturida 3–32 ta nuqta bo‘lishi kerak.');
    for(const point of outline){
      check(Array.isArray(point)&&point.length===2&&number(point[0],0,1)&&number(point[1],0,1),
        'Kontur nuqtalarining X va Y ulushlarini 0 dan 1 gacha kiriting.');
    }
    for(const axis of [0,1]){
      const values=outline.map(p=>p[axis]);
      check(Math.min(...values)===0&&Math.max(...values)===1,
        'Kontur bino eni va bo‘yining har ikki chegarasiga yetishi kerak.');
    }
    const pts=JeyaArch.outline(b);
    check(JeyaArch.simple(pts),'Bino konturida takrorlangan nuqta yoki kesishuvchi qirralar bor.');
    check(JeyaArch.signed(pts)>0,'Kontur nuqtalarini soat yo‘nalishida joylashtiring.');
    const inner=JeyaArch.inset(pts,wall);
    fields(roof,['type','rise'],'Tom');
    check(['flat','shed','gable'].includes(roof.type)&&positive(roof.rise),
      'Tom turini va musbat balandligini tekshiring.');
    fields(foundation,['type','depth','width'],'Poydevor');
    check(['none','slab','strip'].includes(foundation.type)&&number(foundation.depth)&&number(foundation.width),
      'Poydevor turi, eni va chuqurligini tekshiring.');
    if(foundation.type!=='none')check(positive(foundation.depth),'Poydevor chuqurligi musbat bo‘lishi kerak.');
    if(foundation.type==='strip'){
      check(positive(foundation.width),'Lentasimon poydevor enini kiriting.');
      try{JeyaArch.inset(pts,foundation.width)}
      catch{throw new RangeError('Lentasimon poydevor konturga sig‘madi. Eni yoki konturni o‘zgartiring.')}
    }
    return {pts,inner,thickness:wall};
  }
  function checkLevel(level,floor,b,exterior){
    const label=floor+'-qavat';
    fields(level,['rooms','openings','stairs'],label);
    const {rooms,openings,stairs}=level;
    check(Array.isArray(rooms)&&rooms.length<=100,label+' uchun 100 tagacha xona kiriting.');
    check(Array.isArray(openings)&&openings.length<=200,label+' uchun jami 200 tagacha eshik va deraza kiriting.');
    check(Array.isArray(stairs)&&stairs.length<=1,label+'ga ko‘pi bilan bitta zinapoya kiritish mumkin.');
    const ids=new Set(),walls=new Map([['',exterior]]);
    function identify(obj,keys,kind){
      fields(obj,keys,label+' · '+kind);
      check(typeof obj.id==='string'&&/^[A-Za-z0-9_-]{1,48}$/.test(obj.id),
        label+' · '+kind+' identifikatorini tekshiring.');
      check(!ids.has(obj.id),label+'da element identifikatori takrorlangan.');
      ids.add(obj.id);
    }
    function footprint(obj,kind){
      const {x,y,width,depth}=obj;
      check(number(x)&&number(y)&&positive(width)&&positive(depth),
        label+' · '+kind+' koordinatalari va o‘lchamlarini tekshiring.');
      const pts=JeyaArch.rectangle(x,y,width,depth);
      check(JeyaArch.contains(exterior.inner,pts),label+' · '+kind+' tashqi devorlarning ichki chegarasidan chiqmoqda.');
      return pts;
    }
    for(const [i,r] of rooms.entries()){
      identify(r,['id','name','x','y','width','depth'],'xona');
      check(typeof r.name==='string'&&r.name.trim()&&r.name.length<=70&&!/[\x00-\x1f\x7f]/.test(r.name),
        label+'dagi xona nomi 1–70 ta belgidan iborat bo‘lsin.');
      const pts=footprint(r,'xona');
      check(r.width>2*partition+EPS&&r.depth>2*partition+EPS,
        label+' · xona ichki devorlari uchun joy yetarli emas.');
      for(let j=0;j<i;j++)check(!overlaps(r,rooms[j]),label+'da xonalar ustma-ust tushmoqda.');
      walls.set(r.id,{pts,inner:JeyaArch.inset(pts,partition),thickness:partition});
    }
    // A wall is divided into horizontal spans before extrusion. Endpoints
    // may coincide, but stacked openings in one span cannot be represented.
    const spans=new Map();
    for(const o of openings){
      identify(o,['id','kind','edge','offset','width','height','sill','roomId'],'eshik yoki deraza');
      check(o.kind==='door'||o.kind==='window',label+' · eshik yoki deraza turini tanlang.');
      check(walls.has(o.roomId),label+' · eshik yoki deraza biriktirilgan xona topilmadi.');
      const {pts,inner,thickness}=walls.get(o.roomId);
      check(count(o.edge,0,pts.length-1),label+' · eshik yoki deraza uchun mavjud devorni tanlang.');
      check(positive(o.height)&&positive(o.width)&&number(o.sill)&&Number.isFinite(o.offset)&&o.offset>=0,
        label+' · eshik yoki deraza o‘lchami va joylashuvini tekshiring.');
      check(o.kind!=='door'||o.sill===0,label+' · eshik pol sathidan boshlanishi kerak.');
      check(o.sill+o.height<=b.levelHeight-slab+EPS,label+' · eshik yoki deraza qavat balandligiga sig‘madi.');
      const {min,max}=JeyaArch.edge(pts,o.edge,thickness,inner);
      const end=o.offset+o.width;
      check(o.offset>=min-EPS&&end<=max+EPS,label+' · eshik yoki deraza devor burchagidan chiqmoqda.');
      const key=o.roomId+':'+o.edge;
      if(!spans.has(key))spans.set(key,[]);
      const intervals=spans.get(key);
      check(!intervals.some(([left,right])=>o.offset<right-EPS&&left<end-EPS),
        label+' · bir devordagi eshik va deraza oraliqlari kesishmoqda.');
      intervals.push([o.offset,end]);
    }
    for(const stair of stairs){
      identify(stair,['id','x','y','width','depth','steps'],'zinapoya');
      check(floor<b.floors,'Oxirgi qavatga yuqoriga chiquvchi zinapoya qo‘yib bo‘lmaydi.');
      check(count(stair.steps,2,100),label+' · zinapoya pog‘onalari soni 2–100 oralig‘ida butun son bo‘lsin.');
      footprint(stair,'zinapoya');
    }
  }
  function validate(b){
    check(b&&positive(b.width)&&positive(b.depth)&&count(b.floors,1,100)&&number(b.levelHeight,2,12),
      'Bino o‘lchamlari, qavatlar soni yoki balandligini tekshiring.');
    const hasEngineering=record(b.arch)&&Object.hasOwn(b.arch,'engineering');
    const keys=['outline','roof','foundation','levels'];
    if(hasEngineering)keys.push('engineering');
    fields(b.arch,keys,'Bino arxitekturasi');
    const exterior=envelope(b),{levels}=b.arch;
    check(record(levels),'Qavat ma’lumotlarini tekshiring.');
    for(const [key,level] of Object.entries(levels)){
      check(/^[1-9]\d{0,2}$/.test(key)&&Number(key)<=b.floors,
        'Loyihada mavjud bo‘lmagan qavat bor. Qavatlar sonini tekshiring.');
      checkLevel(level,Number(key),b,exterior);
      // Extending a cut through a touching wall must clear every affected
      // corner and any inserts hosted on the other side.
      JeyaArch.openings(b,Number(key));
    }
    // Check the entire stair shaft on both levels, including when the upper
    // floor was edited without changing the stair on the floor below.
    for(const [key,{stairs}] of Object.entries(levels)){
      const s=stairs[0];
      if(!s)continue;
      const next=levels[+key+1]?.stairs[0];
      check(!next||!overlaps(s,next),(+key+1)+'-qavatdagi zinapoya pastki qavatdan chiqish o‘rnini to‘smoqda.');
      for(const floor of [+key,+key+1]){
        for(const r of levels[floor]?.rooms||[]){
          if(!overlaps(r,s))continue;
          check(s.x>=r.x+partition-EPS&&s.y>=r.y+partition-EPS&&
            s.x+s.width<=r.x+r.width-partition+EPS&&s.y+s.depth<=r.y+r.depth-partition+EPS,
            floor+'-qavatda zinapoya o‘rni xona devori bilan kesishmoqda.');
        }
      }
    }
    if(hasEngineering){
      check(globalThis.JeyaEngineering,'Muhandislik moduli yuklanmagan.');
      JeyaEngineering.validate(b);
    }
    return b.arch;
  }
  globalThis.JeyaArchCheck=Object.freeze({validate});
})();
