/* One transaction per building. Only validated parameters go into a revision. */
(() => {
  'use strict';
  const escape=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const fmt=(v,n=2)=>Number(v).toLocaleString('ru-RU',{maximumFractionDigits:n});
  const mm=x=>+(1000*x).toFixed(6);
  const tabs={frame:['Karkas','Grid2X2'],steel:['Armatura','Layers'],net:['Tarmoqlar','Map'],calc:['Statika','ChartNoAxesColumn'],issues:['Nazorat','ListChecks']};
  const icon=(k,n=17)=>`<svg width="${n}" height="${n}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${JEYA_ICONS[k]}</svg>`;
  const btn=(key,label,k,cls='',only=false)=>`<button type="button" data-eng="${key}" class="${cls}" title="${escape(label)}" aria-label="${escape(label)}">${k?icon(k):''}${only?'':'<span>'+escape(label)+'</span>'}</button>`;
  const opt=(id,label,value)=>`<option value="${escape(id)}" ${value===id?'selected':''}>${escape(label)}</option>`;
  const hint=t=>`<p class="en-hint">${t}</p>`;
  const field=(key,label,v,kind='number')=>`<label>${label}<input name="${key}" type="${kind}" ${kind==='number'?'step="any"':''} required value="${escape(v)}"></label>`;
  const pair=(k,v)=>`<div class="en-stat"><span>${escape(k)}</span><b>${escape(v)}</b></div>`;
  const title=t=>`<h3>${escape(t)}</h3>`;
  const options=(id,label,content)=>`<label>${label}<select id="${id}">${content}</select></label>`;
  const ok=(label='Qo‘llash')=>`<button type="submit" class="primary" id="eng-apply">${icon('Check')}${label}</button>`;
  const form=s=>`<form id="eng-form">${s}</form>`;
  const systems=()=>JeyaMEP.systems;
  const pointList=pts=>pts.map(p=>p.join('  ')).join('\n');
  const numbers=t=>t.trim().split(/[\s;]+/).map(n=>Number(n.replace(',','.')));
  function download(data,file,mime){
    const a=document.createElement('a');
    a.href=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:mime}));
    a.download=file;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  }
  function section(w,d,dia,f,label){
    const s=Math.min(104/w,88/d),W=w*s,H=d*s;
    const x=(139-W)/2,y=54-H/2,t=(f.cover+f.tieDia/2)*s,m=(f.cover+f.tieDia+dia/2)*s;
    return `<svg viewBox="0 0 139 137" role="img" aria-label="${label} kesimi">
      <rect x="${x}" y="${y}" width="${W}" height="${H}" fill="var(--soft)" stroke="var(--sub)"/>
      <rect x="${x+t}" y="${y+t}" width="${W-2*t}" height="${H-2*t}" stroke="var(--accent)" fill="none" stroke-width="${s*f.tieDia}"/>
      ${[x+m,x+W-m].flatMap(cx=>[y+m,y+H-m].map(cy=>`<circle cx="${cx}" cy="${cy}" r="${s*dia/2}" fill="var(--warning)"/>`)).join('')}
      <g text-anchor="middle" font-size="11" fill="currentColor"><text x="69.5" y="116">${label} · 4Ø${dia}</text>
      <text x="69.5" y="131" fill="var(--sub)">${w} × ${d} mm</text></g></svg>`;
  }
  function diagram(L,q,x){
    const a=JeyaEngineering.statics(L,q,x),px=18+252*x/L,v=q?31:0;
    return `<svg class="en-diag" viewBox="0 0 288 160" role="img" aria-label="Ko‘ndalang kuch va eguvchi moment diagrammalari">
      <g stroke="var(--faint)" stroke-width="1"><path d="M18 45H270M18 142H270"/><path d="M${px} 9V150" stroke-dasharray="2 3"/></g>
      <path d="M18 45 v-${v} L270 ${45+v} V45Z" stroke="#76b6e6" fill="#76b6e626"/>
      <path d="M18 142 Q144 ${142-v*2.8} 270 142Z" fill="var(--glow)" stroke="var(--accent)"/>
      <g fill="var(--text)" font-size="11"><text x="18" y="10">V · kN</text><text x="18" y="96">M · kN·m</text>
      <text x="18" y="156">0</text><text x="270" y="156" text-anchor="end">${fmt(L,3)} m</text></g>
      <circle cx="${px}" cy="${45-v*(1-2*x/L)}" r="3.5" fill="#76b6e6"/>
      <circle cx="${px}" cy="${142-v*5.6*x/L*(1-x/L)}" r="3.5" fill="var(--accent)"/></svg>`+
      pair('Har bir tayanch',fmt(a.reaction,3)+' kN')+pair('M max',fmt(a.maxMoment,3)+' kN·m')+
      pair('V(x)',fmt(a.shear,3)+' kN')+pair('M(x)',fmt(a.moment,3)+' kN·m');
  }

  function open(project,index,item,onSave,nested=false,showSite=false){
    const state=JeyaEngineering.create(item);
    const b=()=>state.value;
    const spec=()=>state.spec;
    const original=!!item.arch?.engineering;
    let startError='';
    if(!original){
      const sample=project.sample&&item.id==='b1'&&item.width===14&&item.depth===10&&item.floors===2&&
        JSON.stringify(item.arch?.outline)===JSON.stringify(JeyaDesign.profiles.L);
      try{state.initialize(sample)}catch(err){startError=err.message}
    }
    const initial=JSON.stringify(spec());
    let data=JeyaEngineering.build(b()),floor=1,tab='frame',mode='all',selected=null;
    let routeId=null,creating=false,modified=false,sketch=null,position=50;
    let view,drag=null,raf,timer;
    const cam={zoom:1,yaw:.59,pitch:.63,offset:[0,0]};
    const layers={frame:true,services:true,bars:false,arch:true};
    const d=document.createElement('dialog');
    d.className='eng-work';d.setAttribute('aria-label','Muhandislik muharriri');
    const one=s=>d.querySelector(s),action=k=>one('[data-eng="'+k+'"]');
    const floors=Array.from({length:item.floors},(_,i)=>opt(i+1,(i+1)+'-qavat',1)).join('');
    d.innerHTML=`<div class="en-head">
      ${btn('exit','Ortga','ArrowLeft','',true)}<div class="en-name"><b>${escape(item.name)}</b><small>${escape(project.name)} · ${'ABC'[index]}</small></div>
      <div class="en-history">${btn('undo','Bekor qilish · Ctrl+Z','Undo2','',true)}${btn('redo','Qaytarish · Ctrl+Y','Redo2','',true)}</div>
      <div class="en-modes">${btn('plan','Reja','Grid2X2')}${btn('floor','Qavat','Layers2')}${btn('all','3D','Box')}</div>
      <div class="en-ops">${btn('sheet','KR · A3','FileImage','secondary')}${btn('csv','CSV','FileSpreadsheet','secondary')}${btn('save',nested?'CAD ga o‘tkazish':'Saqlash','Check','primary')}</div>
    </div>
    <div class="en-body"><div class="en-tabs">${btn('site','Zamin / KR','Layers','en-study')}${btn('study','Hisob','DraftingCompass','en-study')}${Object.entries(tabs).map(([k,[label,i]])=>btn(k,label,i)).join('')}</div>
      <div class="en-stage"><canvas tabindex="0" aria-label="Karkas va tarmoqlar chizmasi"></canvas>
        <div class="en-top"><select id="eng-floor" aria-label="Qavat">${floors}</select>
          <div class="en-layers">${[['frame','Karkas'],['bars','Armatura'],['services','Tarmoqlar'],['arch','Bino']].map(([k,v])=>btn('layer-'+k,v)).join('')}</div>
        </div>
        <div class="en-bottom"><div class="en-legend"></div>
          <div class="en-zoom">${btn('png','PNG saqlash','Camera','',true)}${btn('out','Uzoqlashtirish','Minus','',true)}${btn('fit','Markazga','Scan','',true)}${btn('in','Yaqinlashtirish','Plus','',true)}</div>
        </div>
        <div id="eng-message" role="status" hidden></div>
      </div>
      <div class="en-panel"><div class="en-caption"></div><div class="en-edit"></div><div class="en-summary"></div></div>
    </div>
    <div class="en-status"><span id="eng-tip"></span><b>Eskiz · Muhandis tekshiruvi zarur</b><span id="eng-state"></span></div>`;
    document.body.append(d);
    const canvas=one('canvas'),pane=one('.en-edit'),msg=one('#eng-message');
    function tell(text,error=false){
      clearTimeout(timer);msg.hidden=false;msg.classList.toggle('bad',error);msg.textContent=text;
      timer=setTimeout(()=>msg.hidden=true,error?9000:3400);
    }
    function run(fn){try{fn();return true}catch(err){tell(err.message,true);return false}}
    function paint(){
      raf=null;if(!d.open)return;
      view=JeyaEngView.draw(canvas,b(),data,{...cam,...layers,floor,mode,selected,sketch,
        light:document.body.classList.contains('light'),moving:!!drag});
    }
    function draw(){if(!raf)raf=requestAnimationFrame(()=>run(paint))}
    function reset(){Object.assign(cam,{zoom:1,yaw:.59,pitch:.63,offset:[0,0]});view=null;draw()}
    function zoom(mult){cam.zoom=Math.min(14,Math.max(.25,cam.zoom*mult));draw()}
    function changeMode(v){mode=v;reset();refresh()}
    const currentRoutes=()=>spec().routes.filter(r=>r.floor===floor);
    const route=()=>currentRoutes().find(r=>r.id===routeId);
    const member=()=>data.members.find(m=>m.id===selected&&m.floor===floor);
    const beams=()=>data.members.filter(m=>m.kind==='beam'&&m.floor===floor);
    const activeBeam=()=>beams().find(m=>m.id===selected)||beams()[0];
    const dirty=()=>modified||!!sketch||JSON.stringify(spec())!==initial;
    function refresh(){
      action('undo').disabled=!modified&&!sketch&&!state.undoable;
      action('redo').disabled=!!sketch||modified||!state.redoable;
      action('save').disabled=!state.dirty&&!modified&&!sketch;
      one('#eng-floor').value=String(floor);
      for(const key of [...Object.keys(tabs),'all','floor','plan'])action(key).setAttribute('aria-pressed',String(key===tab||key===mode));
      for(const [k,v] of Object.entries(layers))action('layer-'+k).setAttribute('aria-pressed',String(v));
      one('#eng-state').textContent=modified||state.dirty||sketch?'Qoralama':'Saqlangan';
      one('#eng-tip').textContent=sketch?'Nuqtalarni bosing · Enter tugatadi · Esc bekor qiladi':
        mode==='plan'?'Tanlash uchun bosing · Rejani tortib suring':'Aylantirish uchun torting · Shift bilan suring';
      canvas.style.cursor=sketch?'crosshair':mode==='plan'?'default':'grab';
      const colors=[];
      if(layers.frame&&data.members.length)colors.push(['Ustun','#f3bf79'],['Rigel','#9dbcd4']);
      if(layers.services)for(const [id,{label,color}] of Object.entries(systems()))
        if(data.segments.some(r=>r.system===id&&(mode==='all'||floor===r.floor)))colors.push([label,color]);
      one('.en-legend').innerHTML=colors.map(([label,c])=>`<span><i style="background:${c}"></i>${escape(label)}</span>`).join('');
      draw();
    }
    function framePanel(){
      const f=spec().frame||JeyaFrame.defaults(b());
      return form(
        title('O‘qlar · m')+
        field('xs','X · chapdan o‘ngga',f.xs.join('  '),'text')+
        field('ys','Y · yuqoridan pastga',f.ys.join('  '),'text')+
        hint('2–12 ta koordinatani bo‘sh joy bilan ajrating. Barcha qavatlarda bitta o‘qlar to‘ri ishlatiladi.')+
        title('Temir-beton kesimi · mm')+
        '<div class="en-grid">'+field('cw','Ustun eni',mm(f.cw))+field('cd','Ustun bo‘yi',mm(f.cd))+
        field('bw','Rigel eni',mm(f.bw))+field('bh','Rigel balandligi',mm(f.bh))+'</div>'+
        '<div class="en-row">'+btn('default','Standart to‘r','RotateCw','secondary')+ok(spec().frame?'Qo‘llash':'Karkas yaratish')+'</div>')+
        (member()?title(member().label+' · '+floor+'-qavat')+pair('Uzunlik',fmt(member().length,3)+' m')+
          pair('Beton hajmi',fmt(member().volume,4)+' m³'):'')+
        (spec().frame?btn('clear','Karkasni olib tashlash','Trash2','en-remove'):'')+
        hint('Gabarit '+fmt(b().width)+' × '+fmt(b().depth)+' m. Kesimlar namunaviy. Konturga sig‘magan elementlar Nazorat ro‘yxatida ko‘rsatiladi.');
    }
    function steelPanel(){
      const f=spec().frame;
      if(!f)return hint('Armatura uchun avval karkas yarating.');
      const bars=data.bars.filter(row=>row.memberId===selected);
      return '<div class="en-grid en-sections">'+section(mm(f.cw),mm(f.cd),f.columnDia,f,'Ustun')+
        section(mm(f.bw),mm(f.bh),f.beamDia,f,'Rigel')+'</div>'+
        form(title('Armatura · mm')+'<div class="en-grid">'+field('columnDia','Ustun Ø',f.columnDia)+field('beamDia','Rigel Ø',f.beamDia)+
          field('tieDia','Xomut Ø',f.tieDia)+field('spacing','Eng katta qadam',f.spacing)+'</div>'+
          field('cover','Himoya qatlami',f.cover)+ok())+
        (bars.length?title(member().label+' · '+floor+'-qavat')+
          bars.map(row=>pair((row.role==='main'?'Sterjen':'Xomut')+' Ø'+row.dia+' · '+row.count+' dona',fmt(row.kg)+' kg')).join(''):'')+
        pair('Jami uzunlik',fmt(data.totals.barLength)+' m')+
        hint('Har kesimda 4 bo‘ylama sterjen. Po‘lat massasi 7 850 kg/m³ bo‘yicha. Ankerlash, ilgak, ulash va chiqindi kiritilmagan.');
    }
    function calcPanel(){
      const f=spec().frame,m=activeBeam();
      if(!m||!f)return hint('Hisoblash uchun avval rigelli karkas yarating.');
      return title('Ikki tayanchli rigel')+
        options('eng-beam','Sof oraliq',beams().map(r=>opt(r.id,r.label+' · '+r.axis+' · '+fmt(r.length,3)+' m',m.id)).join(''),m.id)+
        form(field('load','Jami tekis chiziqli yuk q, kN/m',f.load)+ok('Yukni qo‘llash'))+
        hint('q barcha rigellar uchun shartli qiymat. O‘z og‘irligi avtomatik qo‘shilmaydi.')+
        `<label id="en-slider">Kesim · <output id="eng-x"></output><input id="eng-position" type="range" value="${position}" min="0" max="100" aria-label="Rigel bo‘ylab kesim"></label><div id="eng-graph"></div>`+
        hint('R = qL/2 · M max = qL²/8. Tayanchlar ustun yuzasida deb olindi. Hisob faqat bitta rigelga tegishli. Tugun bikrligi, kombinatsiyalar, zilzila, mustahkamlik va egilish tekshirilmaydi.');
    }
    function netPanel(){
      const list=currentRoutes();
      if(!creating&&!route()&&list.length)routeId=list[0].id;
      const r=route(),sys=r?.system||'water';
      const pts=r?.points||[];
      return `<div class="en-row"><select id="eng-list" aria-label="Tarmoq">${list.map(v=>opt(v.id,v.name,r?.id)).join('')}${!r?opt('','Yangi tarmoq',''):''}</select>${btn('new','Yangi tarmoq','Plus','secondary',true)}</div>`+
        form(`<label>Tizim<select name="system">${Object.entries(systems()).map(([id,v])=>opt(id,v.label,sys)).join('')}</select></label>`+
          field('name','Tarmoq nomi',r?.name||'Tarmoq '+(spec().routes.length+1),'text')+
          '<div class="en-grid">'+field('size','Gabarit, mm',r?.size||50)+field('elev','Chizish Z, m',pts[0]?.[2]??Math.min(2.5,b().levelHeight-.25))+'</div>'+
          `<label>X Y Z · har bir nuqta alohida qatorda, m<textarea name="points" rows="5" spellcheck="false" placeholder="1  1  0.5&#10;4  1  0.5&#10;4  1  2.5">${pointList(pts)}</textarea></label>
          <div class="en-row" id="eng-netops">${btn('draw','Rejada chizish','PencilLine','secondary')}${ok(r?'Qo‘llash':'Qo‘shish')}</div>
          <div class="en-row" id="eng-sketch" hidden>${btn('cancel','Bekor qilish','X','secondary')}${btn('finish','Tugatish','Check','primary')}</div>`)+
          (r?pair('Markaziy chiziq',fmt(data.segments.filter(s=>s.routeId===r.id).reduce((sum,s)=>sum+s.length,0),3)+' m')+
          btn('delete','Tarmoqni o‘chirish','Trash2','en-remove'):'')+
          hint('X va Y bino boshidan, Z qavat tagidan olinadi. Har kesmada bitta koordinata o‘zgaradi. Vertikal qism uchun X va Y ni takrorlab Z ni o‘zgartiring. 3D gabarit kvadrat kesimda.')+
          title('Bino bo‘yicha')+Object.entries(systems()).filter(([k])=>data.systems[k]).map(([k,v])=>pair(v.label,fmt(data.systems[k],3)+' m')).join('');
    }
    function checksPanel(){
      const conflicts=data.issues.filter(i=>i.otherId);
      const other=data.issues.filter(i=>!i.otherId);
      const rows=items=>items.slice(0,50).map(i=>`<button type="button" data-issue="${data.issues.indexOf(i)}"><b>${i.floor}-qavat</b>${escape(i.message)}</button>`).join('')+
        (items.length>50?hint('Dastlabki 50 qator ko‘rsatildi.'):'');
      return title('Kesishuvlar · '+conflicts.length)+rows(conflicts)+
        (!conflicts.length?hint('Tekshirilgan elementlarda kesishuv topilmadi.'):'')+
        title('Chizilmagan elementlar · '+other.length)+rows(other)+
        hint('Tekshiruv karkas, tarmoq gabaritlari, eshik va deraza o‘rinlari hamda zinaga tegishli. Devor va plitadagi texnologik teshiklar, xizmat oralig‘i va montaj shartlari alohida loyihalanadi.')+
        hint('Loyiha eskiz bosqichida. Hisob bo‘limida karkasni alohida tahlil qiling. Grunt, me’yoriy muvofiqlik va tarmoq quvvati tekshirilmaydi.');
    }
    function updateGraph(){
      const m=activeBeam(),x=m.length*(position/100);
      one('#eng-x').textContent='x = '+fmt(x,3)+' m';
      one('#eng-graph').innerHTML=diagram(m.length,spec().frame.load,x);
    }
    function sync(rebuild=false){
      if(rebuild)data=JeyaEngineering.build(b());
      modified=false;sketch=null;msg.hidden=true;
      if(tab==='net')selected=route()?.id||(!creating?currentRoutes()[0]?.id:null);
      else if(tab==='calc')selected=activeBeam()?.id;
      else if(!member()&&tab!=='issues')selected=null;
      const t=data.totals;
      one('.en-caption').innerHTML=`<h2>${tabs[tab][0]}</h2><small>${tab==='net'||tab==='calc'?floor+'-qavat':b().floors+' qavat'}</small>`;
      pane.innerHTML=({frame:framePanel,steel:steelPanel,net:netPanel,calc:calcPanel,issues:checksPanel})[tab]();
      one('.en-summary').innerHTML=pair('Ustun / rigel',t.columns+' / '+t.beams)+pair('Karkas betoni',fmt(t.concrete,3)+' m³')+
        pair('Armatura',fmt(t.steel,1)+' kg')+pair('Tarmoqlar',fmt(data.length,2)+' m');
      const f=one('#eng-form');
      if(f){
        f.oninput=e=>{if(e.target.name!=='elev'){modified=true;refresh()}};
        f.onsubmit=e=>{e.preventDefault();run(apply)};
      }
      const picker=one('#eng-list'),beam=one('#eng-beam'),slider=one('#eng-position');
      if(picker)picker.onchange=()=>{
        const id=picker.value;
        if(!flush()){picker.value=routeId||'';return}
        routeId=id;creating=!id;sync();
      };
      if(beam)beam.onchange=()=>{
        const id=beam.value;
        if(!flush()){beam.value=selected;return}
        selected=id;sync();
      };
      if(slider){slider.oninput=()=>{position=+slider.value;updateGraph()};updateGraph()}
      refresh();
    }
    function apply(){
      if(sketch)throw Error('Avval tarmoq yo‘lini tugating.');
      const f=one('#eng-form');
      if(!f||!f.reportValidity())throw Error('Maydonlarni to‘ldiring.');
      const value=k=>f.elements.namedItem(k).value.trim();
      const num=k=>Number(value(k));
      if(tab==='net'){
        const id=route()?.id||JeyaStore.uid();
        state.setRoute({id,name:value('name'),system:value('system'),size:num('size'),floor,
          points:value('points').split(/\n+/).map(numbers)});
        routeId=id;creating=false;
      }else{
        const patch={...spec().frame||JeyaFrame.defaults(b())};
        if(tab==='frame'){
          patch.xs=numbers(value('xs'));patch.ys=numbers(value('ys'));
          for(const k of ['cw','cd','bw','bh'])patch[k]=num(k)/1000;
        }else if(tab==='steel')for(const k of ['cover','columnDia','beamDia','tieDia','spacing'])patch[k]=num(k);
        else if(tab==='calc')patch.load=num('load');
        state.setFrame(patch);
      }
      sync(true);tell('Parametrlar yangilandi.');
    }
    function flush(){
      if(sketch){tell('Avval chizishni tugating yoki bekor qiling.',true);return false}
      return !modified||run(apply);
    }
    function confirmChange(label,body,fn){
      const dialog=document.createElement('dialog');
      dialog.className='glass cad-confirm';
      dialog.innerHTML=`<h2>${escape(label)}</h2><p class="note">${escape(body)}</p><div class="row">${btn('no','Bekor qilish','','secondary')}${btn('yes','Davom etish','Check','primary')}</div>`;
      dialog.onclose=()=>dialog.remove();
      dialog.querySelector('[data-eng=no]').onclick=()=>dialog.close();
      dialog.querySelector('[data-eng=yes]').onclick=()=>{dialog.close();run(fn)};
      document.body.append(dialog);dialog.showModal();
    }
    function sheet(){
      const svg=JeyaEngSheet.svg(b(),data,floor,project.name);
      const dialog=document.createElement('dialog');
      dialog.className='cad-sheet eng-sheet';
      dialog.innerHTML=`<div class="cad-bar"><b>KR · ${floor}-qavat</b>${btn('print','PDF','Printer','secondary')}${btn('svg','SVG','Download','primary')}${btn('close','Yopish','X','',true)}</div><div class="paper">${svg}</div>`;
      dialog.onclose=()=>dialog.remove();
      dialog.querySelector('[data-eng=close]').onclick=()=>dialog.close();
      dialog.querySelector('[data-eng=print]').onclick=()=>window.print();
      dialog.querySelector('[data-eng=svg]').onclick=()=>download(svg,'JEYA_KR_Q'+floor+'.svg','image/svg+xml;charset=utf-8');
      document.body.append(dialog);dialog.showModal();
    }
    function switchTab(k){
      tab=k;creating=false;routeId=null;pane.scrollTop=0;
      layers.bars=k==='steel';
      if(k==='net'){layers.services=true;changeMode('plan')}
      if(k==='frame'||k==='calc'||k==='steel')layers.frame=true;
      if(k==='steel'){layers.services=false;changeMode('floor')}
      if(k==='issues'){layers.frame=layers.services=true}
      sync();
    }
    const pointsField=()=>one('#eng-form').elements.namedItem('points');
    function sketchMode(on){
      one('#eng-netops').hidden=on;one('#eng-sketch').hidden=!on;
      pointsField().readOnly=on;
      if(on){sketch=[];layers.services=true;changeMode('plan');tell('Rejada yo‘l nuqtalarini bosing. Burilishlar X va Y o‘qlariga bog‘lanadi.')}
      else sketch=null;
      refresh();
    }
    function addPoint(pt){
      if(sketch.length>=64)throw Error('Bitta tarmoqda 64 tagacha nuqta bo‘ladi.');
      const z=one('#eng-form').elements.namedItem('elev').valueAsNumber;
      if(!Number.isFinite(z)||z<0||z>b().levelHeight)throw Error('Chizish balandligi qavatga sig‘madi.');
      const [x,y]=pt.map(v=>Math.round(v*20)/20),p=sketch.at(-1);
      if(!p)sketch.push([x,y,z]);
      else if(p[2]!==z)sketch.push([p[0],p[1],z]);
      else{
        const next=Math.abs(x-p[0])>=Math.abs(y-p[1])?[x,p[1],z]:[p[0],y,z];
        if(next[0]===p[0]&&next[1]===p[1])return;
        sketch.push(next);
      }
      draw();tell(sketch.length+' nuqta · '+sketch.at(-1).map(n=>fmt(n,3)).join(' / ')+' m');
    }
    function command(k){
      if(Object.hasOwn(tabs,k)){if(flush())switchTab(k);return}
      if(k.startsWith('layer-')){
        const name=k.slice(6);layers[name]=!layers[name];refresh();return;
      }
      switch(k){
        case 'site':
          if(!flush())return;
          if(!spec().frame)throw Error('Zamin tahlili uchun avval karkas yarating.');
          JeyaSiteEditor.open(b(),project.name,settings=>{
            state.setSite(settings);sync(true);
            tell('Qoralama yangilandi. '+(nested?'CAD ga o‘tkazing va saqlang.':'Saqlash tugmasini bosing.'));
          });
          return;
        case 'study':
          if(!flush())return;
          if(!spec().frame)throw Error('Avval Karkas bo‘limida ustun va rigellarni yarating.');
          JeyaStudy.open(b(),project.name,(params,bars)=>{
            state.setAnalysis(params,bars);sync(true);
            if(bars)switchTab('steel');
            tell('Qoralama yangilandi. Loyihaga yozish uchun '+(nested?'CAD ga o‘tkazing va saqlang.':'Saqlash tugmasini bosing.'));
          });
          return;
        case 'exit':
          if(dirty())confirmChange('Muharrirdan chiqish','Saqlanmagan tahrirlar yo‘qoladi.',()=>d.close());
          else d.close();
          return;
        case 'plan':case 'floor':case 'all':
          if(sketch&&k!=='plan')throw Error('Avval tarmoq yo‘lini tugating.');
          changeMode(k);return;
        case 'in':return zoom(1.25);
        case 'out':return zoom(.8);
        case 'fit':return reset();
        case 'undo':case 'redo':
          if(sketch){if(k==='undo')sketch.pop();draw();return}
          if(!modified)state[k]();
          if(!route())routeId=null;
          creating=false;sync(true);return;
        case 'png':
          if(raf)cancelAnimationFrame(raf);paint();
          canvas.toBlob(blob=>blob?download(blob,'JEYA_KR_Q'+floor+'_'+mode+'.png'):tell('PNG tayyorlanmadi.',true));
          return;
        case 'default':{
          const base=JeyaFrame.defaults(b());
          state.setFrame({...spec().frame||base,xs:base.xs,ys:base.ys});
          sync(true);return;
        }
        case 'clear':return confirmChange('Karkasni olib tashlash','Ustun, rigel, armatura hamda hisob va zamin sozlamalari barcha qavatlardan olib tashlanadi. Tarmoqlar saqlanadi.',()=>{
          state.setFrame(null);selected=null;sync(true);
        });
        case 'delete':return confirmChange('Tarmoqni o‘chirish',route().name+' yo‘nalishi olib tashlanadi.',()=>{
          state.removeRoute(routeId);routeId=null;creating=false;sync(true);
        });
        case 'draw':sketchMode(true);return;
        case 'cancel':sketchMode(false);msg.hidden=true;return;
        case 'finish':
          if(!sketch||sketch.length<2)throw Error('Kamida ikkita nuqta belgilang.');
          pointsField().value=pointList(sketch);modified=true;sketchMode(false);apply();return;
      }
      if(!flush())return;
      if(k==='new'){creating=true;routeId=null;selected=null;sync()}
      else if(k==='save'){onSave(structuredClone(b()));d.close()}
      else if(k==='sheet')sheet();
      else if(k==='csv')download(JeyaEngSheet.csv(b(),data),'JEYA_KR_MEP.csv','text/csv;charset=utf-8');
    }
    d.onclick=e=>{
      const button=e.target.closest('button');
      if(!button||button.disabled)return;
      const {eng,issue}=button.dataset;
      if(eng)run(()=>command(eng));
      if(issue!==undefined){
        const entry=data.issues[Number(issue)];
        floor=entry.floor;selected=entry.routeId||entry.id;
        layers.frame=layers.services=true;changeMode('plan');sync();tell(entry.message);
      }
    };
    one('#eng-floor').onchange=e=>{
      const next=+e.target.value;
      if(!flush()){e.target.value=String(floor);return}
      floor=next;selected=null;routeId=null;creating=false;
      if(mode==='all')changeMode('floor');
      sync();
    };
    d.oncancel=e=>{e.preventDefault();command(sketch?'cancel':'exit')};
    d.onkeydown=e=>{
      e.stopPropagation();
      const key=e.key.toLowerCase();
      if((e.ctrlKey||e.metaKey)&&['y','z'].includes(key)){
        e.preventDefault();run(()=>command(key==='y'||e.shiftKey?'redo':'undo'));
      }else if(key==='enter'&&sketch){e.preventDefault();run(()=>command('finish'))}
    };
    function select(id){
      if(!id||!flush())return;
      const r=spec().routes.find(o=>o.id===id);
      const m=data.members.find(o=>o.id===id);
      if(!r&&!m)return;
      selected=id;floor=(r||m).floor;
      if(r){tab='net';routeId=r.id;creating=false}
      else if(tab!=='steel'&&!(tab==='calc'&&m.kind==='beam'))tab='frame';
      sync();pane.scrollTop=0;
      if(m)tell(m.label+' · '+fmt(m.length,3)+' m · '+fmt(m.volume,3)+' m³');
    }
    function pos(e){const rect=canvas.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top]}
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012))};
    canvas.onpointerdown=e=>{
      if(drag||!e.isPrimary)return;
      if(!view){if(raf)cancelAnimationFrame(raf);paint()}
      if(!view)return;
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,from:pos(e),pan:e.shiftKey||e.button!==0||mode==='plan',...cam,moved:false};
    };
    canvas.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const [x,y]=pos(e),dx=x-drag.from[0],dy=y-drag.from[1];
      if(!drag.moved&&Math.hypot(dx,dy)<4)return;
      drag.moved=true;
      if(drag.pan)cam.offset=[drag.offset[0]+dx,drag.offset[1]+dy];
      else{cam.yaw=drag.yaw+dx*.008;cam.pitch=Math.min(1.52,Math.max(.12,drag.pitch+dy*.007))}
      draw();
    };
    canvas.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const {from,moved}=drag;drag=null;
      if(!moved)run(()=>sketch?addPoint(view.world(from)):select(view.hit(from)));
      draw();
    };
    canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;draw()};
    const observer=new ResizeObserver(draw);
    d.onclose=()=>{observer.disconnect();cancelAnimationFrame(raf);clearTimeout(timer);d.remove()};
    d.showModal();observer.observe(canvas);sync();canvas.focus();
    if(showSite&&!startError)run(()=>command('site'));
    if(startError)tell(startError,true);
    else if(!original)tell('Namunaviy parametrlar · Saqlash orqali loyihaga qo‘shiladi.');
  }
  globalThis.JeyaEngEditor=Object.freeze({open});
})();
