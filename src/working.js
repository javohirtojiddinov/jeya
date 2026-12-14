/* Metric KR drawing set. Coordinates are paper millimetres at 100% print.
   Solids, steel centre-lines and geometrical lengths come from JeyaFrame.
   Foundation pads are the separate V-stage scheme, not an AR substitution. */
(()=>{
  'use strict';
  const ink='#173932',green='#096b54',muted='#526f67',line='#c4d6ce',white='#fff',pale='#eff6f2',
    red='#a33e17',apricot='#fff1e6',blue='#25679b',bar='#a94b22';
  const clean=v=>String(v??'').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const esc=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&apos;'})[c]);
  const n=x=>{
    if(!Number.isFinite(x))throw Error('Chizma geometriyasida o‘lchamni tekshiring.');
    return +x.toFixed(6);
  };
  const fmt=(x,d=2)=>n(x).toLocaleString('en-US',{maximumFractionDigits:d}).replaceAll(',',' ').replace('.',',');
  const mm=x=>fmt(x*1000,2);
  const z=x=>(x<0?'−':x>0?'+':'±')+Math.abs(n(x)).toFixed(3).replace('.',',');
  const index=v=>String(v).padStart(2,'0');
  const axisY=i=>String.fromCharCode(65+i);
  const total=(a,k)=>a.reduce((s,e)=>s+e[k],0);
  const rect=(x,y,w,h,c=white,b='none',t=.25)=>
    '<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+n(t)+'"/>';
  const seg=(x,y,X,Y,c=line,t=.25,d='')=>'<path d="M'+n(x)+' '+n(y)+'L'+n(X)+' '+n(Y)+'" fill="none" stroke="'+c+'" stroke-width="'+n(t)+'"'+(d?' stroke-dasharray="'+d+'"':'')+'/>';
  const dot=(x,y,r,c=white,b=ink,t=.3)=>'<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+n(t)+'"/>';
  const poly=(a,c,b,t=.28,d='')=>'<polygon points="'+a.map(([x,y])=>n(x)+','+n(y)).join(' ')+'" fill="'+c+'" stroke="'+b+'" stroke-width="'+n(t)+'"'+(d?' stroke-dasharray="'+d+'"':'')+'/>';
  const group=(kind,s,id='')=>'<g data-role="'+kind+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+s+'</g>';
  const move=(x,y,angle,s)=>'<g transform="translate('+n(x)+' '+n(y)+') rotate('+angle+')">'+s+'</g>';
  function text(x,y,v,size=3.1,c=ink,bold=false,w=Infinity,anchor='start'){
    let s=clean(v);
    if(w<Infinity){
      let length=0;
      for(const ch of s)length+=/[ilI .,:’]/.test(ch)?.32:/[MWØ]/.test(ch)?.98:/[A-Z]/.test(ch)?.72:.58;
      if(length*size>w){
        const scale=w/(size*length);
        if(scale<.76)s=Array.from(s).slice(0,Math.max(1,Math.floor(s.length*scale/.76)-1)).join('')+'…';
        size*=Math.max(.76,scale);
      }
    }
    return '<text x="'+n(x)+'" y="'+n(y)+'" text-anchor="'+anchor+'" font-size="'+n(size)+'" fill="'+c+'"'+
      (bold?' font-weight="700"':'')+'>'+esc(s)+'</text>';
  }
  const end=(x,y,v,s,c,b,w)=>text(x,y,v,s,c,b,w,'end');
  const mid=(x,y,v,s,c,b,w)=>text(x,y,v,s,c,b,w,'middle');
  const heading=(x,y,w,title,note='')=>text(x,y,title,4,green,true,w*.67)+end(x+w,y,note,3,muted,false,w*.35)+seg(x,y+3,x+w,y+3);
  const pair=(x,y,w,title,value,c=ink)=>text(x,y,title,3.1,muted,false,w*.56)+end(x+w,y,value,3.2,c,true,w*.44);
  const notes=(x,y,w,list,c=muted)=>list.map((s,i)=>text(x,y+5.5*i,s,3,c,false,w)).join('');
  const tag=(x,y,v,c=green)=>dot(x,y,3.65,white,c,.36)+mid(x,y+1.1,v,3.05,c,true,6.4);
  function scaleFor(width,depth,w,h){
    const min=1000*Math.max(width/w,depth/h);
    for(let exp=1;exp<=1e8;exp*=10){
      for(const value of [1,2,2.5,4,5,7.5]){
        const r=exp*value;
        if(r>=min&&Number.isInteger(r))return r;
      }
    }
    throw Error('Chizma masshtabi tanlanmadi.');
  }
  const scale=r=>'1:'+r;
  const tick=(u,v)=>seg(u-1,v+1,u+1,v-1,ink,.41);
  function dim(x,y,width,label,ext=0){
    const len=width<0?-width:width,from=width<0?x+width:x;
    let s=seg(from-1,y,from+len+1,y,muted,.22);
    for(const d of [from,from+len]){
      if(ext)s+=seg(d,y+ext,d,y-1.25*Math.sign(ext),muted,.19);
      s+=tick(d,y);
    }
    return s+mid(from+len/2,y-1.25,label,2.85,ink,true,Math.max(len-2,9));
  }
  const vert=(x,y,h,label,ext)=>move(x,y+h,-90,dim(0,0,h,label,ext));

  // A drawing must never pair stale reactions with an edited grid.
  function geometry(report,ground){
    const b=report.building,f=report.frame,g=ground.config;
    const frame=JeyaFrame.build(b);
    const checked=new Map(report.members.map(m=>[m.id,m]));
    const columns=frame.members.filter(m=>m.kind==='column'&&m.floor===1);
    const supports=new Map(columns.map(m=>[m.id.replace(/^F1-/,'F0-'),m]));
    const same=(x,y)=>Math.abs(x-y)<1e-8;
    if(!columns.length||ground.pads.length!==columns.length||checked.size!==frame.members.length||
        !Object.keys(f).every(k=>String(f[k])===String(b.arch.engineering.frame[k]))||
        frame.members.some(m=>!same(checked.get(m.id)?.volume,m.volume)))
      throw Error('Karkasni qayta hisoblang. Chizma va hisob modeli bir xil emas.');
    const pads=ground.pads.map(p=>{
      const c=supports.get(p.id);
      if(!c||!same(c.start[0],p.x)||!same(c.start[1],p.y))throw Error('Tayanch o‘qlarini tekshiring va poydevorni qayta hisoblang.');
      supports.delete(p.id);
      const box=(w,h)=>JeyaArch.rectangle(p.x-w/2,p.y-h/2,w,h);
      return {...p,points:box(g.width,g.length),width:g.width,depth:g.length,bottom:-g.depth,height:g.thickness,
        stem:box(f.cw,f.cd),stemBottom:g.thickness-g.depth,stemHeight:g.depth-g.thickness};
    });
    return {...frame,pads};
  }
  function stamp(b,name,title,code,i,count,caption,body){
    const s=rect(0,0,420,297)+rect(8,8,404,281,'none',ink,.44)+rect(12,12,15,15,'#c0ef72')+
      '<path d="M14 16l5.5-3 5.5 3-5.5 3zM14 18l2.5 1.5v2l3 1.7 3-1.7v-2L25 18v5L19.5 26 14 23z" fill="'+ink+'"/>'+
      text(30,19,'JEYA',5.6,ink,true)+text(30,24.5,'PROJECT',3,green,true)+seg(53,12,53,27)+
      text(59,16,name,3.45,muted,true,235)+text(59,25.6,title,6.45,ink,true,235)+
      rect(309,8,103,23,ink)+text(315,16,'KONSTRUKTIV CHIZMALAR',3.1,'#c0ef72',true)+
      text(315,25,code,6,white,true)+end(406,25,caption,3.3,white,true,62)+seg(8,31,412,31,ink,.45)+
      body+seg(8,260,412,260,ink,.4)+rect(13,266,1,17,red)+
      text(18,270,'Ishchi chizma loyihasi. Qurilish uchun yaroqsiz.',3.65,red,true)+
      notes(18,276,185,['O‘lchamlar mm, balandlik belgilari m. A3 formatida 100% chop eting.',
        'Hisob, materiallar va tugunlar muhandis tasdig‘ini talab qiladi.'])+
      seg(211,260,211,289,ink)+seg(338,260,338,289,ink)+seg(379,260,379,289,ink)+
      text(216,267,'BINO',2.7,muted,true)+text(216,274,b.name,4,ink,true,116)+
      text(216,282,b.floors+' qavat   /   Mahalliy o‘qlar   /   Burilish '+fmt(b.angle??0)+'°',3.05,muted,false,116)+
      mid(358.5,267,'VARAQ',2.7,muted,true)+mid(358.5,280,index(i)+' / '+index(count),5.2,ink,true)+
      mid(395.5,267,'FORMAT',2.7,muted,true)+mid(395.5,280,'A3',5.4,ink,true);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" role="img" font-family="Arial, sans-serif">'+
      '<title>'+esc([code,title,name].join(' · '))+'</title>'+s+'</svg>';
  }
  function axes(arr,start,offset,k,vertical,meta){
    const d=offset+7;
    let s='',last=-Infinity;
    for(const [i,v] of arr.entries()){
      const px=(v-start)*k;
      s+=seg(px,-6.2,px,d+1.2,muted,.18,'4 1 0.6 1');
      if(px-last>=8){
        s+=move(px,-10,vertical?-90:0,tag(0,0,vertical?axisY(i):i+1));
        last=px;
      }else meta.dense=true;
      s+=tick(px,d);
      if(i){
        const prev=(arr[i-1]-start)*k,num=mm(v-arr[i-1]);
        if(px-prev>=2+num.length*1.7)s+=mid((px+prev)/2,d-1.35,num,2.65,ink,false);
        else meta.dense=true;
      }
    }
    const x=(arr[0]-start)*k,w=(arr.at(-1)-arr[0])*k;
    s+=seg(x-1,d,x+w+1,d,muted,.2);
    if(w>15)s+=dim(x,d+8,w,mm(arr.at(-1)-arr[0]),-7.8);
    else meta.dense=true;
    return group('axes',s,vertical?'Y':'X');
  }
  const planTag=(x,y,value,angle=0,color=green)=>{
    const w=2.4+value.length*1.74;
    return move(x,y,angle,rect(-w/2,-2.12,w,4.24,white)+mid(0,.95,value,2.7,color,true));
  };
  function plan(b,items,isPad,fail,meta){
    const f=b.arch.engineering.frame;
    const all=items.flatMap(m=>m.points).concat(JeyaArch.outline(b));
    const xs=all.map(p=>p[0]),ys=all.map(p=>p[1]);
    const xmin=Math.min(...xs),xmax=Math.max(...xs),ymin=Math.min(...ys),ymax=Math.max(...ys);
    const ratio=scaleFor(xmax-xmin,ymax-ymin,221,153),k=1000/ratio;
    const w=(xmax-xmin)*k,h=(ymax-ymin)*k;
    const point=([x,y])=>[(x-xmin)*k,(y-ymin)*k];
    const x0=147-w/2,y0=140-h/2;
    let s=poly(JeyaArch.outline(b).map(point),pale,'#829e92',.31,'2 1');
    const emit=m=>{
      const pts=m.points.map(point),id=m.id;
      const review=isPad?m.status==='review':fail.has(m.id),c=review?red:green;
      const title='<title>'+esc(m.label+' · '+mm(m.width)+' × '+mm(m.depth)+' mm')+'</title>';
      const shape=isPad?poly(pts,review?apricot:'#d6ebe4',c,.46)+poly(m.stem.map(point),ink,ink,.25):
        m.kind==='column'?poly(pts,review?red:ink,ink,.29):poly(pts,review?'#ffd9bf':'#abd4c6',c,.35);
      return group(isPad?'pad':m.kind,title+shape,id);
    };
    if(isPad)s+=items.map(emit).join('');
    else for(const key of ['beam','column'])s+=items.filter(m=>m.kind===key).map(emit).join('');
    s+=axes(f.xs,xmin,h,k,false,meta)+move(w,0,90,axes(f.ys,ymin,w,k,true,meta));
    const marks=[];
    for(const m of items){
      const [[l,t],,[r,u]]=m.points.map(point),cx=(l+r)/2,cy=(t+u)/2;
      const color=(isPad?m.status==='review':fail.has(m.id))?red:green;
      const bw=m.label.length*1.74+2.4;
      if(isPad){
        const off=f.cd*k/2+3.2;
        if(r-l>bw+1&&u-cy>off+2)s+=planTag(cx,cy+off,m.label,0,color);
        else meta.dense=true;
      }else if(m.kind==='beam'){
        const vertical=m.axis==='Y';
        if(m.length*k>bw+2){
          marks.push([cx,cy,vertical?4.3:bw,vertical?bw:4.3]);
          s+=planTag(cx,cy,m.label,vertical?-90:0,color);
        }else meta.dense=true;
      }
    }
    if(!isPad)for(const m of items.filter(v=>v.kind==='column')){
      const [[l,t],,[r,u]]=m.points.map(point),bw=m.label.length*1.74+2.4;
      let placed=false;
      for(const [a,d] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
        const x=(a===1?r:l)+a*(bw/2+.85),y=(d===1?u:t)+d*3.2;
        if(x-bw/2<-2||x+bw/2>w+2||y-2.15<-2||y+2.15>h+2)continue;
        if(f.xs.some(v=>Math.abs((v-xmin)*k-x)<bw/2+f.cw*k/2)||
           f.ys.some(v=>Math.abs((v-ymin)*k-y)<2.2+f.cd*k/2)||
           marks.some(([a,b,w,h])=>Math.abs(a-x)*2<bw+w&&Math.abs(b-y)*2<4.4+h))continue;
        marks.push([x,y,bw,4.4]);placed=true;
        s+=planTag(x,y,m.label,0,fail.has(m.id)?red:ink);break;
      }
      if(!placed)meta.dense=true;
    }
    const origin='Boshlang‘ich o‘qlar bino gabaritining yuqori chap burchagidan   ·   1 = '+mm(f.xs[0])+' mm    /    A = '+mm(f.ys[0])+' mm';
    const a=move(x0,y0,0,s)+heading(15,41,257,isPad?'Alohida poydevorlar':'Ustun va rigel o‘qlari','M '+scale(ratio))+
      seg(278,31,278,260)+rect(15,238,4,4,ink)+text(21,241.1,isPad?'Poydevor ustuni':'Ustun',3)+
      rect(66,238,5,4,'#abd4c6',green)+text(73,241.1,isPad?'Taglik':'Rigel',3)+
      rect(106,238,5,4,apricot,red)+text(113,241.1,'Tekshirish kerak',3)+
      seg(171,240,182,240,muted,.25,'4 1 0.6 1')+text(185,241.1,'O‘q',3)+
      end(272,241.1,'X →   Y ↓',3.2,green,true)+seg(15,245,272,245)+
      text(15,252,meta.dense?'Zich joylarda belgilar qisqartirildi. O‘qlar jadvaliga qarang.':origin,3.1,muted,false,257);
    return {body:a,ratio};
  }
  function padSection(report,g,frame,rc){
    const {width,length,depth,thickness}=g.config,{cw,cd}=report.frame;
    const count=frame.pads.length,bad=frame.pads.filter(p=>p.status==='review').length;
    const r=scaleFor(width,depth,65,48),k=1000/r;
    const w=width*k,h=depth*k,neck=cw*k,t=thickness*k,cx=346,top=76-h/2,
      left=cx-w/2,right=cx+w/2,bottom=top+h,shoulder=bottom-t;
    const concrete=width*length*thickness,stem=(depth-thickness)*cw*cd;
    let sketch=rect(301,top,90,108-top,'#f5f1e8');
    for(let i=303;i<390;i+=4)sketch+=seg(i,top+.45,i-1.7,top+2.6,'#94794b',.18);
    sketch+=seg(301,top,391,top,ink,.45)+rect(left,shoulder,w,t,'#c9dfd7',ink,.48);
    if(shoulder>top)sketch+=rect(cx-neck/2,top,neck,shoulder-top,'#deeae6',ink,.45);
    sketch+=seg(cx,top-3,cx,bottom+3,green,.2,'4 1 .6 1')+
      dim(left,bottom+7,w,mm(width),-6.2)+vert(left-6,top,h,mm(depth),5.2);
    if(t>10)sketch+=vert(right+6,shoulder,t,mm(thickness),-5.2);
    if(neck>10&&shoulder-top>8)sketch+=dim(cx-neck/2,top-3,neck,mm(cw),2.6);
    sketch+=text(302,top-1.4,z(0),2.9,muted,true)+
      text(right+10,bottom+1,z(-depth),2.9,muted,true,405-right-10);
    return heading(285,41,120,'Taglik kesimi · X','M '+scale(r))+
      group('pad-section',sketch)+
      pair(285,117,120,'Taglik X × Y × h',mm(width)+' × '+mm(length)+' × '+mm(thickness))+
      pair(285,125,120,'Ustun X × Y',mm(cw)+' × '+mm(cd))+
      pair(285,133,120,'Taglik usti / osti, m',z(thickness-depth)+' / '+z(-depth))+
      heading(285,146,120,'Beton hajmi',count+' ta tayanch')+
      pair(285,157,120,'Tagliklar',fmt(concrete*count,3)+' m³')+
      pair(285,165,120,'Poydevor ustunlari',fmt(stem*count,3)+' m³')+
      rect(285,170,120,10,pale)+pair(287,176.4,116,'Jami geometrik hajm',fmt((concrete+stem)*count,3)+' m³',green)+
      heading(285,192,120,'Nazorat','Xizmat yuklari')+
      pair(285,203,120,'Ko‘rib chiqiladigan tayanchlar',bad+' / '+count,bad?red:green)+
      pair(285,211,120,'Suv sathi, m',g.config.water==null?'Kiritilmagan':z(-g.config.water))+
      rect(285,218,120,37,apricot)+notes(288,225,114,[
        'Alohida tagliklar AR poydevoridan mustaqil variant.',
        rc?'Taglik armaturasi va bosib ezish uchun PT varaqlarini':'Nol belgi shartli yer sathiga mos. Taglik armaturasi,',
        rc?.elastic?'ko‘ring. ZT va TU varaqlarida qo‘shimcha tahlil.':rc?'ko‘ring. Sirpanish va ustun tuguni tekshirilmagan.':'teshilish, sirpanish va ustun tuguni hisoblanmagan.',
        'Tagliklar ustma-ust tushsa, hajmlar ikki marta',
        'sanalishi mumkin. Kesimni muhandis aniqlashtiradi.'
      ],red);
  }
  function levelPanel(report,items,bars,floor,fail){
    const f=report.frame,cols=items.filter(m=>m.kind==='column'),beams=items.filter(m=>m.kind==='beam');
    const top=cols[0].end[2],nFail=items.filter(m=>fail.has(m.id)).length;
    const groups=[];
    for(const m of beams){
      const key=mm(m.length);
      let row=groups.find(v=>v.key===key);
      if(!row){row={key,x:0,y:0};groups.push(row)}
      if(m.axis==='X')row.x++;else row.y++;
    }
    const label=groups.length>6?'Dastlabki 6 guruh':'Sof uzunlik, mm';
    return heading(285,41,120,'Sathlar',floor+'-qavat')+
      pair(285,52,120,'Ustun boshlanishi, m',z(cols[0].z))+
      pair(285,60,120,'Rigel osti / usti, m',z(top-f.bh)+' / '+z(top))+
      heading(285,72,120,'Karkas miqdori','Model bo‘yicha')+
      pair(285,84,120,'Ustun '+mm(f.cw)+' × '+mm(f.cd),cols.length+' ta    /    '+fmt(total(cols,'volume'),3)+' m³')+
      pair(285,92,120,'Rigel '+mm(f.bw)+' × '+mm(f.bh),beams.length+' ta    /    '+fmt(total(beams,'volume'),3)+' m³')+
      pair(285,100,120,'Armatura uzunligi',fmt(total(bars,'length'),3)+' m')+
      pair(285,108,120,'Po‘lat massasi',fmt(total(bars,'kg'))+' kg')+
      rect(285,113,120,10,pale)+pair(287,119.6,116,'Jami beton',fmt(total(items,'volume'),3)+' m³',green)+
      heading(285,135,120,'Rigellar',label)+
      rect(285,142,120,8,ink)+text(288,147.4,'L, mm',3,white,true)+end(355,147.4,'X bo‘yicha',3,white,true)+end(402,147.4,'Y bo‘yicha',3,white,true)+
      groups.slice(0,6).map((v,i)=>{
        const y=150+i*7.8;
        return rect(285,y,120,7.8,i%2?white:pale)+text(288,y+5.3,v.key,3.2,ink,true)+
          end(355,y+5.3,v.x||'—',3.2)+end(402,y+5.3,v.y||'—',3.2);
      }).join('')+
      heading(285,205,120,'Joriy armatura','N, My, Mz')+
      pair(285,216,120,'Tekshiruvdan o‘tmaganlar',nFail+' / '+items.length,nFail?red:green)+
      rect(285,222,120,32,nFail?apricot:pale)+notes(288,229,114,[
        'Ranglar joriy diametrlar bo‘yicha berilgan.',
        'Spektral natijalar bu tekshiruvga qo‘shilmagan.',
        'Rigel uzunligi ustunlarning ichki yuzlari orasida.',
        'Ustun tagida 180 mm plita qabul qilingan.'
      ],nFail?red:muted);
  }
  function details(m,rows,f,y){
    const main=rows.find(a=>a.role==='main'),tie=rows.find(a=>a.role==='tie');
    const r=scaleFor(Math.max(f.cw,f.bw),Math.max(f.cd,f.bh),60,66),k=1000/r,off=(f.cover+tie.dia/2)/r,
      s=(f.cover+tie.dia+main.dia/2)/r;
    const w=k*m.width,h=k*m.depth,x=59-w/2,cy=y+53,t=cy-h/2;
    let section=rect(x,t,w,h,pale,ink,.4)+
      rect(x+off,t+off,w-2*off,h-2*off,'none',bar,Math.max(.12,tie.dia/r))+
      dim(x,t+h+7,w,mm(m.width),-6)+vert(x-6,t,h,mm(m.depth),5.2);
    for(const u of [s,w-s])for(const v of [s,h-s])section+=dot(x+u,t+v,main.dia/(2*r),ink,'none');
    const axisA=m.width*1000-2*f.cover-tie.dia,axisB=m.depth*1000-2*f.cover-tie.dia;
    const pitch=(m.length*1000-2*f.cover-tie.dia)/(tie.count-1);
    const isCol=m.kind==='column',title=isCol?'Ustun':'Rigel';
    const len=m.length,side=scaleFor(len,m.depth,196,51),a=1000/side;
    const L=len*a,H=m.depth*a,vx=297-L/2,vy=cy-H/2,dy=off*r/side,db=s*r/side;
    let view=rect(vx,vy,L,H,pale,ink,.42);
    const stride=Math.max(1,Math.ceil(.5*side/pitch));
    for(let i=0;i<tie.count;i++){
      if(i%stride&&i!==tie.count-1)continue;
      const x=vx+dy+i*pitch/side;
      view+=seg(x,vy+dy,x,vy+H-dy,bar,Math.max(.18,tie.dia/side));
    }
    for(const u of [db,H-db])view+=seg(vx+f.cover/side,vy+u,vx+L-f.cover/side,vy+u,ink,Math.max(.24,main.dia/side));
    view+=dim(vx,vy+H+7,L,mm(len),-6);
    if(H>10)view+=vert(vx-5,vy,H,mm(m.depth),4);
    if(L-2*dy>25)view+=dim(vx+dy,vy-6,L-2*dy,(tie.count-1)+' × '+fmt(pitch,2),5.5);
    const detailNote=stride>1?'Zich xomutlar siyrak ko‘rsatilgan.':'Qadam qiymati yaxlitlangan.';
    return heading(15,y,161,title+' kesimi','M '+scale(r))+
      group('section',section,m.kind)+
      text(97,y+24,'BO‘YLAMA STERJEN',2.75,muted,true)+text(97,y+32,main.count+' Ø'+fmt(main.dia)+' mm',4.7,ink,true)+
      text(97,y+43,'XOMUT O‘QI',2.75,muted,true)+text(97,y+51,fmt(axisA)+' × '+fmt(axisB)+' mm',3.9,bar,true,79)+
      text(97,y+58,'Ø'+fmt(tie.dia)+' mm',3.7,bar,true)+
      text(97,y+69,'HIMOYA QATLAMI',2.75,muted,true)+text(97,y+77,fmt(f.cover)+' mm',3.9,ink,true)+
      seg(182,y+3,182,y+96)+heading(189,y,216,title+'ning bo‘ylama ko‘rinishi · '+m.label,'M '+scale(side))+
      group('cage',view,m.id)+
      text(189,y+12,'1-qavat   /   '+main.count+' sterjen   /   '+tie.count+' xomut   /   Qadam ≤ '+fmt(f.spacing)+' mm',3.1,muted,false,215)+
      text(189,y+96,'Sterjen L = '+mm(main.each)+' mm    ·    Xomut L = '+mm(tie.each)+' mm    ·    '+detailNote,3.05,muted,false,215);
  }
  function rebar(report,frame,rc){
    const rows=frame.members.filter(m=>m.floor===1),col=rows.find(m=>m.kind==='column');
    const beam=rows.filter(m=>m.kind==='beam').reduce((a,b)=>a.length>=b.length?a:b);
    const draw=(m,y)=>details(m,frame.bars.filter(b=>b.memberId===m.id),report.frame,y);
    return draw(col,41)+draw(beam,148)+
      rect(15,247,390,9,apricot)+text(18,253,
        'Modeldagi sterjen va xomut o‘qlari. Ankerlash, ilgaklar, bukish radiusi, ustma-ust ulash va chiqindi kiritilmagan. '+(rc?'Tagliklar uchun PT varaqlarini ko‘ring.':'Taglik armaturasi hisoblanmagan.'),3.1,red,true,382);
  }
  function loc(id){
    const [,x,y]=id.match(/U(\d+)-(\d+)$/);
    return x+axisY(+y-1);
  }
  function barSchedules(report,frame,put){
    // Collapse identical marks across storeys. All levels share the same grid
    // and section inputs. Aggregate from actual model bars, not nominal pitch.
    const bars=new Map(frame.bars.map(v=>[v.id,v])),groups=new Map();
    for(const m of frame.members){
      const main=bars.get(m.id+'-main'),tie=bars.get(m.id+'-tie');
      if(!groups.has(m.label))groups.set(m.label,{m,main,tie,qty:0,mainN:0,tieN:0,mainKg:0,tieKg:0});
      const row=groups.get(m.label);
      row.qty++;row.mainN+=main.count;row.tieN+=tie.count;
      row.mainKg+=main.kg;row.tieKg+=tie.kg;
    }
    const cols=[['Belgi',21],['O‘qlar',32],['Soni',16],['L, mm',31],
      ['Ø',16],['L₁, mm',29],['Dona',20],['kg',26],['Ø',16],['s, mm',22],
      ['L₂, mm',28],['Dona',21],['kg',26],['Jami, kg',33],['V, m³',33]];
    const entries=[...groups.values()];
    const factor=390/cols.reduce((sum,v)=>sum+v[1],0);
    const x=i=>15+factor*cols.slice(0,i).reduce((sum,v)=>sum+v[1],0);
    const head=(l,r,t,c)=>rect(x(l),40,x(r)-x(l),8,c)+mid((x(l)+x(r))/2,45.3,t,3,white,true);
    const tableRow=(y,values,isHeading)=>values.map((v,i)=>{
      const w=cols[i][1]*factor;
      return mid(x(i)+w/2,y,v,3.05,i>=8&&i<13?bar:i>=4&&i<8?green:ink,isHeading||i===0||i===13,w-2);
    }).join('');
    for(let i=0;i<entries.length;i+=26){
      const slice=entries.slice(i,i+26);
      let table=head(0,4,'ELEMENT',ink)+head(4,8,'BO‘YLAMA STERJEN',green)+
        head(8,13,'XOMUT',bar)+head(13,15,'MIQDOR',ink)+
        rect(15,48,390,8,pale)+tableRow(53.4,cols.map(v=>v[0]),true)+seg(15,56,405,56,ink);
      for(const [j,o] of slice.entries()){
        const {m,main,tie}=o;
        const ys=56+j*6.35,step=(m.length*1000-2*report.frame.cover-tie.dia)/(tie.count-1);
        const axis=m.kind==='column'?loc(m.id):m.supports.map(loc).join(' – ');
        table+=group('quantity',tableRow(ys+4.35,[
          m.label,axis,o.qty,mm(m.length),fmt(main.dia),mm(main.each),o.mainN,fmt(o.mainKg),
          fmt(tie.dia),fmt(step),mm(tie.each),o.tieN,fmt(o.tieKg),fmt(o.mainKg+o.tieKg),fmt(m.volume*o.qty,3)
        ],false)+seg(15,ys+6.35,405,ys+6.35,line,.18),m.label);
      }
      for(const k of [4,8,13])table+=seg(x(k),48,x(k),56+slice.length*6.35);
      const t=frame.totals;
      table+=rect(15,224,390,10,pale)+text(18,230.8,'Barcha qavatlar bo‘yicha jami',3.6,green,true)+
        mid(160,230.8,'Po‘lat  '+fmt(t.barLength,3)+' m',3.6,ink,true)+
        mid(258,230.8,fmt(t.steel)+' kg',3.6,ink,true)+
        end(402,230.8,'Karkas betoni  '+fmt(t.concrete,3)+' m³',3.6,ink,true)+
        notes(15,242,390,[
          'L — elementning chizmadagi uzunligi. L₁ — bitta to‘g‘ri sterjen. L₂ — bitta xomutning o‘q bo‘yicha perimetri. s — xomutlarning haqiqiy qadami.',
          'O‘qlar 1A shaklida yozilgan. 1 — X o‘qi, A — Y o‘qi. Bir xil belgi barcha qavatlar bo‘yicha jamlangan. Massa uchun 7 850 kg/m³ olindi.',
          'Jadval joriy geometrik miqdorlarni beradi. Ilgaklar, ankerlash, bukish, ulash va chiqindi kiritilmagan. Material xaridi uchun yaroqsiz.'
        ]);
      put('Karkas armaturasi va beton miqdori',i+1+'–'+(i+slice.length)+' / '+entries.length,table);
    }
  }
  function axisTable(report,frame,put){
    const f=report.frame;
    const title=(x,y,v)=>text(x,y,v,3.5,green,true);
    const axis=(values,x,letter)=>{
      let s=title(x,47,letter?'Y o‘qlari':'X o‘qlari')+seg(x,51,x+175,51);
      for(const [i,v] of values.entries()){
        s+=tag(x+6,59+i*10,letter?axisY(i):i+1)+end(x+86,60+i*10,mm(v)+' mm',3.3,ink,true);
        if(i)s+=end(x+171,60+i*10,'Oraliq  '+mm(v-values[i-1])+' mm',3.15,muted);
      }
      return s;
    };
    const list=frame.pads.map(p=>p.label+' · '+loc(p.id));
    let body=axis(f.xs,15,false)+axis(f.ys,210,true)+
      notes(15,194,390,['Koordinatalar bino gabaritining yuqori chap burchagidan o‘lchanadi. X o‘ngga, Y pastga ortadi.',
        'Rejada joy yetishmagan belgilar va oraliqlar ushbu jadval bo‘yicha o‘qiladi. Elementlar bog‘lanishi armatura jadvalida.'])+
      title(15,214,'Poydevorlar va o‘qlar');
    for(let i=0;i<list.length;i+=12)body+=text(15,222+i/12*5.5,list.slice(i,i+12).join('     /     '),3,ink,false,390);
    // At most 12 axes per direction. Split long footing lists onto their own page.
    if(list.length>72){
      put('O‘qlar koordinatalari','mm',axis(f.xs,15,false)+axis(f.ys,210,true)+
        notes(15,194,390,['Koordinatalar bino gabaritining yuqori chap burchagidan o‘lchanadi. X o‘ngga, Y pastga ortadi.']));
      body=heading(15,46,390,'Poydevorlar va o‘qlar','Mahalliy o‘qlar');
      list.forEach((v,i)=>{body+=text(18+Math.floor(i/24)*64,58+(i%24)*8,v,3.4)});
      put('Poydevorlar ro‘yxati','O‘qlar',body);
    }else put('O‘qlar koordinatalari','mm',body);
  }
  function sheets(report,ground,projectName,rc){
    const frame=geometry(report,ground),b=report.building,all=[];
    const fail=new Set(report.members.filter(v=>!v.design.currentOK).map(v=>v.id));
    const put=(title,caption,body)=>all.push({title,caption,body});
    const meta={dense:false};
    const foundation=plan(b,frame.pads,true,fail,meta);
    put('Poydevor rejasi va kesimi','M '+scale(foundation.ratio),foundation.body+padSection(report,ground,frame,rc));
    for(let i=1;i<=b.floors;i++){
      const members=frame.members.filter(m=>m.floor===i),bars=frame.bars.filter(m=>m.floor===i);
      const level=plan(b,members,false,fail,meta);
      put(i+'-qavat · Karkas rejasi','M '+scale(level.ratio),level.body+levelPanel(report,members,bars,i,fail));
    }
    put('Ustun va rigel armaturasi','Kesim va ko‘rinish',rebar(report,frame,rc));
    barSchedules(report,frame,put);
    if(meta.dense)axisTable(report,frame,put);
    return all.map(({title,caption,body},i)=>{
      const code='KR-'+index(i+1);
      return {code,title,svg:stamp(b,projectName||'Nomsiz loyiha',title,code,i+1,all.length,caption,body)};
    });
  }
  const paper=Object.freeze({stamp,ink,green,muted,line,white,pale,red,apricot,blue,bar,clean,esc,n,fmt,mm,z,index,rect,seg,dot,poly,group,move,text,end,mid,heading,pair,notes,scaleFor,scale,dim,vert});
  globalThis.JeyaWorking=Object.freeze({sheets,geometry,paper});
})();
