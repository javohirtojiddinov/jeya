/* Site engineering review. Each page is an independent A3 SVG in mm.
   Service loads stay separate from unsigned response spectrum peaks.
   All project text passes through the same SVG-safe formatter. */
(() => {
  'use strict';
  const ink='#173932',muted='#506c66',green='#096b54',lime='#c0ef72',blue='#20679b',
    warn='#a93d0f',line='#ccdbd5',white='#fff',tint='#f1f7f4',amber='#fff1e8',paper='#f7faf9';
  const clean=v=>String(v??'').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const escape=v=>clean(v).replace(/[<>&'"]/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'})[c]);
  const number=(v,d=2)=>{
    if(v==null)return '—';
    if(!Number.isFinite(v))throw Error('Hisobotdagi sonlarni tekshiring.');
    const s=v&&(+v.toFixed(d)===0||Math.abs(v)>=1e7)?v.toExponential(2):String(+v.toFixed(d));
    return s.replace('.',',');
  };
  const percent=(v,d=2)=>number(v*100,d)+' %';
  const unit=(v,u,d)=>v==null?'—':number(v,d)+' '+u;
  const code=i=>String(i).padStart(2,'0');
  const px=v=>+v.toFixed(4);
  const rect=(x,y,w,h,c)=>'<rect x="'+px(x)+'" y="'+px(y)+'" width="'+px(w)+'" height="'+px(h)+'" fill="'+c+'"/>';
  const rule=(x,y,u,v,c=line,w=1,dotted=false)=>'<path d="M'+px(x)+' '+px(y)+' L'+px(u)+' '+px(v)+'" stroke="'+c+'" stroke-width="'+w+'"'+(dotted?' stroke-dasharray="5 4"':'')+'/>';
  const dot=(x,y,r,c,bg=white)=>'<circle cx="'+px(x)+'" cy="'+px(y)+'" r="'+r+'" stroke="'+bg+'" stroke-width="1.2" fill="'+c+'"/>';
  function width(s){
    let n=0;
    for(const c of s)n+=/[iIl1,.: ’‘·]/.test(c) ? .36 : /[MW@%]/.test(c) ? 1 : /[0-9]/.test(c) ? .61 : /[A-Z]/.test(c) ? .76 : .59;
    return n;
  }
  function text(x,y,value,size=3.5,c=ink,bold=false,max=Infinity,anchor='start'){
    let str=clean(value);
    if(width(str)*size>max){
      size=Math.max(.83*size,max/width(str));
      if(width(str)*size>max){
        let span=1,short='';
        for(const ch of str){
          span+=width(ch);
          if(span*size>max)break;
          short+=ch;
        }
        str=short+'…';
      }
    }
    return '<text x="'+px(x)+'" y="'+px(y)+'" fill="'+c+'" font-size="'+px(size)+'" text-anchor="'+anchor+'"'+
      (bold?' font-weight="700"':'')+'>'+escape(str)+'</text>';
  }
  const right=(x,y,v,s,c,b,w)=>text(x,y,v,s,c,b,w,'end');
  const center=(x,y,v,s,c,b,w)=>text(x,y,v,s,c,b,w,'middle');
  const caption=(x,y,title,tail='',w=390)=>text(x,y,title,4.2,green,true,tail?w*.58:w)+
    right(x+w,y,tail,3.2,muted,false,w*.4)+rect(x,y+3,w,.28,line);
  const pair=(x,y,w,k,v,c=ink)=>text(x,y,k,3.5,muted,false,w*.57)+right(x+w,y,v,3.7,c,true,w*.42);
  const lines=(x,y,items,w=390,c=muted)=>items.map((s,i)=>text(x,y+i*6.2,s,3.4,c,false,w)).join('');
  function cards(items){
    const d=390/items.length;
    return items.map(([k,v,t,c=green],i)=>{
      const x=15+d*i;
      return rect(x,37,d-2,24,c===warn?amber:tint)+rect(x,37,1,24,c)+
        text(x+5,43.5,k,3,c,true,d-9)+text(x+5,51.5,v,6,ink,true,d-9)+text(x+5,58,t,3,muted,false,d-9);
    }).join('');
  }
  const svg=(title,content)=>'<svg xmlns="http://www.w3.org/2000/svg" width="720" height="400" viewBox="0 0 720 400" role="img" aria-label="'+
    escape(title)+'" font-family="Arial, sans-serif">'+rect(0,0,720,400,paper)+text(20,30,title,18,ink,true,380)+
    rule(20,44,700,44)+content+'</svg>';
  const graph=(content,x=15,y=67,w=215)=>'<g transform="translate('+x+' '+y+') scale('+(w/720)+')">'+content+'</g>';
  const palette=['#e0caa0','#b9cda6','#e3ae89','#a4bec3','#c9c0ad','#dbc194'];

  // Balance very long layer names across two lines, including unbroken words.
  function layerLabel(name,y,color){
    const letters=Array.from(clean(name)),total=width(letters);
    if(total<18)return text(398,y+13,name,13,color,true,200);
    let split=0,w=0;
    while(w<total/2)w+=width(letters[split++]);
    return [letters.slice(0,split),letters.slice(split)].map((chars,i)=>
      text(398,y+7+10*i,chars.join(''),Math.min(10,198/width(chars)),color,true)).join('');
  }

  // The vertical profile uses true layer thicknesses. Pad width is schematic.
  function profile(g){
    const p=g.config,depth=p.layers.reduce((d,l)=>d+l.thickness,0);
    const y=z=>68+z/depth*257;
    let layers='',z=0;
    const n=p.layers.length,h=Math.min(54,262/n);
    for(const [i,l] of p.layers.entries()){
      const top=y(z),bottom=y(z+=l.thickness),key=code(i+1),c=palette[i%palette.length];
      layers+=rect(79,top,257,bottom-top,c)+rule(79,top,336,top,white);
      if(bottom-top>17)layers+=text(90,(top+bottom)/2+4,key,12,ink,true);
      const ty=70+i*h;
      layers+=rect(360,ty,28,18,c)+center(374,ty+13,key,11,ink,true)+
        layerLabel(l.name,ty,i===g.layerIndex?green:ink)+
        right(699,ty+13,unit(l.thickness,'m',3),13,ink,true,94);
      if(h>=36)layers+=text(398,ty+30,'M = '+unit(l.modulus,'MPa',3)+'   ·   '+unit(l.bearing,'kPa'),12,muted,false,300);
    }
    for(let i=0;i<=5;i++){
      const top=y(depth*i/5);
      layers+=right(61,top+4,number(depth*i/5,3),12,muted,false,52)+rule(66,top,79,top,muted);
    }
    const slabTop=y(p.depth-p.thickness),slabBase=y(p.depth);
    layers+=rule(78,68,78,325,muted)+rule(78,68,336,68,ink,2)+
      rect(187,53,36,slabTop-53,ink)+rect(131,slabTop,148,slabBase-slabTop,ink)+
      rule(131,slabBase,279,slabBase,ink,2);
    if(p.water<=depth)layers+=rule(79,y(p.water),336,y(p.water),blue,2.6,true)+dot(333,y(p.water),4,blue);
    return svg('Grunt kesimi',right(700,30,n+' qatlam  ·  '+unit(depth,'m',3),13,green,true,283)+
      text(20,60,'Z, m ↓',11,muted,true)+text(360,60,'QATLAM',11,muted,true)+right(700,60,'QALINLIK',11,muted,true)+layers+
      rule(20,340,700,340)+rect(20,354,16,10,ink)+text(45,363,'Taglik chuqurligi  '+unit(p.depth,'m',3),12,ink,true,245)+
      rule(325,359,348,359,blue,2,true)+text(357,363,'Sizot suvi  '+unit(p.water,'m',3)+(p.water>depth?'  ·  kesimdan pastda':''),12,blue,true,340)+
      text(20,386,'Chuqurlik yer sathidan pastga o‘lchanadi. Taglik eni sxematik ko‘rsatilgan.',12,muted,false,676));
  }

  function spectrum(s){
    const p=s.config,points=p.points,modes=s.modes;
    const xMax=points.at(-1)[0],yMax=Math.max(.001,...points.map(v=>v[1]))*1.08;
    const x=t=>68+611*t/xMax,y=a=>232-161*a/yMax;
    let chart=right(700,30,p.method+'  ·  '+modes.length+' ta shakl',13,green,true,262);
    for(let i=0;i<=5;i++){
      const a=x(xMax*i/5),b=y(yMax*i/5);
      chart+=rule(a,71,a,232,line,1,true)+rule(68,b,679,b,line,1,true)+
        center(a,251,number(xMax*i/5,4),12,muted,false,72)+right(57,b+4,number(yMax*i/5,4),12,muted,false,50);
    }
    const curve=points.map(([t,v])=>px(x(t))+','+px(y(v))).join(' ');
    chart+=rule(68,71,68,232,muted)+rule(68,232,679,232,muted)+text(20,60,'Sa, g',12,ink,true)+
      right(702,268,'T, s',12,ink,true)+
      '<polyline fill="none" stroke="'+green+'" stroke-width="3" stroke-linejoin="round" points="'+curve+'"/>';
    if(points.length<44)for(const [t,v] of points)chart+=dot(x(t),y(v),3.6,green);
    for(const m of modes)chart+=rule(x(m.period),y(m.sa),x(m.period),232,blue,1,true)+dot(x(m.period),y(m.sa),3.8,blue);
    chart+=rule(68,268,94,268,green,3)+text(103,272,'Berilgan spektr',12,green,true)+
      dot(297,268,4,blue)+text(308,272,'Tebranish davrlari',12,blue,true)+rule(20,284,700,284)+
      text(20,306,'Jami samarali massa',14,ink,true)+right(700,306,'Maqsad  '+percent(p.target),12,muted,true,190);
    for(const [i,[axis,val,c]] of [['X',s.massX,green],['Y',s.massY,blue]].entries()){
      const top=320+i*29;
      chart+=text(21,top+12,axis,13,c,true)+rect(66,top,529,15,line)+rect(66,top,529*Math.min(1,val),15,c)+
        rule(66+529*p.target,top-4,66+529*p.target,top+19,ink,2)+
        right(698,top+13,percent(val,3),14,val+1e-10<p.target?warn:c,true,99);
    }
    return svg('Javob spektri',chart+text(20,388,'Shtrix chiziqlar hisobga olingan shakllarning davrlarini bildiradi.',12,muted,false,680));
  }

  function sheet(code,title,group,name,body){
    return {code,title,svg:'<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" '+
      'role="img" font-family="Arial, sans-serif"><title>'+escape(code+' · '+name+' · '+title)+'</title>'+
      rect(0,0,420,297,white)+rect(12,10,16,16,lime)+
      '<path d="M14 15l6-3.5 6 3.5-6 3.5zM14 17l2.5 1.4v2l3.5 2 3.5-2v-2L26 17v4.5L20 25l-6-3.5z" fill="'+ink+'"/>'+
      text(31,18,'JEYA',6,ink,true)+text(31,24,'PROJECT',3.2,green,true)+rect(55,10,.3,16,line)+
      text(61,14,name,3.5,muted,true,241)+text(61,24,title,7.2,ink,true,241)+rect(306,9,102,19,ink)+
      text(311,16,'MUHANDISLIK HISOBI',3,lime,true)+text(311,23,group,4,white,true,90)+right(403,16,'A3',3,white,true)+
      rect(12,31,396,.45,ink)+body+rect(12,273,396,.35,ink)+rect(15,278,1,9,warn)+
      text(20,281,'Dastlabki hisob. Qurilish uchun yaroqsiz.',3.5,warn,true)+
      text(20,287,'Namuna uchun olingan grunt va spektr shartli. Geologik hisobot, hisobiy yuklar va me’yorlarni loyiha muhandisi tekshirishi kerak.',3.1,muted,false,330)+
      right(405,281,code,4.7,ink,true)+right(405,287,'JEYA PROJECT   /   V',2.8,muted,true)+'</svg>'};
  }
  function table(y,columns,rows,pitch=8,x0=15,w=390){
    const total=columns.reduce((n,c)=>n+c[1],0);
    const draw=(row,index)=>{
      const head=index<0,top=head?y:y+9+index*pitch;
      let x=x0,s=rect(x0,top,w,head?9:pitch,head?ink:index%2?tint:white);
      for(const [i,[,weight]] of columns.entries()){
        const span=w*weight/total,cell=row[i],[v,c]=Array.isArray(cell)?cell:[cell,ink];
        s+=text(i?x+span-2:x+2,top+(head?5.8:pitch/2+1.1),v,head?3.1:3.4,
          head?white:c,head||!i||c===warn,span-3.7,i?'end':'start');
        x+=span;
      }
      return s;
    };
    return draw(columns.map(c=>c[0]),-1)+rows.map(draw).join('')+rect(x0,y+9+pitch*rows.length,w,.28,line);
  }
  function chunks(values,size,fn){
    for(let i=0;i<values.length;i+=size)fn(values.slice(i,i+size),i);
  }
  function more(add,title,columns,rows){
    chunks(rows,24,group=>add(title,'Jadval davomi',caption(15,41,title)+table(47,columns,group,8.5)));
  }
  function geology(g,review,add){
    const p=g.config,layers=p.layers,layer=layers[g.layerIndex];
    const columns=[['Qatlam',157],['Yuqori, m',33],['Quyi, m',33],['Qalinlik, m',32],['γ, kN/m³',40],['γsat, kN/m³',40],['M, MPa',36],['R, kPa',39]];
    let z=0;
    const rows=layers.map((l,i)=>{
      const top=z;z+=l.thickness;
      return [[code(i+1)+'  ·  '+l.name,i===g.layerIndex?green:ink],...[top,z,l.thickness,l.gamma,l.gammaSat,l.modulus,l.bearing].map(v=>number(v,4))];
    });
    const deep=unit(z,'m',3);
    const body=cards([
      ['GRUNT KESIMI',deep,layers.length+' ta qatlam'],
      ['SIZOT SUVI',unit(p.water,'m',3),'Yer sathidan pastda',blue],
      ['TAYANCH QATLAM',code(g.layerIndex+1)+(width(layer.name)<14?'  ·  '+layer.name:'-qatlam'),'R = '+unit(layer.bearing,'kPa',3)],
      ['TAGLIK SATHI',unit(p.depth,'m',3),'Chuqurlik D']
    ])+graph(profile(g))+caption(239,73,'Hisob ma’lumotlari','',166)+
      pair(239,86,166,'Taglik B × L',number(p.width,3)+' × '+unit(p.length,'m',3))+
      pair(239,96,166,'Taglik qalinligi',unit(p.thickness,'m',3))+
      pair(239,106,166,'Taglik maydoni',unit(p.width*p.length,'m²',4))+
      pair(239,116,166,'Samarali tabiiy bosim',unit(g.overburden,'kPa',3))+
      pair(239,126,166,'G‘ovak suvi bosimi',unit(g.pore,'kPa',3),blue)+
      pair(239,136,166,'Cho‘kish chegarasi',unit(p.limit,'mm',3))+
      text(239,150,'GEOLOGIK MA’LUMOT MANBASI',3,green,true)+
      text(239,158,width(clean(review.geologySource))>45?'To‘liq manba hisob qaydlarida berilgan.':review.geologySource||'Kiritilmagan. Grunt ma’lumotlarini tasdiqlang.',3.6,ink,true,166)+
      lines(239,170,['Barcha tayanchlar uchun bitta grunt kesimi qo‘llandi.',
        'M — siqilish moduli. R — ruxsat etilgan samarali bosim.',
        'γ va γsat — tabiiy va suvga to‘yingan holatdagi hajmiy og‘irlik.'],166)+
      caption(15,196,'Qatlamlarning fizik va mexanik ko‘rsatkichlari','Chuqurlik yer sathidan o‘lchanadi')+
      table(202,columns,rows.slice(0,7),7.9);
    add('Muhandislik geologiyasi','Grunt kesimi',body);
    more(add,'Grunt qatlamlari',columns,rows.slice(7));
  }
  function pads(g,add,rc){
    const p=g.config,review=g.pads.filter(a=>a.status!=='within').length;
    const columns=[['Taglik',22],['Tayanch',34],['N, kN',26],['Mx, kN·m',28],['My, kN·m',28],['ex, mm',23],['ey, mm',23],
      ['qmin, kPa',29],['qmax, kPa',29],['R, kPa',22],['qmax / R',27],['s, mm',25],['Holat',40]];
    const rows=g.pads.map(a=>{
      const state=a.overlap?'Kesishuv':!a.contact?'Kontakt to‘liq emas':a.status!=='within'?'Tekshiring':'Oshmadi';
      return [a.label,a.id,number(a.N),number(a.Mx),number(a.My),
        number(a.ex==null?null:a.ex*1000,1),number(a.ey==null?null:a.ey*1000,1),
        number(a.qmin),number(a.qmax),number(a.bearing),[a.ratio>1&&a.ratio<1.0005?'>1':number(a.ratio,3),a.ratio>1?warn:ink],
        [number(a.settlement,3),a.settlement>p.limit?warn:ink],[state,a.status==='within'?green:warn]];
    });
    chunks(rows,16,(items,offset)=>{
      const first=offset+1,last=offset+items.length;
      const body=cards([
        ['XIZMAT YUKI',p.liveFactor===1?'G + Q':p.liveFactor?'G + '+number(p.liveFactor,4)+'Q':'G','Seysmik cho‘qqilar kiritilmagan'],
        ['ENG KATTA BOSIM',unit(g.maxPressure,'kPa'),g.maxPressure==null?'Hisob to‘liq emas':'To‘liq kontaktli tagliklarda',g.maxPressure==null||g.pads.some(a=>a.ratio>1)?warn:green],
        ['ENG KATTA CHO‘KISH',unit(g.maxSettlement,'mm',3),g.maxSettlement==null?'Hisob to‘liq emas':'Barcha tagliklar ichida',g.maxSettlement==null||g.maxSettlement>p.limit?warn:blue],
        ['TEKSHIRISH KERAK',review+' / '+rows.length,'Tayanchlar soni',review?warn:green]
      ])+caption(15,72,'Taglik ostidagi samarali bosim va cho‘kish',first+'–'+last+'  /  '+rows.length+' ta taglik')+
        table(78,columns,items,8.45)+
        lines(15,232,[
          'N — taglik sathidagi samarali tik kuch. Mx va My uchun gorizontal reaksiyalarning yelkasi hisobga olindi. ex va ey — natijaviy kuchning markazdan siljishi.',
          'To‘liq kontakt bo‘lmasa bosim va cho‘kish keltirilmaydi. Chiziqcha qiymat yo‘qligini bildiradi. Tekshirilgan chegaralar qmax ≤ R va s ≤ '+unit(p.limit,'mm',3)+'.',
          'Cho‘kish qatlamlar bo‘yicha taxminiy baholandi. Sof bosimning chuqurlik bo‘yicha tarqalishida ikki vertikal birlikka bir gorizontal birlik olindi.',
          rc?.elastic?'Elastik tayanchlar. ZT varaqlarida turg‘unlik, PT varaqlarida taglik armaturasi va TU varaqlarida tugunlar keltirilgan.':rc?'Taglik egilishi va bosib ezish uchun PT varaqlarini ko‘ring. Sirpanish hamda zamin va bino o‘zaro ta’sirini alohida tekshiring.':'Poydevor tagligining egilishi, teshib o‘tilishi, sirpanishi, zaminning seysmik holati va o‘zaro ta’sir alohida tekshirilishi zarur.'
        ])+rect(15,256,390,12,amber)+text(19,263.5,'Xizmat yuki ostidagi natijalar taglikning yakuniy o‘lchamlari yoki armaturasi uchun tasdiq bermaydi.',3.6,warn,true,380);
      add('Alohida poydevorlar hisobi','Xizmat yuklari',body);
    });
  }
  function response(s,review,add){
    const p=s.config,cover=s.covered?green:warn;
    const body=cards([
      ['X BO‘YICHA ASOS KUCHI',unit(s.baseX,'kN'),'Modal natija',green],
      ['Y BO‘YICHA ASOS KUCHI',unit(s.baseY,'kN'),'Modal natija',blue],
      ['MASSA ULUSHI  ·  X / Y',percent(s.massX)+' / '+percent(s.massY),'Maqsad  '+percent(p.target),cover],
      ['BIRLASHTIRISH',p.method,s.modes.length+' ta tebranish shakli']
    ])+graph(spectrum(s))+caption(239,73,'Spektr qiymatlari','',166)+
      pair(239,85,166,'Sa nuqtalari',p.points.length)+
      pair(239,95,166,'So‘nish nisbati',percent(p.damping,3))+
      pair(239,105,166,'Hisoblangan / so‘ralgan shakllar',s.modes.length+' / '+p.count)+
      pair(239,115,166,'Massa mezoni',s.covered?'Qamrov yetarli':'Ulush yetarli emas',cover)+
      text(239,128,'SPEKTR MANBASI',3,green,true)+
      text(239,136,width(clean(review.spectrumSource))>45?'To‘liq manba hisob qaydlarida berilgan.':review.spectrumSource||'Kiritilmagan. Hisobiy spektrni tekshiring.',3.6,ink,true,166)+
      lines(239,148,['Sa — g birliklaridagi spektral psevdo-tezlanish.',
        'Oraliq qiymatlar chiziqli interpolyatsiya bilan topildi.',
        'X va Y yo‘nalishlari alohida hisoblandi. Javoblar ishorasiz.',
        'Cho‘qqilar bir vaqtda yuz bermasligi mumkin.',
        'Seysmik yuklar uchun mahalliy me’yoriy tekshiruv zarur.'],166);
    const columns=[['Qavat',24],['Sath, m',26],['Fx, kN',34],['Fy, kN',34],['Vx, kN',34],['Vy, kN',34],
      ['ux, mm',34],['uy, mm',34],['Δx / h, %',36],['Δy / h, %',36]];
    const rows=s.levels.map(l=>[l.floor,number(l.z,3),number(l.fx),number(l.fy),number(l.vx),number(l.vy),number(l.ux,3),number(l.uy,3),
      number(l.driftX*100,5),number(l.driftY*100,5)]);
    add('Spektral seysmik tahlil','Gorizontal ta’sir',body+
      caption(15,195,'Qavatlar bo‘yicha maksimal javoblar','F — qavat kuchi  ·  V — qavatdagi kesuvchi kuch')+
      table(201,columns,rows.slice(0,5),8)+lines(15,259,[
        'u — tugunlardagi eng katta gorizontal siljish. Δ/h — qo‘shni qavatlar orasidagi eng katta nisbiy siljish. Qavat kuchlarining cho‘qqilari arifmetik qo‘shilmaydi.',
        'Spektral natijalar poydevor va bo‘ylama armatura hisobiga avtomatik qo‘shilmaydi.'
      ]));
    more(add,'Qavatlar bo‘yicha spektral javoblar',columns,rows.slice(5));
  }


  function modes(s,add){
    const columns=[['Shakl',25],['T, s',39],['f, Hz',35],['Sa, g',35],['X, %',34],['Y, %',34],['Σ X, %',34],['Σ Y, %',34],['Vx, kN',39],['Vy, kN',39]];
    let cx=0,cy=0;
    const rows=s.modes.map(m=>{
      cx+=m.massX;cy+=m.massY;
      return [m.index,number(m.period,6),number(1/m.period,4),number(m.sa,6),
        ...[m.massX,m.massY,cx,cy].map(v=>number(v*100,4)),number(m.baseX,3),number(m.baseY,3)];
    });
    const pts=s.config.points,pc=[['№',16],['T, s',38],['Sa, g',42]];
    const pointRows=pts.map(([t,a],i)=>[i+1,number(t,7),number(a,7)]);
    function grid(top,values,perCol){
      let html='';
      const columnWidth=392/Math.ceil(values.length/perCol);
      chunks(values,perCol,(v,i)=>{html+=table(top,pc,v,7.8,15+columnWidth*i/perCol,columnWidth-2)});
      return html;
    }
    add('Modal natijalar va spektr nuqtalari','Tebranish shakllari',
      caption(15,41,'Tebranish davrlari va samarali massa ulushlari','Har bir shaklning asosdagi kesuvchi kuchi')+
      table(47,columns,rows.slice(0,12),8)+
      caption(15,164,'Kiritilgan spektr nuqtalari',pts.length+' ta qiymat  ·  T o‘sish tartibida')+
      grid(171,pointRows.slice(0,28),Math.min(7,Math.ceil(pts.length/Math.min(4,Math.ceil(pts.length/7)))))+
      lines(15,245,[
        'T — tebranish davri. f — chastota. X va Y — shaklning samarali massa ulushlari. Σ X va Σ Y — shu shaklgacha jamlangan ulushlar.',
        'Hisobda gorizontal tugun massalari olindi. Vertikal va aylanma inersiya kiritilmagan. Asos kuchlari '+s.config.method+' usuli bilan birlashtirildi.',
        'So‘nish nisbati spektr ordinatalarini qayta hisoblamaydi. Berilgan Sa qiymatlari tanlangan so‘nishga mos bo‘lishi lozim.',
        'Kiritilgan samarali massa maqsadi mahalliy me’yorlarga mosligi bo‘yicha avtomatik tekshirilmaydi.'
      ]));
    more(add,'Tebranish davrlari va massa ulushlari',columns,rows.slice(12));
    chunks(pointRows.slice(28),100,group=>add('Kiritilgan spektr nuqtalari','Jadval davomi',
      caption(15,41,'Davr va psevdo-tezlanish','T o‘sish tartibida')+grid(48,group,25)));
  }

  function factors(review,add){
    if(!review.region||!review.soil||!review.factors?.length)return;
    const roman=['','I','II','III','IV'];
    const cols=[['Shakl',30],['Davr T, s',56],['Aniqlash usuli',90],['Boshlang‘ich Wᵢ',56],['Quyi chegara',46],['Chegaralangan Wᵢ',58]];
    const values=review.factors.map(m=>[m.index,number(m.period,6),m.interpolated?'Chiziqli interpolyatsiya':'Jadval',
      number(m.raw,6),number(m.minimum,3),[number(m.value,6),m.value>m.raw?warn:green]]);
    const body=cards([
      ['MINTAQA INDEKSI',roman[review.region],'Foydalanuvchi tanlovi'],
      ['GRUNT TOIFASI',roman[review.soil],'Seysmik xossalar bo‘yicha'],
      ['QUYI CHEGARA',number(review.factors[0].minimum,3),'38-band bo‘yicha'],
      ['TEBRANISH SHAKLLARI',values.length+' ta','Hisob modelidan',blue]
    ])+caption(15,72,'Wᵢ koeffitsiyentlari','ShNQ 2.01.03-26  ·  38-band, 9-jadval')+
      table(78,cols,values.slice(0,15),8.3)+
      rect(15,217,390,12,amber)+text(19,225,'Wᵢ o‘lchovsiz koeffitsiyent. U Sa (g) o‘rniga ishlatilmaydi va yuklarga avtomatik qo‘shilmaydi.',3.7,warn,true,378)+
      lines(15,239,[
        'Dastur oraliq davrlar uchun 9-jadvaldagi ikki qo‘shni qiymat orasida chiziqli interpolyatsiya qiladi. 2 s va undan katta davrlar uchun jadvalning oxirgi satri olindi.',
        '38-banddagi quyi chegara qo‘llandi. 39-bandda nazarda tutilgan istisno ishlatilmadi. Mintaqa indeksi va grunt toifasini muhandis mustaqil tekshirishi kerak.',
        'Bu ma’lumotnoma elastik javob spektridan alohida berildi. Qiymatlar bo‘yicha avtomatik muvofiqlik xulosasi chiqarilmaydi.',
        'Rasmiy manba  ·  https://lex.uz/uz/docs/-8540314'
      ]);
    add('Spektral koeffitsiyentlar','ShNQ 2.01.03-26',body);
    more(add,'Spektral koeffitsiyentlar',cols,values.slice(15));
  }

  // Long remarks and user-provided references must survive line and page breaks.
  function wrap(s,max){
    const rows=[];
    let words='',w=0;
    for(const ch of clean(s)){
      if(w+width(ch)>max){
        const space=words.lastIndexOf(' '),cut=space>0?space:words.length;
        rows.push(words.slice(0,cut));words=words.slice(cut).trim();
        w=width(words);
      }
      words+=ch;w+=width(ch);
    }
    if(words)rows.push(words);
    return rows;
  }
  function norms(review,warnings,add){
    const all=review.items||[],count=all.filter(item=>item.checked).length;
    for(let offset=0;offset<Math.max(1,all.length);offset+=10){
      const group=all.slice(offset,offset+10);
      let body=cards([
        ['HUJJATLAR',all.length+' ta','Loyihadagi qaydlar'],
        ['TANISHILGAN',count+' ta','Foydalanuvchi belgilagan',blue],
        ['KO‘RIB CHIQILMAGAN',all.length-count+' ta','Ro‘yxatdagi hujjatlar',count<all.length?warn:green]
      ])+caption(15,72,'Me’yorlar bo‘yicha nazorat ro‘yxati',all.length>10?(offset+1)+'–'+(offset+group.length)+'  /  '+all.length+' ta hujjat':'Batafsil ma’lumot dasturda');
      for(const [i,item] of group.entries()){
        const y=79+14.6*i;
        body+=rect(15,y,390,14.6,i%2?tint:white)+text(17,y+6,item.code,3.6,ink,true,55)+
          text(17,y+11.3,item.effective||item.domain,3,muted,false,55)+
          text(77,y+6,item.title,3.4,ink,true,275)+text(77,y+11.3,[item.clause,item.note].filter(Boolean).join(' · '),3.15,muted,false,275)+
          right(402,y+8.3,item.checked?'Tanishilgan':'Ko‘rilmagan',3.5,item.checked?green:warn,true,43);
      }
      body+=caption(15,234,'Nazorat doirasi',warnings.length+' ta hisob qaydi')+
        lines(15,244,[
          'Belgi faqat hujjat bilan tanishilganini bildiradi. Me’yorlar bajarilgani yoki loyiha tasdiqlangani haqida xulosa berilmaydi.',
          'Hujjatning amaldagi tahriri, o‘zgartirishlari va obyektga tatbiq etilishini loyiha muhandisi rasmiy manbalardan aniqlashi kerak.',
          'Manba havolalari va bandlar dasturdagi me’yorlar ro‘yxatida berilgan. Chizmalar va hisoblar alohida ko‘rib chiqiladi.'
        ]);
      add('ShNQ va QMQ hujjatlari','Me’yorlar',body);
    }
    const rows=[];
    for(const [part,msg] of warnings){
      for(const [i,line] of wrap(msg,94).entries())rows.push([i?'':part,line]);
    }
    chunks(rows,22,group=>{
      add('Hisob bo‘yicha qaydlar','Nazorat',
        caption(15,42,'Loyiha muhandisi tekshirishi kerak bo‘lgan holatlar')+
        group.map(([part,issue],i)=>rect(15,49+i*9.5,390,9.5,i%2?tint:white)+
          text(17,55+i*9.5,part,3.5,warn,true,53)+text(74,55+i*9.5,issue,3.4,ink,false,329)).join(''));
    });
  }

  function sheets(report,ground,seismic,review,projectName,rc){
    const pages=[],fullName=[clean(projectName),clean(review.site)].filter(Boolean).join(' · ')||'Nomsiz loyiha';
    const name=width(fullName)<68?fullName:width(clean(projectName))<68&&clean(projectName)||'Loyiha nomi hisob qaydlarida';
    const add=(title,group,body)=>pages.push(sheet('H-'+code(pages.length+1),title,group,name,body));
    geology(ground,review,add);
    pads(ground,add,rc);
    response(seismic,review,add);
    modes(seismic,add);
    factors(review,add);
    const warnings=[];
    for(const [part,items] of [['Me’yorlar',review.notes],['Karkas',report.warnings],['Zamin',ground.warnings],['Spektr',seismic.warnings],['Taglik RC',rc?.warnings]])
      for(const msg of items||[])warnings.push([part,msg]);
    if(!review.region||!review.soil){
      if(!warnings.some(([,msg])=>/W[iᵢ].*tanlanmagan/.test(msg)))
        warnings.push(['Me’yorlar','Wᵢ uchun mintaqa yoki grunt toifasi tanlanmagan.']);
    }
    if(name!==fullName)warnings.push(['Loyiha',fullName]);
    for(const [label,value,limit] of [['Geologiya',review.geologySource,45],['Spektr',review.spectrumSource,45]])
      if(width(clean(value))>limit)warnings.push([label,value]);
    // Group recurring flags by message. An overlap pair is already counted
    // in ground.warnings, and each affected row has a separate status.
    const flags=new Map();
    for(const pad of ground.pads)if(!pad.overlap)for(const issue of pad.issues||[]){
      if(!flags.has(issue))flags.set(issue,[]);
      flags.get(issue).push(pad.label);
    }
    for(const [issue,labels] of flags)chunks(labels,25,part=>warnings.push(['Taglik',part.join(', ')+' · '+issue]));
    norms(review,warnings,add);
    return pages;
  }
  globalThis.JeyaSitePages=Object.freeze({profile,spectrum,sheets});
})();
