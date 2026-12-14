/* A dated index of selected LexUZ orders and review prompts, not a code
   checker. The number after the dash need not be the year of entry into force.
   The issuing order and the state registration number are separate fields. */
(() => {
  'use strict';
  const asOf='2026-12-14';
  const lex=n=>'https://lex.uz/uz/docs/-'+n;
  const docs=[
    ['survey','1.02.09-21','Qurilish uchun muhandislik-geologiya izlanishlari','Geologiya',
      7206078,'2024-10-17','01/2-74',311,'2024-11-05',['ShNQ 1.02.09-15'],
      '8, 14-bandlar','Izlanish dasturi yoki ko‘rsatmasini, quduqlar, dala va laboratoriya sinovlari, suv va xavfli jarayonlar bo‘yicha texnik hisobotni tekshiring.',
      'geotexnika burg‘ilash gidrogeologiya grunt qatlam kesim'],
    ['base','2.02.01-24','Bino va inshootlarning zaminlari','Poydevor',
      7480344,'2025-02-26','01/2-15',341,'2025-04-09',['ShNQ 2.02.01-19'],
      '67, 92–94-bandlar','Suv sathining o‘zgarishini baholang. Cho‘kish chegarasini va hisob sxemasiga mos grunt qarshiligini alohida asoslang. Taglik ostidagi o‘rtacha bosimni tekshiring.',
      'asoslar cho‘kish grunt suv bosim taglik deformatsiya poydevor zamin'],
    ['loads','2.01.07-21','Yuklamalar va ta’sirlar','Yuklar',
      7744437,'2024-08-09','01/2-51',302,'2025-10-01',['QMQ 2.01.07-96'],
      '13, 21–22-bandlar','Yuklarni ta’sir muddatiga ajrating. Asosiy va maxsus jamlanmalarni, vaqtinchalik yuk mavjud bo‘lmagan holatlarni ham ko‘rib chiqing.',
      'kombinatsiya yuklama birikma doimiy muvaqqat davomiy'],
    ['quake','2.01.03-26','Seysmik hududlarda qurilish','Seysmika',
      8540314,'2026-09-26','01/2-38',417,'2026-10-16',['QMQ 2.01.03-19'],
      '28–29, 37–40, 45–47-bandlar','Seysmikligi 6 ball va undan yuqori hududlarda hujjatning qo‘llanish doirasini tekshiring. Hisob usuli, grunt toifasi, mintaqa va tebranish shakllarini asoslang.',
      'zilzila spektr spektral modal akselerogramma seysmik 9-jadval dinamik'],
    ['rc','2.03.01-24','Beton va temir-beton konstruksiyalar','Konstruksiya',
      7058054,'2024-06-20','01/2-22',263,'2024-07-22',['QMQ 2.03.01-96'],
      '375–378, 494-bandlar','Bo‘ylama va ko‘ndalang armatura uchun beton himoya qatlamini tekshiring. Rigel bilan ustun tutashuvidagi ankerlash va xomutlarni detallashtiring.',
      'temirbeton monolit kesim armatura karkas rigel tugun'],
    ['design','1.03.03-23','Qurilish obyektlarini loyihalashtirish','Chizmalar',
      6905975,'2024-03-26','01/2-6',247,'2024-04-29',['ShNQ 1.03.01-16','QMQ 1.03.03-97'],
      '10, 12–14-bandlar','Ishchi chizmalar tarkibi va rasmiylashtirilishini GOST 21.1101-2013 bo‘yicha tekshiring. Umumiy ma’lumotlar varag‘ida qo‘llangan me’yorlarni ko‘rsating.',
      'ishchi loyiha chizma hujjat albom shtamp spetsifikatsiya'],
    ['corrosion','2.03.11-24','Bino va inshootlarning qurilish konstruksiyalarini korroziyadan himoya qilish','Konstruksiya',
      7413179,'2025-01-24','01/2-5',336,'2025-02-28',['QMQ 2.03.11-96'],
      '7, 10-bandlar','Muhit namligi, grunt va yer osti suvidagi agressiv moddalar, suv sathi hamda uning ko‘tarilish ehtimolini baholang. Himoya choralarini loyihada belgilang.',
      'korroziya himoya namlik suv agressivlik'],
    ['piles','2.02.03-21','Qoziqli poydevorlar','Poydevor',
      7082660,'2024-07-09','01/2-28',271,'2024-08-26',['QMQ 2.02.03-12'],
      '8–10-bandlar','Qoziqli yechim tanlansa, grunt va qoziq sinovlarini, yuklarni, maydon sharoitini hamda qoziq o‘lchamlarini tekshiring. JEYA bu turdagi poydevorni hisoblamaydi.',
      'qoziq rostverk geotexnika poydevor'],
    ['highrise','2.01.06-25','Seysmik hududlarda baland binolarni loyihalash','Seysmika',
      7780243,'2025-08-15','01/2-38',375,'2025-10-15',[],
      '2, 23–25-bandlar','Yangi baland binolarda 70 m dan ortiq balandlik sharti, hisobiy tayanch sathi va chiziqsiz tahlil talablarini tekshiring.',
      'zilzila baland bino seysmik nochiziqli'],
    ['monitor','1.04.01-23','Bino va inshootlarning texnik holatini o‘rganish va monitoring qilish tartibi','Monitoring',
      6998488,'2024-05-16','01/2-19',260,'2024-06-21',['ShNQ 1.04.01-22','ShNQ 2.01.15-05'],
      '20-bob, 8-§','Yangi qurilish yoki rekonstruksiya ta’sir zonasidagi mavjud bino va inshootlarni aniqlang. Ularning texnik holatini kuzatish tartibini tekshiring.',
      'kuzatuv geodeziya qo‘shni rekonstruksiya monitoring'],
  ];
  const entries=Object.freeze(docs.map(([id,num,title,domain,source,issued,order,reg,effective,replaces,clause,note,keywords])=>
    Object.freeze({id,code:'ShNQ '+num,title,domain,url:lex(source),issued,order,registration:String(reg),effective,
      replaces:Object.freeze(replaces),clause,note,keywords,status:'LexUZ bo‘yicha tekshirilgan',state:'published',archived:false})));

  // Archive URLs point to the replacement order, paragraph 2. The link to
  // the old document, when known, is independent of the repeal reference.
  const retired=[
    ['quake','2.01.03-19','Seysmik hududlarda qurilish'],
    ['loads','2.01.07-96','Yuklar va ta’sirlar',4441031],
    ['rc','2.03.01-96','Beton va temirbeton konstruksiyalar',4438385],
    ['corrosion','2.03.11-96','Qurilish konstruksiyalarini korroziyadan himoya qilish',4439271],
    ['piles','2.02.03-12','Qoziqli poydevorlar'],
    ['design','1.03.03-97','Turar-joy va jamoat binolarini hamda inshootlarni kapital ta’mirlashga loyiha-smeta hujjatlarining tarkibi, ularni ishlab chiqish tartibi, muvofiqlashtirish va tasdiqlash bo‘yicha yo‘riqnoma']
  ];
  const archive=Object.freeze(retired.map(([key,num,title,source])=>{
    const target=entries.find(d=>d.id===key),retiredOn=target.effective;
    return Object.freeze({id:'old-'+key,code:'QMQ '+num,title,domain:'Arxiv',url:target.url,
      sourceUrl:source?lex(source):null,archived:true,state:'retired',status:'Kuchini yo‘qotgan',
      retiredOn,replacedBy:target.code,replaces:Object.freeze([]),clause:'Buyruqning 2-bandi',
      note:retiredOn+' sanasidan kuchini yo‘qotgan. Hisob uchun '+target.code+' hujjatini tekshiring.',
      keywords:target.keywords,order:target.order,registration:target.registration,issued:target.issued,effective:null});
  }));
  const domains=Object.freeze([...new Set(entries.map(d=>d.domain)),'Arxiv']);

  // Uzbek Latin and Cyrillic, historical abbreviations and varied punctuation.
  const map=Object.fromEntries([...'абвгдеёжзийклмнопрстуфхцчшщъыьэюяўқғҳ'].map((c,i)=>
    [c,'a b v g d e yo j z i y k l m n o p r s t u f x ts ch sh sh - i - e yu ya o q g h'.split(' ')[i]]));
  function normalize(s){
    return String(s??'').toLowerCase().normalize('NFKC').replace(/(^|\s)е/g,'$1ye')
      .replace(/([бвгджзйклмнпрстфхчшқғҳ])ц/g,'$1s').replace(/[а-яёўқғҳ]/g,c=>map[c])
      .replace(/['’‘ʻʼʹ`]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\bshnk(?=\s|\d|$)/g,'shnq')
      .replace(/\bkmk(?=\s|\d|$)/g,'qmq').trim();
  }
  const index=new Map([...entries,...archive].map(e=>{
    const codes=[e.code,...e.replaces,e.replacedBy].filter(Boolean);
    const text=normalize([...codes,e.title,e.domain,e.clause,e.note,e.keywords,e.effective,e.order,e.registration].join(' '));
    return [e,{text,codes:codes.map(c=>normalize(c).replaceAll(' ',''))}];
  }));
  function search(text='',domain=''){
    const query=normalize(String(text??'').slice(0,256));
    // A code's components must belong to one edition, not to unrelated
    // registration numbers, clauses or dates in the same record.
    const pattern=/(?:^| )(?:(?:shnq|qmq) *)?[12](?: \d{2}(?: ?\d{2}){0,2}|\d{4}(?:\d{2})?)(?= |$)/;
    const code=query.match(pattern)?.[0].replaceAll(' ','');
    const words=query.replace(pattern,' ').trim().split(' ');
    return (domain==='Arxiv'?archive:entries).filter(entry=>{
      if(domain&&entry.domain!==domain)return false;
      const hay=index.get(entry);
      if(code&&!hay.codes.some(c=>c.startsWith(code)||c.replace(/^\D+/,'').startsWith(code)))return false;
      return words.every(word=>hay.text.includes(word));
    });
  }
  function guidance(report,spectrum){
    const warnings=[
      'ShNQ 2.01.03-26, 38–39-bandlar. 9-jadvaldagi Wᵢ spektral koeffitsiyentini Sa (g) maydoniga bevosita kiritmang.',
      'ShNQ 2.01.03-26, 40-band. Tayanchlar mahkamlangan. Poydevor va zaminning siljish hamda buralishdagi elastikligini alohida hisoblang.',
      'ShNQ 2.01.03-26, 46–47-bandlar. Spektral natijalar elastik. CHH-1 uchun maxsus yuk birikmasi va reduksiya koeffitsiyentini tekshiring.'
    ];
    const modes=spectrum?.modes||[],first=modes[0]?.period??report?.raw?.modes?.[0]?.period;
    if(first>.4&&modes.length<3)
      warnings.push('ShNQ 2.01.03-26, 45-band. T₁ > 0,4 s bo‘lganda odatda kamida uchta tebranish shaklini hisobga olish kerak.');
    const h=Math.max(0,...(report?.levels||[]).map(l=>l.z));
    if(h>40)warnings.push('ShNQ 2.01.03-26, 28–29-bandlar. Model balandligi 40 m dan ortiq. Dinamik hisob va maydon akselerogrammalarini tekshiring.');
    if(h>70)warnings.push('ShNQ 2.01.06-25, 2, 23–25-bandlar. Hisobiy balandlik va baland binolar uchun chiziqsiz tahlil zaruratini tekshiring.');
    const f=report?.frame;
    if(f){
      // The drawing measures cover to the outer surface of the tie, not to
      // the longitudinal bar. Only flag selected lower bounds, never a pass.
      const main=f.cover+f.tieDia;
      if(main<Math.max(20,f.columnDia,f.beamDia))
        warnings.push('ShNQ 2.03.01-24, 376-band. Bo‘ylama sterjengacha bo‘lgan beton himoya qatlamini diametr va element turi bo‘yicha qayta tekshiring.');
      const tieMin=Math.max(f.tieDia,Math.max(f.bh,f.cw,f.cd)>=.25?15:10);
      if(f.cover<tieMin)
        warnings.push('ShNQ 2.03.01-24, 378-band. Xomutgacha bo‘lgan beton himoya qatlami uchun kamida '+tieMin+' mm talabini tekshiring.');
    }
    return warnings;
  }
  globalThis.JeyaStandards=Object.freeze({asOf,entries,archive,domains,search,guidance});
})();
