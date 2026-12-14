/* ZT pages. The frame and foundation are compared at matching support ids.
   All lengths in the rendering layer are paper mm at 100% A3. */
(()=>{
  'use strict';
  const {stamp,ink,green,muted,line,white,pale,red,apricot,blue,clean,fmt,index,
    rect,seg,dot,group,text,end,mid,heading,pair,notes,vert}=JeyaWorking.paper;
  function value(x,d=2){
    if(x==null)return '—';
    if(!Number.isFinite(x))throw Error('Zamin hisobi natijasini tekshiring.');
    return Math.abs(x)>=1e7||(x&&+x.toFixed(d)===0)?x.toExponential(2).replace('.',','):fmt(x,d);
  }
  const ratio=x=>x>1&&x<1.0005?'>1':value(x,3);
  const notice=msg=>rect(15,244,390,10,apricot)+text(18,250.5,msg,3.35,red,true,384);
  const row=(y,fill)=>rect(15,y,390,12,fill);
  const label=(x,y,title,w)=>text(x,y,title,3.2,white,true,w);
  const right=(x,y,title,w)=>end(x,y,title,3.2,white,true,w);
  const datum=(x,y,v,w,c=ink)=>end(x,y,v,3.6,c,true,w);

  function diagram(v){
    const g=v.ground.config;
    let s=heading(15,41,134,'Tayanch modeli','Shartli kesim');
    s+=rect(24,63,116,48,pale)+seg(24,63,140,63,green,.45);
    for(let x=25;x<139;x+=5)s+=seg(x,64,x-2,66,green,.2);
    s+=rect(74,49,16,34,'#c0d7cf',ink,.42)+rect(39,83,86,9,'#c0d7cf',ink,.42)+
      seg(82,47,82,94,muted,.22,'3 1 .5 1')+dot(82,63,1.8,ink)+dot(82,92,1.8,green)+
      text(27,60,'±0,000',3.1,green,true)+text(95,60,'Karkas tuguni',3.1,ink,true)+
      text(95,76,'Qattiq bog‘lanish',3.1,ink,false)+seg(94,75,83,75,muted)+
      vert(32,63,29,value(g.depth,3)+' m',7);
    for(let x=44;x<=120;x+=19){
      const path=[[0,0],[0,2],[-2,3],[2,5],[-2,7],[2,9],[0,10],[0,12]];
      for(let j=1;j<path.length;j++){
        const [a,b]=path[j-1],[c,d]=path[j];
        s+=seg(x+a,92+b,x+c,92+d,green,.47);
      }
      s+=seg(x-4,104,x+4,104,ink,.52);
      for(let j=-2;j<=4;j+=2)s+=seg(x+j,104,x+j-2,106,muted);
    }
    return group('spring-model',s+notes(15,119,134,[
      'Taglik markazida 3 siljish va 3 burilish prujinasi.',
      'Chiziqli model siqilish va tortilishda bir xil ishlaydi.',
      'Taglik uzilsa, bir tomonlama tutashuv hisobi kerak.'
    ]));
  }

  function overview(v){
    const a=v.stability,c=a.config,g=v.ground.config;
    let s=diagram(v)+heading(160,41,245,'Zamin va tayanch parametrlari',c.mode==='auto'?'ks · qatlamlar bo‘yicha':'ks · qo‘lda kiritilgan');
    const left=[
      ['Taglik B × L, m',value(g.width,3)+' × '+value(g.length,3)],
      ['Vertikal bikrlik ks, kN/m³',value(a.ks)],
      ['Gorizontal kh, kN/m³',value(a.kh)],
      ['Kx = Ky, kN/m',value(a.k[0])],['Kz, kN/m',value(a.k[2])],
      ['Krx, kN·m/rad',value(a.k[3])],['Kry, kN·m/rad',value(a.k[4])],['Krz, kN·m/rad',value(a.k[5])],
      ['G ga qo‘shilgan sof yuk, kN',value(a.preload)]
    ],rightCol=[
      ['Ichki ishqalanish φI',value(c.phi)+'°'],['Tutashuvchanlik cI, kPa',value(c.cohesion)],
      ['Taglik ishqalanishi δf',value(c.friction)+'°'],
      ['Taglik ostida γI, kN/m³',value(a.gamma)],['Tabiiy bosim q₀, kPa',value(v.ground.overburden)],
      ['Suv chuqurligi, m',value(g.water,3)],['Xavf-xatar toifasi',['II','III','IV'][c.category-2]],
      ['Koeffitsiyentlar γc / γn',value(a.gammaC)+' / '+value(a.gammaN)],
      ['Hisob shartlari',c.confirmed?'Belgilangan':'Tasdiqlanmagan']
    ];
    left.forEach(([key,val],i)=>{
      const y=52+i*7.8;
      if(i%2===0)s+=rect(160,y-5.1,245,7.8,pale);
      s+=pair(163,y,112,key,val)+pair(287,y,115,...rightCol[i],i===8&&!c.confirmed?red:ink);
    });
    s+=seg(281,47,281,117,line)+text(160,125,'Manba',3.2,muted,true)+
      text(179,125,c.source||'Manba kiritilmagan',3.2,ink,false,226);
    const drift=(report,key)=>Math.max(...report.levels.map(l=>l[key]));
    const data=['ux','uy'].map(key=>[drift(a.fixed,key),drift(v.report,key)]);
    const peak=Math.max(...data.flat(),1e-12);
    s+=heading(15,143,134,'Karkas siljishi','Eng katta |u|, mm')+
      rect(15,151,6,3,blue)+text(23,154,'Qattiq tayanch',3.3,ink,true)+
      rect(78,151,6,3,green)+text(86,154,'Elastik tayanch',3.3,ink,true);
    data.forEach((set,i)=>{
      const y=162+i*24;
      let bars=text(16,y+10,i?'Y':'X',4.5,ink,true)+seg(26,y,26,y+16,muted);
      set.forEach((n,j)=>{
        const color=j?green:blue;
        bars+=rect(26,y+1+j*8,85*n/peak,5.5,color)+datum(148,y+5+j*8,value(n,3),34,color);
      });
      s+=group('frame-peak',bars,i?'Y':'X');
    });
    s+=notes(15,216,134,[
      'X va Y statik yuklari alohida yechilgan.',
      'Har qavatdagi ustun tepalari solishtiriladi.',
      'Spektr hisobi qattiq tayanchda alohida bajariladi.',
      'Dinamik grunt ta’siri bu modelga kirmaydi.'
    ]);
    s+=heading(160,143,245,'Hisob chegaralari','SHNQ 2.02.01-24');
    const sections=[
      ['01   Prujinalar','A = B × L. Siljish qattiqliklari kh A, kh A va ks A. Burilish qattiqliklari ks A L²/12, ks A B²/12 va kh A (B² + L²)/12.',
        'Sof yuk taglik, ustuncha va qayta to‘ldirish og‘irligidan suv ko‘tarishi hamda q₀ A ni ayirish orqali topiladi.'],
      ['02   Gruntning yuk ko‘tarishi','141, 142, 150-bandlar va 12-jadval. Faqat X = Y = 0 kombinatsiyalari. Har ikki o‘q uchun H to‘liq olinadi.',
        'Tekis taglik, teng yon yuk, barqaror bir jinsli grunt va drenaj sharoitlarini geotexnik tekshiradi.'],
      ['03   Sirpanish va ag‘darilish','Sirpanishda faqat taglik ishqalanishi olinadi. Yon bosim va gruntning passiv qarshiligi kiritilmagan.',
        'Chetga nisbatan momentlar taqqoslanadi. Umumiy turg‘unlik va sirpanish sirtlari alohida tekshiriladi.'],
      ['04   Seysmik ta’sir','Gorizontal statik kombinatsiyalar dastlabki baho beradi. Spektr cho‘qqilari ularga qo‘shilmaydi.',
        '447–451-bandlar bo‘yicha seysmik yuk ko‘tarish tekshiruvi alohida talab etiladi.']
    ];
    sections.forEach(([title,...items],i)=>{
      const y=155+22.5*i;
      s+=text(160,y,title,3.8,green,true)+notes(160,y+6,245,items,ink);
    });
    return s+notice('Hisob chiziqli va dastlabki. Grunt xossalari, kontakt, suv sathi va yuklar mustaqil tekshirilishi kerak.');
  }

  function reactionRows(v,items,peak){
    const f=v.ground.config.liveFactor;
    let s=heading(15,41,390,'Xizmat yukida tayanch reaksiyasi va cho‘kish','G + '+value(f,3)+' Q')+
      rect(15,48,6,3,blue)+text(23,51,'Qattiq tayanch',3.3,ink,true)+
      rect(76,48,6,3,green)+text(84,51,'Elastik tayanch',3.3,ink,true)+
      end(405,51,'Chiziq uzunligi |Rz| ga mutanosib. Ishora qiymat yonida saqlanadi.',3.25,muted,false,238)+
      row(55,ink)+label(18,62.5,'Taglik',18)+label(42,62.5,'|Rz|  /  0 – '+value(peak,1)+' kN',82);
    const headers=['Rz qatt., kN','Rz elast., kN','ΔRz, kN','−uz, mm','q₁, kPa','q₂, kPa','s₁, mm','s₂, mm'];
    headers.forEach((name,j)=>s+=right(157+35*j,62.5,name,33));
    items.forEach(({pad:p,fixed:a,flex:b,uz},i)=>{
      const y=67+i*12,r=a.reaction[2],t=b.reaction[2];
      let item=row(y,i%2?pale:white)+text(18,y+7.4,p.label,3.65,ink,true,20)+seg(42,y+1,42,y+11,muted)+
        rect(42,y+2,77*Math.abs(r)/(peak||1),3.4,blue)+rect(42,y+6.6,77*Math.abs(t)/(peak||1),3.4,green);
      [r,t,t-r,-uz,a.qmax,b.qmax,a.settlement,b.settlement].forEach((n,j)=>{
        item+=datum(157+35*j,y+7.4,value(n,j===3||j>5?3:2),32,n==null?red:[blue,green,ink,green,blue,green,blue,green][j]);
      });
      s+=group('support-compare',item,p.id);
    });
    return s+seg(15,212,405,212)+notes(15,220,390,[
      'Rz — karkasga ta’sir etuvchi vertikal reaksiya. ΔRz elastik va qattiq tayanch reaksiyalari ayirmasi. −uz elastik tugunning pastga siljishini bildiradi.',
      '1 — qattiq tayanch, 2 — elastik tayanch. q — burchaklardagi eng katta bosim, s — qatlamlar bo‘yicha taxminiy cho‘kish. Chiziqcha hisoblanmagan natijani bildiradi.',
      'Elastik tugun siljishi prujina yechimidan, cho‘kish esa grunt qatlamlarining siqilishidan olingan. Ularni qo‘shmang.'
    ],ink)+notice('Qattiq tayanchning siljishi nolga teng. Undagi s₁ karkasga qayta uzatilmagan cho‘kish bahosidir. Xizmat yukini hisobiy kombinatsiyalar bilan aralashtirmang.');
  }

  function envelope(items){
    let s=heading(15,41,390,'Talabning qarshilikka nisbati va belgilovchi kombinatsiyalar','Hisobiy yuklar')+
      text(15,51,'Yuk ko‘tarish bo‘yicha N va Rd bitta kombinatsiyaga tegishli. Har bir mezon uchun eng katta nisbat alohida olinadi.',3.25,muted,false,382)+
      row(55,ink)+label(18,62.5,'Taglik',18)+right(68,62.5,'N, kN',27)+right(100,62.5,'Rd, kN',29)+
      label(105,62.5,'O‘q',10)+right(401,62.5,'Nazorat',35);
    ['Yuk ko‘tarish','Sirpanish','Ag‘darilish X','Ag‘darilish Y'].forEach((name,j)=>{
      s+=mid(148+60*j,62.5,name,3.2,white,true,56);
    });
    items.forEach(({pad:p},i)=>{
      const y=67+i*12,c=p.cases.find(t=>t.id===p.controlB&&t.gravity),review=p.status!=='within';
      let item=row(y,i%2?pale:white)+text(18,y+7.4,p.label,3.65,ink,true,20)+
        datum(68,y+7.4,value(c?.N),27)+datum(100,y+7.4,value(c?.capacity),29)+mid(108,y+7.4,c?.axis||'—',3.45,muted,true,10);
      const ids=[p.controlB,p.controlS,p.controlX,p.controlY];
      [p.bearing,p.slide,p.edgeX,p.edgeY].forEach((n,j)=>{
        const x=118+60*j,flag=n==null||n>1;
        item+=seg(x,y+2,x,y+10,line)+datum(x+19,y+7.4,ratio(n),17,flag?red:ink)+
          text(x+23,y+7.4,ids[j]||'—',3.3,muted,false,35);
      });
      item+=datum(401,y+7.4,review?'Tekshiring':'Dastlabki',39,review?red:muted);
      s+=group('stability-envelope',item,p.id);
    });
    return s+seg(15,212,405,212)+notes(15,219,390,[
      'Yuk ko‘tarish — N / Rd. Rd = γc Nu / γn. X va Y bo‘yicha keltirilgan tomonlar hisoblanadi. Kichikroq qarshilikka mos o‘q ko‘rsatiladi.',
      'Sirpanish — H γn / (N tan δf γc). Ag‘darilish — X cheti uchun 2 |My| / (N B), Y cheti uchun 2 |Mx| / (N L). Gorizontal yuklar bu uchta nisbatga kiritilgan.',
      'Nisbat 1 dan oshsa, talab hisoblangan qarshilikdan yuqori. Chiziqcha qiymat mavjud emasligini bildiradi. Ogohlantirishlarni alohida tekshiring.'
    ],ink)+notice('Ag‘darilish ko‘rsatkichi 1 dan kichik bo‘lganda ham qisman uzilish mumkin. Sirpanish va ag‘darilish bo‘yicha baholar seysmik turg‘unlikni tasdiqlamaydi.');
  }

  const governing=(a,key)=>a.pads.reduce((max,p)=>p[key]!=null&&(!max||p[key]>max[key])?p:max,null);
  // Trace the largest available gravity ratio, always on a single combination.
  function trace(a){
    const p=governing(a,'bearing');
    if(!p)return '';
    const c=p.cases.find(t=>t.id===p.controlB&&t.gravity);
    if(!c)throw Error('Yuk ko‘tarishni belgilovchi kombinatsiya topilmadi.');
    const fields=[
      ['N, kN',c.N],['H, kN',c.H],['Yuk og‘ishi δ, °',c.delta],['ex, m',c.ex],['ey, m',c.ey],['b′, m',c.bEff],['l′, m',c.lEff],
      ['η',c.eta],['Nγ',c.ng],['Nq',c.nq],['Nc',c.nc],['ξγ',c.xg],['ξq',c.xq],['ξc',c.xc]
    ];
    let s=heading(15,41,390,'Yuk ko‘tarish · hisoblangan eng katta nisbat',p.label+'   /   '+c.id+'   /   '+c.axis+' o‘qi');
    fields.forEach(([name,num],i)=>{
      const x=15+i%7*56,y=i<7?48:66;
      s+=rect(x,y,54,16,pale)+text(x+3,y+5.6,name,3.1,muted,false,48)+text(x+3,y+12.4,value(num,4),4,ink,true,48);
    });
    s+=notes(15,91,240,[
      'SHNQ 2.02.01-24, 150-band. Nu = b′ l′ (Nγ ξγ b′ γI + Nq ξq q₀ + Nc ξc cI).',
      'Har bir tomondan ekssentrisitet modulining ikki baravari ayiriladi. η = max(1, l′ / b′).',
      'Nγ, Nq va Nc uchun φI hamda δ = arctan(H / N) bo‘yicha 12-jadval qo‘llanadi.',
      'ξγ, ξq va ξc taglik shakliga bog‘liq. Hisobda yaxlitlanmagan qiymatlar ishlatilgan.'
    ],ink)+pair(266,91,135,'Chegaraviy kuch Nu, kN',value(c.nu))+
      pair(266,99,135,'Rd = γc Nu / γn, kN',value(c.capacity))+
      pair(266,107,135,'N / Rd',ratio(p.bearing),p.bearing>1?red:green);
    return group('bearing-trace',s,p.id);
  }

  function lateral(v){
    const a=v.stability,{width:B,length:L}=v.ground.config;
    let s=heading(15,174,390,'Sirpanish va ag‘darilish · eng katta hisoblangan nisbatlar','Alohida kombinatsiyalar');
    const checks=[['slide','controlS','Sirpanish'],['edgeX','controlX','Ag‘darilish X'],['edgeY','controlY','Ag‘darilish Y']];
    checks.forEach(([key,id,title],i)=>{
      const x=15+i*132,p=governing(a,key),c=p?.cases.find(t=>t.id===p[id]);
      s+=rect(x,182,126,55,pale)+text(x+4,190,title,4,green,true);
      if(!c){
        s+=text(x+4,202,'Hisob chegaralarini tekshiring.',3.4,red,true);
        return;
      }
      const demand=[c.H,Math.abs(c.My),Math.abs(c.Mx)][i];
      const resistance=[c.N*Math.tan(a.config.friction*Math.PI/180)*a.gammaC/a.gammaN,c.N*B/2,c.N*L/2][i];
      const color=p[key]>1?red:green;
      s+=group('lateral-trace',
        end(x+122,190,p.label+'  /  '+c.id,3.5,ink,true,70)+
        pair(x+4,198,118,'Vertikal N, kN',value(c.N))+
        pair(x+4,206,118,['Gorizontal H, kN','|My|, kN·m','|Mx|, kN·m'][i],value(demand))+
        pair(x+4,214,118,['Ishqalanish kuchi, kN','N B / 2, kN·m','N L / 2, kN·m'][i],value(resistance))+
        pair(x+4,222,118,'Nisbat',ratio(p[key]),color)+
        rect(x+4,227,118,4,line)+rect(x+4,227,118*Math.min(1,p[key]),4,color)+seg(x+122,225,x+122,233,ink,.4),p.id);
    });
    return s;
  }

  function sheets(v,projectName){
    const a=v.stability;
    if(!a)return [];
    const table=ground=>new Map(ground.pads.map(p=>[p.id,p]));
    const fixed=table(a.fixedGround),flex=table(v.ground),seen=new Set();
    if(!a.pads.length||fixed.size!==a.pads.length||flex.size!==a.pads.length)
      throw Error('Zamin uchun tayanchlar soni mos emas.');
    const cases=v.report.raw.cases;
    const all=a.pads.map(p=>{
      const u=fixed.get(p.id),w=flex.get(p.id);
      if(seen.has(p.id)||[u,w].some(q=>!q||q.label!==p.label||q.x!==p.x||q.y!==p.y)||
        a.fixedGround.config.liveFactor!==v.ground.config.liveFactor)
        throw Error('Tayanchlar yoki xizmat yuki o‘zgardi. Hisobni yangilang.');
      seen.add(p.id);
      const uz=1000*(cases.G.displacements[p.id][2]+v.ground.config.liveFactor*cases.Q.displacements[p.id][2]);
      return {pad:p,fixed:u,flex:w,uz};
    });
    const peak=Math.max(...all.flatMap(r=>[Math.abs(r.fixed.reaction[2]),Math.abs(r.flex.reaction[2])]));
    const pages=[];
    const put=(title,caption,body)=>pages.push({title,caption,body});
    put('Grunt va karkasning birgalikdagi ishi','Statik model',overview(v));
    for(const key of ['reaction','envelope']){
      for(let i=0;i<all.length;i+=12){
        const part=all.slice(i,i+12),range=part[0].pad.label+' – '+part.at(-1).pad.label;
        if(key==='reaction')put('Qattiq va elastik tayanchlar',range,reactionRows(v,part,peak));
        else put('Poydevorning turg‘unligi',range,envelope(part));
      }
    }
    const messages=new Map();
    function log(label,msg){
      if(!messages.has(msg))messages.set(msg,new Set());
      messages.get(msg).add(label);
    }
    for(const msg of a.warnings)log('Umumiy',msg);
    for(const p of a.pads)for(const msg of p.issues)log(p.label,msg);
    const rows=[];
    for(const [message,labels] of messages){
      const tags=[...labels];
      for(let i=0;i<tags.length;i+=5)rows.push([tags.slice(i,i+5).join(', '),clean(message)]);
    }
    const example=trace(a);
    for(let i=0;i<rows.length;){
      const start=i===0&&example?121:41,count=start===41?18:3;
      let body=(i===0?example:'')+heading(15,start,390,'Tekshiriladigan shartlar','Zamin va turg‘unlik');
      rows.slice(i,i+count).forEach(([tag,message],j)=>{
        const y=start+8+10.5*j;
        body+=rect(15,y,390,10.5,j%2?pale:white)+text(18,y+6.8,tag,3.35,red,true,74)+text(96,y+6.8,message,3.3,ink,false,305);
      });
      if(i===0&&example)body+=lateral(v);
      put('Zamin hisobi bo‘yicha qaydlar','Muhandis nazorati',body+notice('Natijani talqin qilishdan avval geologiya va yuklar manbasini tekshiring. Har bir holatni muhandis alohida baholaydi.'));
      i+=count;
    }
    return pages.map(({title,caption,body},i)=>{
      const code='ZT-'+index(i+1);
      return {code,title,svg:stamp(v.report.building,projectName||'Nomsiz loyiha',title,code,i+1,pages.length,caption,body)};
    });
  }
  globalThis.JeyaStabPages=Object.freeze({sheets});
})();
