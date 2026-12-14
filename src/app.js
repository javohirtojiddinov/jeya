(() => {
'use strict';
const $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
const {types,limits}=JeyaStore, letters='ABC', modal=$('#modal'), scene=$('#scene');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const fmt=(n,d=1)=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:d});
const amount=n=>n>=1e9?fmt(n/1e9,2)+' mlrd':n>=1e6?fmt(n/1e6,1)+' mln':fmt(n,0);
const date=n=>new Date(n).toLocaleString('ru-RU',{dateStyle:'short',timeStyle:'short'});
const svg=(key,size=18)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+JEYA_ICONS[key]+'</svg>';
const btn=(doit,name,icon='',cls='',extra='')=>'<button type="button" class="'+cls+'" data-do="'+doit+'" '+extra+'>'+(icon?svg(icon):'')+name+'</button>';
const title=(name,hint='')=>'<div class="section-title">'+name+(hint?'<small>'+hint+'</small>':'')+'</div>';
const stat=(name,value)=>'<div class="stat"><span>'+name+'</span><b>'+value+'</b></div>';
const note=(s,kind='')=>'<p class="note '+kind+'">'+s+'</p>';
const area=n=>n>=10000?fmt(n/10000,3)+' ga':fmt(n,1)+' m²';
const cost=q=>p.rate?amount(q.totalCost)+' so‘m':'Narx kiritilmagan';
const balance=q=>[['Yashil hudud',q.greenArea,'#9ac971'],['Yo‘l va maydonlar',q.pathArea,'#cbb699'],['Suv havzalari',q.waterArea,'#5bbbbb'],['Binolar',q.builtArea,'#a3a9c4']];
const icons=()=>{for(const i of all('[data-icon]'))i.outerHTML=svg(i.dataset.icon);for(const b of all('button[title]'))b.setAttribute('aria-label',b.title)};
let book,p,plans,index,plan,audit,tab='summary',messages=[],mode='select',view,frame,toastTimer,picked=null,draft,loading=false,saveId=0,operation=0;
const camera={zoom:1,yaw:.53,pitch:.81,offset:[0,0],flat:false,hidden:[],grid:true,dimensions:true,measure:[]};
function toast(s){
  const el=$('#toast');el.textContent=s;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3900);
}
function problem(e){
  const msg=e?.message||String(e);
  if(modal.open){
    const err=$('#error');err.textContent=msg;err.hidden=false;err.scrollIntoView({block:'nearest'});
  }else toast(msg);
}
function show(name,content,wide=false){
  $('#modal-head').innerHTML='<h2 id="dlg-title">'+name+'</h2>'+btn('close','','X','icon','aria-label="Yopish"');
  $('#modal-content').innerHTML='<div id="error" role="alert" hidden></div>'+content;
  modal.setAttribute('aria-labelledby','dlg-title');
  modal.classList.toggle('wide',wide);
  if(!modal.open)modal.showModal();
  $('#modal-content').scrollTop=0;
}
function close(){modal.close();operation++;loading=false}
function fit(){
  Object.assign(camera,{zoom:1,offset:[0,0],yaw:.53,pitch:.81,measure:[]});choose(null);invalidate();
}
function draw(){
  frame=null;if(!plan)return;
  view=JeyaScene.draw(scene,p,plan,{...camera,selected:picked?.id,light:document.body.classList.contains('light')});
  if(!view)return;
  const angle=camera.flat?0:Math.atan2(Math.sin(camera.yaw),Math.cos(camera.yaw)*Math.sin(camera.pitch));
  $('#compass').style.transform='rotate('+angle+'rad)';
  $('#ruler').innerHTML='<span style="width:'+view.pixels+'px"></span>'+fmt(view.step,3)+' m';
}
function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
function choose(item){
  picked=item;
  const pick=$('#pick');pick.hidden=!item;
  if(item)pick.innerHTML='<span><strong>'+esc(item.name)+'</strong> · '+
    (item.kind==='tree'?'Balandligi '+fmt(item.height)+' m':fmt(JeyaEngine.area(item.points))+' m²'+(item.floors?' · '+item.floors+' qavat':'')+(item.width?' · '+fmt(item.width)+' m':''))+'</span>'+
    (item.kind==='building'?btn('cad','CAD','PencilLine','secondary'):'')+btn('unpick','','X','icon','aria-label="Tanlovni bekor qilish"');
  invalidate();
}
function previews(selector='[data-preview]'){
  all(selector).forEach(c=>JeyaScene.draw(c,p,plans[Number(c.dataset.preview)],{mini:true,flat:c.classList.contains('top-view')}));
}
function activePanel(on){$('#inspector').classList.toggle('expanded',on)}
function resetView(){
  camera.hidden=[];fit();setMode('select');
}
function setMode(m){
  mode=m;camera.measure=[];choose(null);
  scene.style.cursor=m==='measure'?'crosshair':m==='pan'?'grab':'default';
  for(const b of all('#rail [data-do]'))b.classList.toggle('current',b.dataset.do===mode);
  $('#hint').textContent=m==='measure'?'O‘lchash uchun ikki nuqtani tanlang · Esc — chiqish':m==='pan'?'Ko‘rinishni surish uchun torting':'Sichqoncha bilan boshqaring · G‘ildirak bilan yaqinlashtiring';
  $('#tip').textContent=m==='measure'?'Ikki nuqtani belgilang':'';
}
function updateCamera(){
  for(const b of all('#mode button'))b.classList.toggle('current',b.dataset.do===(camera.flat?'2d':'3d'));
  invalidate();
}
async function save(){
  const id=++saveId;
  const el=$('#status');el.textContent='Saqlanmoqda…';
  try{await JeyaStore.save(book);if(id===saveId)el.innerHTML=svg('CircleCheck',14)+' Qurilmada saqlandi'}
  catch{if(id===saveId)el.textContent='Saqlanmadi · JSON nusxa oling'}
}
function render(usePlans){
  ({p,index}=JeyaStore.current(book));plans=usePlans||JeyaEngine.generate(p);plan=plans[index];
  audit=JeyaSupervisor.review(p,plans,index);
  $('#project-title').innerHTML='<span>'+esc(p.name)+'</span>'+svg('ChevronDown',17);
  document.title=p.name+' · JEYA Project';
  $('#subtitle').innerHTML=svg('MapPin',14)+' '+esc(p.location||'Manzil kiritilmagan')+'<b>·</b>'+esc(types[p.type]);
  $('#sample').hidden=!p.sample;
  $('#progress').innerHTML='<i></i>'+(p.approved?'05 / 10  ·  Loyihaoldi tayyorgarligi':'03 / 10  ·  Konsepsiya')+svg('ChevronRight',13);
  $('#variants').innerHTML=plans.map((q,i)=>btn('variant','<canvas data-preview="'+i+'"></canvas><span><small>'+letters[i]+' variant</small><strong>'+esc(q.name)+'</strong></span>','',index===i?'active':'','data-i="'+i+'" aria-pressed="'+(index===i)+'"')).join('');
  renderSide();choose(null);previews();updateCamera();
}
function commit(next,i,why,options={},prepared){
  if(next.cadType&&next.cadType!==next.type&&Object.values(next.cad||{}).some(list=>list.length))
    throw Error('Obyekt turi o‘zgardi. Parametrlarda CAD tahrirlarini ajrating yoki yangi loyiha yarating.');
  const qs=prepared||JeyaEngine.generate(JeyaStore.validate(next));
  if(JeyaSupervisor.review(next,qs,i).issues.some(t=>t.level==='error'))throw Error('Hisoblashda xato bor. O‘lchamlar va qiymatlarni tekshiring.');
  const wasApproved=p?.approved;
  JeyaStore.record(book,next,i,why,options);
  close();
  if(options.newProject){tab='summary';messages=[]}
  if(!prepared&&!options.retainView)resetView();render(qs);save();
  if(!options.approve&&wasApproved&&!options.newProject)toast('O‘zgarish saqlandi. Konsepsiyani qayta tasdiqlang.');
}
function switchPlan(i){
  if(i!==index)commit(p,i,letters[i]+' variant tanlandi',{},plans);else close();
}
function renderSide(){
  const side=$('#details');
  for(const b of all('#side-tabs button'))b.classList.toggle('current',tab===b.dataset.do);
  if(tab==='chat')return chatUI();
  const rows=balance(plan).filter(v=>v[1]>.0001);
  const exceeds=p.budget&&plan.totalCost>p.budget;
  side.innerHTML='<section class="scroll">'+
   '<div class="eyebrow"><span>'+letters[index]+' VARIANT</span>'+(p.approved?'<span class="approved">TASDIQLANGAN</span>':'<span>ESKIZ</span>')+'</div>'+
   '<h1>'+esc(plan.name)+'</h1><p class="description">'+esc(plan.description)+'</p>'+
   '<div class="metrics"><div>'+svg('SquareDashed',17)+'Maydon<b>'+area(plan.area)+'</b></div><div>'+svg('Trees',17)+'Daraxtlar<b>'+fmt(plan.treeCount)+' ta</b></div></div>'+
   title('Hudud balansi',fmt(plan.area,1)+' m²')+
   '<div class="balance">'+rows.map(([label,n,col])=>'<div style="background:'+col+';width:'+n/plan.area*100+'%"></div>').join('')+'</div>'+
   rows.map(([label,n,col])=>'<div class="stat area-row"><i style="background:'+col+'"></i><span>'+label+'</span><small>'+fmt(n,0)+' m²</small><b>'+fmt(n/plan.area*100)+'%</b></div>').join('')+
   '<hr>'+btn('cost','<div><span>Dastlabki qiymat</span><strong class="'+(exceeds?'over':'')+'">'+cost(plan)+'</strong></div>'+svg('ChevronRight',17),'','cost')+
   (p.rate&&p.budget?'<div class="budget"><div style="width:'+Math.min(100,plan.totalCost/p.budget*100)+'%" class="'+(exceeds?'over':'')+'"></div></div><div class="cap"><span>'+(p.exampleRate?'Namunaviy budjet':'Budjet')+'</span> '+amount(p.budget)+' so‘m</div>':'')+
   '<hr>'+btn('chat','<div><b>JEYA Supervisor</b><p>'+esc(audit.recommendation===null?'Nazoratni tekshiring.':audit.recommendation===index?'Tavsiya etilgan variant.':letters[audit.recommendation]+' variantini ham ko‘rib chiqing.')+'</p></div>'+svg('ChevronRight',16),'Sparkles','advisor')+
   '</section><div class="side-bottom">'+btn('edit','Parametrlar','SlidersHorizontal','secondary')+
   (p.approved?btn('prep','Keyingi bosqich','ArrowRight','primary'):btn('approve','Tasdiqlash','Check','primary'))+'</div>';
}
function chatUI(){
  $('#details').innerHTML='<section class="scroll chat"><div class="ai-logo">'+svg('Sparkles',26)+'</div><h2>JEYA Supervisor</h2>'+
  note('Mahalliy yordamchi buyruqlarni taniydi va loyiha parametrlarini tekshiradi.')+
  '<div class="bubble">'+(audit.recommendation===null?'':letters[audit.recommendation]+' variantni tavsiya qilaman. ')+esc(audit.reasons.join(' '))+'</div>'+
  ['Variantlarni solishtir','Kamchiliklar','Yo‘lak eni 3,5 m'].map(s=>btn('suggest',s,'','tag','data-text="'+s+'"')).join('')+
  messages.map(([who,s])=>'<div class="bubble '+who+'">'+esc(s)+'</div>').join('')+'</section>'+
  '<form id="ask"><input id="question" required autocomplete="off" maxlength="600" placeholder="Savol yoki buyruq…" aria-label="Savol yoki buyruq">'+
  '<button class="primary" type="submit" title="Yuborish" aria-label="Yuborish">'+svg('ArrowUp')+'</button></form>';
  const log=$('.chat');log.scrollTop=log.scrollHeight;
  $('#ask').onsubmit=e=>{e.preventDefault();ask($('#question').value)};
}
function ask(question){
  if(!question.trim())return;
  const result=JeyaSupervisor.ask(question,p,plans,index);
  messages.push(['user',question],['bot',result.reply]);
  if(result.index!=null||result.patch){
    const next={...p,...result.patch};
    if(result.patch?.width&&!result.patch.areaOnly)delete next.areaOnly;
    if(result.patch?.rate!==undefined)delete next.exampleRate;
    try{commit(next,result.index??index,'JEYA AI · '+question.slice(0,95))}
    catch(e){messages.push(['bot','O‘zgarish saqlanmadi. '+e.message])}
  }
  chatUI();$('#question').focus();
}
function compare(){
  show('Variantlarni solishtirish','<div class="compare">'+plans.map((q,i)=>'<article class="'+(i===index?'active':'')+'">'+
    '<div class="eyebrow"><span>'+letters[i]+' VARIANT</span><span>'+(audit.recommendation===i?'TAVSIYA':'')+'</span></div>'+
    '<canvas data-preview="'+i+'" class="top-view"></canvas><h2>'+esc(q.name)+'</h2><p class="description">'+esc(q.description)+'</p>'+
    stat('Yashil hudud',fmt(q.greenPercent)+'%')+stat('Daraxtlar',fmt(q.treeCount)+' ta')+stat('Bino izi',fmt(q.builtArea)+' m²')+stat('Suv',fmt(q.waterArea)+' m²')+stat('Yo‘l va maydon',fmt(q.pathArea)+' m²')+stat('Qiymat',cost(q))+
    btn('variant',index===i?'Tanlangan':'Tanlash',index===i?'Check':'ArrowRight',index===i?'primary':'secondary','data-i="'+i+'"')+'</article>').join('')+'</div>'+
    note((audit.recommendation===null?'':'JEYA tavsiyasi · '+letters[audit.recommendation]+' variant. ')+esc(audit.reasons.join(' '))+' '+esc(plan.areaMethod)),true);
  previews('.compare canvas');
}
function costs(){
  show('Dastlabki qiymat',p.rate?'<div class="table-wrap"><table><thead><tr><th>Bo‘lim</th><th>Hajm</th><th>Koef.</th><th>So‘m</th></tr></thead><tbody>'+
  plan.costLines.map(row=>'<tr><td>'+esc(row.name)+'</td><td>'+fmt(row.quantity,2)+' '+esc(row.unit)+'</td><td>'+fmt(row.factor,2)+'</td><td>'+fmt(row.amount,0)+'</td></tr>').join('')+
  '</tbody></table></div>'+stat('Jami',fmt(plan.totalCost,0)+' so‘m')+stat('1 m² uchun bazaviy narx',fmt(p.rate,0)+' so‘m')+
  note((p.exampleRate?'Namunaviy narx ishlatildi. ':'')+plan.costBasis)+btn('edit','Narxni tahrirlash','PencilLine','secondary'):note('Qiymatni hisoblash uchun 1 m² bazaviy narxini kiriting.')+btn('edit','Parametrlar','SlidersHorizontal','primary'));
}
const fields={width:'Eni, m',depth:'Bo‘yi, m',pathWidth:'Yo‘lak eni, m',floors:'Qavatlar soni',greenTarget:'Yashil hudud, %',rate:'1 m² narxi, so‘m',budget:'Budjet, so‘m'};
let fresh=false,backupIndex=null;
function editor(isNew=false,upload=false){
  fresh=isNew;backupIndex=null;draft=isNew?JeyaStore.empty():structuredClone(p);
  const field=(key,label)=>'<label>'+label+'<input name="'+key+'" type="number" required min="'+limits[key][0]+'" max="'+limits[key][1]+'" step="'+(key==='floors'?'1':'any')+'"></label>';
  show(isNew?'Yangi loyiha':upload?'Boshlang‘ich fayllar':'Loyiha parametrlari',
    '<form id="editor"><div class="form-grid"><div class="form-block">'+title('01 · Topshiriq')+
    '<div class="pair"><label>Loyiha nomi<input name="name" maxlength="90" placeholder="Loyiha nomi" required></label>'+
    '<label>Obyekt turi<select name="type">'+Object.entries(types).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label></div>'+
    '<label>Joylashuv<input name="location" maxlength="150" placeholder="Viloyat, tuman"></label>'+
    '<label>Texnik topshiriq<textarea name="brief" rows="4" maxlength="8000" placeholder="Masalan, Qibrayda 3 ga park. Yo‘lak eni 2,5 m, budjet 2,4 mlrd so‘m."></textarea></label>'+
    btn('parse','Matndan parametrlarni olish','Sparkles','secondary')+'<p class="note" id="parsed" aria-live="polite"></p>'+
    title('02 · Fayllar')+
    '<label id="drop">'+svg('FileUp',21)+'<b>Faylni tanlang yoki bu yerga tashlang</b><small>JEYA JSON, KML, KMZ, GeoJSON, DXF, TXT, PDF, JPG, PNG<br>DWG, IFC, SHP · faqat sarlavha</small>'+
    '<input id="file" type="file" accept=".txt,.geojson,.json,.kml,.kmz,.dxf,.jpg,.jpeg,.png,.pdf,.dwg,.ifc,.shp" multiple></label><div id="files"></div></div>'+
    '<div class="form-block">'+title('03 · O‘lchamlar va maqsad')+
    '<div id="origin"></div><div class="pair">'+Object.entries(fields).map(([k,v])=>field(k,v)).join('')+'</div>'+
    '<p class="note" id="basis"></p>'+note('Narx va budjet uchun 0 kiritilsa, ular belgilanmagan hisoblanadi. Yashil hudud ulushi maqsad sifatida tekshiriladi. Tahlil natijasini saqlashdan oldin ko‘rib chiqing.')+
    '<div id="project-area"></div><label class="task" id="reset-cad" hidden><input type="checkbox" id="clear-cad">Barcha variantlarda CAD tahrirlarini olib tashlash</label><p id="cad-advice" class="note"></p></div></div>'+
    '<div class="modal-bottom">'+btn('close','Bekor qilish','','secondary')+'<button type="submit" class="primary" id="prepare">'+svg('WandSparkles')+'3 ta variant yaratish</button></div></form>',true);
  const form=$('#editor');fillForm();
  form.elements.type.onchange=()=>{
    readForm();const preset=JeyaStore.empty(draft.type);
    for(const k of ['floors','pathWidth','greenTarget'])draft[k]=preset[k];
    if(fresh&&!draft.site&&!draft.manual&&!draft.areaOnly){draft.width=preset.width;draft.depth=preset.depth}
    fillForm();
  };
  form.oninput=e=>{
    if(['width','depth'].includes(e.target.name)){delete draft.areaOnly;draft.manual=true}
    if(e.target.name==='rate')delete draft.exampleRate;
    readForm();areaInfo();
  };
  $('#file').onchange=e=>loadFiles([...e.target.files]);
  const drop=$('#drop');
  drop.ondragover=e=>{e.preventDefault();drop.classList.add('hover')};
  drop.ondragleave=()=>drop.classList.remove('hover');
  drop.ondrop=e=>{e.preventDefault();drop.classList.remove('hover');loadFiles([...e.dataTransfer.files])};
  form.onsubmit=e=>{
    e.preventDefault();if(loading)return;
    try{
      readForm();draft.name=draft.name.trim();delete draft.manual;
      delete draft.sample;
      const next={...draft};
      if($('#clear-cad').checked)delete next.cad;
      if(Object.values(next.cad||{}).some(list=>list.length)&&next.cadType&&next.cadType!==next.type)
        throw Error('Obyekt turini almashtirish uchun avval CAD tahrirlarini ajrating.');
      if(!next.cad)delete next.cadType;
      commit(next,fresh?(backupIndex??0):index,fresh?'Loyiha yaratildi':'Parametrlar yangilandi',{newProject:fresh});
      activePanel(false);toast('3 ta variant tayyor. Natijalarni solishtiring.');
    }catch(e){problem(e)}
  };
  if(upload)$('#file').click();
}
function readForm(){
  const parts=$('#editor').elements;
  for(const key of ['name','location','brief','type'])draft[key]=parts[key].value;
  for(const k of Object.keys(fields))if(!parts[k].disabled)draft[k]=parts[k].valueAsNumber;
}
function fillForm(){
  const parts=$('#editor').elements;
  for(const k of ['name','location','brief','type',...Object.keys(fields)]){
    const locked=draft.site&&['width','depth'].includes(k);
    parts[k].disabled=!!locked;
    parts[k].value=locked?Number(draft[k].toFixed(3)):draft[k]??'';
  }
  areaInfo();fileList();
}
function areaInfo(){
  const edited=Object.values(draft.cad||{}).some(list=>list.length);
  $('#reset-cad').hidden=!edited;
  $('#cad-advice').textContent=edited?'Tahrirlangan binolar o‘z joyi, o‘lchami va qavatlarini saqlaydi. Umumiy qavatlar soni faqat qolgan binolarga qo‘llanadi.':'';
  $('#origin').innerHTML=draft.site?'<div class="notice">'+esc(draft.site.crs)+' · '+draft.boundary.length+' nuqta '+btn('manual','Chegarani ajratish','','tag')+'</div>':draft.areaOnly?note('Maydon bo‘yicha kvadrat shakl qabul qilindi.','warn'):'';
  $('#basis').textContent=draft.exampleRate?'Namunaviy bazaviy narx ishlatilmoqda. Haqiqiy qiymatni kiriting.':'';
  const n=draft.site?.area||draft.width*draft.depth;
  $('#project-area').innerHTML=stat('Umumiy maydon',n>0?area(n):'—');
}
function fileList(){
  $('#files').innerHTML=draft.files.map((f,i)=>'<div class="file-item">'+
    (f.preview?'<img alt="Namuna" src="'+esc(f.preview)+'">':svg('FileText'))+'<div><b>'+esc(f.name)+'</b><p>'+esc(f.summary)+'</p>'+
    (f.warning?note(esc(f.warning),'warn'):'')+(f.text?btn('use-text','Matnni olish','','tag','data-i="'+i+'"'):'')+
    (f.preview?btn('trace','Chegara chizish','DraftingCompass','tag','data-i="'+i+'"'):'')+'</div>'+
    btn('remove-file','','X','icon','data-i="'+i+'" aria-label="Faylni ajratish"')+'</div>').join('');
}
function manual(){
  delete draft.site;delete draft.boundary;delete draft.origin;delete draft.sourceId;
}
async function loadFiles(files){
  if(!files.length||loading)return;
  const token=++operation;
  loading=true;$('#prepare').disabled=true;$('#error').hidden=true;$('#prepare').textContent='Fayllar o‘qilmoqda…';
  const errors=[];let acceptedSite=false;
  try{
    for(let file of files){
      if(draft.files.length>=15){errors.push('Bitta loyihaga 15 tagacha fayl biriktiring.');break}
      try{
        if(files.length===1&&/\.json$/i.test(file.name)&&await loadSnapshot(file))continue;
        const {site,...fileMeta}=await JeyaIO.read(file);
        if(token!==operation||!modal.open)return;
        readForm();
        fileMeta.id=JeyaStore.uid();
        if(site){
          if(acceptedSite)throw Error('Bir vaqtda faqat bitta chegara tanlang.');
          if([site.width,site.depth].some(x=>x<5||x>10000))throw Error('Chegara eni va bo‘yi 5 – 10 000 m oralig‘ida bo‘lishi kerak.');
          if(draft.sourceId)draft.files=draft.files.filter(f=>f.id!==draft.sourceId);
          manual();delete draft.areaOnly;
          Object.assign(draft,{site,boundary:site.boundary,width:site.width,depth:site.depth,sourceId:fileMeta.id});
          if(site.crs==='WGS84')draft.origin=site.origin;
          acceptedSite=true;
        }
        if(!draft.name)draft.name=file.name.replace(/\.[^.]+$/,'').slice(0,90);
        draft.files.push(fileMeta);
        if(fileMeta.text&&!draft.brief)draft.brief=fileMeta.text.slice(0,8000);
        fillForm();
      }catch(err){errors.push(file.name+' · '+err.message)}
    }
    if(errors.length)problem(errors.join('\n'));
    else $('#files')?.scrollIntoView({block:'nearest'});
  }finally{
    if(token===operation&&$('#prepare')){
      loading=false;$('#prepare').disabled=false;$('#prepare').innerHTML=svg('WandSparkles')+'3 ta variant yaratish';$('#file').value='';
    }
  }
}
function parseBrief(){
  readForm();
  const patch=JeyaSupervisor.parse(draft.brief);
  if(draft.site){delete patch.width;delete patch.depth;delete patch.areaOnly}
  if(patch.width){draft.manual=true;if(!patch.areaOnly)delete draft.areaOnly}
  if(patch.rate!==undefined)delete draft.exampleRate;
  Object.assign(draft,patch);fillForm();
  const labels={...fields,type:'Obyekt turi',location:'Joylashuv'};
  $('#parsed').textContent=Object.keys(patch).length?'Olingan qiymatlarni tekshiring · '+Object.keys(patch).filter(k=>labels[k]).map(k=>labels[k].split(',')[0]).join(', '):'Yangi parametr topilmadi. Masalan, “30 × 40 m, 2 qavatli uy”.';
}
const stages=['Boshlang‘ich ma’lumotlar','Hudud tahlili','Konsepsiya variantlari','Foydalanuvchi tasdig‘i','Loyihaoldi tayyorgarligi','BIM/GIS modeli','Ishchi loyiha','Hisob va smeta','Kompleks nazorat','Yakuniy loyiha'];
function review(){
  show('Loyiha nazorati','<div class="form-grid"><section>'+title('Loyihalash tartibi')+
    stages.map((label,i)=>'<div class="step '+(i===(p.approved?4:2)?'now':'')+'"><b>'+String(i+1).padStart(2,'0')+'</b>'+label+'<small>'+
    (i===0?'Kiritildi':i===1?'Dastlabki':i===2?'3 variant':i===3?(p.approved?'Tasdiqlandi':'Kutilmoqda'):i===4&&p.approved?'Ro‘yxat':i===5?'Eskiz modeli':svg('LockKeyhole',14))+'</small></div>').join('')+
    note('CAD / BIM rejimida bino konturlari va qavatlari tahrirlanadi. Ishchi loyiha uchun ekspert tekshiruvi kerak.')+btn('cad','CAD / BIM','DraftingCompass','secondary')+'</section>'+
    '<section>'+title('JEYA Supervisor')+alerts()+title('Tavsiya etilgan bo‘limlar')+
    audit.sections.map(s=>'<div class="section-item">'+esc(s)+'</div>').join('')+'</section></div>'+
    '<div class="modal-bottom">'+btn('edit','Parametrlar','SlidersHorizontal','secondary')+(p.approved?btn('prep','Tayyorgarlik','ListChecks','primary'):btn('approve','Tanlovni ko‘rish','Check','primary'))+'</div>',true);
}
function alerts(){
  return audit.issues.map(i=>'<div class="alert '+i.level+'">'+svg(i.level==='info'?'Info':'TriangleAlert',17)+'<div><b>'+esc(i.title)+'</b><p>'+esc(i.detail)+'</p></div></div>').join('');
}
function approve(){
  if(p.approved)return;
  show('Konsepsiyani tasdiqlash','<h2>'+letters[index]+' · '+esc(plan.name)+'</h2>'+stat('Maydon',area(plan.area))+stat('Dastlabki qiymat',cost(plan))+
    alerts()+note('Bu tanlov faqat hozirgi eskizga tegishli. Qurilish yoki me’yoriy muvofiqlik uchun mas’ul mutaxassis xulosasi zarur. Keyingi o‘zgarishlar yangi tasdiqni talab qiladi.')+
    '<div class="modal-bottom">'+btn('close','Ortga','','secondary')+(audit.incomplete?btn('cad','Bino qo‘shish','Plus','primary'):btn('confirm','Tanlovni tasdiqlayman','Check','primary'))+'</div>');
}
function prep(){
  if(!p.approved)throw Error('Avval konsepsiyani tasdiqlang.');
  const list=['Chegara va topografik syomka','Geologiya va seysmik ma’lumotlar','Boshlang‘ich ruxsat hujjatlari','Muhandislik tarmoqlari uchun texnik shartlar','Mas’ul mutaxassislar bilan topshiriqni kelishish'];
  const history=book.projects[book.active].history,entry=history.at(-1);
  show('Loyihaoldi tayyorgarligi',note(letters[index]+' variant · '+date(p.approvedAt)+' da tanlandi. Yig‘ilgan hujjatlarni belgilang. Belgilar sizning qaydlaringiz sifatida saqlanadi.')+
    list.map((s,i)=>'<label class="task"><input data-task="'+i+'" type="checkbox" '+(entry.tasks?.[i]?'checked':'')+'>'+s+'</label>').join('')+
    note('Vakolatli ekspert tasdig‘i va ishchi loyiha hisoblari bu versiyada bajarilmaydi.')+'<div class="modal-bottom">'+btn('export','Eskizni eksport qilish','Download','primary')+'</div>');
  all('[data-task]').forEach(el=>el.onchange=()=>{entry.tasks??={};entry.tasks[el.dataset.task]=el.checked;save()});
}
function layers(){
  const kinds={tree:'Daraxtlar',bed:'Gulzorlar',water:'Suv havzalari',path:'Yo‘laklar',plaza:'Maydonchalar',sport:'Sport va o‘yin',road:'Avtomobil yo‘li',building:'Binolar'};
  show('Qatlamlar',Object.entries(kinds).filter(([k])=>plan.items.some(x=>x.kind===k)).map(([k,label])=>
    '<label class="task"><input type="checkbox" data-layer="'+k+'" '+(!camera.hidden.includes(k)?'checked':'')+'>'+label+'<small>'+plan.items.filter(x=>x.kind===k).length+'</small></label>').join('')+
    ['grid','dimensions'].map((k,i)=>'<label class="task"><input type="checkbox" data-overlay="'+k+'" '+(camera[k]?'checked':'')+'>'+(i?'O‘lchamlar · to‘g‘ri to‘rtburchak':'Koordinata to‘ri')+'</label>').join('')+
    note('Qatlam yashirilsa ham geometriya, hudud balansi va chizma eksporti saqlanadi.')+btn('close','Tayyor','Check','primary'));
  all('[data-layer]').forEach(el=>el.onchange=()=>{const k=el.dataset.layer;camera.hidden=el.checked?camera.hidden.filter(i=>i!==k):camera.hidden.concat(k);choose(null)});
  all('[data-overlay]').forEach(el=>el.onchange=()=>{camera[el.dataset.overlay]=el.checked;invalidate()});
}
function historyList(){
  const history=book.projects[book.active].history;
  show('Loyiha tarixi',note('Oxirgi 40 ta holat saqlanadi. Eski holat yangi nusxa sifatida tiklanadi va qayta tasdiqlashni talab qiladi.')+
    history.map(({p,at,index,why},i)=>'<div class="file-item">'+svg(p.approved?'CircleCheck':'History')+'<div><b>'+esc(why)+'</b><p>'+date(at)+' · '+letters[index]+' variant · '+fmt(p.width,2)+' × '+fmt(p.depth,2)+' m</p></div>'+
    (i===history.length-1?'<small>Joriy</small>':btn('diff','Farqi','','tag','data-i="'+i+'"')+btn('restore','Tiklash','','tag','data-i="'+i+'"'))+'</div>').reverse().join(''));
}
function difference(i){
  const old=book.projects[book.active].history[i],before=JeyaEngine.preview(old.p,old.index);
  const diff=JeyaRevision.compare(before,plan);
  const pair=(label,a,b)=>stat(label,fmt(a,3)+' → '+fmt(b,3));
  const labels={width:'Eni, m',depth:'Bo‘yi, m',x:'X, m',y:'Y, m',angle:'Burilish, °',floors:'Qavatlar',levelHeight:'Qavat balandligi, m',name:'Nomi',arch:'Arxitektura'};
  const value=v=>typeof v==='number'?fmt(v,4):esc(v);
  const comparable=old.index===index&&old.p.type===p.type;
  const limitsA=JeyaRules.validate(old.p.rules),limitsB=JeyaRules.validate(p.rules);
  const limitLabels={setback:'Chegaradan masofa, m',gap:'Binolar oralig‘i, m',height:'Balandlik, m',far:'FAR',coverage:'Qurilish izi, %',source:'Manba va band'};
  const limitsChanged=Object.keys(limitLabels).filter(k=>limitsA[k]!==limitsB[k]).map(k=>
    '<p>'+limitLabels[k]+' · '+value(limitsA[k]??'—')+' → '+value(limitsB[k]??'—')+'</p>').join('');
  const edits=diff.map(({before:a,after:b,fields})=>'<div class="diff-list"><b>'+esc((b||a).name)+
    (a&&b?'':b?' · qo‘shildi':' · olib tashlandi')+'</b>'+fields.map(k=>k==='arch'?JeyaDesign.changes(a.arch,b.arch).map(note=>'<p>'+esc(note)+'</p>').join(''):'<p>'+labels[k]+' · '+value(a[k])+' → '+value(b[k])+'</p>').join('')+'</div>').join('');
  show('Versiyalar farqi',note(date(old.at)+' · '+letters[old.index]+' variant → Joriy '+letters[index]+' variant')+
    pair('Qurilish izi, m²',before.builtArea,plan.builtArea)+pair('Qavatlar maydoni, m²',before.floorArea,plan.floorArea)+
    pair('Yashil ulush, %',before.greenPercent,plan.greenPercent)+pair('Daraxtlar',before.treeCount,plan.treeCount)+
    (p.rate&&old.p.rate?pair('Qiymat, so‘m',before.totalCost,plan.totalCost):'')+
    (limitsChanged?'<div class="diff-list"><b>Cheklovlar</b>'+limitsChanged+'</div>':'')+
    (comparable?(edits||note('Bino parametrlari bir xil.')):note('Turli variantlar uchun umumiy ko‘rsatkichlar solishtirildi.'))+
    '<div class="modal-bottom">'+btn('history','Tarix','History','secondary')+btn('restore','Tiklash','RotateCw','primary','data-i="'+i+'"')+'</div>');
}
function engineering(showSite=false){
  const item=picked?.kind==='building'?picked:JeyaRevision.buildings(plan)[0];
  if(!item){cad();return}
  close();activePanel(false);
  JeyaEngEditor.open(p,index,item,spec=>{
    const rev=JeyaRevision.create(p,index,item.id);
    rev.update(spec);
    const next=rev.project;
    next.cadType=next.type;
    commit(next,index,'Muhandislik · '+letters[index]+' · '+spec.name,{retainView:true});
    tab='summary';messages=[];renderSide();
  },false,showSite===true);
}
function architect(){
  const item=picked?.kind==='building'?picked:JeyaRevision.buildings(plan)[0];
  if(!item){cad();return}
  close();activePanel(false);
  JeyaArchitect.open(p,index,item,spec=>{
    const revision=JeyaRevision.create(p,index,item.id);
    revision.update(spec);
    const next=revision.project;
    next.cadType=next.type;
    commit(next,index,'Arxitektura · '+letters[index]+' · '+spec.name,{retainView:true});
    tab='summary';messages=[];renderSide();
  });
}
function cad(){
  const id=picked?.kind==='building'?picked.id:undefined;
  close();activePanel(false);
  JeyaCad.open(p,index,id,(next,reason)=>{
    next.cadType=next.type;
    commit(next,index,reason,{retainView:true});tab='summary';renderSide();
    if(!next.sample)messages=[];
  });
}
function projects(){
  show('Loyihalar',book.projects.map(({history},i)=>{const {at,p}=history.at(-1);return btn('open','<div><b>'+esc(p.name)+'</b><p>'+date(at)+' · '+esc(types[p.type])+'</p></div>'+svg(book.active===i?'Check':'ChevronRight'),'FolderOpen','file-item','data-i="'+i+'"')}).join('')+
    '<div class="modal-bottom">'+btn('stabilitydemo','Zamin turg‘unligi','DraftingCompass','secondary')+btn('paddemo','Taglik armaturasi','Layers','secondary')+btn('sitedemo','Zamin va spektr','DraftingCompass','secondary')+btn('engdemo','Karkas namunasi','Boxes','secondary')+btn('demo','Uy namunasi','Building2','secondary')+btn('new','Yangi loyiha','Plus','primary')+'</div>');
}
const formats={
  svg:['FileImage','SVG · A3','Tahrirlanadigan bosh reja','image/svg+xml'],
  dxf:['DraftingCompass','DXF','Metrda, CAD qatlamlari','application/dxf'],
  report:['Printer','A3 hisobot','HTML · oching va PDF sifatida chop eting','text/html'],
  quantities:['Boxes','BIM · CSV','Qavatlar, elementlar, hajmlar va IFC ID','text/csv'],
  csv:['FileSpreadsheet','CSV','Dastlabki qiymat jadvali','text/csv'],
  png:['Camera','PNG','Joriy ko‘rinish','image/png'],
  jpg:['Image','JPG','Joriy ko‘rinish','image/jpeg'],
  ifc:['Building2','IFC4','Bino, xonalar va BIM elementlari','application/x-step'],
  glb:['Boxes','GLB','3D konseptual model','model/gltf-binary'],
  geojson:['Map','GeoJSON','Geografik koordinatalar','application/geo+json'],
  json:['FileJson','JEYA · JSON','Barcha tahrirlar va chegara','application/json']
};
function exportList(){
  show('Eksport',note(esc(p.name)+' · '+letters[index]+' variant · '+(p.approved?'Tanlangan konsepsiya':'Tasdiqlanmagan eskiz'))+
    '<div class="export-grid">'+(JeyaRevision.buildings(plan).length?
    btn('sheet','<div><b>AR · A3</b><p>Reja, fasad va kesim · SVG / PDF</p></div>','PencilRuler','file-item'):'')+
    Object.entries(formats).filter(([k])=>(k!=='geojson'||p.site?.crs==='WGS84')&&(k!=='quantities'||JeyaRevision.buildings(plan).length)).map(([key,[icon,label,help]])=>
      btn('download','<div><b>'+label+'</b><p>'+help+'</p></div>',icon,'file-item','data-key="'+key+'"')).join('')+'</div>'+
    note('Fayllar dastlabki o‘rganish uchun mo‘ljallangan. IFC4 va GLB mahalliy koordinatalardagi soddalashtirilgan modellardir. Hisobotga topshiriq va nazorat qaydlari kiritiladi.'));
}
function deliver(blob,ext){
  if(!blob)return problem(Error('Faylni tayyorlab bo‘lmadi.'));
  const a=document.createElement('a'),url=URL.createObjectURL(blob);
  a.href=url;a.download=p.name.replace(/[^\p{L}\p{N}_-]/gu,'_')+'_'+letters[index]+'.'+ext;
  a.click();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
function download(k){
  const type=formats[k][3];
  if(k==='png'||k==='jpg'){
    const temp=document.createElement('canvas');
    temp.width=scene.width*2;temp.height=scene.height*2;
    const c=temp.getContext('2d');c.fillStyle=getComputedStyle(document.body).getPropertyValue('--bg');c.fillRect(0,0,temp.width,temp.height);
    const capture=document.createElement('canvas');capture.style.cssText='position:fixed;visibility:hidden;width:'+scene.clientWidth+'px;height:'+scene.clientHeight+'px;left:-20000px';
    document.body.append(capture);
    try{JeyaScene.draw(capture,p,plan,{...camera,light:document.body.classList.contains('light'),quality:2});c.drawImage(capture,0,0,temp.width,temp.height)}
    finally{capture.remove()}
    c.fillStyle=getComputedStyle(document.body).getPropertyValue('--text');c.font='600 '+Math.max(16,temp.width*.013)+'px Segoe UI';c.fillText('JEYA  /  '+p.name+'   ·   '+letters[index]+'   /   Eskiz',25,temp.height-24,temp.width-50);
    temp.toBlob(b=>deliver(b,k),type,.965);return;
  }
  const project={...p,warnings:audit.issues.map(i=>i.detail)};
  if(p.site?.crs==='LOCAL')project.warnings.push('Masshtab rasmdan olindi. Chegarani geodezik o‘lchov bilan tekshiring.');
  if(p.exampleRate)project.warnings.push('Namunaviy bazaviy narx ishlatilgan.');
  const specs=Object.values(p.cad||{}).flat().map(b=>b.arch?.engineering);
  const version=specs.some(e=>e?.siteStudy?.stability)?8:specs.some(e=>e?.siteStudy?.rc)?7:specs.some(e=>e?.siteStudy)?6:specs.some(e=>e?.analysis)?5:specs.some(Boolean)?4:3;
  const data=k==='json'?JSON.stringify({jeyaVersion:version,index,project:{...p,approved:false,approvedAt:undefined,files:[],sourceId:undefined}},null,2):
    (['ifc','glb'].includes(k)?JeyaModel:JeyaExport)[k](project,plan);
  deliver(new Blob([data],{type}),k==='report'?'html':k==='quantities'?'BIM.csv':k);
}
async function loadSnapshot(file){
  if(file.size>32000000)throw Error('JSON fayli 32 MB dan katta.');
  let raw;
  try{raw=JSON.parse(await file.text())}catch{return false}
  if(![1,2,3,4,5,6,7,8].includes(raw?.jeyaVersion))return false;
  const x=raw.project,d=JeyaStore.empty();
  if(!x||typeof x!=='object')throw Error('Loyiha ma’lumoti topilmadi.');
  if(typeof x.modelId==='string'&&/^[A-Za-z0-9_-]{1,80}$/.test(x.modelId))d.modelId=x.modelId;
  if(x.cad!==undefined){d.cad=x.cad;d.cadType=x.type}
  if(x.rules!==undefined)d.rules=JeyaRules.validate(x.rules);
  for(const key of Object.keys(limits))d[key]=x[key];
  for(const k of ['name','location','brief','type']){
    if(typeof x[k]!=='string')throw Error('JEYA fayli to‘liq emas.');
    d[k]=x[k].slice(0,k==='brief'?8000:150);
  }
  d.areaOnly=!!x.areaOnly;d.exampleRate=!!x.exampleRate;
  if(x.boundary){
    if(!Array.isArray(x.boundary)||x.boundary.length>1500||x.boundary.some(pt=>!Array.isArray(pt)||pt.length!==2||!pt.every(Number.isFinite)))
      throw Error('Chegara nuqtalarini tekshiring.');
    d.boundary=x.boundary;
    if(x.site?.crs==='WGS84'&&['scale','origin'].every(k=>Array.isArray(x.site[k])&&x.site[k].length===2&&x.site[k].every(Number.isFinite))&&x.site.scale.every(v=>v>0)){
      d.site={crs:'WGS84',origin:x.site.origin,scale:x.site.scale,boundary:d.boundary};
      d.origin=x.site.origin;
    }else d.site={crs:x.site?.crs==='LOCAL'?'LOCAL':'DXF',boundary:d.boundary};
  }
  const concept=JeyaEngine.generate(JeyaStore.validate(d))[0];
  if(d.site)Object.assign(d.site,{area:concept.area,width:d.width,depth:d.depth});
  if(!modal.open||!$('#editor'))return true;
  backupIndex=[0,1,2].includes(raw.index)?raw.index:0;
  draft=d;fresh=true;$('#clear-cad').checked=false;fillForm();$('#parsed').textContent='JEYA nusxasi ochildi. Alohida loyiha sifatida saqlanadi.';return true;
}
const handlers={
  home:()=>{close();activePanel(false);tab='summary';renderSide()},
  engineering,stabilitydemo:()=>{commit(JeyaSite.stabilityDemo(),1,'Zamin turg‘unligi',{newProject:true});engineering(true)},paddemo:()=>{commit(JeyaSite.padDemo(),1,'Taglik armaturasi',{newProject:true});engineering(true)},sitedemo:()=>{commit(JeyaSite.demo(),1,'Zamin va spektr',{newProject:true});engineering(true)},engdemo:()=>{commit(JeyaEngineering.demo(),1,'Karkas namunasi',{newProject:true});engineering()},
  architect,demo:()=>{commit(JeyaDesign.demo(),1,'Uy namunasi',{newProject:true});architect()},
  projects,history:historyList,diff:b=>difference(+b.dataset.i),approve,prep,review,compare,cost:costs,layers,close,cad,
  sheet:()=>JeyaCad.sheet(p,plan,picked?.id),
  summary:()=>{tab='summary';renderSide()},chat:()=>{tab='chat';renderSide();$('#question').focus()},
  panel:()=>{activePanel(true)},'close-side':()=>activePanel(false),
  new:()=>editor(true),import:()=>editor(false,true),edit:()=>editor(),
  parse:parseBrief,manual:()=>{readForm();manual();fillForm()},
  trace:b=>{
    readForm();
    const file=draft.files[b.dataset.i];
    JeyaTrace.start(file.preview,draft.sourceId===file.id?draft.site?.trace:null,site=>{
      manual();delete draft.areaOnly;
      Object.assign(draft,{site,width:site.width,depth:site.depth,boundary:site.boundary,sourceId:file.id});
      file.warning='Chegara rasmdan qo‘lda olindi. Geodezik o‘lchov va masshtabni tekshiring.';
      fillForm();
    }).catch(problem);
  },
  'remove-file':b=>{readForm();if(draft.files[b.dataset.i].id===draft.sourceId)manual();draft.files.splice(+b.dataset.i,1);fillForm()},
  'use-text':b=>{readForm();draft.brief=draft.files[b.dataset.i].text.slice(0,8000);fillForm();$('#editor textarea').focus()},
  confirm:()=>{commit(p,index,letters[index]+' variant tasdiqlandi',{approve:true},plans);prep()},
  '2d':()=>{camera.flat=true;fit();updateCamera()},'3d':()=>{camera.flat=false;fit();updateCamera()},
  fit,north:()=>{camera.yaw=0;camera.offset=[0,0];invalidate()},unpick:()=>choose(null),
  select:()=>setMode('select'),pan:()=>setMode('pan'),measure:()=>setMode('measure'),
  zoomin:()=>zoom(1.18),zoomout:()=>zoom(.85),
  theme:()=>theme(!document.body.classList.contains('light')),
  open:b=>{book.active=Number(b.dataset.i);messages=[];tab='summary';resetView();render();save();close();activePanel(false)},
  restore:b=>{const old=book.projects[book.active].history[b.dataset.i];commit(old.p,old.index,'Tarixdan tiklandi');messages=[];renderSide()},
  variant:b=>switchPlan(+b.dataset.i),suggest:b=>ask(b.dataset.text),
  export:exportList,download:b=>download(b.dataset.key),
  help:()=>show('Bosh reja bilan ishlash',
    '<h3>1 · Yangi loyiha</h3>'+note('“+” tugmasini bosing. Qisqa topshiriqni yozib, matndan parametrlarni oling yoki chegarani yuklang. Fayllarning asl nusxasi brauzerga saqlanmaydi.')+
    '<h3>2 · Ko‘rinish</h3>'+note('3D rejimida tortib aylantiring. G‘ildirak bilan yaqinlashtiring. Shift tugmasini bosib suring. Ikki barmoq bilan masshtabni o‘zgartiring. Obyektni bossangiz uning ma’lumotlari chiqadi. Chizg‘ich yerdagi ikki nuqta orasini o‘lchaydi.')+
    '<h3>3 · Qaror</h3>'+note('Variantlar va ogohlantirishlarni tekshiring. Konsepsiya tasdiqlangach, loyihaoldi ro‘yxati ochiladi. Har qanday yangi tahrir qayta tasdiqlanadi.')+
    '<h3>4 · Saqlash</h3>'+note('Loyihalar shu qurilma va brauzerda saqlanadi. JSON nusxa parametrlarni saqlaydi. Uni fayl sifatida qayta ochish mumkin. Brauzer ma’lumotlarini tozalash mahalliy tarixni ham o‘chiradi.')+
    '<h3>5 · CAD / BIM</h3>'+note('Binoni tanlang. Burchaklardan tortib o‘lchamni, doira orqali burilishni o‘zgartiring. Aniq qiymatlarni panelda kiriting. Cheklovlar barcha variantlarga qo‘llanadi. AR · A3 tugmasi chizmani ochadi. Saqlash yangi versiya yaratadi.')+
    '<h3>6 · Arxitektura</h3>'+note('Binoni tanlang va Arxitekturani oching. Qavatlar turlicha tahrirlanadi. Kontur binoning barcha qavatlariga tegishli. Uy namunasini loyiha nomi ustiga bosib ochish mumkin.')+
    '<h3>7 · Muhandislik</h3>'+note('Bino tanlang. Karkas o‘qlarini metrda, kesim va armaturani millimetrda kiriting. Tarmoqlarni rejada chizing. Nazorat bo‘limi kesishuvlarni ko‘rsatadi. Statika bo‘limida faqat tanlangan rigelning soddalashtirilgan hisobi bor.')+
    '<h3>8 · Karkas hisobi</h3>'+note('Muhandislik → Hisob orqali bino karkasini tekshiring. Yuklar, seysmik koeffitsiyentlar va hisobiy mustahkamliklar namunaviy. O‘zgartirgach, Hisoblash tugmasini bosing. Qoralamaga o‘tkazing va muhandislik oynasida saqlang. Natijalarni mutaxassis tekshirishi kerak.')+
    '<h3>9 · Zamin va spektr</h3>'+note('Muhandislik → Zamin / KR orqali grunt qatlamlari, tagliklar, spektr va me’yorlar reyestrini oching. Ishchi chizmalar loyihasi A3 va DXF formatlarida tayyorlanadi. Haqiqiy obyekt uchun izlanishlar va muhandis tekshiruvi zarur.')+
    '<h3>10 · Taglik armaturasi</h3>'+note('Zamin / KR → Taglik armaturasi bo‘limida hisobni yoqing. Karkasdagi ishorali kombinatsiyalar alohida ishlatiladi. Talablar bajarilmagan taglik uchun sterjen chiqarilmaydi. PT varaqlarini Chizmalardan oling.')+
    '<h3>11 · Elastik tayanchlar va tugunlar</h3>'+note('«Zamin turg‘unligi» namunasini oching yoki «Zamin / KR → Turg‘unlik» orqali elastik tayanchlarni tanlang. Grunt parametrlarining manbasini kiriting. ZT va TU varaqlarida hisob va tugunlarni tekshiring. Hisob bo‘limi va modal spektr bikr tayanchlarga asoslangan.')+
    btn('new','Yangi loyiha','Plus','primary'))
};
function theme(light){
  document.body.classList.toggle('light',light);
  $('[data-do="theme"]').innerHTML=svg(light?'Moon':'Sun');
  try{localStorage.setItem('jeya-theme',light?'light':'dark')}catch{}
  invalidate();
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-do]');
  if(b&&!b.disabled){
    try{handlers[b.dataset.do](b)}catch(err){problem(err)}
  }
});
modal.addEventListener('cancel',()=>{operation++;loading=false});
modal.addEventListener('click',e=>{if(e.target===modal){let b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()}});
function zoom(f,x=scene.clientWidth/2,y=scene.clientHeight/2){
  const next=Math.min(8,Math.max(.35,camera.zoom*f)),ratio=next/camera.zoom;
  camera.offset=camera.offset.map((o,i)=>o*ratio+(i?y-view.center[1]:x-view.center[0])*(1-ratio));
  camera.zoom=next;invalidate();
}
scene.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.12),e.offsetX,e.offsetY)};
let drag=null;
const pointers=new Map();
const gap=()=>Math.hypot(...[...pointers.values()][0].map((x,i)=>x-[...pointers.values()][1][i]));
scene.onpointerdown=e=>{
  if(!view)return;
  scene.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(pointers.size>1){drag.multiple=true;drag.gap=gap();return}
  drag={x:e.clientX,y:e.clientY,o:camera.offset,a:camera.yaw,b:camera.pitch,pan:e.shiftKey||e.button===1||mode==='pan'||camera.flat};
};
scene.onpointermove=e=>{
  if(!drag||!pointers.has(e.pointerId))return;
  pointers.set(e.pointerId,[e.clientX,e.clientY]);
  if(drag.multiple){if(pointers.size===2){const d=gap();if(drag.gap)zoom(d/drag.gap);drag.gap=d}return}
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)<4&&!drag.moved)return;
  drag.moved=true;
  if(drag.pan)camera.offset=[drag.o[0]+dx,drag.o[1]+dy];
  else{camera.yaw=drag.a+dx*.007;camera.pitch=Math.min(1.48,Math.max(.32,drag.b+dy*.005))}
  invalidate();
};
scene.onpointerup=scene.onpointercancel=scene.onlostpointercapture=e=>{
  if(!pointers.delete(e.pointerId)||!drag)return;
  if(e.type==='pointerup'&&!drag.multiple&&!drag.moved){
    const at=[e.offsetX,e.offsetY];
    if(mode==='measure'){
      if(camera.measure.length===2)camera.measure=[];
      camera.measure.push(view.inverse(at));$('#tip').textContent=camera.measure.length===1?'Ikkinchi nuqtani belgilang':'Yangi o‘lchov uchun nuqtani belgilang';invalidate();
    }else if(mode==='select')choose(view.hit(at));
  }
  if(!pointers.size)drag=null;
};
document.onkeydown=e=>{
  if(document.querySelector('dialog[open]')||e.target.matches('textarea,input,select'))return;
  if(e.key==='Escape'){setMode('select');activePanel(false)}
  if(e.key==='0')fit();
  if(e.key==='+'||e.key==='=')zoom(1.18);
  if(e.key==='-')zoom(.85);
};
new ResizeObserver(()=>{invalidate();if(plans)previews()}).observe(scene);
(async()=>{
  icons();try{theme(localStorage.getItem('jeya-theme')==='light')}catch{theme(false)}
  let ready=true;
  try{book=await JeyaStore.open()}catch{book=JeyaStore.starter();ready=false}
  setMode('select');render();
  if(ready)save();else $('#status').textContent='Saqlanmadi · JSON nusxa oling';
})().catch(problem);
})();
