/* Monolithic pedestal. Additional centre lines below the existing frame cage.
   Units m in geometry and bar lengths, mm in cover, pitch and anchorage.
   Preliminary checks only. SHNQ 2.03.01-24 §§376, 387, 392 (table 36, 1a),
   428, 434, https://lex.uz/uz/docs/-7058054 . No lap or seismic detailing. */
(()=>{
  'use strict';
  const {stamp,ink,green,muted,line,white,pale,red,apricot,blue,bar,esc,fmt,mm,z,index,
    rect,seg,dot,group,text,end,mid,heading,pair,notes,scaleFor,scale,dim,vert}=JeyaWorking.paper;
  const eps=1e-8;
  const check=ok=>{if(!ok)throw Error('Tugun va hisob modeli mos emas. Qayta hisoblang.')};
  const row=(role,dia,count,length,spacing=null)=>({role,dia,count,length,spacing,
    mass:count*length*7850*Math.PI*(dia/2000)**2});

  // Check the pedestal separately at both ends and seven intermediate cuts.
  // Local My, Mz for an upright column correspond to global Mx, My.
  function pedestal(report,id,h){
    const {params:{fcd,fyd,minRatio,density,gap},frame:{cw,cd,columnDia,cover,tieDia}}=report;
    const demands=[];
    for(const c of report.combos){
      const [rx,ry,n,mx,my]=c.reactions[id];
      for(let i=0;i<=8;i++){
        const x=h*i/8;
        demands.push({caseId:c.id,x,N:n+c.G*density*cw*cd*x,My:mx-ry*x,Mz:my+rx*x});
      }
    }
    return JeyaResistance.select({width:cw*1000,depth:cd*1000,currentDia:columnDia,cover,tieDia,fcd,fyd,
      minRatio,gap:Math.max(gap,50,columnDia),demands});
  }
  function run(v){
    const {report:r,ground:g,rc,stability}=v;
    check(rc&&stability&&g.pads.length===rc.pads.length&&g.pads.length===stability.pads.length);
    const {cw,cd,columnDia:d,cover,tieDia:t,spacing}=r.frame,{fcd,fyd,gap}=r.params;
    const {depth:D,width:B,length:L,thickness:T}=g.config,{cover:c,dia,blinding}=rc.config;
    const h=D-T,base=-h,anchor=Math.max((.7*fyd/fcd+11)*d,20*d,250);
    // Stop clear of both lower layers. Do not count the pedestal as embedment.
    const low=-D+(c+2*dia+Math.max(30,d,dia,gap))/1000;
    const available=Math.max(0,(base-low)*1000);
    const geometry=JeyaFrame.build(r.building,{paths:false});
    const pads=g.pads.map(({id,label,x,y,status},i)=>{
      const column=r.members.find(m=>m.kind==='column'&&m.a===id);
      const member=geometry.members.find(m=>m.id===column?.id);
      const p=rc.pads[i],s=stability.pads[i],issues=[];
      check(member&&member.floor===1&&member.start[0]===x&&member.start[1]===y&&column.currentDia===d&&
        p.id===id&&p.x===x&&p.y===y&&s.id===id&&s.x===x&&s.y===y);
      if(!column.design.currentOK)issues.push('Birinchi qavat ustuni kesimini tekshiring.');
      if(!p.draw)issues.push('Taglikning armatura to‘ri tanlanmagan.');
      if(!p.serviceOK||status!=='within')issues.push('Xizmat yuki bo‘yicha masala ochiq.');
      if(stability.invalid)issues.push('Elastik modelda tutashuv buzilgan.');
      if(s.status!=='within')issues.push('Zamin turg‘unligini tekshiring.');
      if(cover<Math.max(blinding?35:70,d,t))issues.push('Ustun ostida himoya qatlami yetmaydi.');
      if(t<Math.max(5,d/4)||Math.max(cw,cd)>.4)issues.push('Bitta to‘rtburchak xomut sxemasini qayta ko‘ring.');
      if(available+eps<anchor)issues.push('Taglik ichida to‘g‘ri ankerlash uchun joy yetmaydi.');
      const stem=pedestal(r,id,h);
      if(!stem.currentOK)issues.push('Ustun osti kesimini tekshiring. '+stem.currentReason);
      const a=(cover+t+d/2)/1000,b=(cover+t/2)/1000;
      const ux=cw/2-a,uy=cd/2-a,tx=cw/2-b,ty=cd/2-b;
      const high=member.start[2]+cover/1000,first=base+b;
      // Limit for this schematic extension only. Finish one bay before the
      // first existing column tie so the takeoff does not duplicate it.
      const limit=Math.min(300,10*d,spacing);
      const count=Math.max(1,Math.ceil((member.start[2]-base)*1000/limit-1e-10));
      const pitch=(member.start[2]-base)*1000/count;
      if(h<b||pitch+eps<t+Math.max(25,t)||b*1000>limit)
        issues.push('Xomutlarni joylashtirish uchun balandlik yoki oraliq yetmaydi.');
      let clear=null;
      if(p.draw){
        check(p.lines.length===4&&['xt','yt','xb','yb'].every(k=>p.lines.some(l=>l.key===k)));
        // Nearest perpendicular distance to each top mesh wire. Symmetry
        // allows the same computation for all four column bars.
        for(const l of p.lines.filter(l=>l.face==='top')){
          const X=l.axis==='X',side=(X?L:B)*1000;
          const dist=side/2+(X?uy:ux)*1000-c-dia/2;
          check(l.dia===dia&&l.spacing>0&&Math.abs(l.spacing*(l.count-1)+2*c+dia-side)<eps);
          clear=Math.min(clear??Infinity,Math.abs(dist-l.spacing*Math.round(dist/l.spacing))-(d+dia)/2);
        }
        if(clear==null||clear+eps<Math.max(30,gap,d,dia))issues.push('Ustun sterjenlari yuqori to‘rga juda yaqin.');
      }
      const draw=!issues.length;
      const lines=draw?[row('main',d,4,high-low),row('tie',t,count,4*(tx+ty),pitch)]:[];
      return {id,label,columnId:column.id,x,y,draw,issues,anchor,available,clear,lines,
        ratio:stem.currentRatio,control:stem.currentCritical?.caseId??null,
        ux,uy,tx,ty,low,high,first};
    });
    const drawn=pads.filter(p=>p.draw).length;
    const mass=pads.reduce((sum,p)=>sum+p.lines.reduce((a,b)=>a+b.mass,0),0);
    const warnings=['TU eskizi uzluksiz sterjenlar uchun. Seysmik detallar, ulash, ilgak va kesuvchi kuchni muhandis tekshiradi.'];
    if(drawn<pads.length)warnings.unshift((pads.length-drawn)+' ta ustun osti tuguni chizilmadi. TU jadvalini tekshiring.');
    return {pads,drawn,mass,warnings};
  }
  function bars(v,p){
    const {x,y,ux,uy,tx,ty,low,high,first}=p;
    if(!p.draw)return [];
    const [main,tie]=p.lines;
    check(!v.stability.invalid&&v.stability.pads.some(q=>q.id===p.id&&q.status==='within')&&
      v.rc.pads.some(q=>q.id===p.id&&q.draw&&q.serviceOK)&&
      v.report.members.some(m=>m.id===p.columnId&&m.design.currentOK)&&
      v.ground.pads.some(q=>q.id===p.id&&q.x===x&&q.y===y&&q.status==='within')&&main.dia===v.report.frame.columnDia&&
      tie.dia===v.report.frame.tieDia&&Math.abs(main.length-(high-low))<eps);
    const paths=[];
    for(const dx of [-ux,ux])for(const dy of [-uy,uy])
      paths.push([[x+dx,y+dy,low],[x+dx,y+dy,high]]);
    const ties=Array.from({length:tie.count},(_,i)=>{
      const z=first+i*tie.spacing/1000;
      return [[x-tx,y-ty,z],[x+tx,y-ty,z],[x+tx,y+ty,z],[x-tx,y+ty,z],[x-tx,y-ty,z]];
    });
    return [{...main,paths},{...tie,paths:ties}];
  }
  function figure(v,p){
    if(!p.draw)return rect(4,6,272,151,apricot)+heading(11,18,256,'Tugun chizilmadi',p.label)+
      notes(11,32,256,p.issues,red);
    const {width:B,depth:D,thickness:T}=v.ground.config,{cw,cd}=v.report.frame;
    const [main,ties]=bars(v,p),q=v.rc.pads.find(q=>q.id===p.id);
    const r=scaleFor(B,D+p.high,132,110),k=1000/r,cx=83,X=cx-B*k/2;
    const bottom=81+(D+p.high)*k/2,Y=bottom-D*k,top=bottom-T*k,high=Y-p.high*k,low=Y-p.low*k;
    const a=cx-cw*k/2,b=cx+cw*k/2;
    let cut=heading(4,7,158,'X bo‘yicha ko‘rinish','M '+scale(r))+
      rect(X,top,B*k,T*k,pale,ink,.42)+rect(a,high,b-a,top-high+.3,pale)+
      seg(a,top,a,high,ink,.4)+seg(b,top,b,high,ink,.4)+seg(a,high,b,high,ink,.3,'1 .8')+
      seg(X-2,Y,X+B*k+2,Y,muted,.24,'3 1 .5 1')+text(X,Y-1,'±0,000',3,muted,true)+
      seg(cx,high-6,cx,bottom+2,muted,.22,'4 1 .5 1')+dim(X,bottom+7,B*k,mm(B),-7)+
      vert(X-7,Y,D*k,mm(D),7)+vert(X+B*k+7,top,T*k,mm(T),-7);
    for(const l of q.lines.filter(l=>l.axis==='X')){
      cut+=seg(cx-l.length*k/2,Y-l.z*k,cx+l.length*k/2,Y-l.z*k,green,Math.max(.3,l.dia/r));
    }
    cut+=group('joint-main',[-1,1].map(j=>seg(cx+j*p.ux*k,high,cx+j*p.ux*k,low,bar,main.dia/r)).join(''));
    cut+=group('joint-ties',ties.paths.map(path=>{
      const y=Y-path[0][2]*k;
      return seg(cx-p.tx*k,y,cx+p.tx*k,y,blue,Math.max(.24,ties.dia/r));
    }).join(''));
    if((low-top)>13&&(B-cw)*k/2>13)cut+=vert(b+6,top,low-top,fmt(p.available),-6);
    if(cw*k>=10)cut+=dim(a,high-4,b-a,mm(cw),4);
    const ratio=scaleFor(cw,cd,77,71),u=1000/ratio,A=220,F=57;
    let plan=heading(169,7,107,'Ustun osti kesimi','M '+scale(ratio))+
      rect(A-cw*u/2,F-cd*u/2,cw*u,cd*u,pale,ink,.4)+
      rect(A-p.tx*u,F-p.ty*u,2*p.tx*u,2*p.ty*u,'none',blue,ties.dia/ratio)+
      dim(A-cw*u/2,F+cd*u/2+6,cw*u,mm(cw),-6)+vert(A-cw*u/2-6,F-cd*u/2,cd*u,mm(cd),6);
    for(const i of [-1,1])for(const j of [-1,1])
      plan+=dot(A+i*p.ux*u,F+j*p.uy*u,main.dia/(2*ratio),bar,'none',0);
    if(Math.min(p.ux,p.uy)*u>9){
      plan+=seg(A-p.ux*u,F-p.uy*u,A-3,F-5,bar,.3)+seg(A+3,F+5,A+p.tx*u,F+5,blue,.3)+
        mid(A,F-3.5,'1',4,bar,true)+mid(A,F+6.5,'2',4,blue,true);
    }
    plan+=
      pair(169,109,107,'1   Ustun davomi',main.count+' Ø'+fmt(main.dia),bar)+
      pair(169,118,107,'2   Yopiq xomut',ties.count+' Ø'+fmt(ties.dia),blue)+
      pair(169,127,107,'Xomut qadami',fmt(ties.spacing)+' mm')+
      pair(169,136,107,'Ankerlash talabi',fmt(p.anchor)+' mm')+
      pair(169,145,107,'Mavjud uzunlik',fmt(p.available)+' mm')+
      pair(169,154,107,'To‘rgacha sof oraliq',fmt(p.clear)+' mm');
    return group('joint-elevation',cut,p.id)+group('joint-section',plan,p.id)+
      text(4,154,'Yashil chiziqlar taglikning X yo‘nalishidagi to‘r sterjenlari.',3,green,false,154);
  }
  function detail(v,p){
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 184" role="img" aria-label="'+
      esc(p.label)+' · Tugun" font-family="Arial, sans-serif">'+rect(0,0,280,184,white)+figure(v,p)+
      seg(4,161,276,161)+text(4,169,p.label+'   /   '+p.columnId+'   ·   Uzluksiz sterjenlar, ulashsiz',4,ink,true)+
      text(4,178,'Eskiz. Qurilish uchun yaroqsiz. Seysmik detallar, xomut ilgaklari va birikmani muhandis tekshiradi.',3.35,red,true,270)+'</svg>';
  }
  const number=n=>n==null?'—':fmt(n,3);
  function sketch(v,p){
    const {config:g}=v.ground,{frame:f,params}=v.report;
    const x=307,w=98,[m,t]=p.lines;
    return '<g transform="translate(11 36)">'+figure(v,p)+'</g>'+seg(297,37,297,195)+
      heading(x,43,w,'Tugun o‘lchamlari',p.label)+
      pair(x,55,w,'Ustun',mm(f.cw)+' × '+mm(f.cd))+
      pair(x,64,w,'Taglik qalinligi',mm(g.thickness))+
      pair(x,73,w,'Taglik usti, m',z(g.thickness-g.depth))+
      pair(x,82,w,'Sterjen uchi, m',z(p.low))+
      pair(x,91,w,'Himoya qatlami',fmt(f.cover))+
      pair(x,100,w,'Beton fcd, MPa',fmt(params.fcd))+
      pair(x,109,w,'Po‘lat fyd, MPa',fmt(params.fyd))+
      heading(x,124,w,'Qo‘shimcha po‘lat','1 ta tugun')+
      pair(x,136,w,'1   Uzaytirish, mm',mm(m.length),bar)+
      pair(x,145,w,'2   Xomut o‘qi, mm',mm(t.length),blue)+
      pair(x,154,w,'Jami, kg',fmt(m.mass+t.mass))+
      notes(x,166,w,['KR dagi sterjenlar o‘qi davom ettirildi.',
        'Mavjud po‘lat qayta hisoblanmadi.','Ulash, ilgak va bukish zaxirasi kirmaydi.',
        'Ishlab chiqarish uchun yaroqsiz.'])+
      heading(15,205,390,'Monolit tutashuv · Dastlabki tekshiruv','ShNQ 2.03.01-24  ·  392-band, 36-jadval')+
      notes(15,217,390,[
        'Davriy profilli sterjenning taglik ichidagi to‘g‘ri ankerlash uzunligi plitaning ustki yuzasidan o‘lchandi. Ustun osti balandligi bu uzunlikka kirmaydi.',
        'Ustun osti bo‘yicha 9 kesimda bo‘ylama kuch va ikki yo‘nalishdagi momentlar tekshirildi. Armatura pastki to‘rdan oldin tugaydi.',
        'Xomutlar taglik ustidan birinchi qavat karkasining dastlabki xomutigacha qo‘shildi. Qadam va sterjenlar soni chapdagi ko‘rinishga tegishli.'
      ])+rect(15,237,390,17,apricot)+notes(18,244,382,[
        'Chizma uzluksiz sterjenlar uchun. Deformatsiya, siljish, darz ochilishi, burilish, zilzilabardoshlik va ilashishni alohida hisoblang.',
        'Plita bilan tutashuv, ko‘ndalang bog‘lash va montajni konstruktor tekshiradi. O‘qlar va taglik to‘rlari KR va PT varaqlarida keltirilgan.'
      ],red);
  }
  function sheets(v,name){
    if(!v.joint)return [];
    const {pads,drawn,mass}=v.joint,pages=[],sample=pads.find(p=>p.draw);
    // One project-wide frame section and pad size. Group only equal cages.
    for(const p of pads)if(p.draw){
      check(!v.stability.invalid&&v.rc.pads.find(q=>q.id===p.id)?.draw&&
        v.stability.pads.find(q=>q.id===p.id)?.status==='within'&&
        JSON.stringify(p.lines)===JSON.stringify(sample.lines));
    }
    if(sample)pages.push({title:'Ustun va taglik tutashuvi',caption:'TU · Umumiy detal',body:sketch(v,sample)});
    for(let start=0;start<pads.length;start+=18){
      const section=pads.slice(start,start+18);
      let body=heading(15,43,390,'Ustun osti tugunlari · Hisob va qo‘shimcha po‘lat',drawn+' / '+pads.length+' ta chizildi')+
        rect(15,50,390,10,ink);
      const cols=[['Taglik',19],['Ustun',26],['Yuk',31],['η',20],['L talab',23],['L bor',23],['Oraliq',23],
        ['1 · dona',20],['2 · dona',20],['kg',22],['Chizma yoki birinchi ogohlantirish',163]];
      function cells(y,values,head=false){
        let x=15,out='';
        cols.forEach(([,w],i)=>{
          out+=mid(x+w/2,y,values[i],3.25,head?white:i===10&&values[i]!=='TU-01'?red:ink,head||i===0,w-2);
          x+=w;
        });
        return out;
      }
      body+=cells(56.4,cols.map(([label])=>label),true);
      section.forEach((p,i)=>{
        const [a,b]=p.lines,y=60+8.7*i;
        body+=group('joint-row',rect(15,y,390,8.7,!p.draw?apricot:i%2?pale:white)+cells(y+5.5,
          [p.label,p.columnId,p.control||'—',number(p.ratio),fmt(p.anchor),fmt(p.available),number(p.clear),
           a?.count??'—',b?.count??'—',p.draw?fmt(a.mass+b.mass):'—',p.draw?'TU-01':p.issues[0]])+
           seg(15,y+8.7,405,y+8.7,line,.2),p.id);
      });
      body+=rect(15,220,390,10,pale)+text(18,226.6,'Qo‘shimcha po‘lat · Barcha chizilgan tugunlar',3.6,green,true)+
        end(402,226.6,fmt(mass)+' kg',4,ink,true)+notes(15,238,390,[
          'η — ustun osti kesimida N va ikki o‘qdagi momentlar bo‘yicha eng katta nisbat. 1 dan yuqori qiymat mezondan oshgan. Yuk — tegishli birikma.',
          'L talab va L bor — ankerlash uchun zarur hamda mavjud uzunlik, mm. Oraliq — yuqori to‘r va ustun sterjeni orasidagi eng kichik sof masofa, mm.',
          '1 — pastga uzaytirilgan sterjenlar. 2 — qo‘shimcha xomutlar. Chizilmagan tugunlarning massasi jamiga kiritilmagan. Barcha izohlar dasturda.'
        ]);
      pages.push({title:'Tugunlar jadvali',caption:(start+1)+'–'+(start+section.length)+' / '+pads.length,body});
    }
    return pages.map(({title,caption,body},i)=>{
      const code='TU-'+index(i+1);
      return {title,code,svg:stamp(v.report.building,name||'Nomsiz loyiha',title,code,i+1,pages.length,caption,body)};
    });
  }
  globalThis.JeyaJoint=Object.freeze({run,bars,detail,sheets});
})();
