/* JEYA concept geometry. Local metres, x east, y down. All rings are open.
   No network, CAD vendor or graphics dependency. This file also runs in Node. */
(() => {
  'use strict';
  const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const num = (n, fallback) => Number.isFinite(+n) ? +n : fallback;
  const dist = (a,b) => Math.hypot(a[0]-b[0], a[1]-b[1]);
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
  const rect = (x,y,w,h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
  const area = pts => Math.abs(pts.reduce((s,p,i) => s+cross(pts[0],p,pts[(i+1)%pts.length]),0))/2;
  const on = (a,b,p) => Math.abs(cross(a,b,p)) <= 1e-8 &&
    p[0] >= Math.min(a[0],b[0])-1e-9 && p[0] <= Math.max(a[0],b[0])+1e-9 &&
    p[1] >= Math.min(a[1],b[1])-1e-9 && p[1] <= Math.max(a[1],b[1])+1e-9;
  function intersects(a,b,c,d) {
    const u=cross(a,b,c), v=cross(a,b,d), w=cross(c,d,a), z=cross(c,d,b);
    return (u*v<0 && w*z<0) || on(a,b,c) || on(a,b,d) || on(c,d,a) || on(c,d,b);
  }
  function inside([x,y], ring) {
    let flag=false;
    for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
      const a=ring[j], b=ring[i];
      if (on(a,b,[x,y])) return true;
      if ((a[1]>y)!==(b[1]>y) && x < a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1])) flag=!flag;
    }
    return flag;
  }
  function simple(p) {
    const n=p.length;
    for(let i=0;i<n;i++){
      if (dist(p[i],p[(i+1)%n])<1e-8) return false;
      for(let j=i+2;j<n;j++) {
        if (i===0 && j===n-1) continue;
        if (intersects(p[i],p[(i+1)%n],p[j],p[(j+1)%n])) return false;
      }
    }
    return true;
  }
  function bounds(p) {
    const x=p.map(v=>v[0]), y=p.map(v=>v[1]);
    const l=Math.min(...x), t=Math.min(...y);
    return [l,t,Math.max(...x)-l,Math.max(...y)-t];
  }
  function siteOf(p) {
    const width=+p.width, depth=+p.depth;
    if(!(width>0 && depth>0 && width<=1e5 && depth<=1e5))
      throw new RangeError('Uchastka o‘lchamlarini tekshiring.');
    const ring=p.boundary==null ? rect(0,0,width,depth) : p.boundary;
    if(!Array.isArray(ring) || ring.length>1501 || !ring.every(q=>Array.isArray(q) &&
      q.length>=2 && Number.isFinite(q[0]) && Number.isFinite(q[1]) &&
      q[0]>=-1e-6 && q[0]<=width+1e-6 && q[1]>=-1e-6 && q[1]<=depth+1e-6))
      throw new RangeError('Chegara nuqtalari o‘lchamlarga mos kelmadi.');
    const copy=ring.map(([x,y])=>[x,y]);
    if(copy.length>1 && dist(copy[0],copy.at(-1))<1e-8) copy.pop();
    if(copy.length<3 || copy.length>1500 || area(copy)<1e-6 || !simple(copy))
      throw new RangeError('Yopiq, kesishmaydigan poligon tanlang.');
    return copy;
  }

  // Conservative rectangular working envelope for a complex parcel. Sample
  // horizontal bands, exclude the complete x range swept by each boundary
  // segment inside the band, then solve the maximal free histogram rectangle.
  // Try the parcel axes and two longest edges. Unlike vertex-only clipping,
  // even narrow concave notches are excluded from the layout.
  function envelope(ring) {
    const [x,y,w,h]=bounds(ring);
    if(Math.abs(w*h-area(ring))<1e-8) return {w,h,world:([a,b])=>[a+x,b+y]};
    const edges=ring.map((p,i)=>[p,ring[(i+1)%ring.length]]).sort((a,b)=>dist(...b)-dist(...a));
    const angles=[0];
    for(const [[a,b],[c,d]] of edges){
      let t=Math.atan2(d-b,c-a);
      t-=Math.round(t/(Math.PI/2))*(Math.PI/2);
      if(!angles.some(u=>Math.abs(u-t)<.02)) angles.push(t);
      if(angles.length===3) break;
    }
    let best=null;
    for(const t of angles) {
      const cs=Math.cos(t), sn=Math.sin(t);
      const pts=ring.map(([a,b])=>[a*cs+b*sn,b*cs-a*sn]);
      const [l,top,W,H]=bounds(pts), n=80, dx=W/n, dy=H/n;
      const hist=new Int32Array(n+1);
      for(let row=0;row<n;row++){
        const y0=top+row*dy, y1=y0+dy, mid=(y0+y1)/2;
        const closed=new Uint8Array(n), hits=[];
        for(let k=0;k<pts.length;k++){
          const [a,b]=pts[k], [c,d]=pts[(k+1)%pts.length];
          const low=Math.min(b,d), high=Math.max(b,d);
          if(low>y1 || high<y0) continue;
          const at=v=>a+(c-a)*(v-b)/(d-b);
          if(low<=mid && high>mid) hits.push(at(mid));
          const u=b===d?a:at(Math.max(y0,low)), v=b===d?c:at(Math.min(y1,high));
          closed.fill(1,Math.max(0,Math.floor((Math.min(u,v)-l)/dx-1e-9)),
            Math.min(n,1+Math.floor((Math.max(u,v)-l)/dx+1e-9)));
        }
        hits.sort((a,b)=>a-b);
        const stack=[];
        for(let col=0,k=0;col<=n;col++){
          while(k<hits.length && hits[k]<l+(col+.5)*dx) k++;
          hist[col]=col<n && !closed[col] && k%2 ? hist[col]+1 : 0;
          while(stack.length && hist[stack.at(-1)]>hist[col]){
            const rows=hist[stack.pop()], start=stack.length?stack.at(-1)+1:0;
            const bw=(col-start)*dx, bh=rows*dy;
            if(best && bw*bh<=best.w*best.h) continue;
            const ox=l+start*dx, oy=top+(row+1-rows)*dy;
            best={w:bw,h:bh,angle:t*180/Math.PI,world:([a,b])=>[(a+ox)*cs-(b+oy)*sn,(a+ox)*sn+(b+oy)*cs]};
          }
          stack.push(col);
        }
      }
    }
    if(!best) throw new RangeError('Chegara juda tor. Alohida ish maydonini tanlang.');
    return {...best,irregular:true};
  }

  // Exact polygon overlay for straight segments: all order changes occur at
  // vertices or segment crossings. On each open y interval, every visible
  // horizontal span is affine. The midpoint therefore integrates it exactly.
  function cover(items) {
    const edges=[], breaks=new Set(), result={building:0,water:0,path:0,road:0,plaza:0,sport:0};
    items.forEach(({kind,points},id)=>{
      if(!(kind in result)) return;
      points.forEach(([x,y],i)=>{
        const [x1,y1]=points[(i+1)%points.length];
        breaks.add(y);
        if(y===y1) return;
        const m=(x1-x)/(y1-y);
        edges.push({lo:Math.min(y,y1),hi:Math.max(y,y1),m,b:x-m*y,id});
      });
    });
    edges.sort((a,b)=>a.lo-b.lo);
    let active=[];
    for(const e of edges){
      active=active.filter(f=>f.hi>e.lo);
      for(const f of active) {
        if(e.id===f.id || e.m===f.m) continue;
        const y=(f.b-e.b)/(e.m-f.m);
        if(y>e.lo && y<Math.min(e.hi,f.hi)) breaks.add(y);
      }
      active.push(e);
    }
    const yy=[...breaks].sort((a,b)=>a-b);
    active=[];
    for(let i=1,j=0;i<yy.length;i++){
      const mid=(yy[i]+yy[i-1])/2;
      while(j<edges.length && edges[j].lo<=mid) active.push(edges[j++]);
      active=active.filter(e=>e.hi>mid);
      for(const e of active) e.x=e.m*mid+e.b;
      active.sort((a,b)=>a.x-b.x);
      const visible=new Set();
      let prev=0;
      for(const {x,id} of active){
        if(visible.size) result[items[Math.max(...visible)].kind]+=(x-prev)*(yy[i]-yy[i-1]);
        if(visible.has(id)) visible.delete(id); else visible.add(id);
        prev=x;
      }
    }
    return result;
  }
  function curve(points,closed=false,steps=7){
    const n=points.length;
    const point=i=>points[closed?(i+n)%n:clamp(i,0,n-1)];
    const out=[];
    for(let i=0;i<(closed?n:n-1);i++){
      const a=point(i-1), b=point(i), c=point(i+1), d=point(i+2);
      for(let j=0;j<steps;j++){
        const t=j/steps;
        out.push([0,1].map(k=>b[k]+.5*t*((c[k]-a[k])+t*((2*a[k]-5*b[k]+4*c[k]-d[k])+
          t*(3*(b[k]-c[k])+d[k]-a[k])))));
      }
    }
    if(!closed) out.push(points.at(-1));
    return out;
  }
  const oval=(x,y,w,h,n=32)=>Array.from({length:n},(_,i)=>
    [x+w*Math.cos(2*Math.PI*i/n),y+h*Math.sin(2*Math.PI*i/n)]);
  const order=['bed','path','road','sport','plaza','water','building','tree'];
  const labels={bed:'Gulzor',path:'Piyoda yo‘lagi',road:'Avtomobil yo‘li',sport:'Sport maydoni',
    plaza:'Maydoncha',water:'Suv havzasi',building:'Bino',tree:'Daraxt'};

  // CAD edit records are absolute, in the same metric frame as the parcel.
  // Preserve the entered angle (including whole turns) on each round trip.
  const parameterKeys=['id','name','x','y','width','depth','angle','floors','levelHeight'];
  function parameters(item){
    if(item?.kind!=='building' || !Array.isArray(item.points) ||
        item.points.length!==(item.arch?.outline?.length??4))
      throw new RangeError('Tahrirlash uchun bino tanlang.');
    const spec=Object.fromEntries(parameterKeys.map(key=>[key,item[key]]));
    // An inspector edit must never mutate the current revision through
    // shared room, outline, or opening records.
    if(item.arch)spec.arch=structuredClone(item.arch);
    return spec;
  }
  function basis(angle){
    const t=angle*Math.PI/180;
    const snap=v=>Math.abs(v)<1e-15?0:v;
    return [snap(Math.cos(t)),snap(Math.sin(t))];
  }
  function makeBuilding(spec){
    const {id,name,x,y,width,depth,angle,floors,levelHeight}=spec;
    if(typeof name!=='string' || !name.trim() || name.length>70 || /[\x00-\x1f\x7f]/.test(name))
      throw new RangeError('Bino nomi 1–70 ta belgidan iborat bo‘lsin.');
    if(!Number.isFinite(x) || !Number.isFinite(y))
      throw new RangeError('Bino markazining X va Y koordinatalarini kiriting.');
    if(![width,depth].every(n=>Number.isFinite(n)&&n>=.1&&n<=10000))
      throw new RangeError('Bino eni va bo‘yi 0,1–10 000 m oralig‘ida bo‘lsin.');
    if(!Number.isFinite(angle) || angle< -360 || angle>360)
      throw new RangeError('Burilish burchagi −360° dan 360° gacha bo‘lsin.');
    if(!Number.isInteger(floors) || floors<1 || floors>100)
      throw new RangeError('Qavatlar soni 1 dan 100 gacha butun son bo‘lsin.');
    if(!Number.isFinite(levelHeight) || levelHeight<2 || levelHeight>12)
      throw new RangeError('Qavat balandligi 2–12 m oralig‘ida bo‘lsin.');
    if(Object.hasOwn(spec,'arch')){
      const arch=structuredClone(JeyaArchCheck.validate(spec));
      const points=JeyaArch.outline(spec).map(pt=>JeyaArch.world(spec,pt));
      return {id,kind:'building',name:name.trim(),x,y,width,depth,angle,floors,levelHeight,arch,
        height:floors*levelHeight+arch.roof.rise,points,edited:true};
    }
    const [c,s]=basis(angle);
    const points=rect(-width/2,-depth/2,width,depth).map(([u,v])=>[x+c*u-s*v,y+s*u+c*v]);
    return {id,kind:'building',name:name.trim(),x,y,width,depth,angle,floors,levelHeight,
      height:floors*levelHeight,points,edited:true};
  }

  // With concave footprints the centre can lie outside and both rings can
  // have vertices on each other's boundaries. Compare all horizontal spans
  // instead. Between consecutive vertex and intersection heights the order
  // of edges cannot change, so one sample per open band suffices.
  function spans(ring,y){
    const hits=[];
    for(let i=0,j=ring.length-1;i<ring.length;j=i++){
      const a=ring[j], b=ring[i];
      if((a[1]>y)!==(b[1]>y)) hits.push(a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]));
    }
    return hits.sort((a,b)=>a-b);
  }
  // A visible label and a reliable grab point for concave sites and buildings.
  // Pick the centre of the largest horizontal span weighted by its band height.
  function anchor(ring){
    const cuts=[...new Set(ring.map(p=>p[1]))].sort((a,b)=>a-b);
    let best=0, point=ring[0];
    for(let i=1;i<cuts.length;i++){
      const y=(cuts[i]+cuts[i-1])/2, hits=spans(ring,y);
      for(let j=0;j<hits.length;j+=2){
        const score=(hits[j+1]-hits[j])*(cuts[i]-cuts[i-1]);
        if(score>best){
          best=score;
          point=[(hits[j]+hits[j+1])/2,y];
        }
      }
    }
    return point;
  }
  // Room sizes include partition walls. The shaft from the storey below
  // also removes floor surface. Validation excludes partial shaft crossings.
  function roomArea(b,floor,r){
    const net=(r.width-.2)*(r.depth-.2);
    const below=b.arch?.levels?.[floor-1]?.stairs||[];
    return below.reduce((sum,s)=>{
      const x=s.x+s.width/2,y=s.y+s.depth/2;
      return x>=r.x&&x<=r.x+r.width&&y>=r.y&&y<=r.y+r.depth?sum-s.width*s.depth:sum;
    },net);
  }
  // Return 2 for positive overlap (or an excursion beyond the site in
  // containment mode), 1 for contact only, 0 for a clear separation.
  function contact(left,right,site=false){
    const eps=1e-8;
    const [x,y,w,h]=bounds(left), [u,v,r,s]=bounds(right);
    if(site){
      if(x<u-eps || y<v-eps || x+w>u+r+eps || y+h>v+s+eps)return 2;
    }else if(x>u+r+eps || y>v+s+eps || u>x+w+eps || v>y+h+eps)return 0;
    const cuts=new Set(left.map(p=>p[1]));
    for(const q of right)if(q[1]>y&&q[1]<y+h)cuts.add(q[1]);
    let touch=false;
    for(let i=0;i<left.length;i++){
      const a=left[i],b=left[(i+1)%left.length];
      for(let j=0;j<right.length;j++){
        const c=right[j],d=right[(j+1)%right.length];
        const p=cross(a,b,c),q=cross(a,b,d);
        if(p*q<0 && cross(c,d,a)*cross(c,d,b)<0){
          cuts.add(c[1]+(d[1]-c[1])*p/(p-q));
          touch=true;
        }else if(!touch&&(on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b)))touch=true;
      }
    }
    const heights=[...cuts].sort((a,b)=>a-b);
    for(let i=1;i<heights.length;i++){
      if(heights[i]-heights[i-1]<=eps)continue;
      const mid=(heights[i]+heights[i-1])/2;
      const a=spans(left,mid), b=spans(right,mid);
      for(let j=0;j<a.length;j+=2){
        let contained=false;
        for(let k=0;k<b.length;k+=2){
          if(!site && Math.min(a[j+1],b[k+1])-Math.max(a[j],b[k])>eps)return 2;
          if(site && a[j]>=b[k]-eps && a[j+1]<=b[k+1]+eps){contained=true;break}
        }
        if(site&&!contained)return 2;
      }
    }
    return touch?1:0;
  }
  function checkBuilding(building,boundary,items,warnings){
    const {id,points}=building;
    if(contact(points,boundary,true)===2)
      throw new RangeError('Bino uchastka chegarasidan chiqmoqda. Joylashuv yoki o‘lchamni o‘zgartiring.');
    const touches=new Set();
    for(const other of items){
      if(other.id===id) continue;
      const code=contact(points,other.points);
      const overlap=code===2;
      if(overlap && other.kind==='building')
        throw new RangeError('Binolar ustma-ust tushmoqda. Bino joylashuvini tekshiring.');
      if(overlap && other.kind==='water')
        throw new RangeError('Bino suv havzasiga kirib qolmoqda.');
      if(overlap && other.kind==='road')
        throw new RangeError('Bino avtomobil yo‘liga kirib qolmoqda.');
      if((code || overlap) && other.kind!=='building') touches.add(labels[other.kind].toLowerCase());
    }
    if(touches.size) warnings.push(building.name+' — '+[...touches].join(', ')+
      ' bilan tutashuv yoki kesishuvni tekshiring.');
  }
  function applyEdits(items,boundary,warnings,edits){
    if(!edits?.length) return;
    const generated=new Set(items.filter(item=>item.kind==='building').map(item=>item.id));
    const changes=new Map();
    for(const spec of edits){
      const id=spec?.id;
      if(typeof id!=='string' || id.length>80 ||
          (!generated.has(id) && !/^custom-[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/.test(id)))
        throw new RangeError('Bino identifikatori ushbu variantga mos kelmadi.');
      if(changes.has(id)) throw new RangeError('Bitta bino ikki marta berilgan.');
      const keys=spec.deleted===true?['id','deleted']:
        Object.hasOwn(spec,'arch')?[...parameterKeys,'arch']:parameterKeys;
      if(Object.keys(spec).some(k=>!keys.includes(k)) || !keys.every(k=>Object.hasOwn(spec,k)))
        throw new RangeError('Bino parametrlari to‘liq va to‘g‘ri berilishi kerak.');
      changes.set(id,spec.deleted===true?null:makeBuilding(spec));
    }
    // Apply the whole batch before checking collisions, so that deleting,
    // replacing, and swapping buildings are independent of input order.
    for(let i=items.length-1;i>=0;i--){
      const id=items[i].id;
      if(!changes.has(id)) continue;
      if(changes.get(id)) items[i]=changes.get(id);
      else items.splice(i,1);
    }
    for(const [id,building] of changes) if(building && !generated.has(id)) items.push(building);
    for(const building of changes.values()) if(building) checkBuilding(building,boundary,items,warnings);
  }
  function checkEdits(cad){
    if(cad===undefined) return;
    if(!cad || typeof cad!=='object' || Array.isArray(cad) ||
        Object.keys(cad).some(key=>!['0','1','2'].includes(key) || !Array.isArray(cad[key])))
      throw new RangeError('Tahrirlar variantlar bo‘yicha ro‘yxat shaklida berilishi kerak.');
    if(Object.values(cad).some(list=>list.length>60))
      throw new RangeError('Har bir variantda 60 tagacha bino tahrirlanadi.');
  }
  const variants={
    park:[['Ko‘l bo‘yida','Sohil sayri, egri yo‘laklar va kichik pavilonlar.'],
      ['Markaziy xiyobon','Favvora atrofidagi to‘rtta bog‘ va to‘g‘ri xiyobonlar.'],
      ['O‘rmon sayri','Ikki hovuz orasidan o‘tuvchi sayr yo‘li va qalin daraxtzor.']],
    house:[['Ichki hovli','Ikki qanotli uy, ayvon va mevali bog‘.'],['Ixcham uy','Yagona hajm, old maydon va orqa bog‘.'],
      ['Ikki qanot','Daraxtli hovli atrofida turar joy va mehmon uyi.']],
    housing:[['Ochiq kvartal','Uch korpus, ichki bog‘ va o‘yin maydoni.'],['Parallel korpuslar','Daraxtli sayr yo‘li bilan bog‘langan uylar.'],
      ['Nuqtali uylar','To‘rtta alohida korpus va katta umumiy hovli.']],
    public:[['Keng maydon','Asosiy bino oldida ochiq tadbirlar maydoni.'],['Kampus','Markaziy xiyobon bo‘yidagi uchta bino.'],
      ['Galereya','Uch qanotli majmua va ichki bog‘.']],
    industry:[['Ishlab chiqarish','Yirik sex va alohida yuk hovlisi.'],['Ikki sex','Ikki ishlab chiqarish bloki orasidagi xizmat yo‘li.'],
      ['Modulli sexlar','Uchta mustaqil sex va umumiy yuk maydoni.']],
    road:[['Bulvar','Ikki qatnov qismi orasidagi ko‘kalamzor.'],['Ravon yo‘nalish','Egri yo‘l bo‘ylab ikki tomonlama sayr yo‘laklari.'],
      ['Chorraha','Ko‘ndalang yo‘l, trotuarlar va daraxt qatorlari.']],
    district:[['Mahallalar','To‘rtta kvartal va ularni bog‘lovchi ko‘chalar.'],['Yashil markaz','Bino guruhlari orasidagi markaziy bog‘.'],
      ['Chiziqli markaz','Xiyobon bo‘ylab navbatlashgan turar joylar va xizmat binolari.']]
  };

  function design(p,boundary,frame,index){
    const {w,h,world}=frame, short=Math.min(w,h), siteArea=area(boundary);
    const type=Object.hasOwn(variants,p.type)?p.type:'park';
    const [name,description]=variants[type][index];
    const floors=clamp(Math.round(num(p.floors,1)),1,100);
    const target=clamp(num(p.greenTarget,0),0,100);
    const rate=clamp(num(p.rate,0),0,1e9);
    const requested=clamp(num(p.pathWidth,2.5),.5,30);
    const walk=Math.min(requested,short*.035);
    const roadWidth=Math.min(Math.max(2.4*walk,5),short*.08);
    const items=[], warnings=[];
    if(frame.irregular) warnings.push('Asosiy obyektlar chegara ichidagi to‘g‘ri to‘rtburchakka joylandi. Kirish va qolgan hududni aniqlashtiring.');
    if(walk<requested) warnings.push('Yo‘lak eni uchastkaga moslab qisqartirildi. O‘lchamlarni tekshiring.');
    if(short<8 || Math.max(w,h)>short*12) warnings.push('Uchastka shakli uchun obyektlar o‘lchamlarini alohida tekshiring.');
    const xy=([x,y])=>world([x*w/100,y*h/100]);
    function add(kind,pts,label,extra={}){
      const points=pts.map(([x,y])=>xy([clamp(x,0,100),clamp(y,0,100)]));
      items.push({id:(index+1)+'-'+(items.length+1),kind,points,name:label||labels[kind],...extra});
    }
    let buildingCount=0;
    const block=(x,y,a,b,label,n=floors)=>{
      const s=type==='park'?1:1-Math.max(0,target-35)*.003;
      const [cx,cy]=xy([x+a/2,y+b/2]), levelHeight=type==='industry'?5:type==='public'?3.9:3.3;
      // Use a building-only ordinal. Path retries and omissions must never
      // redirect a saved edit to a different footprint.
      add('building',rect(x+(1-s)*a/2,y+(1-s)*b/2,a*s,b*s),label,
        {id:'b'+(++buildingCount),x:cx,y:cy,width:w*a*s/100,depth:h*b*s/100,
          angle:frame.angle||0,floors:n,levelHeight,height:n*levelHeight});
    };
    const pad=(x,y,a,b,label)=>add('plaza',rect(x,y,a,b),label);
    const bed=(x,y,a,b)=>add('bed',oval(x,y,a,b,20));
    const pool=(pts)=>{
      const [x,y,a,b]=bounds(pts), s=1-Math.max(0,target-65)*.009;
      add('water',curve(pts.map(([u,v])=>[x+a/2+(u-x-a/2)*s,y+b/2+(v-y-b/2)*s]),true));
    };
    // Offset the centreline in world metres. Tight routes are narrowed
    // by retrying with smaller offsets until a simple valid ribbon is found.
    function ribbon(points,width,kind='path',label){
      const normals=points.map(([x,y],i)=>{
        const a=points[Math.max(0,i-1)], b=points[Math.min(i+1,points.length-1)];
        const dx=(b[0]-a[0])*w, dy=(b[1]-a[1])*h;
        const f=50*width/Math.hypot(dx,dy);
        return [-dy*f/w,dx*f/h];
      });
      for(let factor=1;factor>.005;factor*=.65){
        const side=s=>points.map(([x,y],i)=>[clamp(x+normals[i][0]*s,0,100),clamp(y+normals[i][1]*s,0,100)]);
        const ring=side(factor).concat(side(-factor).reverse());
        if(simple(ring)) {
          add(kind,ring,label,{width:width*factor});
          if(factor<1 && !warnings.some(a=>a.includes('burilish'))) warnings.push('Tor burilishlarda yo‘lak eni kichraytirildi.');
          return;
        }
      }
      warnings.push('Chekka yo‘lakni qo‘lda aniqlashtiring.');
    }
    const path=(points,factor=1,label)=>ribbon(points.length>2?curve(points):points,walk*factor,'path',label);
    const route=(points,factor=1)=>ribbon(points.length>2?curve(points):points,roadWidth*factor,'road');
    const loop=(points,factor=1)=>{
      const ring=curve(points,true), mid=Math.floor(ring.length/2);
      // Divide the annulus into two simply connected polygons. Overlap by
      // a single sample at each end to avoid a hairline gap in CAD viewers.
      ribbon(ring.slice(0,mid+2),walk*factor);
      ribbon([...ring.slice(mid),ring[0],ring[1]],walk*factor);
    };
    const rows=[];
    const row=(x,y,X,Y)=>rows.push([xy([x,y]),xy([X,Y])]);
    const entry=(x=50,y=87)=>add('plaza',oval(x,y,7.1,5.4),'Kirish maydoni');

    if(type==='park' && index===0){
      pool([[31,45],[33,37],[43,34],[53,27],[63,29],[63,38],[58,46],[67,55],
        [65,63],[56,62],[48,57],[40,61],[33,56]]);
      loop([[25,46],[29,30],[43,25],[54,18],[68,23],[70,37],[65,45],[73,55],
        [71,69],[57,70],[48,66],[38,70],[28,64]],1.25);
      loop([[10,45],[14,21],[28,13],[43,16],[61,8],[81,13],[91,25],[88,43],
        [95,55],[94,77],[82,87],[62,82],[43,88],[26,84],[10,75]],.82);
      path([[43,100],[43,89],[47,77],[48,66]],1.9,'Bosh xiyobon');
      path([[0,43],[10,45],[19,53],[26,54]]);
      path([[24,0],[27,13],[31,21],[29,30]]);
      path([[61,8],[57,14],[54,18]]);
      path([[100,31],[91,31],[85,36],[78,37],[70,34]]);
      path([[73,56],[82,52],[95,55]]);
      path([[64,70],[68,77],[68,83]]);
      path([[10,74],[20,75],[29,71],[34,68]]);
      path([[77,86],[76,78],[77,69],[76,60],[79,53]]);
      entry(43,88);
      pad(16,70,10,6,'Dam olish maydoni');
      block(17,64,8,6,'Kafe');
      pad(75,32,10,6,'Ko‘rgazma maydoni');
      block(76,25,8,7,'Ko‘rgazma paviloni');
      block(51,83,6,5,'Axborot markazi');
      pad(48,88,10,3,'Kirish ayvoni');
      add('sport',rect(80,59,11,15),'Sport maydoni');
      pad(77,64,3,4,'Sport maydoni kirishi');
      add('plaza',oval(29.5,35,4.2,3.3),'Sohil maydonchasi');
      add('plaza',oval(67.5,67,4,3),'Suv bo‘yidagi ayvon');
      [[17,29,3.3,6.5],[22,23,3,3],[35,19,4,1.5],[72,16,5,2.6],[79,44,5.5,3],
        [34,78,5,2.4],[53,76,5,2.3],[70,89,4,2.5],[37,94,1.6,4],[49,95,1.5,3.6]].forEach(b=>bed(...b));
      row(39,97,39,85); row(47,98,47,85); row(4,20,4,79); row(15,94,33,94);
      row(49,15,70,5); row(98,37,98,76); row(81,80,91,80);
    } else if(type==='park' && index===1){
      add('water',oval(50,48,11,14),'Markaziy favvora');
      loop(oval(50,48,15,19,16),1.5);
      path([[50,100],[50,67]],2.2); path([[50,29],[50,0]],1.6);
      path([[0,48],[35,48]],1.6); path([[65,48],[100,48]],1.6);
      for(const sx of [-1,1]) for(const sy of [-1,1]){
        const pt=(x,y)=>[50+sx*x,48+sy*y];
        path([pt(11,13),pt(22,26),pt(36,34)]);
        path([pt(38,0),pt(38,28),pt(33,36),pt(0,36)],.9);
        add('bed',oval(...pt(27,12),6,5));
        add('bed',oval(...pt(12,28),4,3.7));
        row(...pt(4,22),...pt(4,33)); row(...pt(19,4),...pt(36,4));
        row(...pt(43,5),...pt(43,38));
      }
      entry(50,84);
      pad(18,12,10,8,'O‘yin maydoni'); add('sport',rect(72,12,10,10));
      block(19,76,8,7,'Kutubxona'); block(73,76,8,7,'Kafe');
      block(60,8,9,6,'Bog‘ paviloni');
    } else if(type==='park'){
      pool([[16,34],[24,22],[37,19],[43,29],[36,36],[34,48],[22,51]]);
      pool([[59,60],[64,48],[78,43],[85,56],[80,63],[77,77],[63,77]]);
      path([[30,100],[32,88],[45,73],[48,51],[54,38],[70,16],[74,0]],1.65);
      loop([[10,33],[21,16],[38,12],[49,21],[47,35],[40,45],[37,55],[22,59],[12,51]]);
      loop([[53,57],[60,41],[80,36],[91,49],[90,65],[82,82],[65,85],[55,77]]);
      path([[0,72],[17,70],[29,73],[41,78],[55,76]]);
      path([[100,23],[83,26],[70,16]]);
      path([[28,58],[40,55],[48,51],[55,50]]);
      path([[47,35],[54,38],[61,41]]);
      path([[82,26],[83,32],[80,36]]);
      path([[38,12],[33,7],[25,0]]);
      entry(32,88);
      block(19,80,7,6,'Choyxona'); pad(19,86,8,4,'Ayvon');
      block(73,17,8,6,'Ekologiya markazi'); pad(73,23,10,4);
      add('sport',rect(11,60,8,9),'Bolalar maydoni');
      [[18,62,3,2],[38,63,5,2],[49,84,4,5],[61,30,4,3],[60,21,3,5],[89,74,3,5]].forEach(b=>bed(...b));
      row(4,15,4,62); row(95,35,95,72); row(43,93,82,93);
    } else if(type==='house'){
      if(index===0){
        block(15,17,57,22,'Asosiy uy'); block(15,39,21,27,'Uy qanoti');
        pad(36,39,36,12,'Ayvon'); path([[52,100],[52,49]],1.25);
        route([[85,100],[85,49]]); pad(75,36,20,20,'Avtoturargoh'); bed(66,75,6,14);
      } else if(index===1){
        block(24,31,52,35,'Asosiy uy'); pad(34,66,32,13,'Ayvon');
        path([[50,100],[50,78]],1.5); path([[34,73],[15,70],[14,35],[30,22],[48,22]]);
        pad(38,13,21,11,'Bog‘ maydonchasi'); route([[84,100],[84,76]]); pad(70,68,24,17,'Avtoturargoh');
        bed(26,84,8,5);
      } else {
        block(10,18,28,51,'Asosiy uy'); block(64,28,25,35,'Mehmon uyi');
        pad(38,36,26,15,'Hovli'); path([[50,100],[50,51]]); route([[80,100],[80,76]]);
        pad(68,70,23,16,'Avtoturargoh'); bed(49,22,6,9);
      }
      row(5,10,5,90); row(10,6,90,6);
    } else if(type==='housing' || type==='public'){
      route([[0,91],[100,91]]); path([[50,100],[50,72]],1.6);
      if(index===0 && type==='housing' || index===2 && type==='public'){
        block(12,9,76,15,'Shimoliy korpus'); block(12,27,16,46,'G‘arbiy korpus');
        block(72,27,16,46,'Sharqiy korpus');
        loop([[34,36],[50,31],[66,36],[66,67],[50,74],[34,67]]);
        path([[50,24],[50,31]]); path([[28,50],[33,50]]); path([[67,50],[72,50]]);
        if(type==='housing') add('sport',rect(39,42,22,15),'O‘yin maydoni');
        else add('water',oval(50,51,8,10),'Favvora');
        bed(50,63,6,2.5);
      } else if(type==='housing' && index===1){
        for(const x of [10,43,76]) {
          block(x,12,14,52,'Turar joy'); pad(x,64,14,9,'Kirish joyi');
        }
        path([[12,73],[88,73]],1.4); path([[34,9],[34,74]]); path([[66,9],[66,74]]);
        row(38,14,38,64); row(62,14,62,64);
      } else if(type==='housing'){
        for(const x of [13,66]) for(const y of [12,55]){
          block(x,y,21,21,'Turar joy'); path([[x+10,y<30?33:55],[x+10,44]]);
        }
        path([[0,44],[100,44]],1.5); path([[50,74],[50,7]],1.5);
        add('plaza',oval(50,44,9,10),'Ichki maydon'); bed(42,64,3,10); bed(58,64,3,10);
      } else if(index===0){
        block(18,12,64,39,'Jamoat binosi'); pad(24,51,52,27,'Tadbirlar maydoni');
        add('water',oval(50,64,6,5),'Favvora'); path([[0,66],[24,66]]); path([[76,66],[100,66]]);
        row(13,15,13,82); row(87,15,87,82);
      } else {
        block(27,9,46,20,'Bosh bino'); block(11,41,24,29,'Birinchi bino'); block(65,41,24,29,'Ikkinchi bino');
        path([[50,76],[50,29]],2); path([[35,55],[65,55]]); entry(50,55);
        bed(40,38,3,4); bed(60,38,3,4); row(42,61,42,75); row(58,61,58,75);
      }
      pad(13,79,25,9,'Avtoturargoh'); pad(62,79,25,9,'Avtoturargoh'); row(16,95,41,95); row(59,95,84,95);
    } else if(type==='industry'){
      route([[0,80],[100,80]],1.6); route([[85,80],[85,100]],1.6);
      if(index===0) block(11,10,75,40,'Ishlab chiqarish sexi');
      if(index===1){
        block(9,10,34,40,'Birinchi sex'); block(57,10,34,40,'Ikkinchi sex');
        route([[50,7],[50,80]],1.2);
      }
      if(index===2){
        for(const x of [9,38,67]) block(x,11,24,39,'Sex');
        for(const x of [35.5,64.5]) route([[x,8],[x,51]],.58);
      }
      pad(9,50,82,20,'Yuk hovlisi'); route([[24,65],[24,80]],1.5); route([[76,65],[76,80]],1.5);
      block(10,87,23,9,'Ma’muriyat',1); pad(33,86,25,10,'Avtoturargoh'); row(8,5,92,5);
    } else if(type==='road'){
      const pt=(x,y)=>w>=h?[x,y]:[y,x];
      for(const offset of index===0?[-8,8]:[0]){
        const track=y=>(index===1?[[0,50],[26,39],[74,61],[100,50]]:[[0,50],[100,50]]).map(([x,b])=>pt(x,b+y));
        route(track(offset),index===0?1.1:1.75);
        for(const side of [-1,1]) {
          if(index===0 && offset*side<0) continue;
          path(track(offset+side*(index===0?10:14)),1.25);
        }
      }
      if(index===0) row(...pt(2,50),...pt(98,50));
      if(index===2){route([pt(50,0),pt(50,100)],1.35);for(const x of [39,61]) path([pt(x,0),pt(x,100)]);}
      for(const y of [21,79]) row(...pt(1,y),...pt(99,y));
    } else {
      if(index===0){
        route([[0,50],[100,50]]); route([[50,0],[50,100]]);
        for(const x of [7,58]) for(const y of [8,59]){
          block(x,y,35,8,'Turar joy'); block(x,y+25,35,8,'Turar joy');
          path([[x+17,y+8],[x+17,y+25]]); path([[x+17,y+17],[50,y+17]]);
          bed(x+7,y+16,5,3.5);
        }
      } else if(index===1){
        for(const x of [23,77]){
          route([[x,0],[x,100]]);
          for(const y of [8,39,70]) block(x<50?5:82,y,13,21,'Turar joy');
        }
        loop([[34,30],[50,20],[66,30],[66,70],[50,80],[34,70]]);
        pool([[42,39],[55,34],[61,51],[54,64],[39,59]]);
        path([[23,50],[32,50]]); path([[68,50],[77,50]]); block(38,85,24,10,'Jamoat markazi',2);
      } else {
        for(const y of [34,66]){
          route([[0,y],[100,y]]);
          for(const x of [7,30,53,76]) block(x,y<50?8:72,17,20,'Turar joy');
        }
        path([[0,50],[100,50]],2.3);
        for(const x of [15,38,61,84]) path([[x,34],[x,66]]);
        row(5,44,95,44); row(5,56,95,56);
      }
    }

    applyEdits(items,boundary,warnings,p.cad?.[index]);
    // Seeded grove planting plus evenly spaced allées. Canopy clearance is
    // checked against the actual site and the generated hardscape polygons.
    let seed=38119+index*487;
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const trees=[], avoid=items.map(obj=>({points:obj.points,box:bounds(obj.points)}));
    const radius=clamp(short*.021,1.4,4.6);
    const treeMax=Math.min(340,Math.max(3,Math.round(siteArea/(radius*radius)*
      (type==='park'?[.071,.06,.09][index]:type==='industry'?.02:.034)*(.88+target/390))));
    function clear(p,r,poly){
      for(let i=0;i<poly.length;i++){
        const [a,b]=poly[i], [x,y]=poly[(i+1)%poly.length];
        const dx=x-a, dy=y-b, u=p[0]-a, v=p[1]-b;
        const q=clamp((u*dx+v*dy)/(dx*dx+dy*dy||1),0,1);
        if((u-q*dx)**2+(v-q*dy)**2<r*r) return false;
      }
      return true;
    }
    function plant(p,r){
      if(trees.length>=treeMax || !inside(p,boundary) || !clear(p,r,boundary)) return;
      if(trees.some(t=>dist(t.points[0],p)<(t.radius+r)*.86)) return;
      for(const {points,box:[x,y,a,b]} of avoid){
        if(p[0]<x-r || p[0]>x+a+r || p[1]<y-r || p[1]>y+b+r) continue;
        if(inside(p,points) || !clear(p,r*.8,points)) return;
      }
      trees.push({id:(index+1)+'-t'+(trees.length+1),kind:'tree',points:[p],name:labels.tree,
        radius:r,height:r*(1.85+.9*random())});
    }
    for(const [a,b] of rows){
      const n=clamp(Math.floor(dist(a,b)/(radius*2.4)),1,100);
      for(let i=0;i<=n;i++) plant(a.map((v,k)=>v+(b[k]-v)*i/n),radius*(.84+random()*.18));
    }
    const [left,top,W,H]=bounds(boundary);
    for(let i=0;i<treeMax*6 && trees.length<treeMax;i++){
      const centre=[left+random()*W,top+random()*H];
      plant(centre,radius*(.68+random()*.55));
      if(type==='park' && index!==1 && i<treeMax/2){
        for(let j=0;j<5;j++) plant(centre.map(v=>v+(random()-.5)*radius*7),radius*(.55+random()*.57));
      }
    }
    items.sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind));
    const surfaces=cover(items);
    const pathArea=surfaces.path+surfaces.plaza+surfaces.road+surfaces.sport;
    const builtArea=surfaces.building, waterArea=surfaces.water;
    const greenArea=Math.max(0,siteArea-pathArea-builtArea-waterArea);
    const greenPercent=100*greenArea/siteArea;
    const floorArea=items.reduce((s,obj)=>s+(obj.kind==='building'?area(obj.points)*obj.floors:0),0);
    const costLines=[
      ['Yashil hudud',greenArea,.55], ['Piyoda yo‘laklari',surfaces.path,1.4],
      ['Maydonchalar',surfaces.plaza+surfaces.sport,1.65], ['Avtomobil yo‘llari',surfaces.road,2.1],
      ['Suv havzalari',waterArea,1.9], ['Bino qavatlari',floorArea,3.2],
      ['Daraxtlar',trees.length,2.5,'dona']
    ].filter(([,q])=>q>0).map(([name,quantity,factor,unit='m²'])=>({
      name,quantity,factor,unit,amount:Math.round(quantity*factor*rate)
    }));
    const totalCost=costLines.reduce((s,v)=>s+v.amount,0);
    const costFactor=costLines.reduce((s,v)=>s+v.factor*v.quantity,0)/siteArea;
    if(trees.length===340) warnings.push('Katta hududda 340 tagacha daraxt sxematik ko‘rsatiladi. To‘liq dendroreja talab etiladi.');
    if(!Number.isSafeInteger(totalCost)) warnings.push('Yirik summa yaxlitlangan. Smetani aniqlashtiring.');
    const summary=p.cad?.[index]?.length?
      'CAD · '+items.filter(item=>item.kind==='building').length+' ta bino, qavatlar maydoni '+
        floorArea.toLocaleString('uz-UZ',{maximumFractionDigits:2})+' m².':description;
    return {index,name,description:summary,boundary,area:siteArea,greenArea,greenPercent,builtArea,waterArea,pathArea,
      floorArea,treeCount:trees.length,items:items.concat(trees),warnings,totalCost,costFactor,costLines,
      areaMethod:'Kontur yuzi poligon bo‘yicha hisoblandi. Ustma-ust qoplamalar bir marta, qolgan ochiq maydon yashil hudud sifatida olindi.',
      costBasis:'Hajm × shartli koeffitsiyent × bazaviy narx. Daraxt uchun koeffitsiyent m²/dona. Bozor narxlarini aniqlashtirish kerak.'};
  }
  function generate(project){
    checkEdits(project.cad);
    const boundary=siteOf(project), frame=envelope(boundary);
    return [0,1,2].map(index=>design(project,boundary,frame,index));
  }
  function preview(project,index){
    if(![0,1,2].includes(index)) throw new RangeError('Variantni tanlang.');
    checkEdits(project.cad);
    const boundary=siteOf(project);
    return design(project,boundary,envelope(boundary),index);
  }
  globalThis.JeyaEngine=Object.freeze({generate,preview,parameters,area,inside,anchor,roomArea});
})();
