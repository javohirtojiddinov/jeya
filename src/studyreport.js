/* Standalone, script-free structural review. Coordinates are A3 millimetres.
   Tables keep demands from ONE section and combination together. */
(() => {
  'use strict';
  const clean=x=>String(x??'').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const esc=x=>clean(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const fmt=(n,d=2)=>{
    if(n==null)return '—';
    if(!Number.isFinite(n))throw Error('Hisobotdagi sonni tekshiring.');
    return String(+n.toFixed(d)).replace('.',',');
  };
  const steel=dia=>dia==null?'Topilmadi':'4Ø'+fmt(dia);
  const num=i=>String(i).padStart(2,'0');
  const ink='#173932',muted='#506c66',green='#096b54',lime='#c0ef72',blue='#20679b',warn='#a93d0f',
    line='#ccdbd5',white='#fff',tint='#f1f7f4',amber='#fff1e8';
  const rect=(x,y,w,h,color)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+color+'"/>';
  // Estimate advance widths to shorten unusually long labels only.
  function length(s){
    let w=0;
    for(const c of s)w+=/[iIl1,.: ’‘·]/.test(c) ? .36 : /[MW@]/.test(c) ? .99 : /[0-9]/.test(c) ? .6 : /[A-Z]/.test(c) ? .74 : .58;
    return w;
  }
  function text(x,y,value,size=3.5,color=ink,bold=false,max=Infinity,end=false){
    let str=clean(value);
    if(length(str)*size>max){
      size=Math.max(size*.8,max/length(str));
      if(length(str)*size>max){
        const a=Array.from(str).slice(0,Math.ceil(max/size/.36));
        while(a.length&&(length(a.join(''))+1)*size>max)a.pop();
        str=a.join('')+'…';
      }
    }
    return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'"'+
      (end?' text-anchor="end"':'')+(bold?' font-weight="700"':'')+'>'+esc(str)+'</text>';
  }
  const right=(x,y,v,size,color,bold,w)=>text(x,y,v,size,color,bold,w,true);
  const caption=(x,y,title,tail='',width=390)=>text(x,y,title,4.2,green,true,width*.7)+
    right(x+width,y,tail,3.1,muted,false,width*.45)+rect(x,y+3,width,.28,line);
  const pair=(x,y,w,key,value,color=ink)=>text(x,y,key,3.5,muted,false,w*.6)+right(x+w,y,value,3.6,color,true,w*.4);
  function cards(y,items){
    const w=390/items.length;
    return items.map(([key,v,sub,color],i)=>{
      const x=15+w*i,c=color||green;
      return rect(x,y,w-2,25,c===warn?amber:tint)+rect(x,y,1,25,c)+text(x+5,y+6,key,3.1,c,true,w-10)+
        text(x+5,y+15,v,6.4,ink,true,w-10)+text(x+5,y+21,sub,3,muted,false,w-10);
    }).join('');
  }
  function graph(svg,x,y,w){
    // Limit scale and coordinates to this group without inheriting text styles.
    return '<g transform="translate('+x+' '+y+') scale('+w/720+')">'+svg+'</g>';
  }
  function stamp(name,title,section,i,total,body){
    const code='KR / '+num(i)+'  ·  '+num(total);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" '+
      'role="img" font-family="Arial, sans-serif"><title>'+esc(name)+' · '+esc(title)+' · '+code+'</title>'+
      rect(0,0,420,297,white)+rect(12,10,16,16,lime)+
      '<path d="M14 15l6-3.5 6 3.5-6 3.5zM14 17l2.5 1.4v2l3.5 2 3.5-2v-2L26 17v4.5L20 25l-6-3.5z" fill="'+ink+'"/>'+
      text(31,18,'JEYA',6,ink,true)+text(31,24,'PROJECT',3.2,green,true)+rect(55,10,.3,16,line)+
      text(61,14,name,3.5,muted,true,241)+text(61,24,title,7.2,ink,true,241)+
      rect(306,9,102,19,ink)+text(311,16,'KONSTRUKTIV TAHLIL',3,lime,true)+
      text(311,23,section,4,white,true,90)+right(403,16,'A3',3,white,true)+rect(12,31,396,.45,ink)+body+
      rect(12,273,396,.35,ink)+rect(15,278,1,9,warn)+text(20,281,'Dastlabki hisob. Qurilish uchun yaroqsiz.',3.5,warn,true)+
      text(20,287,'Yuklar, seysmik parametrlar va kesimlarni vakolatli muhandis mustaqil tekshirishi zarur.',3.1,muted)+
      right(405,281,code,4.7,ink,true)+right(405,287,'JEYA PROJECT   /   IV',2.8,muted,true)+'</svg>';
  }
  function table(y,headers,rows,pitch=8){
    const total=headers.reduce((n,c)=>n+c[1],0);
    function row(values,top,head,even){
      let x=15,s=rect(15,top,390,head?9:pitch,head?ink:even?tint:white);
      for(const [i,[,weight]] of headers.entries()){
        const width=weight*390/total,value=values[i],v=Array.isArray(value)?value[0]:value;
        const color=head?white:Array.isArray(value)?value[1]:ink;
        s+=text(i?x+width-2:x+2,top+(head?5.9:pitch/2+1.2),v,head?3.1:3.35,color,head||!i,width-3.5,!!i);
        x+=width;
      }
      return s;
    }
    return row(headers.map(h=>h[0]),y,true)+rows.map((v,i)=>row(v,y+9+i*pitch,false,i%2)).join('')+
      rect(15,y+9+rows.length*pitch,390,.25,line);
  }
  function lines(x,y,content,color=muted,size=3.4,w=380){
    return content.map((v,i)=>text(x,y+i*6.5,v,size,color,false,w)).join('');
  }
  const max=(list,key)=>Math.max(...list.map(r=>r[key]));
  const drift=n=>fmt(n*100,5);
  function overview(r){
    const p=r.params,f=r.frame,chosen=r.combos.reduce((a,c)=>Math.max(c.ux,c.uy)>Math.max(a.ux,a.uy)?c:a);
    const bad=r.members.filter(m=>!m.design.currentOK).length,none=r.members.filter(m=>!m.design.dia).length;
    const n=r.input.nodes.length,fixed=r.input.nodes.filter(v=>v.fixed).length;
    const count=kind=>r.members.filter(m=>m.kind===kind).length;
    return cards(37,[
      ['HISOB MODELI',r.levels.length+' qavat',n+' ta tugun  ·  '+fixed+' ta tayanch'],
      ['KARKAS',r.members.length+' ta element',count('column')+' ta ustun  ·  '+count('beam')+' ta rigel'],
      ['SEYSMIK OG‘IRLIK',fmt(r.weight)+' kN','W = G + ψQ',blue],
      ['JORIY ARMATURA',bad+' ta mos kelmadi',none?'Nomzodsiz kesim  ·  '+none+' ta':'Har bir kesimga nomzod topildi',bad||none?warn:green]
    ])+
    caption(15,72,'Karkasning siljishi','Kombinatsiya  ·  '+chosen.id,230)+
    graph(JeyaDiagrams.frame(r,chosen.id,null,'drift'),15,78,230)+
    caption(253,72,'Hisob uchun berilgan qiymatlar','',152)+
    [
      ['Har qavatning hisob maydoni',fmt(r.area)+' m²'],
      ['Karkasdan tashqari doimiy yuk',fmt(p.dead,4)+' kN/m²'],
      ['Muvaqqat yuk',fmt(p.live,4)+' kN/m²'],
      ['Betonning hajmiy og‘irligi',fmt(p.density,4)+' kN/m³'],
      ['Jami doimiy yuk  G',fmt(r.dead)+' kN'],
      ['Jami muvaqqat yuk  Q',fmt(r.live)+' kN'],
      ['Elastiklik moduli  E',fmt(p.E,4)+' GPa'],
      ['Puasson koeffitsiyenti  ν',fmt(p.nu,5)],
      ['Beton  fcd  /  po‘lat  fyd',fmt(p.fcd,4)+' / '+fmt(p.fyd,4)+' MPa'],
      ['Ustun kesimi  b × h',fmt(f.cw*1000)+' × '+fmt(f.cd*1000)+' mm'],
      ['Rigel kesimi  b × h',fmt(f.bw*1000)+' × '+fmt(f.bh*1000)+' mm'],
      ['Himoya qatlami  /  xomut Ø',fmt(f.cover)+' / '+fmt(f.tieDia)+' mm'],
      ['Eng kichik sof masofa',fmt(p.gap)+' mm'],
      ['Eng kam armatura ulushi',fmt(p.minRatio*100,5)+' %']
    ].map(([k,v],i)=>pair(253,84+i*9.9,152,k,v)).join('')+
    caption(15,229,'Model va yuk uzatilishi','Chiziqli elastik hisob  ·  3D')+
    lines(15,240,[
      'Euler–Bernulli sterjenlari to‘liq kesim bilan hisoblandi. Har tugunda 6 ta erkinlik darajasi bor. Tayanchlar va tugunlar bikr. Qattiq qavat diski qabul qilinmagan.',
      'Qavat maydoni 80 × 80 to‘rda eng yaqin rigellarga ajratildi va aniq kontur maydoniga keltirildi. Yuk har rigel o‘qi bo‘ylab tekis taqsimlandi.',
      'Karkasning o‘z og‘irligi modeldagi hajmdan olinib, element o‘qi bo‘ylab yoyildi. Barcha qavatlar uchun bir xil sirt yuklari qabul qilindi.'
    ])+rect(15,258,390,11,amber)+text(18,265,'Nazorat  ·  '+r.warnings.length+' ta qayd',3.4,warn,true,70)+
      text(90,265,r.warnings.slice(0,2).join('  ·  ')||'Natijalar berilgan model va yuklarga bog‘liq.',3.2,warn,false,310);
  }
  const levelColumns=[['Qavat',22],['H, m',24],['W, kN',34],['Fx, kN',30],['Fy, kN',30],['Vx, kN',30],['Vy, kN',30],
    ['ux, mm',29],['uy, mm',29],['Δx/h, %',32],['Δy/h, %',32]];
  const levelRow=v=>[v.floor,fmt(v.z,3),fmt(v.weight),fmt(v.fx),fmt(v.fy),fmt(v.vx),fmt(v.vy),fmt(v.ux,3),fmt(v.uy,3),drift(v.driftX),drift(v.driftY)];
  function seismic(r){
    const p=r.params,u=r.levels;
    const peaks=[['ux','X · SILJISH'],['uy','Y · SILJISH'],['driftX','X · QAVATLARARO NISBAT'],['driftY','Y · QAVATLARARO NISBAT']].map(([key,label])=>{
      const c=r.combos.reduce((a,b)=>b[key]>a[key]?b:a);
      return [label,key.startsWith('drift')?drift(c[key])+' %':fmt(c[key],3)+' mm','Eng katta qiymat  ·  '+c.id,blue];
    });
    return graph(JeyaDiagrams.seismic(r),15,37,205)+caption(229,42,'Ekvivalent statik kuchlar','',176)+
      pair(229,54,176,'Muvaqqat yuk ulushi  ψ',fmt(p.psi,5))+
      pair(229,64,176,'Balandlik darajasi  k',fmt(p.k,5))+
      pair(229,74,176,'Koeffitsiyentlar  Cx / Cy',fmt(p.cx,6)+' / '+fmt(p.cy,6))+
      pair(229,84,176,'Taglikdagi kesuvchi kuch  Vx / Vy',fmt(r.baseX)+' / '+fmt(r.baseY)+' kN',blue)+
      pair(229,94,176,'Eng katta Δ/h  X / Y',drift(max(u,'driftX'))+' / '+drift(max(u,'driftY'))+' %',blue)+
      rect(229,100,176,16,tint)+text(233,110,'V = C × W      ·      Fi = V × Wi Hiᵏ / Σ(Wj Hjᵏ)',4.5,green,true)+
      lines(229,125,[
        'X va Y alohida hisoblandi. Cx va Cy foydalanuvchi kiritgan qiymatlar.',
        'Sath og‘irligida rigel yuki ikki tugunga teng bo‘linadi.',
        'Ustun og‘irligi yuqori tugunga biriktiriladi.',
        'Ekvivalent statik hisobda javob spektri va tasodifiy',
        'ekssentrisitet tekshirilmagan. Δ/h me’yor bilan solishtirilmagan.'
      ],muted,3.5,176)+caption(15,172,'Qavatlar bo‘yicha kuch va siljishlar','Alohida X va Y yuk holatlari')+
      table(179,levelColumns,u.slice(0,8).map(levelRow),8)+
      (u.length<=3?caption(15,220,'Barcha kombinatsiyalar bo‘yicha maksimumlar','To‘liq birikmalar jadvaliga qarang')+cards(227,peaks):'')+
      lines(15,261,[
        'F — sathga qo‘yilgan kuch. V — mazkur va yuqoridagi sathlar kuchlarining yig‘indisi. H — sath balandligi. W — sathning seysmik og‘irligi.',
        'u — sath tugunlaridagi eng katta mutlaq siljish. Δ/h — ustma-ust tugunlar siljishlari farqi modulining qavat balandligiga eng katta nisbati.'
      ]);
  }

  const comboColumns=[['Birikma',42],['G',21],['Q',21],['X',21],['Y',21],['ux, mm',30],['uy, mm',30],['uz, mm',30],['Δx/h, %',32],['Δy/h, %',32]];
  const comboRow=v=>[v.id,fmt(v.G,5),fmt(v.Q,5),fmt(v.X,5),fmt(v.Y,5),fmt(v.ux,3),fmt(v.uy,3),fmt(v.uz,3),drift(v.driftX),drift(v.driftY)];
  const tag=m=>m.floor+'-qavat · '+m.label;
  const eta=v=>v>1&&v<1.0005?'>1':fmt(v,3);
  function combinations(r){
    // Focus on the as-drawn reinforcement. Fall back to a trial if spacing
    // disqualifies every current section before any demand can be checked.
    const active=r.members.filter(m=>m.design.currentCritical);
    const pool=active.length?active:r.members.filter(m=>m.design.critical);
    const score=m=>active.length?(m.design.currentRatio??Infinity):m.design.ratio;
    const m=pool.length?pool.reduce((a,b)=>score(b)>score(a)?b:a):r.members[0];
    const d=m.design,c=d.currentCritical||d.critical,id=c?.caseId??r.combos[0].id;
    const dia=d.currentCritical?m.currentDia:d.dia;
    const status=d.currentOK?'Mezon bajarildi':d.currentReason||'Mezon bajarilmadi';
    const sample=c?tag(m)+'  ·  '+id+'  ·  '+steel(dia):'Tanlov mezonlari bajarilmadi';
    return graph(JeyaDiagrams.member(r,m.id,id),15,37,192)+
      caption(216,42,'Nazorat kesimi',sample,189)+
      pair(216,54,189,'Element o‘qi bo‘yicha masofa  x',fmt(c?.x,4)+' m')+
      pair(216,63,189,'Bo‘ylama kuch  N',fmt(c?.N)+' kN')+
      pair(216,72,189,'Momentlar  My / Mz',fmt(c?.My)+' / '+fmt(c?.Mz)+' kN·m')+
      pair(216,81,189,'Shu N dagi  My,Rd / Mz,Rd',fmt(c?.MyRd)+' / '+fmt(c?.MzRd)+' kN·m')+
      pair(216,90,189,'Joriy armatura  /  η',steel(m.currentDia)+'  /  '+eta(d.currentRatio),d.currentOK?green:warn)+
      pair(216,99,189,'Nomzod  /  η (umumiy maksimum)',steel(d.dia)+'  /  '+eta(d.ratio),d.dia?green:warn)+
      rect(216,105,189,11,d.currentOK?tint:amber)+text(220,112,status,3.3,d.currentOK?green:warn,true,181)+
      lines(216,125,[
        'η — bo‘ylama kuch va ikki yo‘nalishdagi egilish mezonlarining kattasi.',
        'Egilish uchun |My| / My,Rd(N) + |Mz| / Mz,Rd(N) olindi.',
        'Momentlar bir xil kesim va yuk birikmasiga tegishli.',
        'N musbat bo‘lsa, kesim siqiladi. x element boshidan o‘lchanadi.'
      ],muted,3.5,189)+caption(15,162,'Yuk kombinatsiyalari','G va Q — vertikal yuklar   ·   X va Y — seysmik kuchlar')+
      table(169,comboColumns,r.combos.slice(0,9).map(comboRow),8.2)+
      lines(15,261,[
        'Har elementda 9 ta kesim tekshirildi. Rigelda Vz = 0 nuqtasi va ikki o‘qli egilish nisbatining oraliqdagi eng katta qiymati ham hisoblandi.',
        'G tarkibiga karkasning o‘z og‘irligi kiradi. Koeffitsiyentlar loyiha uchun tekshirilishi kerak. Birikmalarning me’yoriy to‘liqligini muhandis tekshiradi.'
      ]);
  }

  const reactionColumns=[['Tayanch',55],['Fx, kN',44],['Fy, kN',44],['Fz, kN',44],['Mx, kN·m',50],['My, kN·m',50],['Mz, kN·m',50]];
  const modeColumns=[['Shakl',28],['Davr, s',35],['Chastota, Hz',44],['X ulushi, %',42],['Y ulushi, %',42],['X jami, %',42],['Y jami, %',42]];
  function modesAndReactions(r,add){
    const modes=r.raw?.modes||[];
    let x=0,y=0;
    const modeRows=modes.map((v,i)=>{
      x+=v.massX;y+=v.massY;
      return [i+1,fmt(v.period,5),fmt(1/v.period,4),fmt(v.massX*100,4),fmt(v.massY*100,4),fmt(x*100,4),fmt(y*100,4)];
    });
    const total=c=>Object.values(c.reactions).reduce((s,a)=>s+a[2],0);
    const c=r.combos.reduce((a,b)=>Math.abs(total(b))>Math.abs(total(a))?b:a);
    const rows=Object.entries(c.reactions).map(([id,a])=>[id,...a.map(t=>fmt(t,3))]);
    const h=modes.length?129:44,limit=modes.length?12:22;
    let body=modes.length?caption(15,41,'Erkin tebranishlar','Gorizontal samarali massa ulushlari')+
      table(48,modeColumns,modeRows.slice(0,6),8)+
      lines(15,113,[
        'Tugunlarning X va Y bo‘yicha jamlangan massalari olindi. Vertikal va aylanma inersiya kiritilmadi. Ulushlar har yo‘nalish uchun alohida jamlanadi.',
        'Davrlar ekvivalent statik kuchlarni belgilamaydi. Spektral tahlil va tebranish shakllarini birlashtirish bajarilmagan.'
      ]):'';
    body+=caption(15,h,'Tayanch reaksiyalari  ·  '+c.id,'Global o‘qlar   ·   ΣFz = '+fmt(total(c))+' kN')+
      table(h+7,reactionColumns,rows.slice(0,limit),8)+
      lines(15,253,[
        'Jadvalda tayanchlardagi vertikal reaksiyalar yig‘indisining moduli eng katta bo‘lgan kombinatsiya ko‘rsatilgan.',
        'Qolgan kombinatsiyalarning tayanch reaksiyalari va har bir element uchlaridagi mahalliy kuchlar CSV jadvaliga kiritilgan.'
      ]);
    add(modes.length?'Tebranish davrlari va tayanch reaksiyalari':'Tayanch reaksiyalari','Hisob natijalari',body);
    continuation(add,'Tayanch reaksiyalari  ·  '+c.id,reactionColumns,rows.slice(limit));
  }

  const scheduleColumns=[['Element',28],['O‘q',13],['L, m',20],['Joriy',22],['η joriy',22],['Holat',25],['Nomzod',25],['As, mm²',27],
    ['η yangi',21],['Birikma',34],['x, m',23],['N, kN',27],['My, kN·m',31],['Mz, kN·m',31]];
  function scheduleRow(m){
    const d=m.design,c=d.critical||d.currentCritical,col=d.currentOK?green:warn;
    return [m.label,m.axis,fmt(m.length,3),steel(m.currentDia),[eta(d.currentRatio),col],
      [d.currentOK?'Mos':'Mos emas',col],[d.dia?steel(d.dia):'Yo‘q',d.dia?green:warn],
      fmt(d.area,1),eta(d.ratio),c?.caseId||'—',fmt(c?.x,3),fmt(c?.N),fmt(c?.My),fmt(c?.Mz)];
  }
  function schedules(r,add){
    for(const floor of r.levels){
      const members=r.members.filter(m=>m.floor===floor.floor);
      sections(members,26,(group,offset)=>{
        const start=offset+1,stop=offset+group.length,s=r.suggestion;
        const selection=r.canApply?'Umumiy nomzod   ·   Ustun '+steel(s.columnDia)+'   /   Rigel '+steel(s.beamDia):'Guruh bo‘yicha armaturani qo‘llash yopiq';
        add(floor.floor+'-qavat · Bo‘ylama armatura','Elementlar  '+start+'–'+stop+' / '+members.length,
          caption(15,40,'Bir qatorda bitta kesim',selection)+
          table(47,scheduleColumns,group.map(scheduleRow),6.95)+
          lines(15,244,[
            'U — ustun. R — rigel. L — o‘qlar orasidagi hisob uzunligi. Holat faqat joriy to‘rtta sterjenning kesim va joylashuv mezonlariga tegishli. Talab η ≤ 1.',
            'Nomzod — alohida elementga mos birinchi diametr. As — to‘rtta sterjenning jami yuzasi. Kuchlar nomzodga tegishli. Nomzod topilmasa, joriy kesim ko‘rsatiladi.',
            'To‘rtta simmetrik sterjen, fck ≤ 50 MPa deb olindi. Ø12, 14, 16, 18, 20, 22, 25, 28 va 32 mm tekshirildi. Bir xil guruh uchun barcha kesimlarga mos diametr izlandi.',
            'Kesuvchi kuch, buralish, ikkinchi tartib ta’siri, barqarorlik, yoriq, ankerlash, xomut va seysmik plastiklik bo‘yicha tekshiruvlar alohida talab qilinadi.'
          ],muted,3.25));
      });
    }
  }
  function sections(items,n,fn){for(let i=0;i<items.length;i+=n)fn(items.slice(i,i+n),i)}
  function continuation(add,title,headers,rows){
    sections(rows,25,items=>add(title,'Davomi',caption(15,42,'Jadval davomi')+table(49,headers,items,8)));
  }
  function sheets(r,projectName){
    const pages=[],add=(title,section,body)=>pages.push({title,section,body});
    const name=clean(projectName)||'Nomsiz loyiha';
    add('Karkasning hisob modeli','Umumiy ma’lumot',overview(r));
    add('Seysmik yuklar va siljishlar','Statik tahlil',seismic(r));
    continuation(add,'Qavatlar bo‘yicha kuch va siljishlar',levelColumns,r.levels.slice(8).map(levelRow));
    modesAndReactions(r,add);
    add('Yuklar va kesimdagi kuchlar','Yuk kombinatsiyalari',combinations(r));
    continuation(add,'Yuk kombinatsiyalari',comboColumns,r.combos.slice(9).map(comboRow));
    schedules(r,add);
    if(r.warnings.length>2||length(r.warnings.join('  ·  '))>95)
      sections(r.warnings,23,(items,i)=>add('Hisob bo‘yicha qaydlar','Nazorat',caption(15,42,'Muhandis tekshirishi kerak bo‘lgan holatlar')+
        items.map((msg,j)=>rect(15,49+j*9.5,390,9.5,j%2?tint:white)+text(17,55+j*9.5,i+j+1,3.5,warn,true)+
          text(31,55+j*9.5,msg,3.4,ink,false,371)).join('')));
    return pages.map((p,i)=>stamp(name,p.title,p.section,i+1,pages.length,p.body));
  }
  function html(r,name){
    return '<!doctype html><html lang="uz"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<title>'+esc(name)+' · JEYA Project · Konstruktiv tahlil</title><style>'+
      '@page{size:A3 landscape;margin:0}body{margin:0;background:#dce7e2}article{margin:24px auto;max-width:420mm;background:white;box-shadow:0 2px 15px #15342618}'+
      'article>svg{width:100%;height:auto;display:block}@media print{body{background:white}article{margin:0;box-shadow:none;width:420mm;break-inside:avoid}'+
      'article>svg{width:420mm;height:297mm}article+article{break-before:page}}</style><body>'+
      sheets(r,name).map(s=>'<article>'+s+'</article>').join('')+'</body></html>';
  }

  // One schema, record type in column A. Only actual numbers remain unquoted.
  function cell(v){
    if(v==null)return '';
    if(typeof v==='number'){
      if(!Number.isFinite(v))throw Error('Eksportda sonli qiymat kutilgan edi.');
      return String(+v.toPrecision(13)).replace('.',',');
    }
    const s=clean(v),guard=/^[\s\u200b-\u200f\uFEFF]*[=+@\-＝＋＠－]/u.test(s)?"'":'';
    return '"'+guard+s.replaceAll('"','""')+'"';
  }
  function csv(r){
    const fields={type:'Yozuv',id:'ID',combo:'Birikma',floor:'Qavat',label:'Belgi',x:'Kesim x (m)',q:'Pastga q (kN/m)',
      N:'N (kN)',Vy:'Vy (kN)',Vz:'Vz (kN)',T:'T (kN·m)',My:'My (kN·m)',Mz:'Mz (kN·m)',
      fx:'Global Fx (kN)',fy:'Global Fy (kN)',fz:'Global Fz (kN)',mx:'Global Mx (kN·m)',my:'Global My (kN·m)',mz:'Global Mz (kN·m)',
      dia:'4 ta sterjen Ø (mm)',area:'As (mm²)',ratio:'η',MyRd:'My,Rd (kN·m)',MzRd:'Mz,Rd (kN·m)',
      G:'G',Q:'Q',X:'X',Y:'Y',ux:'ux (mm)',uy:'uy (mm)',uz:'uz (mm)',dx:'Δx/h (%)',dy:'Δy/h (%)',
      z:'H (m)',weight:'W (kN)',vx:'Vx (kN)',vy:'Vy (kN)',period:'Davr (s)',massX:'Massa X (%)',massY:'Massa Y (%)',
      value:'Qiymat',unit:'Birlik',note:'Izoh'};
    const keys=Object.keys(fields),rows=[];
    const put=o=>rows.push(keys.map(k=>cell(o[k])).join(';'));
    put(fields);
    put({type:'Cheklov',note:'Dastlabki hisob. Qurilish uchun yaroqsiz. Mahalliy N siqilishda musbat. Ichki kuchlar element boshidan hisoblangan.'});
    const param=(id,value,unit)=>put({type:'Parametr',id,value,unit});
    for(const [key,unit] of Object.entries({E:'GPa',nu:'',density:'kN/m³',dead:'kN/m²',live:'kN/m²',psi:'',cx:'',cy:'',k:'',
      fcd:'MPa',fyd:'MPa',gap:'mm',minRatio:'ulush'}))param(key,r.params[key],unit);
    for(const key of ['cover','tieDia'])param(key,r.frame[key],'mm');
    for(const key of ['cw','cd','bw','bh'])param(key,r.frame[key]*1000,'mm');
    for(const key of ['area','weight','dead','live','baseX','baseY'])param('Bino · '+key,r[key],key==='area'?'m²':'kN');
    for(const note of r.warnings)put({type:'Nazorat',note});
    for(const v of r.levels)put({...v,type:'Qavat',dx:v.driftX*100,dy:v.driftY*100,note:'Alohida X va Y yuk holatlari'});
    for(const [i,v] of (r.raw?.modes||[]).entries())put({type:'Tebranish',id:i+1,period:v.period,massX:100*v.massX,massY:100*v.massY});
    for(const c of r.combos){
      put({...c,type:'Kombinatsiya',combo:c.id,dx:c.driftX*100,dy:c.driftY*100,note:'Mutlaq maksimumlar'});
      for(const [id,[fx,fy,fz,mx,my,mz]] of Object.entries(c.reactions))put({type:'Tayanch',combo:c.id,id,fx,fy,fz,mx,my,mz});
    }
    for(const m of r.members){
      const o={floor:m.floor,label:m.label,id:m.id},d=m.design;
      for(const {id:combo} of r.combos){
        const v=m.results[combo];
        put({...o,type:'Boshlanish',combo,x:0,q:v.q,...v.start});
        put({...o,type:'Tugash',combo,x:m.length,q:v.q,...v.end});
      }
      put({...o,type:'Maksimum',...m.envelope,note:'Mutlaq maksimumlar mustaqil. Ularni bir kesimda jamlamang.'});
      put({...o,type:'Joriy',...d.currentCritical,combo:d.currentCritical?.caseId,dia:m.currentDia,
        area:Math.PI*m.currentDia**2,ratio:d.currentRatio,note:d.currentOK?'Kesim mezoniga mos':d.currentReason});
      put({...o,type:'Nomzod',...d.critical,combo:d.critical?.caseId,dia:d.dia,area:d.area,ratio:d.ratio,
        note:d.reason||'Alohida element uchun. Faqat N, My va Mz.'});
    }
    for(const [label,dia] of [['Ustun',r.suggestion.columnDia],['Rigel',r.suggestion.beamDia]])
      put({type:'Guruh',label,dia,note:!dia?'Mos diametr yo‘q':r.canApply?'Umumiy nomzod':'Modelga qo‘llash yopiq'});
    return '\uFEFF'+rows.join('\r\n')+'\r\n';
  }
  globalThis.JeyaStudyReport=Object.freeze({sheets,html,csv});
})();
