/* A site study edits a copy. Calculations and sheets are discarded together
   as soon as any physical input is changed. Only inputs enter project history. */
(() => {
  'use strict';
  const esc=v=>String(v??'').toWellFormed().replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const fmt=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
  const pct=x=>fmt(100*x,3)+'%';
  const roman=['Tanlanmagan','I','II','III','IV'];
  const icon=k=>`<svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${JEYA_ICONS[k]}</svg>`;
  const btn=(key,label,i='',cls='')=>`<button type="button" data-site="${key}" class="${cls}" title="${esc(label)}">${i?icon(i):''}<span>${esc(label)}</span></button>`;
  const note=t=>'<p class="geo-note">'+t+'</p>';
  const stat=(k,v,w=false)=>`<div class="geo-stat${w?' geo-attn':''}"><small>${k}</small><b>${v}</b></div>`;
  const cards=(...vals)=>'<div class="geo-cards">'+vals.join('')+'</div>';
  const field=(name,title,value,size=0)=>`<label>${title}<input name="${name}" ${size?'type="text" maxlength="'+size+'"':'type="number" required step="any"'} value="${esc(value)}"></label>`;
  const option=(v,t,s)=>`<option value="${esc(v)}" ${v===s?'selected':''}>${esc(t)}</option>`;
  const select=(k,t,options)=>`<label>${t}<select name="${k}">${options}</select></label>`;
  const chart=s=>'<div class="geo-chart">'+s+'</div>';
  const table=(titles,rows)=>'<div class="geo-table"><table><thead><tr>'+titles.map(t=>'<th>'+t+'</th>').join('')+
    '</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const tabs={soil:'Geologiya',foundation:'Poydevor',rc:'Taglik armaturasi',stability:'Turg‘unlik',joint:'Tugunlar',spectrum:'Spektr',standards:'Me’yorlar',drawings:'Chizmalar'};
  const layerFields={thickness:'Qalinlik, m',gamma:'γ, kN/m³',gammaSat:'γsat, kN/m³',modulus:'M, MPa',bearing:'Ruxsat, kPa'};
  const footing={width:'Eni X, m',length:'Uzunligi Y, m',depth:'Taglik chuqurligi, m',thickness:'Plita qalinligi, m',liveFactor:'Q ulushi λ',limit:'Cho‘kish limiti, mm'};
  const pointText=points=>points.map(v=>v.join('  ')).join('\n');
  function points(str){
    if(str.length>24000)throw Error('Spektr matni juda uzun. 256 tagacha nuqta kiriting.');
    const rows=str.trim().split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
    if(/^T(?:\s|;|,|\()/i.test(rows[0]))rows.shift();
    return rows.map((line,i)=>{
      const cells=line.includes(';')?line.split(';'):line.includes('\t')?line.split('\t'):
        /^\d+(?:\.\d+)?\s*,\s*\d+(?:\.\d+)?$/.test(line)?line.split(','):line.split(/\s+/);
      const pair=cells.map(z=>Number(z.trim().replace(',','.')));
      if(cells.length!==2||cells.some(z=>!z.trim())||!pair.every(Number.isFinite))
        throw Error('Spektrning '+(i+1)+'-qatorida T va Sa qiymatlarini bo‘sh joy bilan ajrating.');
      return pair;
    });
  }
  function layers(list){
    return list.map((l,i)=>`<fieldset><legend>${i+1}-qatlam</legend><div class="geo-layer">${field('l'+i+'name','Grunt nomi',l.name,48)}
      <button type="button" data-site="remove" data-index="${i}" aria-label="${i+1}-qatlamni o‘chirish" ${list.length===1?'disabled':''}>${icon('Trash2')}</button></div>
      <div class="geo-pair">${Object.entries(layerFields).map(([k,t])=>field('l'+i+k,t,l[k])).join('')}</div></fieldset>`).join('');
  }
  function concreteForm(s){
    const c=s.rc||JeyaPadRC.defaults();
    return `<div data-pane="rc"><h3>Taglik armaturasi</h3>
      ${select('rcEnabled','Temir-beton hisobi',option(0,'O‘chiq · elastik model ham o‘chadi',s.rc?1:0)+option(1,'Hisobga kiritish',s.rc?1:0))}
      <div id="pt-form" ${s.rc?'':'hidden'}>
      ${select('blinding','Taglik ostida beton tayyorlov',option(1,'Bor',+c.blinding)+option(0,'Yo‘q',+c.blinding))}
      <div class="geo-pair">
      ${field('rcCover','Himoya qatlami, mm',c.cover)}
      ${select('rcDia','Sterjen, mm',JeyaPadRC.diameters.map(n=>option(n,'Ø '+n,c.dia)).join(''))}
      ${field('rcPitch','Eng katta qadam, mm',c.pitch)}
      ${field('rcRatio','Minimal ulush, %',+(100*c.minRatio).toPrecision(13))}
      ${field('rcRbt','Beton Rbt, MPa',c.rbt)}
      ${field('rcXi','Siqilish chegarasi ξ',c.xiLimit)}</div>
      ${field('rcShear','d masofadagi kesilish mezoni, MPa',c.shearLimit)}
      ${btn('compare','Variantlarni solishtirish','Layers','secondary')}
      ${note('Solishtirishda ikki tomon 50 mm qadam bilan 600 mm gacha kattalashtiriladi. Birinchi mos o‘lchamdagi diametrlar po‘lat massasi bo‘yicha tartiblanadi.')}
      ${note('Qalinlikni Poydevor oynasida, beton va po‘latning hisobiy mustahkamligini Hisob oynasida sozlang. Parametrlarni loyiha bo‘yicha tekshiring.')}
      </div>${note('Og‘ir betondan tayyorlangan, markaziy ustunli, teshiksiz alohida taglik. Yuqori va pastki to‘rlar uchun davriy profilli sterjenlar ishlatiladi.')}</div>`;
  }
  const ratio=x=>x==null?'—':'<span'+(x>1?' class="geo-attn"':'')+'>'+fmt(x,3)+'</span>';
  function comparison(rows){
    if(!rows)return '';
    if(!rows.length)return note('Bu oraliqda barcha tagliklar uchun mos variant topilmadi. Yuklar, geometriya va grunt ma’lumotlarini tekshiring.');
    const r=rows[0];
    return '<div class="pt-variants"><h3>Sinov variantlari · '+fmt(r.width,3)+' × '+fmt(r.length,3)+' m</h3>'+
      note('Eng katta xizmat bosimi '+fmt(r.pressure)+' kPa · Cho‘kish '+fmt(r.settlement)+' mm. Tanlasangiz, o‘lcham va diametr barcha tagliklar uchun qoralamada qayta hisoblanadi.')+
      table(['Sterjen','Soni','Po‘lat, kg','Bosib ezish','Tanlash'],rows.map((e,i)=>['Ø'+e.dia,e.bars,fmt(e.mass),ratio(e.punch),
        '<button type="button" class="secondary" data-site="trial" data-index="'+i+'">Qo‘llash</button>']))+'</div>';
  }
  function concrete(v,selected,rows){
    if(!v.rc)return note('Hisobni boshlash uchun «Hisobga kiritish» ni tanlang va «Hisoblash» ni bosing. Avvalgi taglik va karkas parametrlari ishlatiladi.');
    const {pads,drawn,mass,bars,config,dx,dy,combinations}=v.rc;
    const p=pads.find(z=>z.id===selected)||pads[0],g=v.ground.config;
    return (v.stability?note('Har bir o‘lcham uchun elastik tayanchlar qayta hisoblanadi. Taqqoslash faqat taglik to‘rlariga tegishli. Qo‘llagach, tugunlar va karkas kesimlarini tekshiring.'):'')+comparison(rows)+cards(stat('Chizilgan tagliklar',drawn+' / '+pads.length,drawn!==pads.length),
        stat('Kombinatsiyalar',combinations),stat('Sterjenlar',bars+' dona'),stat('Chizilgan po‘lat',fmt(mass,1)+' kg'))+
      '<div class="pt-strip" aria-label="Tayanchlar">'+pads.map(e=>'<button type="button" data-pad="'+e.id+'" aria-pressed="'+(p.id===e.id)+'" class="'+(e.draw?'':'geo-attn')+'">'+e.label+(e.draw?'':' !')+'</button>').join('')+'</div>'+
      '<div class="geo-page-head"><b>'+p.label+' · '+fmt(g.width,3)+' × '+fmt(g.length,3)+' × '+fmt(g.thickness,3)+' m</b>'+
      btn('ptpage','PT varaqlari','FileImage','secondary')+'</div>'+
      (p.issues.length?'<div class="pt-issues"><b>Armatura chiqarilmadi</b>'+p.issues.map(t=>note(esc(t))).join('')+'</div>':'')+
      '<div class="geo-chart pt-preview">'+JeyaPadPages.detail(v,p)+'</div>'+
      '<h3>Hisobiy talabning chegaraga nisbati</h3>'+
      cards(...[['Bosib ezish',p.punch,p.controlP],['Kesilish · d',p.shear,p.controlV],['Qiya kesim',p.inclined,p.controlI],['Siqilgan tasma',p.strut,p.controlS]].map(([name,value,id])=>stat(name+(id?' · '+esc(id):''),ratio(value),value>1)))+
      note('1 dan katta nisbat mezondan oshganini bildiradi. Ishchi balandliklar X bo‘yicha '+fmt(dx)+' mm va Y bo‘yicha '+fmt(dy)+' mm. Beton fcd = '+fmt(v.report.params.fcd)+' MPa, po‘lat fyd = '+fmt(v.report.params.fyd)+' MPa.')+
      (p.draw?'<h3>To‘rlar · Ø'+config.dia+' mm</h3>'+
      table(['To‘r','Soni','Qadam, mm','M, kN·m/m','As talab, mm²/m','As tanlov, mm²/m','Anker / joy, mm','Massa, kg'],p.lines.map(l=>[(l.face==='bottom'?'Pastki ':'Yuqori ')+l.axis,l.count,fmt(l.spacing,1),fmt(l.moment),fmt(l.required,1),fmt(l.provided,1),fmt(l.anchor,1)+' / '+fmt(l.available,1),fmt(l.mass)])):'')+
      (p.cases.length?'<h3>Kombinatsiyalar · '+p.label+'</h3>'+
        table(['Belgi','q min, kPa','q max, kPa','F, kN','Mx, kN·m','My, kN·m','τ, MPa','Bosib ezish','Qiya kesim'],p.cases.map(a=>[esc(a.id),fmt(a.qmin),fmt(a.qmax),fmt(a.force),fmt(a.mx),fmt(a.my),fmt(a.tau,3),ratio(a.punch),ratio(a.inclined)])):'')+
      note('Karkasning ishorali kuchlari asosida hisoblandi. Spektral maksimumlar qo‘shilmaydi. Xizmat bosimi uchun «Poydevor» bo‘limiga o‘ting.');
  }
  function stabilityForm(s){
    const a=s.stability||JeyaStability.defaults();
    return `<div data-pane="stability"><h3>Karkas va zamin</h3>
      ${select('ztEnabled','Statik model',option(0,'Bikr tayanchlar',+!!s.stability)+option(1,'Elastik tayanchlar',+!!s.stability))}
      <div id="zt-fields" ${s.stability?'':'hidden'}>
      ${select('ztMode','Vertikal bikrlik',option('auto','Qatlamlardan · 2V:1H',a.mode)+option('manual','Qo‘lda kiritish',a.mode))}
      <div id="zt-manual">${field('ztKs','Vertikal kv, kN/m³',a.ks)}</div>
      ${field('ztKh','Gorizontal kh, kN/m³',a.kh)}
      ${note('Har bir taglik ostida oltita chiziqli prujina. Gorizontal bikrlikni muhandis kiritadi. Elastik rejimda taglik armaturasi ham hisoblanadi.')}
      <h3>Zamin qarshiligi</h3>
      ${select('ztSoil','Grunt turi',option('sand','Changsimon bo‘lmagan qum',a.soilType)+option('silty','Changsimon qum yoki barqaror loy',a.soilType))}
      ${select('ztCategory','Bino xavf-xatar toifasi',[2,3,4].map(i=>option(i,roman[i],a.category)).join(''))}
      <div class="geo-pair">${field('ztPhi','Ichki ishqalanish φI, °',a.phi)}${field('ztC','Bog‘lanish cI, kPa',a.cohesion)}</div>
      ${field('ztFriction','Taglik va grunt ishqalanish burchagi, °',a.friction)}
      ${field('ztSource','Hisobiy parametrlar manbasi',a.source,160)}
      ${note('Taglik yassi va gorizontal. Grunt kamida taglikning katta tomoni chuqurligigacha bir jinsli, barqaror va drenajlangan. Ko‘mma balandligi teng. Qo‘shimcha yuk va yon bosim yo‘q.')}
      ${select('ztConfirmed','Ushbu shartlar bajariladimi?',option(0,'Aniqlanmagan',+a.confirmed)+option(1,'Ha, modelga mos',+a.confirmed))}
      </div>${note('ShNQ 2.02.01-24 · 141, 150–151-bandlar. Seysmik hisob uchun 447–451-bandlar alohida tekshiriladi.')}</div>
      <div data-pane="joint"><h3>Ustun va taglik</h3>
      ${note('Tugun o‘lchamlari tanlangan ustun, taglik va armatura bo‘yicha yangilanadi. Uzluksiz sterjen, to‘g‘ri ankerlash va to‘rtburchak xomut qabul qilingan.')}
      ${btn('stability','Turg‘unlik','Layers','secondary')} ${btn('rc','Taglik armaturasi','DraftingCompass','secondary')}
      ${note('Ustun kesimi va sterjenlarini «Muhandislik → Karkas» orqali sozlang. Tashqi kuchlar, ulash, ilgaklar va seysmik detallarni muhandis tekshiradi.')}</div>`;
  }
  const choosePad=(v,id,joint=false)=>'<div class="pt-strip" aria-label="Tayanchlar">'+v.stability.pads.map((p,i)=>{
    const issue=joint?!v.joint.pads[i].draw:p.status==='review';
    return `<button type="button" data-pad="${esc(p.id)}" aria-pressed="${p.id===id}" class="${issue?'geo-attn':''}">${esc(p.label)}${issue?' !':''}</button>`;
  }).join('')+'</div>';
  const issues=(items,msg)=>items.length?'<div class="pt-issues"><b>'+msg+'</b>'+items.map(i=>note(esc(i))).join('')+'</div>':'';
  function stability(v,id){
    const z=v.stability;
    if(!z)return note('«Elastik tayanchlar» rejimini tanlang. Bikrlik, grunt turi va ishqalanish burchaklarini tekshiring. Hisobiy qiymatlar manbasini kiriting.');
    const i=Math.max(0,z.pads.findIndex(p=>p.id===id)),p=z.pads[i],j=v.joint.pads[i];
    const fixed=z.fixedGround.pads[i],flex=v.ground.pads[i];
    const peak=(r,k)=>Math.max(...r.levels.map(l=>l[k]));
    const measures=[['X bo‘yicha siljish, mm',peak(z.fixed,'ux'),peak(v.report,'ux')],
      ['Y bo‘yicha siljish, mm',peak(z.fixed,'uy'),peak(v.report,'uy')],
      [p.label+' · Rz, kN',fixed.reaction[2],flex.reaction[2]],[p.label+' · qmax, kPa',fixed.qmax,flex.qmax]];
    const graph=measures.map(([name,x,y])=>{
      const m=Math.max(Math.abs(x),Math.abs(y),.001);
      const bar=(n,kind)=>`<div class="zt-line ${kind}"><i style="width:${Math.abs(n)*100/m}%"></i><b>${fmt(n,3)}</b></div>`;
      return '<div><small>'+name+'</small>'+bar(x,'zt-fixed')+bar(y,'zt-flex')+'</div>';
    }).join('');
    const value=(k,t)=>stat(t,ratio(p[k]),p[k]==null||p[k]>1);
    const gravity=p.cases.find(a=>a.id===p.controlB);
    return '<div class="geo-page-head"><b>Elastik tayanchlar · '+z.pads.length+' ta</b>'+btn('ztpage','ZT varaqlari','FileImage','secondary')+'</div>'+
      (z.invalid?issues(['Chiziqli modelda uzilish bor. Taglik va tugun armaturasi chiqarilmadi.'],'To‘liq tutashuv buzilgan'):'')+
      choosePad(v,p.id)+issues(p.issues,'Qayta tekshiring')+
      cards(value('bearing','Yuk / qarshilik'),value('slide','Sirpanish'),value('edgeX','Chet · X'),value('edgeY','Chet · Y'))+
      '<div class="zt-viz"><div class="zt-key"><b>'+p.label+' · Tayanch ta’siri</b><span class="zt-fixed">Bikr</span><span class="zt-flex">Elastik</span></div><div class="zt-bars">'+graph+'</div></div>'+
      note('Har juftlik alohida masshtabda. Siljishlar X va Y statik ta’sirlarida, Rz va qmax xizmat yukida. kv = '+fmt(z.ks,1)+' va kh = '+fmt(z.kh,1)+' kN/m³. Spektral natijalar bikr tayanchlar uchun.')+
      '<div class="geo-page-head"><b>'+p.label+' · Yuk birikmalari</b>'+btn('joint',j.draw?'Tugunni ochish':'Tugunni tekshirish','DraftingCompass','secondary')+'</div>'+
      (gravity?note(esc(gravity.id)+' · '+gravity.axis+' bo‘yicha kamaytirilgan o‘lchamlar '+fmt(gravity.bEff,3)+' × '+fmt(gravity.lEff,3)+' m. Hisobiy qarshilik '+fmt(gravity.capacity)+' kN. γc = '+fmt(z.gammaC)+', γn = '+fmt(z.gammaN)+'.'):'')+
      table(['Yuk','N, kN','H, kN','Qarshilik, kN','Yuk / qarshilik','Sirpanish','Chet X','Chet Y','Kontakt'],p.cases.map(c=>[esc(c.id),fmt(c.N),fmt(c.H),fmt(c.capacity),ratio(c.bearing),ratio(c.slide),ratio(c.edgeX),ratio(c.edgeY),c.contact?'To‘liq':'<b class="geo-attn">Tekshiring</b>']))+
      note('Yuk ko‘tarish faqat X va Y qatnashmagan birikmalar uchun. Sirpanish faqat ishqalanishdan olindi. Chet nisbati 1 ga yetsa natijaviy kuch taglik chetiga yetadi. Tutashuv yo‘qolishi oldinroq boshlanishi mumkin. Chiziqcha hisoblanmagan qiymatni bildiradi.');
  }
  function joint(v,id){
    if(!v.joint)return note('Tugunni chizish uchun «Turg‘unlik» bo‘limida elastik tayanchlarni yoqing.');
    const j=v.joint,p=j.pads.find(t=>t.id===id)||j.pads[0];
    return '<div class="geo-page-head"><b>'+p.label+' · Ustun va poydevor</b>'+btn('tupage','TU varaqlari','FileImage','secondary')+'</div>'+
      choosePad(v,p.id,true)+cards(stat('Tugunlar',j.drawn+' / '+j.pads.length,j.drawn!==j.pads.length),
        stat('Talab',fmt(p.anchor,1)+' mm'),stat('Mavjud',fmt(p.available,1)+' mm',p.anchor>p.available),stat('Ustun osti nisbati',ratio(p.ratio),p.ratio>1))+
      issues(p.issues,'Tugun armaturasi chiqarilmadi')+chart(JeyaJoint.detail(v,p))+
      (p.draw?'<h3>Qo‘shimcha po‘lat · '+p.label+'</h3>'+table(['Element','Ø, mm','Soni','Qadam, mm','Uzunligi, m','Massa, kg'],p.lines.map(t=>[t.role==='main'?'Bo‘ylama sterjen':'Xomut',t.dia,t.count,fmt(t.spacing),fmt(t.length,3),fmt(t.mass)])):'')+
      note('Uzunlik har bir sterjen uchun, massa satrdagi barcha sterjenlar uchun. Karkas va taglik to‘rlari alohida hisoblangan. Ulash va ilgaklar kiritilmagan.');
  }
  function panel(s){
    const g=s.ground,p=s.spectrum;
    return `<div data-pane="soil"><h3>Geologik kesim</h3>${field('site','Maydon yoki quduq',s.site,160)}
      ${field('geologySource','Izlanish hisoboti va sanasi',s.geologySource,160)}${field('water','Yer osti suvi chuqurligi, m',g.water)}
      ${note('Qatlamlarni yer yuzasidan pastga kiriting. γ va γsat tabiiy va suvga to‘yingan gruntning hajmiy og‘irligi. M yon deformatsiyasi cheklangan siqilish moduli. Ruxsat qiymati samarali bosim uchun beriladi.')}
      <div id="geo-layers">${layers(g.layers)}</div>${btn('add','Qatlam qo‘shish','Plus','secondary')}</div>
      <div data-pane="foundation"><h3>Alohida tagliklar</h3><div class="geo-pair">${Object.entries(footing).map(([k,t])=>field(k,t,g[k])).join('')}</div>
      ${note('Barcha ustunlar uchun bitta to‘g‘ri to‘rtburchak taglik turi ishlatiladi. Chuqurlik yer sathidan taglikning pastigacha o‘lchanadi.')}
      <h3>Xizmat yuklari</h3>${note('Tayanch reaksiyalari G + λQ orqali olinadi. Yuk va beton og‘irligini «Muhandislik → Hisob» bo‘limida tahrirlang.')}
      ${note('Alohida taglik varianti AR modelidagi poydevorni o‘zgartirmaydi. Seysmik maksimumlar bu hisobga qo‘shilmaydi.')}</div>
      ${concreteForm(s)}${stabilityForm(s)}
      <div data-pane="spectrum"><h3>Elastik javob spektri</h3>${field('spectrumSource','Spektr manbasi va sanasi',s.spectrumSource,160)}
      <div class="geo-pair">${select('method','Birlashtirish',['CQC','SRSS'].map(k=>option(k,k,p.method)).join(''))}
      ${field('count','Shakllar soni',p.count)}${field('damping','So‘nish, %',+(p.damping*100).toPrecision(14))}${field('target','Massa qamrovi, %',+(p.target*100).toPrecision(14))}</div>
      <label>T (s) va Sa (g) · har qatorga bir juft<textarea name="points" rows="8" maxlength="24000" spellcheck="false">${esc(pointText(p.points))}</textarea></label>
      <label class="geo-upload">${icon('FileUp')} CSV yoki TXT dan olish<input id="geo-import" type="file" accept=".csv,.txt,.tsv"></label>
      ${note('Davrlar ortib borishi kerak. Sa qiymatlarini tanlangan so‘nish uchun kiriting. Foiz CQC korrelyatsiyasiga ta’sir qiladi, spektrni qayta masshtablamaydi.')}
      <h3>ShNQ 2.01.03-26 · 9-jadval</h3>
      ${select('region','Seysmik mintaqa indeksi',roman.map((t,i)=>option(i,t,s.region)).join(''))}
      ${select('soil','Gruntning seysmik toifasi',roman.slice(0,4).map((t,i)=>option(i,t,s.soil)).join(''))}
      ${note('Wi ma’lumot uchun chiqariladi. Bu o‘lchovsiz koeffitsiyentni Sa qatoriga kiritmang.')}</div>
      <div data-pane="standards"><h3>Hujjatlar reyestri</h3><label>Raqam yoki kalit so‘z<input type="search" id="geo-search" placeholder="Masalan, 2.01.03 yoki grunt" maxlength="256"></label>
      <label>Yo‘nalish<select id="geo-domain">${option('','Barcha yo‘nalishlar','')}${JeyaStandards.domains.map(t=>option(t,t,'')).join('')}</select></label>
      ${note('Arxivda kuchini yo‘qotgan QMQ hujjatlari ko‘rsatiladi. Katalogdagi qo‘shimcha kodlarning amal qilishini LexUZ orqali tekshiring.')}
      ${note('«O‘qildi» belgisi hujjat ko‘rib chiqilganini bildiradi. Muvofiqlik xulosasini muhandis beradi.')}
      ${note('Reyestr sanasi · '+JeyaStandards.asOf+'<br>To‘liq matn uchun LexUZ havolasi internetda ochiladi.')}</div>
      <div data-pane="drawings"><h3>A3 varaqlar</h3><div id="geo-pages"></div>${note('SVG varag‘ini alohida saqlang yoki albomni HTML formatida oling. PDF uchun albomni ochib A3 gorizontal, 100% miqyos va hoshiyasiz chop eting.')}</div>`;
  }
  function geology(g){
    let z=0;
    return cards(stat('Qatlamlar',g.config.layers.length),stat('Profil',fmt(g.profileDepth)+' m'),stat('Suv sathi',fmt(g.config.water)+' m'),stat('Taglik ostida',g.layerIndex+1+'-qatlam'))+
      chart(JeyaSitePages.profile(g))+'<h3>Grunt ko‘rsatkichlari</h3>'+
      table(['Grunt','Oraliq, m','γ, kN/m³','γsat, kN/m³','M, MPa','Ruxsat, kPa'],g.config.layers.map(l=>{
        const from=z;z+=l.thickness;
        return [esc(l.name),fmt(from)+' – '+fmt(z),fmt(l.gamma),fmt(l.gammaSat),fmt(l.modulus),fmt(l.bearing)];
      }))+note('Namuna ko‘rsatkichlari muhandislik-geologiya izlanishlari natijalari bilan almashtirilishi kerak.');
  }
  function padMap(v,selected){
    const {config:g,pads}=v.ground,b=v.report.building;
    const x0=Math.min(0,...pads.map(p=>p.x-g.width/2)),x1=Math.max(b.width,...pads.map(p=>p.x+g.width/2));
    const y0=Math.min(0,...pads.map(p=>p.y-g.length/2)),y1=Math.max(b.depth,...pads.map(p=>p.y+g.length/2));
    const k=Math.min(660/(x1-x0),298/(y1-y0)),x=u=>360+(u-(x0+x1)/2)*k,y=u=>190+(u-(y0+y1)/2)*k;
    const shell=JeyaArch.outline(b).map(([u,w])=>x(u)+','+y(w)).join(' ');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 400" role="img" aria-label="Tagliklar rejasi">
      <rect width="720" height="400" fill="#f7faf9"/><text x="20" y="26" font-size="15" font-weight="600" fill="#173932">Tayanchlar · G + λQ</text>
      <polygon points="${shell}" fill="#e5eeeb" stroke="#9fb3ae" stroke-dasharray="6 4"/>
      ${pads.map(p=>{
        const c=p.status==='within'?'#087762':'#b43b27',w=g.width*k,h=g.length*k,on=p.id===selected;
        return `<g data-pad="${p.id}" cursor="pointer"><title>${p.label} · ${fmt(p.qmax)} kPa</title><rect x="${x(p.x)-w/2}" y="${y(p.y)-h/2}" width="${w}" height="${h}" fill="${c}" fill-opacity="${on?1:.11}" stroke="${c}" stroke-width="${on?2.5:1.2}"/>
          ${w>22&&h>13?`<text x="${x(p.x)}" y="${y(p.y)+4}" fill="${on?'#fff':c}" font-size="${Math.min(w/3.8,13)}" font-weight="600" text-anchor="middle">${p.label}</text>`:''}</g>`;
      }).join('')}
      <text x="20" y="382" font-size="13" fill="#087762">Kiritilgan chegaralar ichida</text><text x="242" y="382" font-size="13" fill="#b43b27">Qayta ko‘rish kerak</text></svg>`;
  }
  function foundation(v,selected){
    const g=v.ground,active=g.pads.find(t=>t.id===selected)||g.pads[0],bad=g.pads.filter(t=>t.status==='review').length;
    return cards(stat('Tayanchlar',g.pads.length),stat('Qayta ko‘rish',bad,bad),stat('Eng katta bosim',fmt(g.maxPressure)+' kPa'),stat('Cho‘kish',fmt(g.maxSettlement)+' mm'))+
      chart(padMap(v,active.id))+
      '<h3>'+active.label+' · '+(active.issues.length?esc(active.issues.join(' ')):'Kiritilgan chegaralar ichida')+'</h3>'+
      cards(stat('N',fmt(active.N)+' kN'),stat('ex / ey, mm',active.contact?fmt(active.ex*1000)+' / '+fmt(active.ey*1000):'—'),
        stat('q max',fmt(active.qmax)+' kPa',active.qmax>active.bearing),stat('Ruxsat',fmt(active.bearing)+' kPa'))+
      (active.contributions.length?note('Qatlamlar bo‘yicha cho‘kish, mm · '+active.contributions.map(t=>fmt(t,3)).join(' / ')):'')+
      table(['Belgi','N, kN','Mx, kN·m','My, kN·m','q min, kPa','q max, kPa','s, mm','Holat'],g.pads.map(t=>[
        `<button type="button" data-pad="${t.id}" aria-pressed="${t.id===active.id}">${t.label}</button>`,...[t.N,t.Mx,t.My,t.qmin,t.qmax,t.settlement].map(x=>fmt(x)),
        t.status==='within'?'Chegarada':'<b class="geo-attn">Tekshiring</b>']))+
      note(v.stability?'Elastik tayanchlarda xizmat yuki. Sirpanish va grunt qarshiligini «Turg‘unlik» bo‘limida tekshiring.':'2V:1H usulida taxminiy cho‘kish. Sirpanish va gruntning chegaraviy qarshiligi hisoblanmagan. '+(v.rc?'Bosib ezish va to‘rlar «Taglik armaturasi» bo‘limida.':'Temir-beton hisobi o‘chiq.'));
  }
  function response(v){
    const s=v.spectrum;
    return cards(stat('Vx',fmt(s.baseX)+' kN'),stat('Vy',fmt(s.baseY)+' kN'),stat('X massa',pct(s.massX),s.massX<s.config.target),stat('Y massa',pct(s.massY),s.massY<s.config.target))+
      chart(JeyaSitePages.spectrum(s))+'<h3>Qavatlar · '+s.config.method+'</h3>'+
      table(['Qavat','Sath, m','Vx, kN','Vy, kN','ux, mm','uy, mm','Δx/h','Δy/h'],s.levels.map(l=>[l.floor,fmt(l.z),fmt(l.vx),fmt(l.vy),fmt(l.ux,3),fmt(l.uy,3),pct(l.driftX),pct(l.driftY)]))+
      '<h3>Tebranish shakllari</h3>'+table(['№','T, s','Sa, g','X massa','Y massa','Vx, kN','Vy, kN','Wi'],s.modes.map((m,i)=>[m.index,fmt(m.period,5),fmt(m.sa,5),pct(m.massX),pct(m.massY),fmt(m.baseX),fmt(m.baseY),fmt(v.review.factors[i]?.value,4)]))+
      note('Wi qiymatlari uchun 9-jadval orasida chiziqli interpolyatsiya va 38-banddagi quyi chegara ishlatiladi. 39-band istisnosi qo‘llanmagan. Wi spektral javobdan alohida ko‘rsatiladi.')+
      note('X va Y javoblari ishorasiz cho‘qqi qiymatlardir. Ular xizmat yuki va armatura kombinatsiyalariga qo‘shilmaydi.');
  }
  function registry(query,domain,marked){
    const db=JeyaStandards,rows=domain==='Katalog'?[]:db.search(query,domain);
    const more=!domain||domain==='Katalog'?db.search(query,'Katalog'):[];
    const count=rows.length+more.length;
    return cards(stat('LexUZ · ShNQ',db.entries.length),stat('Arxiv · QMQ',db.archive.length),stat('O‘qildi',marked.size),stat('Topildi',count))+
      (!count?note('Bu so‘rovga mos hujjat topilmadi. Kod yoki yo‘nalishni o‘zgartiring.'):'')+
      rows.map(e=>`<section class="geo-doc"><div><b>${esc(e.code)}</b> · ${esc(e.domain)}
      <a target="_blank" rel="noopener noreferrer" href="${esc(e.url)}">${e.archived?'Bekor qilish buyrug‘i':'LexUZ'} ↗</a></div>
      <h3>${esc(e.title)}</h3><small>${e.archived?'Kuchini yo‘qotgan · '+e.retiredOn:'Kuchga kirgan · '+e.effective} · № ${esc(e.order)} · ${esc(e.clause)}</small>
      <p>${esc(e.note)}</p>${e.replaces.length?note('Avvalgi hujjat · '+esc(e.replaces.join(', '))):''}
      ${e.archived?'':`<button class="secondary" type="button" data-norm="${e.id}" aria-pressed="${marked.has(e.id)}">${marked.has(e.id)?'✓ O‘qildi':'O‘qildi deb belgilash'}</button>`}</section>`).join('')+
      (more.length?'<h3>Vazirlik katalogi · '+more.length+'</h3>'+
        note('Qidiruv uchun qisqa mavzular. Ushbu tahrirlarning amal qilishi tekshirilmagan. Hisobda ishlatilmaydi.')+
        table(['Kod','Mavzu','Manba'],more.map(e=>[esc(e.code),esc(e.title),
          '<a target="_blank" rel="noopener noreferrer" href="'+esc(e.url)+'">Gov.uz ↗</a>'])):'');
  }
  function open(b,projectName,onSave){
    const s=b.arch.engineering.siteStudy||JeyaSite.defaults(),marked=new Set(s.checks);
    const d=document.createElement('dialog'),one=sel=>d.querySelector(sel),button=k=>one('[data-site="'+k+'"]');
    d.className='geo-work';d.setAttribute('aria-label','Zamin, spektr va konstruktiv chizmalar');
    d.innerHTML=`<div class="geo-head">${btn('close','Ortga','ArrowLeft')}<div class="geo-name"><b>Zamin va spektr</b><small>${esc(projectName)} · ${esc(b.name)}</small></div>
      ${btn('csv','CSV','FileSpreadsheet','secondary')}${btn('dxf','DXF','DraftingCompass','secondary')}${btn('html','A3 albom','Printer','secondary')}${btn('zip','ZIP','Download','secondary')}${btn('save','Qoralamaga','Save','primary')}</div>
      <div class="geo-tabs">${Object.entries(tabs).map(([k,t])=>btn(k,t)).join('')}</div>
      <div class="geo-body"><form id="geo-form"><div class="geo-fields">${panel(s)}</div><div class="geo-run">${btn('run','Hisoblash','RotateCw','primary')}</div></form>
      <div class="geo-view"><div id="geo-message" hidden role="alert"></div><div id="geo-result"></div></div></div>
      <div class="geo-status"><span>Eskiz · Muhandis tekshiruvi zarur</span><span id="geo-state" role="status"></span></div>`;
    document.body.append(d);
    let tab=s.stability?'stability':s.rc?'rc':'soil',trial=null,v=null,pages=null,index=0,selected='',count=s.ground.layers.length,dirty=false,pending=false;
    const result=one('#geo-result'),fields=one('#geo-form'),status=one('#geo-state'),msg=one('#geo-message');
    const get=k=>fields.elements.namedItem(k),value=k=>get(k).value.trim();
    const num=k=>{const t=value(k);if(!t||!Number.isFinite(+t))throw Error('Sonli maydonlarni to‘ldiring.');return +t};
    function readLayers(parse){
      return Array.from({length:count},(_,i)=>({name:value('l'+i+'name'),
        ...Object.fromEntries(Object.keys(layerFields).map(k=>[k,(parse?num:value)('l'+i+k)]))}));
    }
    function read(){
      return {site:value('site'),geologySource:value('geologySource'),spectrumSource:value('spectrumSource'),
        region:num('region'),soil:num('soil'),checks:[...marked],
        ...(num('ztEnabled')?{stability:{mode:value('ztMode'),ks:num('ztKs'),kh:num('ztKh'),phi:num('ztPhi'),cohesion:num('ztC'),
          friction:num('ztFriction'),soilType:value('ztSoil'),category:num('ztCategory'),confirmed:!!num('ztConfirmed'),source:value('ztSource')}}:{}),
        ...(num('rcEnabled')?{rc:{blinding:!!num('blinding'),cover:num('rcCover'),dia:num('rcDia'),pitch:num('rcPitch'),
          minRatio:num('rcRatio')/100,rbt:num('rcRbt'),xiLimit:num('rcXi'),shearLimit:num('rcShear')}}:{}),
        ground:{...s.ground,water:num('water'),layers:readLayers(true),...Object.fromEntries(Object.keys(footing).map(k=>[k,num(k)]))},
        spectrum:{...s.spectrum,method:value('method'),damping:num('damping')/100,target:num('target')/100,count:num('count'),points:points(value('points'))}};
    }
    function controls(){
      for(const k of ['save','csv','dxf','html','zip'])button(k).disabled=!v||pending;
      button('run').disabled=pending;
      button('compare').disabled=!v?.rc||pending;
      one('#zt-fields').hidden=value('ztEnabled')!=='1';
      one('#zt-manual').hidden=value('ztMode')==='auto';
      one('#pt-form').hidden=value('rcEnabled')!=='1';
      button('add').disabled=count>=12;
      status.textContent=pending?'Fayl o‘qilmoqda':v?v.ground.pads.length+' tayanch · '+v.spectrum.config.method+' · '+v.spectrum.modes.length+' shakl':'Qayta hisoblang';
    }
    function invalidate(){
      dirty=true;trial=null;v=null;pages=null;index=0;msg.hidden=true;
      one('#geo-pages').innerHTML='';controls();
      result.innerHTML=note('Yangi natijalarni olish uchun «Hisoblash»ni bosing.');
    }
    function showError(err){
      msg.hidden=false;msg.textContent=err.message;one('.geo-view').scrollTop=0;
    }
    function attempt(fn){try{fn()}catch(err){showError(err)}}
    function solve(){
      if(pending)return;
      trial=null;v=null;pages=null;msg.hidden=true;result.innerHTML='';one('#geo-pages').innerHTML='';controls();
      v=JeyaSite.run(b,read());
      selected=(v.stability?.pads.find(t=>t.status==='review')||v.joint?.pads.find(t=>!t.draw)||v.rc?.pads.find(t=>!t.draw)||v.ground.pads.find(t=>t.status==='review')||
        (v.rc?v.rc.pads.reduce((a,b)=>a.punch>=b.punch?a:b):v.ground.pads[0])).id;
      one('.geo-view').scrollTop=0;
      controls();render();
    }
    function album(){
      if(!pages)pages=JeyaSiteExport.sheets(v,projectName);
      return pages;
    }
    function render(){
      for(const k of Object.keys(tabs)){
        button(k).setAttribute('aria-pressed',String(k===tab));
        one('[data-pane="'+k+'"]').hidden=k!==tab;
      }
      one('.geo-run').hidden=tab==='standards'&&!!v;
      if(tab==='standards'){result.innerHTML=registry(one('#geo-search').value,one('#geo-domain').value,marked);return}
      if(!v){result.innerHTML=note('Natijalar uchun «Hisoblash»ni bosing.');return}
      let body;
      if(tab==='soil')body=geology(v.ground);
      if(tab==='foundation')body=foundation(v,selected);
      if(tab==='rc')body=concrete(v,selected,trial);
      if(tab==='stability')body=stability(v,selected);
      if(tab==='joint')body=joint(v,selected);
      if(tab==='spectrum')body=(v.stability?note('Spektr bikr tayanchlarda hisoblangan. Zamin prujinalari faqat statik modelga qo‘shildi.'):'')+response(v);
      if(tab==='drawings'){
        const list=album();
        index=Math.min(index,list.length-1);
        one('#geo-pages').innerHTML=list.map((p,i)=>`<button type="button" data-sheet="${i}" aria-pressed="${index===i}"><b>${esc(p.code)}</b><span>${esc(p.title)}</span></button>`).join('');
        const page=list[index];
        body=`<div class="geo-page-head"><b>${esc(page.code)} · ${esc(page.title)}</b>${btn('svg','SVG','FileImage','secondary')}</div><div class="geo-sheet">${page.svg}</div>`+
          note('A3 · '+(index+1)+' / '+list.length+' · Chizmadagi diametrlar amaldagi modeldan olingan. Taglik va AR poydevori alohida variantlar.');
      }
      result.innerHTML=body+'<div class="geo-flags"><b>Nazorat · '+v.warnings.length+'</b>'+v.warnings.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>';
    }
    function download(data,name,type){
      const a=document.createElement('a');
      a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type}));a.download=name;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    function close(){if(!dirty||confirm('Qoralamaga o‘tkazilmagan o‘zgarishlar bekor qilinsinmi?'))d.close()}
    function command(k,el){
      if(k==='close')return close();
      if(Object.hasOwn(tabs,k)){tab=k;one('.geo-view').scrollTop=0;one('.geo-fields').scrollTop=0;render();return}
      if(k==='run')return solve();
      if(k==='add'||k==='remove'){
        const list=readLayers(false);
        if(k==='add'&&count<12)list.push({name:'Qatlam '+(count+1),thickness:'',gamma:'',gammaSat:'',modulus:'',bearing:''});
        if(k==='remove'&&count>1)list.splice(+el.dataset.index,1);
        count=list.length;one('#geo-layers').innerHTML=layers(list);invalidate();return;
      }
      if(!v||pending)return;
      if(k==='compare'&&v.rc){
        trial=JeyaSite.compare(v);
        one('.geo-view').scrollTop=0;render();return;
      }
      if(k==='trial'&&trial){
        const a=trial[+el.dataset.index];
        get('width').value=a.width;get('length').value=a.length;get('rcDia').value=a.dia;
        invalidate();solve();return;
      }
      if(['ptpage','ztpage','tupage'].includes(k)&&v.rc){
        const prefix=k.slice(0,2).toUpperCase()+'-';
        index=Math.max(0,album().findIndex(page=>page.code.startsWith(prefix)));
        command('drawings');one('[data-sheet="'+index+'"]')?.scrollIntoView({block:'nearest'});return;
      }
      if(k==='save'){onSave(v.settings);d.close();return}
      if(k==='zip')download(JeyaSiteExport.bundle(v,album(),projectName),'JEYA_KR.zip');
      if(k==='csv')download(JeyaSiteExport.csv(v),'JEYA_Zamin.csv','text/csv;charset=utf-8');
      if(k==='dxf')download(JeyaSiteExport.dxf(v),'JEYA_KR.dxf','application/dxf');
      if(k==='html')download(JeyaSiteExport.html(album(),projectName),'JEYA_KR_A3.html','text/html;charset=utf-8');
      if(k==='svg')download(album()[index].svg,album()[index].code+'.svg','image/svg+xml;charset=utf-8');
    }
    fields.oninput=e=>{
      if(e.target.id==='geo-search'||e.target.id==='geo-domain'){attempt(render);return}
      if(e.target.name)invalidate();
    };
    get('rcEnabled').onchange=()=>{
      if(value('rcEnabled')==='0')get('ztEnabled').value='0';
      if(!pending)attempt(solve);
    };
    get('ztEnabled').onchange=()=>{
      if(value('ztEnabled')==='1')get('rcEnabled').value='1';
      if(!pending)attempt(solve);
    };
    get('ztMode').onchange=()=>{
      if(value('ztMode')==='auto'&&!(Number(value('ztKs'))>0))get('ztKs').value=JeyaStability.defaults().ks;
      invalidate();
    };
    fields.onsubmit=e=>{e.preventDefault();if(tab!=='standards')attempt(solve)};
    one('#geo-domain').onchange=()=>attempt(render);
    one('#geo-import').onchange=async e=>{
      const input=e.target,file=input.files[0];if(!file||pending)return;
      pending=true;invalidate();get('points').disabled=true;
      try{
        if(file.size>64000)throw Error('Spektr fayli 64 kB dan kichik bo‘lishi kerak.');
        const list=points(await file.text());
        JeyaSpectrum.validate({...JeyaSpectrum.defaults(),points:list});
        if(d.open){get('points').value=pointText(list);get('spectrumSource').value=file.name.slice(0,160)}
      }catch(err){if(d.open)showError(err)}
      finally{pending=false;get('points').disabled=false;input.value='';controls()}
    };
    d.onclick=e=>attempt(()=>{
      const el=e.target.closest('[data-site]'),pad=e.target.closest('[data-pad]'),sheet=e.target.closest('[data-sheet]'),norm=e.target.closest('[data-norm]');
      if(el)command(el.dataset.site,el);
      else if(norm){
        const id=norm.dataset.norm;dirty=true;
        if(marked.has(id))marked.delete(id);else marked.add(id);
        if(v){v.settings.checks=[...marked];v.review.items.forEach(t=>t.checked=marked.has(t.id));pages=null}
        render();
      }else if(v&&pad){selected=pad.dataset.pad;render();one('.geo-view').scrollTop=0}
      else if(v&&sheet){index=+sheet.dataset.sheet;render();one('.geo-view').scrollTop=0}
    });
    d.oncancel=e=>{e.preventDefault();close()};d.onkeydown=e=>e.stopPropagation();d.onclose=()=>d.remove();
    d.showModal();render();attempt(solve);
  }
  globalThis.JeyaSiteEditor=Object.freeze({open,points});
})();
