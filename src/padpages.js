/* PT sheets use the same paper units and title block as KR. The schedule is
   authoritative for counts. A dense drawing thins its ink, never its quantities. */
(()=>{
  'use strict';
  const {stamp,ink,green,muted,line,white,pale,red,apricot,blue,bar,esc,fmt,mm,z,index,
    rect,seg,dot,group,text,end,mid,heading,pair,notes,scaleFor,scale,dim,vert}=JeyaWorking.paper;
  const color=axis=>axis==='X'?blue:bar;
  const faceName=face=>face==='bottom'?'Pastki':'Yuqori';
  const fmtOrDash=(n,d=2)=>n==null?'—':fmt(n,d);
  const ratio=n=>n>1&&n<1.0005?'>1':fmtOrDash(n,3);
  const roles=['xb','yb','xt','yt'];
  const schedule=p=>p.draw?p.lines:[];
  const byKey=(p,key)=>schedule(p).find(a=>a.key===key);
  const total=(items,key)=>items.reduce((sum,item)=>sum+item[key],0);
  const code=i=>'PT-'+index(i+1);
  function checkPad(v,p){
    const {width:B,length:L,depth:D,thickness:t}=v.ground.config;
    const {cover,dia}=v.rc.config;
    const base=v.ground.pads.find(q=>q.id===p.id);
    if(!base||base.label!==p.label||base.x!==p.x||base.y!==p.y)
      throw Error('Taglik o‘qlari o‘zgardi. Qayta hisoblang.');
    if(!p.draw)return;
    if(p.lines.length!==4||roles.some(k=>!byKey(p,k)))throw Error('Taglik to‘rlari to‘liq emas.');
    for(const a of p.lines){
      const X=a.axis==='X',outer=cover+dia/2;
      const offset=(outer+(X?0:dia))/1000;
      const dz=a.face==='bottom'?offset:t-offset;
      if(!Number.isInteger(a.count)||a.count<2||a.dia!==dia||!Number.isFinite(a.spacing)||a.spacing<=0||
          Math.abs(a.length+cover/500-(X?B:L))>1e-7||Math.abs(a.z+D-dz)>1e-7||
          Math.abs((a.count-1)*a.spacing+2*outer-(X?L:B)*1000)>1e-5)
        throw Error('Taglik va sterjen o‘lchamlari mos emas. Qayta hisoblang.');
    }
  }
  function strokes(a,draw,meta){
    const pitch=Math.max(1,Math.ceil((a.count-1)/74));
    if(pitch>1)meta.dense=true;
    let s='';
    for(let i=0;i<a.count-1;i+=pitch)s+=draw(i);
    return s+draw(a.count-1);
  }
  function plan(v,p,face,x,y,w,h,meta){
    const {width:B,length:L}=v.ground.config,{cw,cd}=v.report.frame;
    const {ux,uy,config:{cover,dia}}=v.rc;
    const r=scaleFor(B,L,w-22,h-20),k=1000/r,dx=B*k,dy=L*k;
    const cx=x+w/2+3,cy=y+h/2+1,X=cx-dx/2,Y=cy-dy/2;
    const label=faceName(face)+' to‘r';
    let s=heading(x,y,w,label,'M '+scale(r))+rect(X,Y,dx,dy,pale,ink,.4);
    s+=seg(X-4,cy,X+dx+4,cy,muted,.18,'3 1 .5 1')+seg(cx,Y-4,cx,Y+dy+4,muted,.18,'3 1 .5 1');
    if(ux>0&&uy>0&&ux<=B&&uy<=L){
      const a=ux*k/2,b=uy*k/2;
      s+=group('contour',seg(cx-a,cy-b,cx+a,cy-b,green,.42,'2 1')+
        seg(cx-a,cy+b,cx+a,cy+b,green,.42,'2 1')+
        seg(cx-a,cy-b,cx-a,cy+b,green,.42,'2 1')+
        seg(cx+a,cy-b,cx+a,cy+b,green,.42,'2 1'));
    }
    s+=rect(cx-cw*k/2,cy-cd*k/2,cw*k,cd*k,'#c0d7cf',ink,.36);
    for(const a of schedule(p).filter(b=>b.face===face)){
      const half=a.length*k/2;
      s+=group('mat-'+a.key,strokes(a,i=>{
        const offset=(cover+dia/2+i*a.spacing)/r;
        return a.axis==='X'?seg(cx-half,Y+offset,cx+half,Y+offset,blue,.34):
          seg(X+offset,cy-half,X+offset,cy+half,bar,.34);
      },meta),p.id);
    }
    return group('plan',s+dim(X,Y+dy+7,dx,mm(B),-7)+vert(X-7,Y,dy,mm(L),7),face);
  }
  // A true centre cut along one global plan direction. The stem is cropped.
  // The circles are intersections of the perpendicular bars with this plane.
  function section(v,p,axis,x,y,w,h,meta){
    const {width:B,length:L,depth:D,thickness:t}=v.ground.config;
    const {cw,cd}=v.report.frame,{cover,dia}=v.rc.config;
    const X=axis==='X',side=X?B:L,stem=X?cw:cd;
    const r=scaleFor(side,t,w-22,h-31),k=1000/r,dx=side*k,dy=t*k;
    const cx=x+w/2+3,x0=cx-dx/2,y0=y+18+(h-31-dy)/2;
    const a=cx-stem*k/2,b=cx+stem*k/2,up=Math.min(8,(D-t)*k);
    let s=heading(x,y,w,'Kesim · '+axis,'M '+scale(r))+rect(x0,y0,dx,dy,pale,ink,.35);
    if(up>0){
      s+=rect(a,y0-up,b-a,up+.2,pale)+seg(a,y0,a,y0-up,ink,.35)+seg(b,y0,b,y0-up,ink,.35)+
        seg(a,y0-up,b,y0-up,muted,.25,up>=7.99?'1.4 .8':'');
    }
    if(stem*k>=11)s+=dim(a,y0-up-2.5,b-a,mm(stem),2.5);
    for(const a of schedule(p)){
      const Y=y0+dy-(a.z+D)*k,c=color(a.axis);
      const half=a.length*k/2;
      s+=group('cut-'+a.key,a.axis===axis?seg(cx-half,Y,cx+half,Y,c,Math.max(.24,dia/r)):
        strokes(a,i=>dot(x0+(cover+dia/2+i*a.spacing)/r,Y,Math.max(.16,dia/(2*r)),c,'none',0),meta),p.id);
    }
    return group('section',s+dim(x0,y0+dy+7,dx,mm(side),-7)+vert(x0-7,y0,dy,mm(t),7),axis);
  }
  function legend(x,y,w,dense){
    return seg(x,y-1,x+7,y-1,blue,.72)+text(x+9,y,'X sterjen',3.2,blue,true)+
      seg(x+38,y-1,x+45,y-1,bar,.72)+text(x+47,y,'Y sterjen',3.2,bar,true)+
      seg(x+76,y-1,x+83,y-1,green,.5,'2 1')+text(x+85,y,'Bosib ezish konturi',3.2,green,true)+
      end(x+w,y,dense?'Zich to‘r siyrak ko‘rsatilgan. Soni jadvalda.':'X o‘ngga, Y pastga',3.1,dense?red:muted,true,w-126);
  }
  function detail(v,p){
    checkPad(v,p);
    const meta={dense:false};
    let body=rect(0,0,280,208,'#f7faf9')+text(8,10,p.label+' · Taglik kesimi va armatura',5,ink,true,170)+
      end(272,10,!p.draw?'Tanlov to‘xtatildi':p.serviceOK?'Dastlabki tanlov':'Xizmat yukini tekshiring',4,
        p.draw&&p.serviceOK?green:red,true,92);
    for(const i of [0,1]){
      const x=8+i*136;
      body+=plan(v,p,i?'top':'bottom',x,21,128,112,meta)+section(v,p,i?'Y':'X',x,139,128,55,meta);
    }
    body+=legend(8,198,264,meta.dense);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 208" role="img" aria-label="'+
      esc(p.label)+' · Taglik kesimi" font-family="Arial, sans-serif">'+body+'</svg>';
  }
  function drawing(v,pattern,no){
    const {rc,ground:{config:g},report:{frame:f}}=v;
    const {cover,dia}=rc.config,meta={dense:false},p=pattern[0];
    let body='';
    for(const i of [0,1]){
      const x=15+i*132;
      body+=plan(v,p,i?'top':'bottom',x,42,124,113,meta)+section(v,p,i?'Y':'X',x,166,124,59,meta);
    }
    const x=286,w=119;
    body+=legend(15,234,256,meta.dense)+seg(278,37,278,235)+
      heading(x,42,w,'To‘r turi '+index(no),pattern.length+' ta taglik')+
      pair(x,53,w,'Namuna',p.label)+
      pair(x,61,w,'Taglik X × Y × h',[g.width,g.length,g.thickness].map(mm).join(' × '))+
      pair(x,69,w,'Ustun X × Y',mm(f.cw)+' × '+mm(f.cd))+
      pair(x,77,w,'Taglik osti / usti, m',z(-g.depth)+' / '+z(g.thickness-g.depth))+
      pair(x,85,w,'Beton himoya qatlami',fmt(cover)+' mm')+
      pair(x,93,w,'Beton tayyorlov qatlami',rc.config.blinding?'Bor':'Yo‘q')+
      heading(x,107,w,'To‘r parametrlari','Ø'+fmt(dia)+' mm');
    p.lines.forEach((a,i)=>{
      const y=118+i*10;
      body+=text(x,y,faceName(a.face)+' '+a.axis,3.4,color(a.axis),true)+
        mid(x+58,y,a.count+' dona',3.25,ink,true,27)+end(x+w,y,'s = '+fmt(a.spacing)+' mm',3.25,ink,true,44);
    });
    const service=pattern.filter(q=>!q.serviceOK).length;
    body+=pair(x,159,w,'Bitta taglikda',fmt(p.mass)+' kg')+
      pair(x,167,w,'Shu turdagi jami',fmt(total(pattern,'mass'))+' kg')+
      heading(x,181,w,'Hisobiy kesim','mm')+
      pair(x,192,w,'Ishchi balandlik dx / dy',fmt(rc.dx)+' / '+fmt(rc.dy))+
      pair(x,200,w,'Kontur X × Y',mm(rc.ux)+' × '+mm(rc.uy))+
      pair(x,208,w,'Kontur chekinishi d/2',fmt(rc.d/2))+
      pair(x,216,w,'Xizmat yuki bo‘yicha qayd',service+' ta',service?red:muted)+
      notes(x,226,w,['X sterjenlar tashqi qatlamda, Y ichki qatlamda.',
        'Tagliklar ro‘yxati hisob jadvalidagi PT ustunida.'])+
      rect(15,240,390,15,apricot)+notes(18,246,382,[
        'To‘rlar to‘g‘ri sterjenlar o‘qi bo‘yicha chizildi. Ustun kesimda qisqartirilgan. Ankerlash, tutashuv, ilgak va tugunlarni muhandis aniqlaydi.',
        'Bosib ezish, qiya kesim va siqilgan tasma natijalarini PT hisob jadvalidan, xizmat yuklari ta’sirini H turkumidan tekshiring.'
      ],red);
    return body;
  }
  function table(cols,rows,rowHeight,kind){
    const factor=390/cols.reduce((s,c)=>s+c[1],0);
    function cells(y,values,header=false){
      let x=15,html='';
      for(const [i,[,width]] of cols.entries()){
        const w=width*factor,v=values[i];
        const [label,c,b]=Array.isArray(v)?v:[v,ink,i===0];
        html+=mid(x+w/2,y,label,header?3:3.15,header?white:c,header||b,w-1.6);
        x+=w;
      }
      return html;
    }
    let body=rect(15,51,390,10,ink)+cells(57.4,cols.map(c=>c[0]),true);
    for(const [i,row] of rows.entries()){
      const top=61+i*rowHeight;
      body+=group(kind,rect(15,top,390,rowHeight,row.fill||(i%2?pale:white))+
        cells(top+rowHeight/2+1.1,row.values)+seg(15,top+rowHeight,405,top+rowHeight,line,.16),row.id);
    }
    return body;
  }
  function chunks(rows,n,cb){
    for(let i=0;i<rows.length;i+=n)cb(rows.slice(i,i+n),i+1+'–'+Math.min(i+n,rows.length)+' / '+rows.length);
  }
  function envelopes(v,refs,put){
    const {rc}=v;
    const cols=[['Taglik',19],['PT',18],['q min',23],['q max',23],['Komb. P',34],['F',23],['Mx',23],['My',23],
      ['τ',20],['η P',19],['Komb. V',34],['V',22],['η V',19],['Komb. I',34],['η I',19],
      ['Komb. S',34],['η S',19],['Xizmat',22],['Sterjen',22],['kg',23]];
    const check=(x)=>[ratio(x),x==null||x>1?red:ink,true];
    const rows=rc.pads.map(p=>{
      const P=p.cases.find(c=>c.id===p.controlP),V=p.cases.find(c=>c.id===p.controlV);
      const extreme=(key,fn)=>p.cases.length&&p.cases.every(c=>Number.isFinite(c[key]))?fn(...p.cases.map(c=>c[key])):null;
      const low=extreme('qmin',Math.min),high=extreme('qmax',Math.max);
      return {id:p.id,fill:!p.serviceOK||!p.draw?apricot:null,values:[
        p.label,p.draw?refs.get(p.id):['—',red,true],[fmtOrDash(low),low<=0?red:ink],fmtOrDash(high),
        p.controlP||'—',fmtOrDash(P?.force),fmtOrDash(P?.mx),fmtOrDash(P?.my),fmtOrDash(P?.tau,3),check(p.punch),
        p.controlV||'—',fmtOrDash(V?.v),check(p.shear),p.controlI||'—',check(p.inclined),
        p.controlS||'—',check(p.strut),p.serviceOK?'—':['Qayd',red,true],
        p.draw?total(p.lines,'count'):['Yo‘q',red,true],p.draw?fmt(p.mass):'—'
      ]};
    });
    chunks(rows,20,(part,range)=>{
      const body=heading(15,43,390,'Kombinatsiyalar bo‘yicha chegaraviy qiymatlar',rc.combinations+' ta yuk birikmasi')+
        table(cols,part,7.7,'envelope')+rect(15,219,390,10,pale)+
        text(18,225.7,'Rbt = '+fmt(rc.config.rbt,4)+' MPa',3.6,green,true)+
        mid(158,225.7,'Kesuvchi kuch mezoni  '+fmt(rc.config.shearLimit,4)+' MPa',3.5,ink,true,140)+
        end(402,225.7,'To‘ri chizilgan tagliklar  '+rc.drawn+' / '+rc.pads.length,3.5,ink,true,134)+
        notes(15,237,390,[
          'q min va q max — barcha birikmalardagi eng kichik va eng katta burchak bosimi, kPa. Xizmat yuklari H turkumida alohida beriladi.',
          'P — bosib ezish. F (kN), Mx va My (kN·m), τ (MPa) eng katta η P beruvchi birikmaga tegishli. V — bir yo‘nalishdagi kesuvchi kuch, kN/m.',
          'I — qiya kesim. S — siqilgan tasma. η — talabning mezonga nisbati. 1 dan yuqori qiymat mezondan oshgan. PT — mos chizma raqami.',
          'Faqat ishorali statik birikmalar hisobga olindi. Spektr cho‘qqilari qo‘shilmadi. Bo‘sh qiymatlar muhandis tekshiruvini talab qiladi.'
        ]);
      put('Tagliklar · Bosib ezish va kesuvchi kuch',range,body);
    });
  }
  function schedules(v,refs,put){
    const {rc}=v;
    const cols=[['Taglik',18],['PT',18],['To‘r',22],['O‘q',12],['Komb.',32],['M',22],['M qar.',22],['d',17],
      ['As talab',23],['As ber.',23],['Ø',13],['Soni',14],['s',18],['L',20],['z, m',21],['L bor',18],['L ank.',19],['kg',21]];
    const rows=rc.pads.flatMap(p=>schedule(p).map(a=>({
      id:p.id+'-'+a.key,values:[p.label,refs.get(p.id),faceName(a.face),[a.axis,color(a.axis),true],a.combo||'—',
        fmt(a.moment),fmt(a.capacity),fmt(a.depth),fmt(a.required),fmt(a.provided),fmt(a.dia),a.count,
        fmt(a.spacing),mm(a.length),fmt(a.z,5),fmtOrDash(a.available),fmtOrDash(a.anchor),fmt(a.mass)]
    })));
    chunks(rows,24,(part,range)=>{
      const body=heading(15,43,390,'Egilish talabi va tanlangan to‘rlar','X va Y · To‘g‘ri sterjenlar')+
        table(cols,part,6.4,'schedule')+rect(15,219,390,10,pale)+
        text(18,225.7,'Barcha chizilgan tagliklar',3.5,green,true)+
        mid(190,225.7,rc.bars+' dona',3.6,ink,true,65)+
        mid(278,225.7,fmt(rc.pads.reduce((s,p)=>s+schedule(p).reduce((n,a)=>n+a.length*a.count,0),0),3)+' m',3.6,ink,true,84)+
        end(402,225.7,fmt(rc.mass)+' kg',3.6,ink,true,75)+notes(15,237,390,[
          'M — kombinatsiyadagi eng katta egilish talabi, M qar. — kesimning hisobiy qarshiligi, kN·m/m. d — tegishli yo‘nalishdagi ishchi balandlik, mm.',
          'As talab va As ber. — zarur va tanlangan po‘lat kesimi, mm²/m. s — haqiqiy qadam, L — bitta sterjen uzunligi, mm. z — sterjen o‘qining sathi.',
          'L bor va L ank. — mavjud va talab etilgan dastlabki ankerlash masofalari, mm. Tugunlar, yopishish va ulashni muhandis qayta tekshiradi.',
          'Chizilmagan tagliklar jamiga kiritilmagan. Massa to‘g‘ri sterjenlar uchun. Bukish, ilgak, ulash va chiqindi kiritilmagan. Xarid uchun yaroqsiz.'
        ]);
      put('Taglik armaturasi · Sterjenlar jadvali',range,body);
    });
  }
  function summary(v){
    const {rc,report:{params}}=v;
    const metrics=[['Bosib ezish','punch','controlP'],['Kesuvchi kuch','shear','controlV'],
      ['Qiya kesim','inclined','controlI'],['Siqilgan tasma','strut','controlS']];
    let body=heading(15,43,390,'Natija olingan tagliklar bo‘yicha eng katta nisbatlar','1,00 · Mezonga teng');
    const valid=rc.pads.filter(p=>Number.isFinite(p.punch));
    for(const [i,[label,key,control]] of metrics.entries()){
      const x=15+i*98;
      const pad=valid.reduce((a,b)=>!a||a[key]<b[key]?b:a,null);
      const r=pad?.[key],c=r==null||r>1?red:green;
      body+=rect(x,50,95,26,pale)+rect(x,50,1,26,c)+text(x+5,57,label,3.5,c,true)+
        text(x+5,65,ratio(r),5.2,ink,true,32)+end(x+90,65,pad?pad.label+' · '+pad[control]:'Hisob to‘liq emas',3.25,muted,false,53)+
        rect(x+5,70,85,2,line)+(r>0?rect(x+5,70,Math.min(r,1.4)*85/1.4,2,c):'')+
        seg(x+5+85/1.4,68.5,x+5+85/1.4,73.5,ink,.5);
    }
    return body+text(15,84,'Nisbatlar hisoblangan tagliklar  '+valid.length+' / '+rc.pads.length,3.6,valid.length<rc.pads.length?red:green,true)+
      end(405,84,'fcd  '+fmt(params.fcd)+' MPa     /     fyd  '+fmt(params.fyd)+' MPa     /     ρ min  '+fmt(rc.config.minRatio*100,4)+' %     /     ξ lim  '+fmt(rc.config.xiLimit,4),3.45,ink,true,240);
  }
  function warnings(v,put){
    const entries=[];
    for(const p of v.rc.pads){
      const issues=new Set(p.issues);
      if(!p.draw&&!issues.size)issues.add('Ushbu taglikning to‘ri va po‘lat miqdori chizmalarga kiritilmadi.');
      for(const s of issues){
        const chunks=s.match(/.{1,150}(?:\s|$)|.{1,150}/gu)||[];
        for(const msg of chunks)entries.push([p.label,msg]);
      }
    }
    for(const s of v.rc.warnings)entries.push(['Umumiy',s]);
    chunks(entries,15,(part,range)=>{
      let body=summary(v)+heading(15,96,390,'Qayta ko‘riladigan holatlar','Muhandis nazorati');
      part.forEach(([label,msg],i)=>{
        const y=104+9*i;
        body+=rect(15,y,390,9,i%2?pale:white)+text(18,y+6.1,label,3.35,red,true,26)+
          text(46,y+6.1,msg,3.3,ink,false,355);
      });
      body+=rect(15,244,390,10,apricot)+text(18,250.5,'Har bir ogohlantirishni loyiha ma’lumotlari asosida tekshiring. Qayd yo‘qligi obyekt xavfsizligini tasdiqlamaydi.',3.45,red,true,384);
      put('Tagliklar · Nazorat qaydlari',range,body);
    });
  }
  function sheets(v,projectName){
    if(!v.rc)return [];
    const {rc,ground}=v;
    if(!rc.pads.length||ground.pads.length!==rc.pads.length)throw Error('Tayanchlar sonini tekshiring.');
    const patterns=new Map(),refs=new Map(),pages=[];
    const put=(title,caption,body)=>pages.push({title,caption,body});
    for(const p of rc.pads){
      checkPad(v,p);
      if(!p.draw)continue;
      const key=JSON.stringify(p.lines.map(a=>[a.key,a.dia,a.count,a.spacing,a.length,a.z]));
      if(!patterns.has(key))patterns.set(key,[]);
      patterns.get(key).push(p);
    }
    for(const pattern of patterns.values()){
      for(const p of pattern)refs.set(p.id,code(pages.length));
      const no=patterns.size===1?'':' · '+index(pages.length+1);
      put('Taglikning armatura to‘rlari'+no,'Reja va kesim',drawing(v,pattern,pages.length+1));
    }
    envelopes(v,refs,put);
    schedules(v,refs,put);
    warnings(v,put);
    return pages.map(({title,caption,body},i)=>({
      code:code(i),title,svg:stamp(v.report.building,projectName||'Nomsiz loyiha',title,code(i),i+1,pages.length,caption,body)
    }));
  }
  globalThis.JeyaPadPages=Object.freeze({detail,sheets});
})();
