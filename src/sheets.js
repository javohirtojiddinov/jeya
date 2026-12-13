// A3 AR sheet. SVG user units are physical millimetres at 100% print scale.
// Geometry is in metres, with the local drawing aligned to the building axes.
(() => {
  'use strict';
  const ink = '#193830', green = '#12694f', muted = '#506e65', pale = '#c9d8d1';
  const paper = '#ffffff', light = '#f1f6f3', accent = '#b54b22';
  const wall = 0.2, slab = 0.18;
  let serial = 0;
  const ensure = ok => {
    if (!ok) throw new Error('Chizma uchun bino konturi, qavatlar soni va balandligini tekshiring.');
  };
  const clean = value => String(value ?? '').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g,' ').trim();
  const escape = value => clean(value).replace(/[&<>"']/g,c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;'
  })[c]);
  const n = v => { ensure(Number.isFinite(v)); return +v.toFixed(6); };
  const fmt = (v,digits = 2) => n(v).toLocaleString('en-US', {maximumFractionDigits:digits}).replaceAll(',', ' ').replace('.', ',');
  const mm = v => fmt(Math.round(v*1000),0);
  const level = v => (v === 0 ? '±' : v>0?'+':'') + v.toFixed(3).replace('.',',');
  const line = (x1,y1,x2,y2,color = pale,w = .22,dash = '') =>
    '<path d="M'+n(x1)+' '+n(y1)+'L'+n(x2)+' '+n(y2)+'" stroke="'+color+'" stroke-width="'+n(w)+'" fill="none"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const box = (x,y,w,h,fill = paper,stroke = 'none',sw = .24,attrs = '') =>
    '<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+n(sw)+'"'+attrs+'/>';
  const circle = (x,y,r,fill,stroke,sw = .24) =>
    '<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+n(sw)+'"/>';

  // Never rely on a global clip to keep variable project titles inside a stamp.
  function text(x,y,value,size = 3,bold = 400,color = ink,align = 'start',maxWidth = 0) {
    let s=clean(value),fit='';
    if (maxWidth) {
      const chars=Array.from(s), limit=Math.floor(maxWidth/(size*.56));
      if (chars.length > limit) s=chars.slice(0,limit-1).join('')+'…';
      if (s.length*size*.76 > maxWidth) fit=' textLength="'+maxWidth+'" lengthAdjust="spacingAndGlyphs"';
    }
    return '<text x="'+n(x)+'" y="'+n(y)+'" font-size="'+size+'" font-weight="'+bold+'" text-anchor="'+align+'" fill="'+color+'"'+fit+'>'+escape(s)+'</text>';
  }
  const middle = (x,y,t,size = 3,bold = 600,color = ink) => text(x,y,t,size,bold,color,'middle');
  const end = (x,y,t,size = 3,bold = 600,color = ink,max = 0) => text(x,y,t,size,bold,color,'end',max);
  const at = (x,y,angle,body) => '<g transform="translate('+n(x)+' '+n(y)+') rotate('+n(angle)+')">'+body+'</g>';
  const poly = (points,fill,stroke,sw) => '<polygon points="'+points.map(([x,y])=>n(x)+','+n(y)).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'"/>';
  const group = (id,body,extra='') => '<g id="'+id+'"'+extra+'>'+body+'</g>';
  const face = (x,y,t) => circle(x,y,3.2,paper,ink,.3)+middle(x,y+1.05,t,3);

  // Choose the largest conventional scale that leaves room for all annotations.
  function scale(width,depth,maxWidth,maxDepth) {
    const need = Math.max(width*1000/maxWidth,depth*1000/maxDepth);
    for(let base=1;base<=1e8;base*=10) {
      for(const factor of [1,1.25,1.5,2,2.5,3,4,5,6,7.5]) {
        const ratio=base*factor;
        if (ratio >= need-1e-10 && Number.isInteger(ratio)) return ratio;
      }
    }
    throw new Error('Bino o‘lchamlari chizma uchun mos emas.');
  }
  const ratioLabel = ratio => '1:'+fmt(ratio,0);
  function caption(x,y,right,index,title,ratio) {
    return text(x+6,y+8,index,3.1,700,green)+text(x+15,y+8,title,3.6,700)+
      (ratio ? end(right-6,y+8,ratioLabel(ratio),3.1,600,muted):'')+
      line(x+6,y+12,right-6,y+12);
  }
  function north(x,y,angle) {
    return circle(x,y,5.6,'none',pale)+at(x,y,-angle,
      poly([[0,-6.8],[-2.8,4.8],[0,3.2],[2.8,4.8]],paper,ink,.32)+
      poly([[0,-6.8],[-2.8,4.8],[0,3.2]],ink,ink,.2))+
      middle(x,y-8,'N',2.9,700);
  }
  function scaleBar(x,y,ratio) {
    let step = 1;
    const max = ratio*0.047;
    const power = 10**Math.floor(Math.log10(max));
    for (const factor of [1,2,2.5,5]) if (power*factor<=max) step=power*factor;
    const len=step*1000/ratio;
    let s='';
    for(let i=0;i<4;i++) s+=box(x+i*len/4,y,len/4,1.45,i%2?paper:ink,ink,.17);
    return s+text(x,y+6,'0',2.7,500,muted)+end(x+len,y+6,fmt(step,4)+' m',2.7,600,muted);
  }
  // Dimensions are drawn in paper space, so ticks and labels retain their size.
  function dimension(x,y,len,v,vertical=false) {
    const label=mm(v);
    const outside = len < label.length*1.85+3;
    const tick=Math.min(1.05,len*.28);
    let s=line(-1.6,0,len+1.6,0,muted,.22);
    for (const u of [0,len]) {
      s+=line(u,vertical?6.8:-6.8,u,vertical?-1.6:1.6,muted,.18)+line(u-tick,tick,u+tick,-tick,ink,.46);
    }
    if(outside) s+=line(len,0,len+label.length*2+3,0,muted,.2);
    s+=text(outside?len+2:len/2,-1.1,label,2.95,600,ink,outside?'start':'middle');
    // Vertical dimensions ascend from the lower-left corner of the envelope.
    return at(x,y,vertical?-90:0,s);
  }

  // The longitudinal cut passes through the selected flight when possible.
  // Local X is horizontal on plan; the section looks east with south at right.
  function architecture(item,floor) {
    const solids=JeyaArch.build(item),outline=JeyaArch.outline(item);
    ensure(item.kind==='building' && Number.isInteger(floor) && floor>=1 && floor<=item.floors);
    ensure(item.points?.length===outline.length && outline.every((p,i)=>{
      const [x,y]=JeyaArch.world(item,p),[a,b]=item.points[i];
      return Math.hypot(x-a,y-b)<1e-5;
    }));
    const {levels,roof,foundation}=item.arch;
    const height=item.floors*item.levelHeight+roof.rise;
    ensure(Math.abs(height-item.height)<1e-5);
    const levelData=levels[floor]??{rooms:[],stairs:[],openings:[]};
    const flight=levelData.stairs[0]??levels[floor-1]?.stairs[0]??
      Object.values(levels).flatMap(l=>l.stairs)[0];
    let cut=flight?flight.x+flight.width/2:item.width/2;
    if(outline.some(p=>p[0]===cut)) cut+=Math.min(.000001,(item.width-cut)*.1);
    let perimeter=0,area=0;
    for(const [i,[x,y]] of outline.entries()){
      const [a,b]=outline[(i+1)%outline.length];
      area+=(x*b-y*a)/2;perimeter+=Math.hypot(x-a,y-b);
    }
    const foot=foundation.type==='none'?0:foundation.depth;
    // Orthographic facade, oriented to show the greatest projected opening width.
    const w=item.width,d=item.depth;
    const apertures=Object.keys(levels).flatMap(key=>JeyaArch.openings(item,+key)
      .filter(o=>!o.roomId).map(o=>({...o,floor:+key})));
    const views=[
      {span:w,side:'Y+',project:([x,y])=>[x,y]},
      {span:d,side:'X−',project:([x,y])=>[y,-x]},
      {span:w,side:'Y−',project:([x,y])=>[w-x,-y]},
      {span:d,side:'X+',project:([x,y])=>[d-y,x]}
    ];
    for(const view of views){
      view.edges=outline.map((p,i)=>{
        const [a,u]=view.project(p),[b,v]=view.project(outline[(i+1)%outline.length]);
        return {a,b,u,v,i,cos:(b-a)/Math.hypot(a-b,u-v)};
      });
      view.score=apertures.reduce((s,o)=>s+Math.max(0,-view.edges[o.edge].cos)*o.width,0);
    }
    const facade=views.sort((a,b)=>b.score-a.score)[0];
    return {...item,outline,solids,area,perimeter,cut,step:item.levelHeight,foot,facade,floor,levelData,apertures};
  }
  function parameters(item,floor) {
    if(item?.arch)return architecture(item,floor);
    ensure(item?.kind === 'building' && Array.isArray(item.points) && item.points.length===4);
    const pts = item.points;
    ensure(pts.every(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])));
    const [[ax,ay],[bx,by],[cx,cy],[dx,dy]]=pts;
    const w=Math.hypot(bx-ax,by-ay),d=Math.hypot(dx-ax,dy-ay);
    if(w<=2*wall || d<=2*wall)
      throw new Error('200 mm devorlarni ko‘rsatish uchun bino eni va bo‘yi 0,4 metrdan katta bo‘lishi kerak.');
    ensure(Math.max(w,d)<=1e5 &&
      Math.abs((bx-ax)*(dx-ax)+(by-ay)*(dy-ay)) <= w*d*1e-6 &&
      Math.hypot(ax+cx-bx-dx,ay+cy-by-dy)<1e-5);
    const source=globalThis.JeyaEngine?.parameters?.(item) ?? item;
    const p={x:source.x??(ax+cx)/2,y:source.y??(ay+cy)/2,width:source.width??w,depth:source.depth??d,
      angle:source.angle??Math.atan2(by-ay,bx-ax)*180/Math.PI};
    const {floors,height} = item;
    const angle=p.angle*Math.PI/180;
    ensure([p.x,p.y,p.width,p.depth,p.angle,height].every(Number.isFinite) &&
      Math.hypot(p.x-(ax+cx)/2,p.y-(ay+cy)/2)<1e-5 &&
      Math.hypot(Math.cos(angle)-(bx-ax)/w,Math.sin(angle)-(by-ay)/w)<1e-6 &&
      Number.isInteger(floors) && floors>0 && floors<=100 && height>floors*slab && height<1e5 &&
      Math.abs(p.width-w)<1e-5 && Math.abs(p.depth-d)<1e-5 &&
      (item.levelHeight == null || (Number.isFinite(item.levelHeight) && Math.abs(item.levelHeight*floors-height)<1e-5)));
    return {...p,floors,height,step:height/floors};
  }

  function detailedPlan(id,b,ratio,knownNorth) {
    const k=1000/ratio,w=b.width*k,d=b.depth*k,L=92-w/2,R=L+w,T=138-d/2,B=T+d;
    const pt=([x,y])=>[L+k*x,T+k*y], scalePoints=ring=>ring.map(pt);
    const {rooms,openings,stairs}=b.levelData;
    const flights=[...(b.arch.levels[b.floor-1]?.stairs||[]),...stairs];
    const rect=({x,y,width:a,depth:h})=>[[x,y],[x+a,y],[x+a,y+h],[x,y+h]];
    const colors=['#d8ece1','#f5e9d3','#dfebf6','#f2ded5','#e4e7d5'];
    const roomText=(room,i,legend)=>{
      const amt=fmt(JeyaEngine.roomArea(b,b.floor,room))+' m²';
      if(legend){
        const left=15+(i%2)*79,top=222+Math.floor(i/2)*6;
        return box(left,top-3,4,3.5,colors[i%colors.length],muted,.14)+
          text(left+6,top,(i+1)+' · '+room.name,2.8,600,ink,'start',46)+end(left+74,top,amt,2.8,600,green,22);
      }
      // Keep annotation clear of a flight or an incoming stair opening.
      let free=[[room.x+.1,room.y+.1,room.x+room.width-.1,room.y+room.depth-.1]];
      for(const f of flights)free=free.flatMap(([a,c,e,h])=>{
        const u=f.x+f.width,v=f.y+f.depth;
        if(f.x>=e||u<=a||f.y>=h||v<=c)return [[a,c,e,h]];
        return [[a,c,f.x,h],[u,c,e,h],[a,c,e,f.y],[a,v,e,h]].filter(([x,y,r,s])=>r>x&&s>y);
      });
      if(!free.length)return '';
      const score=([a,c,e,h])=>Math.min((e-a)/Math.max(6,amt.length*.64),(h-c)/4);
      const space=free.sort((a,c)=>score(c)-score(a))[0],[a,c,e,h]=space;
      const [x,y]=pt([(a+e)/2,(c+h)/2]),size=Math.min(3.1,score(space)*k);
      if(size<1.8)return Math.min(e-a,h-c)*k>=6?middle(x,y+.9,i+1,2.8,700):'';
      return text(x,y-.7,(i+1)+' · '+room.name,size,700,ink,'middle',(e-a)*k-.7)+
        middle(x,y+size+.4,amt,size*.88,500,green);
    };
    let edges='',symbols='',legend='';
    // Project full-height wall segments only. This also leaves openings in a
    // neighbouring partition when a shared doorway cuts through both walls.
    for(const part of b.solids){
      if(part.floor===b.floor&&(part.kind==='wall'||part.kind==='partition')&&Math.abs(part.height-(b.step-slab))<1e-8)
        edges+=poly(scalePoints(part.points),part.kind==='wall'?ink:'#526e65','none',0);
    }
    for(const o of openings){
      const ring=o.roomId?rect(rooms.find(r=>r.id===o.roomId)):b.outline;
      const a=ring[o.edge],c=ring[(o.edge+1)%ring.length];
      const rad=Math.atan2(c[1]-a[1],c[0]-a[0]),x=L+(a[0]+o.offset*Math.cos(rad))*k,
        y=T+(a[1]+o.offset*Math.sin(rad))*k,span=o.width*k,t=(o.roomId ? .1 : wall)*k;
      const door=o.kind==='door',stroke=door?accent:'#17728b';
      const voidBox=box(0,-.03,span,t+.06,paper)+line(0,0,0,t,stroke,.19)+line(span,0,span,t,stroke,.19);
      const leaf=door?
        line(0,t,0,t+span,stroke,.32)+'<path d="M0 '+n(t+span)+'A'+n(span)+' '+n(span)+' 0 0 0 '+n(span)+' '+n(t)+'" stroke="'+stroke+'" stroke-width=".17" fill="none"/>':
        line(0,t*.32,span,t*.32,stroke,.29)+line(0,t*.68,span,t*.68,stroke,.29);
      symbols+=at(x,y,rad*180/Math.PI,'<g data-role="'+o.kind+'">'+voidBox+leaf+'</g>');
    }
    for(const f of flights){
      const [x,y]=pt([f.x,f.y]),a=f.width*k,h=f.depth*k,c=x+a/2,up=stairs.includes(f);
      let run=box(x,y,a,h,up?'#f9f8ec':paper,muted,.26,up?'':' stroke-dasharray="1 .5"');
      if(up)for(let i=1;i<f.steps;i++)run+=line(x,y+i*h/f.steps,x+a,y+i*h/f.steps,muted,.16);
      const s=Math.min(1.2,a/4,h/8);
      run+=line(c,y+h*.85,c,y+h*.15,accent,.33)+
        poly([[c,y+h*.12],[c-s,y+h*.12+s*2],[c+s,y+h*.12+s*2]],accent,accent,.14);
      symbols+='<g data-role="'+(up?'stair':'stair-void')+'">'+run+'</g>';
    }
    const sectionX=L+k*b.cut;
    let mark=line(sectionX,T-4,sectionX,B+4,accent,.25,'5 1 1 1');
    for(const y of [T-3,B+3])mark+=line(sectionX,y,sectionX+4,y,accent,.42)+
      poly([[sectionX+5,y],[sectionX+3,y-1],[sectionX+3,y+1]],accent,accent,.16)+middle(sectionX-2,y+1,'I',3,700,accent);
    for(const [i,room] of rooms.entries()){
      if(i<5||i===5&&rooms.length===6)legend+=roomText(room,i,true);
      if(i===5&&rooms.length>6)legend+=text(94,234,'Qolgan '+(rooms.length-5)+' xona hisobotda',2.75,500,muted);
    }
    return group(id+'plan',caption(9,36,175,'01',b.floor+'-qavat rejasi',ratio)+
      text(15,56,'Tashqi o‘lchamlar, mm',2.85,500,muted)+north(160,61,b.angle)+
      poly(scalePoints(b.outline),light,ink,.2)+
      group(id+'rooms',rooms.map((room,i)=>poly(scalePoints(rect(room)),colors[i%colors.length],muted,.13)).join(''))+
      group(id+'walls',edges)+group(id+'symbols',symbols)+group(id+'section-line',mark)+
      group(id+'names',rooms.map((r,i)=>roomText(r,i,false)).join(''))+
      group(id+'plan-dimensions',dimension(L,B+8,w,b.width)+dimension(L-8,B,d,b.depth,true))+
      line(15,216,169,216)+group(id+'room-list',legend)+
      scaleBar(15,243,ratio)+end(169,244,knownNorth?'Shimol · WGS 84':'Shartli shimol',2.85,500,muted)+
      end(169,249,'Burilish '+fmt(b.angle,2)+'°',2.85,600,ink),
      ' data-scale="'+ratio+'" data-floor="'+b.floor+'"');
  }

  function floorPlan(id,b,ratio,knownNorth) {
    if(b.arch)return detailedPlan(id,b,ratio,knownNorth);
    const k=1000/ratio,w=b.width*k,d=b.depth*k,t=wall*k;
    const L=92-w/2,R=L+w,T=143-d/2,B=T+d;
    const axis=(x,y,xx,yy)=>line(x,y,xx,yy,muted,.18,'5 1.2 1 1.2');
    let grid='',cut='';
    for (const [x,label] of [[L,'1'],[R,'2']]) {
      grid+=axis(x,T-5,x,B+15);
      if (w>7) grid+=face(x,B+17,label);
    }
    for (const [y,label] of [[T,'B'],[B,'A']]) {
      grid+=axis(L-15,y,R+5,y);
      if (d>7) grid+=face(L-17,y,label);
    }
    const material=box(L,T,w,d,ink,'none',0,' data-role="footprint"')+
      box(L+t,T+t,w-2*t,d-2*t,light,'none',0,' data-role="wall-inset"');
    // Section markers look toward grid line B, along the short local axis.
    cut+=line(L-5.5,143,R+5.5,143,accent,.27,'7 1.5 1 1.5');
    for(const [x,sign] of [[L-3,-1],[R+3,1]]) {
      cut+=line(x-2,143,x+2,143,accent,.68)+line(x,143,x,139,accent,.38)+
        poly([[x,137.5],[x-1,140],[x+1,140]],accent,accent,.16)+middle(x+sign*2.6,140.5,'I',3,700,accent);
    }
    const areaLabel = fmt(b.width*b.depth)+' m²';
    const area = w-2*t>Math.max(24,areaLabel.length*2.8) && d-2*t>33 ? middle(92,135,areaLabel,4.6,600,green)
      +middle(92,140,'Tashqi kontur',2.85,400,muted):'';
    return group(id+'plan',
      caption(9,36,175,'01','Qavat rejasi',ratio)+
      text(15,56,'Tashqi o‘lchamlar, mm',2.85,500,muted)+north(160,61,b.angle)+
      group(id+'axes',grid)+group(id+'walls',material)+area+
      group(id+'section-line',cut)+
      group(id+'plan-dimensions',dimension(L,B+8,w,b.width)+dimension(L-8,B,d,b.depth,true))+
      scaleBar(15,243,ratio)+end(169,244,knownNorth?'Shimol · WGS 84':'Shartli shimol',2.85,500,muted)+
      end(169,249,'Burilish '+fmt(b.angle,2)+'°',2.85,600,ink),
      ' data-scale="'+ratio+'"');
  }

  // Intersect the actual extruded profiles with the marked plane. A half-open
  // convention avoids double-counting a vertex or a shared partition edge.
  function sliced(b,L,B,k){
    const colors={slab:green,wall:ink,partition:'#506e65',foundation:'#8a7861',
      roof:accent,stair:'#ae7041',window:'#96ccda',door:'#dfac82'};
    let shapes='',x1=Infinity,x2=-Infinity,y1=Infinity;
    for(const part of b.solids){
      const hits=[],pts=part.points;
      for(const [i,[x,y]] of pts.entries()){
        const j=(i+1)%pts.length,[u,v]=pts[j];
        if((x>b.cut)===(u>b.cut))continue;
        const t=(b.cut-x)/(u-x);
        const top=part.top?part.top[i]+(part.top[j]-part.top[i])*t:part.z+part.height;
        hits.push([L+(y+(v-y)*t)*k,B-top*k]);
      }
      hits.sort((a,c)=>a[0]-c[0]);
      const base=B-part.z*k;
      for(let i=1;i<hits.length;i+=2){
        const left=hits[i-1],right=hits[i];
        if(right[0]-left[0]<1e-8)continue;
        x1=Math.min(x1,left[0]); x2=Math.max(x2,right[0]); y1=Math.min(y1,left[1],right[1]);
        shapes+='<g data-role="'+part.kind+'">'+poly([[left[0],base],left,right,[right[0],base]],
          colors[part.kind]||muted,ink,.09)+'</g>';
      }
    }
    return {shapes,x1,x2,y1};
  }
  function elevation(id,b,L,B,k){
    const {edges,span,project}=b.facade;
    const z=b.step*b.floors,T=B-z*k,w=span*k;
    const xs=[...new Set(edges.map(e=>e.a))].sort((a,c)=>a-c);
    const atX=(e,x)=>e.u+(x-e.a)*(e.v-e.u)/(e.b-e.a);
    let faces=box(L,T,w,z*k,'url(#'+id+'wash)',ink,.28);
    for(let i=1;i<b.floors;i++) faces+=line(L,B-i*b.step*k,L+w,B-i*b.step*k,muted,.17,'2 .9');
    // At each projected interval retain only the nearest exterior edge.
    let previous;
    for(let i=1;i<xs.length;i++){
      const from=xs[i-1],to=xs[i],mid=(from+to)/2;
      const edge=edges.filter(e=>e.a>mid&&e.b<mid).sort((a,c)=>atX(c,mid)-atX(a,mid))[0];
      if(!edge)continue;
      if(previous && previous!==edge) faces+=line(L+from*k,T,L+from*k,B,muted,.24);
      previous=edge;
      if(edge.cos>-.99) faces+=box(L+from*k,T,(to-from)*k,z*k,'#a8c2b2');
      for(const o of b.apertures){
          if(o.edge!==edge.i)continue;
          const left=Math.max(from,edge.a+(o.offset+o.width)*edge.cos);
          const right=Math.min(to,edge.a+o.offset*edge.cos);
          if(right<=left)continue;
          const x=L+left*k,y=B-((o.floor-1)*b.step+slab+o.sill+o.height)*k;
          const width=(right-left)*k,h=o.height*k,door=o.kind==='door';
          faces+=box(x,y,width,h,door?'#bb7a4e':'#9ac8d3',ink,.22,' data-role="facade-'+o.kind+'"');
          if(!door&&width>3)faces+=line(x+width/2,y,x+width/2,y+h,ink,.16);
      }
    }
    // Each roof solid projects to the union of its side profiles. The top
    // elevations may vary per vertex on a pitched roof.
    for(const roof of b.solids.filter(p=>p.kind==='roof')){
      const top=roof.points.map((pt,i)=>[L+project(pt)[0]*k,B-(roof.top?.[i]??roof.z+roof.height)*k]);
      for(const [i,a] of top.entries()){
        const c=top[(i+1)%top.length];
        if(Math.abs(a[0]-c[0])>1e-7)faces+=poly([[a[0],T],a,c,[c[0],T]],accent,accent,.08);
      }
    }
    return faces;
  }
  function detailedVertical(id,b,ratio,section){
    const k=1000/ratio,span=section?b.depth:b.facade.span,w=span*k,h=b.height*k;
    const y=section?146.5:36,L=243-w/2,R=L+w,T=y+55-(h+b.foot*k)/2,B=T+h;
    const key=id+(section?'section':'facade');
    const {shapes:faces,x1,x2,y1}=section?sliced(b,L,B,k):{shapes:elevation(id,b,L,B,k),x1:L,x2:R,y1:T};
    const levels=[(B-y1)/k];
    for(let i=b.floors;i>0;i--)if((levels.at(-1)-b.step*i)*k>=6&&b.step*i*k>=6)levels.push(b.step*i);
    levels.push(0);
    if(section&&b.foot)levels.push(-b.foot);
    let prev=-Infinity,marks='';
    for(const v of levels){
      const z=B-v*k,tagY=Math.max(prev+6,z);
      marks+=line(R+.7,z,R+3,z,muted,.18)+line(R+3,z,R+5,tagY,muted,.18)+
        poly([[R+5,tagY],[R+3.75,tagY-1.25],[R+6.25,tagY-1.25]],green,green,.1)+
        line(R+5,tagY,R+22,tagY,green,.2)+text(R+7,tagY-1,level(v),2.75,600,green);
      prev=tagY;
    }
    return group(key,caption(175,y,323,section?'03':'02',section?'I–I kesim':'Fasad',ratio)+
      group(key+'-envelope',faces)+line(L-4,B,R+1,B,ink,.34)+
      group(key+'-dimensions',dimension(x1-8,B,B-y1,(B-y1)/k,true)+dimension(x1,B+b.foot*k+8,x2-x1,(x2-x1)/k))+
      group(key+'-levels',marks)+
      text(181,y+106,section?'Sathlar metrda · nol sathi shartli':'Mahalliy o‘q · '+b.facade.side+' tomondan',2.75,500,muted)+
      end(317,y+106,section?fmt(b.step,3)+' m × '+b.floors:'Tom bilan',2.8,600,green),
      ' data-scale="'+ratio+'"');
  }
  function verticalView(id,b,ratio,section) {
    if(b.arch)return detailedVertical(id,b,ratio,section);
    const k=1000/ratio,w=b.width*k,h=b.height*k,step=b.step*k,t=wall*k,plate=slab*k;
    const y=section?146.5:36, L=243-w/2,R=L+w,T=y+56-h/2,B=T+h;
    const key=id+(section?'section':'facade');
    let faces='',marks='';
    // Keep every floor in the geometry. Only thin out overlapping level labels.
    const stride=Math.max(1,Math.ceil(6/step));
    for(let i=0;i<b.floors;i++) {
      const z=B-i*step;
      if (section) {
        faces+=group(key+'-floor-'+(i+1),
          box(L,z-step,t,step-plate,ink)+box(R-t,z-step,t,step-plate,ink)+
          box(L,z-plate,w,plate,green,'none',0,' data-role="slab"'));
      } else if (i>0) {
        faces+=line(L,z,R,z,muted,Math.min(.22,step*.33),'2 .9');
      }
    }
    if(!section) faces=box(L,T,w,h,'url(#'+id+'wash)',ink,.38)+faces;
    else faces+=line(L,T,R,T,muted,.18,'2 1');
    for(let i=0;i<=b.floors;i++) {
      if(i && i<b.floors && (i%stride || b.floors-i<stride)) continue;
      const z=B-i*step;
      const tagY=i===b.floors?Math.min(z,B-6):z;
      marks+=line(R+.7,z,R+3,z,muted,.18)+line(R+3,z,R+5,tagY,muted,.18)+
        poly([[R+5,tagY],[R+3.75,tagY-1.25],[R+6.25,tagY-1.25]],green,green,.1)+
        line(R+5,tagY,R+22,tagY,green,.2)+text(R+7,tagY-1,level(b.step*i),2.75,600,green);
    }
    return group(key,caption(175,y,323,section?'03':'02',section?'I–I kesim':'Fasad',ratio)+
      group(key+'-envelope',faces)+line(L-4,B,R+1,B,ink,.46)+
      group(key+'-dimensions',dimension(L-8,B,h,b.height,true)+dimension(L,B+8,w,b.width))+
      group(key+'-levels',marks)+
      text(181,y+106,section?'Shartli kesim · sathlar metrda':'Tashqi hajm · qavat sathlari',2.75,500,muted)+
      end(317,y+106,section?fmt(b.step,3)+' m × '+b.floors:'1–2',2.8,600,green),
      ' data-scale="'+ratio+'"');
  }

  function locationMap(id,project,plan,item,b) {
    const ring=plan.boundary ?? project.boundary ?? project.site?.boundary ??
      (project.width>0 && project.depth>0 ? [[0,0],[project.width,0],[project.width,project.depth],[0,project.depth]] : null);
    if(!ring) return caption(323,36,411,'04','Bosh reja')+middle(367,76,'Yer chegarasi berilmagan',3,500,muted);
    ensure(Array.isArray(ring) && ring.length>=3 && ring.length<=1501);
    const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),x=Math.min(...xs),y=Math.min(...ys);
    const w=Math.max(...xs)-x,d=Math.max(...ys)-y;
    ensure(Number.isFinite(w) && Number.isFinite(d) && w>0 && d>0);
    const ratio=scale(w,d,70,44),k=1000/ratio;
    const local=([a,c])=>[367+(a-x-w/2)*k,75+(c-y-d/2)*k];
    const outline=ring.map(local);
    let shapes=poly(outline,'#e1ecde',muted,.24);
    const colors={road:'#b7c3c4',path:paper,water:'#94ccd8',bed:'#bed6ba',sport:'#eadbc4',plaza:'#ede2cb',building:'#8da29a'};
    for(const feature of plan.items || []) {
      if(!Object.hasOwn(colors,feature.kind) || feature===item || feature.id===item.id) continue;
      shapes+=poly(feature.points.map(local),colors[feature.kind],'none',0);
    }
    shapes+=poly(outline,'none',muted,.22)+poly(item.points.map(local),accent,accent,.22);
    if(Math.min(b.width,b.depth)*k < 4) {
      const [cx,cy]=local([b.x,b.y]);
      shapes+=circle(cx,cy,3.4,'none',accent,.38);
    }
    return group(id+'site',caption(323,36,411,'04','Bosh reja',ratio)+
      box(329,51,76,48,'#f6f8f5')+'<g clip-path="url(#'+id+'site-clip)">'+shapes+'</g>'+
      box(329,103,3,3,accent)+text(334,105.7,'Tanlangan bino',2.75,500,ink)+
      end(405,105.7,'X '+fmt(b.x)+'  /  Y '+fmt(b.y)+' m',2.65,500,muted,45),
      ' data-scale="'+ratio+'"');
  }

  function schedule(id,b) {
    if(b.arch){
      const {rooms,stairs,openings}=b.levelData,doors=openings.filter(o=>o.kind==='door').length;
      const roof={flat:'Tekis',shed:'Bir nishabli',gable:'Ikki nishabli'}[b.arch.roof.type];
      const foundation={none:'Berilmagan',slab:'Plita',strip:'Tasma'}[b.arch.foundation.type];
      const rows=[
        ['Kontur maydoni',fmt(b.area)+' m²'],['Tashqi perimetr',fmt(b.perimeter)+' m'],
        ['Qavatlar soni',b.floors],['Jami qavat maydoni',fmt(b.area*b.floors)+' m²'],
        ['Tom bilan balandlik',fmt(b.height,3)+' m'],['Tom',roof+' · '+fmt(b.arch.roof.rise,3)+' m'],
        ['Poydevor',foundation+(b.foot?' · '+fmt(b.foot,3)+' m':'')],
        [b.floor+'-qavat xonalari',rooms.length+' ta'],
        ['Xonalar sof maydoni',fmt(rooms.reduce((s,r)=>s+JeyaEngine.roomArea(b,b.floor,r),0))+' m²'],
        ['Eshik / deraza',doors+' / '+(openings.length-doors)],
        ['Yuqoriga zina',stairs.length?stairs[0].steps+' pog‘ona':'—']
      ];
      return group(id+'schedule',caption(323,111,411,'05','Asosiy ko‘rsatkichlar')+
        rows.map(([label,v],i)=>{
          const y=130+i*8;
          return (i>=7?box(329,y-5.4,76,8,light):'')+
            text(331,y,label,2.9,400,muted)+end(403,y,v,3,600,ink,37)+
            (i<rows.length-1?line(329,y+2.6,405,y+2.6,pale,.17):'');
        }).join('')+
        line(323,220,411,220)+text(329,228,'Shartli belgilar',3.4,700)+
        box(329,233,4,2.7,accent)+text(335,235.4,'Eshik',2.95,500)+
        box(369,233,4,2.7,'#17728b')+text(375,235.4,'Deraza',2.95,500)+
        text(329,243,'Eshikning ochilish yo‘nalishi shartli.',2.75,400,muted)+
        text(329,248,'Sof maydondan devor va zina teshigi ayrildi.',2.75,400,muted)+
        text(329,253,'Zina bo‘shlig‘i umumiy yuzadan ayrilmagan.',2.75,400,muted));
    }
    const area=b.width*b.depth;
    const rows=[
      ['Eni',fmt(b.width,3)+' m'],['Bo‘yi',fmt(b.depth,3)+' m'],
      ['Balandligi',fmt(b.height,3)+' m'],['Qavatlar soni',b.floors],
      ['Qavat balandligi',fmt(b.step,3)+' m'],['Tashqi perimetr',fmt(2*(b.width+b.depth),3)+' m'],
      ['Qurilish maydoni',fmt(area)+' m²'],['Jami qavat maydoni',fmt(area*b.floors)+' m²'],
      ['Tashqi hajm',fmt(area*b.height)+' m³']
    ];
    return group(id+'schedule',caption(323,111,411,'05','Asosiy ko‘rsatkichlar')+
      rows.map(([label,v],i)=>{
        const y=130+i*9.25;
        return (i>=6?box(329,y-5.8,76,9.25,light):'')+
          text(331,y,label,2.95,400,muted)+end(403,y,v,3.05,600,ink,38)+
          (i<8?line(329,y+3.5,405,y+3.5,pale,.17):'');
      }).join('')+text(329,215,'Maydonlar tashqi konturdan hisoblangan.',2.75,400,muted)+
      line(323,220,411,220)+text(329,228,'Shartli elementlar',3.4,700)+
      box(329,233,4,2.7,ink)+text(335,235.4,'Devor 200 mm',2.95,500)+
      box(369,233,4,2.7,green)+text(375,235.4,'Plita 180 mm',2.95,500)+
      text(329,243,'Har qavat tagida plita ko‘rsatilgan.',2.8,400,muted)+
      text(329,248,'Ichki reja, eshik va deraza yechimlari',2.8,400,muted)+
      text(329,253,'ishlab chiqilmagan. Nol sathi shartli.',2.8,400,muted));
  }

  function svg(project,plan,item,floor=1) {
    const b=parameters(item,floor),id='jeya-ar-'+(++serial)+'-';
    const planScale=scale(b.width,b.depth,114,130), sideScale=b.arch?
      scale(Math.max(b.facade.span,b.depth),b.height+b.foot,94,66):scale(b.width,b.height,94,66);
    ensure(Number.isInteger(plan.index) && plan.index>=0 && plan.index<99);
    const variant='Variant '+String(plan.index+1).padStart(2,'0');
    const title=clean(project.name)||'Nomsiz loyiha', name=clean(item.name)||'Bino';
    const notice='Dastlabki konsepsiya. Qurilish uchun yaroqsiz.';
    const code='AR-'+String(plan.index+1).padStart(2,'0')+(b.arch?'.'+String(floor).padStart(2,'0'):'');
    const knownNorth=(project.site?.crs ?? project.crs)==='WGS84';
    const stamp=group(id+'stamp',
      box(9,9,402,279,paper,ink,.38)+line(9,36,411,36,ink,.36)+
      line(175,36,175,288)+line(175,146.5,323,146.5)+line(323,9,323,288)+line(323,111,411,111)+
      line(9,257,411,257,ink,.36)+
      box(15,15,15,15,'#c0ef79')+
      '<path d="M17 20l5.5-3 5.5 3-5.5 3zM17 21.6l2 1.1v1.6l3.5 2 3.5-2v-1.6l2-1.1v4l-5.5 3-5.5-3z" fill="'+ink+'"/>'+
      text(33,22,'JEYA',5.4,700,ink)+text(33,28,'PROJECT',3,600,green)+line(56,14,56,31)+
      text(63,21.5,title,6,700,ink,'start',250)+text(63,29,project.location || 'Joylashuv berilmagan',3.4,500,muted,'start',250)+
      box(323,9,88,27,ink)+text(329,19,'ARXITEKTURA',3.2,700,'#c0ef79')+end(405,19,'A3',3.2,600,paper)+
      text(329,29,'Reja, fasad va kesim',4.9,600,paper)+
      box(15,264,1.2,17,accent)+text(20,268,notice,3.85,700,accent)+
      text(20,275,'Devor va plita qalinliklari faqat tasvir uchun qabul qilingan.',2.95,400,muted)+
      text(20,280,'Konstruktiv hisob va me’yoriy tekshiruv talab etiladi.',2.95,400,muted)+
      text(181,264,variant+'   /   '+(plan.name || 'Konsepsiya'),2.85,600,green,'start',135)+
      text(181,273,name,4.85,700,ink,'start',135)+
      text(181,281,'Model  '+(project.modelId || '—')+'     /     Bino  '+(item.id ?? '—'),2.95,400,muted,'start',135)+
      line(370,257,370,288)+text(329,265,'REJA',2.7,600,muted)+end(364,265,ratioLabel(planScale),2.95)+
      text(329,273,'FASAD',2.7,600,muted)+end(364,273,ratioLabel(sideScale),2.95)+
      text(329,281,'KESIM',2.7,600,muted)+end(364,281,ratioLabel(sideScale),2.95)+
      text(376,265,'VARAQ',2.7,600,muted)+text(376,279,code,b.arch?5.3:7.75,700,ink));
    return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" font-family="Arial, sans-serif" role="img" aria-labelledby="'+id+'title '+id+'desc">'+
      '<title id="'+id+'title">'+escape(title)+' · '+escape(name)+' · '+code+'</title>'+
      '<desc id="'+id+'desc">'+escape(notice)+' O‘lchamlar millimetrda, sathlar metrda. A3 qog‘ozda 100% masshtabda chop eting.</desc>'+
      '<defs><linearGradient id="'+id+'wash" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#edf4ef"/><stop offset="1" stop-color="#c2d7cb"/></linearGradient>'+
      '<clipPath id="'+id+'site-clip">'+box(329,51,76,48)+'</clipPath></defs>'+
      box(0,0,420,297)+stamp+floorPlan(id,b,planScale,knownNorth)+verticalView(id,b,sideScale,false)+
      verticalView(id,b,sideScale,true)+locationMap(id,project,plan,item,b)+schedule(id,b)+'</svg>';
  }
  globalThis.JeyaSheets=Object.freeze({svg});
})();
