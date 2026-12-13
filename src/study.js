/* A calculation belongs to a single open engineering draft. Never export or
   apply a previous solve after an input changes, including a failed rerun. */
(() => {
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const n=(v,d=2)=>Number.isFinite(v)?v.toLocaleString('ru-RU',{maximumFractionDigits:d}):'—';
  const pct=v=>n(v*100,3)+'%';
  const eta=v=>v>1&&v<1.0005?'&gt;1':n(v,3);
  const bar=v=>v?'4Ø'+n(v):'Topilmadi';
  const icon=k=>`<svg width="16" height="16" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${JEYA_ICONS[k]}</svg>`;
  const button=(k,t,i='',cls='')=>`<button type="button" class="${cls}" data-iv="${k}" title="${esc(t)}">${i?icon(i):''}<span>${esc(t)}</span></button>`;
  const metric=(k,v)=>`<div class="iv-metric"><small>${k}</small><b>${v}</b></div>`;
  const row=(k,v)=>`<div class="iv-row"><span>${k}</span><b>${v}</b></div>`;
  const note=t=>`<p class="iv-note">${t}</p>`;
  const tabs={frame:'Karkas',seismic:'Seysmika',member:'Ichki kuchlar',steel:'Armatura',reactions:'Tayanchlar'};
  const args=[
    ['Yuklar', {dead:'Doimiy G, kN/m²',live:'Vaqtinchalik Q, kN/m²',density:'Karkas, kN/m³',psi:'Seysmik ulush ψ'},
      'G ga plita va boshqa doimiy yuklarni kiriting. Karkas og‘irligi avtomatik qo‘shiladi. Barcha sathlarda yuk bir xil.'],
    ['Seysmik ta’sir',{cx:'Cs · X',cy:'Cs · Y',k:'Balandlik darajasi k'},
      'V = Cs × W. Cs qiymati hudud, grunt va konstruktiv tizim bo‘yicha mutaxassis tomonidan belgilanadi.'],
    ['Material va kesim',{E:'Beton E, GPa',nu:'Puasson ν',fcd:'Beton fcd, MPa',fyd:'Po‘lat fyd, MPa',minRatio:'Eng kam As, %',gap:'Sof masofa, mm'},
      'Hisobiy mustahkamliklarni kiriting. Model oddiy beton va bir xil diametrdagi to‘rtta burchak sterjenini qabul qiladi.']
  ];
  const factorKeys=['id','G','Q','X','Y'];
  const label=m=>m.floor+'-qavat · '+esc(m.label);
  const table=(head,body)=>'<div class="iv-scroll"><table><thead><tr>'+head.map(v=>'<th>'+v+'</th>').join('')+
    '</tr></thead><tbody>'+body.map(r=>'<tr>'+r.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const warnings=r=>r.warnings.length?'<div class="iv-warnings">'+r.warnings.map(t=>'<p>'+esc(t)+'</p>').join('')+'</div>':'';
  const plot=s=>'<div class="iv-plot">'+s+'</div>';
  const memberBtn=m=>`<button type="button" data-member="${esc(m.id)}">${label(m)}</button>`;
  function section(m){
    const d=m.design,a=d.critical||d.currentCritical;
    return '<h3>'+label(m)+'</h3>'+row('Kesim',n(m.width*1000)+' × '+n(m.depth*1000)+' mm')+row('O‘qlar oralig‘i',n(m.length,3)+' m')+
      row('Joriy',bar(m.currentDia))+row('Joriy nisbat',eta(d.currentRatio))+
      (d.currentOK?'':`<p class="iv-warn">${esc(d.currentReason)}</p>`)+
      row('Hisob bo‘yicha',bar(d.dia))+row('Jami As',d.area?n(d.area,1)+' mm²':'—')+row('Tanlov nisbati',n(d.ratio,3))+
      (d.reason?note(esc(d.reason)):'')+(a?'<h3>Hal qiluvchi kesim</h3>'+
      row('Yuk · x',esc(a.caseId)+' · '+n(a.x,3)+' m')+row('N',n(a.N)+' kN')+row('My',n(a.My)+' kN·m')+row('Mz',n(a.Mz)+' kN·m')+
      note('Kesimdagi siqilish musbat. Nisbat 1 dan oshsa, kesim berilgan mezonga mos kelmaydi.'):'');
  }
  function view(r,tab,c,m){
    const h=r.raw.modes||[],list=r.members,failed=list.filter(v=>!v.design.currentOK);
    const layout=(main,side)=>'<div class="iv-split"><div>'+main+'</div><div class="iv-box">'+side+'</div></div>';
    const floorRows=r.levels.map(l=>[l.floor,n(l.z),n(l.weight),n(l.fx),n(l.fy),n(l.vx),n(l.vy),n(l.ux,3),n(l.uy,3),pct(l.driftX),pct(l.driftY)]);
    const mtable=table(['Shakl','T, s','Hz','X ulushi','Y ulushi'],h.map((v,i)=>[i+1,n(v.period,4),n(1/v.period,3),pct(v.massX),pct(v.massY)]));
    const current=`<strong class="${failed.length?'iv-warn':''}">${failed.length} / ${list.length}</strong>`;
    if(tab==='seismic')return layout(plot(JeyaDiagrams.seismic(r)),'<h3>Ekvivalent statik usul</h3>'+
      row('W = G + ψQ',n(r.weight)+' kN')+row('Vx',n(r.baseX)+' kN')+row('Vy',n(r.baseY)+' kN')+
      row('Eng katta Δx/h',pct(Math.max(...r.levels.map(l=>l.driftX))))+
      row('Eng katta Δy/h',pct(Math.max(...r.levels.map(l=>l.driftY))))+
      note('X va Y alohida hisoblanadi. Qavat kuchi Wᵢ × hᵢᵏ ga mutanosib. Nisbiy siljishlar tugunlar juftligi bo‘yicha olingan.'))+
      '<h3>Qavatlar bo‘yicha taqsimot</h3>'+table(['Qavat','z, m','W, kN','Fx, kN','Fy, kN','Vx, kN','Vy, kN','ux, mm','uy, mm','Δx/h','Δy/h'],floorRows)+
      '<h3>Erkin tebranishlar</h3>'+(h.length?mtable:note(esc(r.raw.modalWarning||'Shakllar hisoblanmadi.')))+
      note('Gorizontal massalar tugunlarda jamlangan. Jadvalda dastlabki oltitagacha shakl va samarali massa ulushlari berilgan. Davrlar Cs ni avtomatik belgilamaydi. Spektral javob va tasodifiy ekssentrisitet hisoblanmagan.');
    if(tab==='reactions'){
      const values=Object.entries(c.reactions),sum=Array(3).fill(0);
      const body=values.map(([id,v])=>{for(let i=0;i<3;i++)sum[i]+=v[i];return [esc(id),...v.map(x=>n(x,3))]});
      return '<h3>Mahkamlangan tayanchlar · '+esc(c.id)+'</h3>'+table(['Tugun','Fx, kN','Fy, kN','Fz, kN','Mx, kN·m','My, kN·m','Mz, kN·m'],body)+
        '<div class="iv-metrics">'+sum.map((v,i)=>metric('Σ F'+['x','y','z'][i],n(v,3)+' kN')).join('')+metric('Kuchlar qoldig‘i',c.residual.toExponential(2))+'</div>'+
        note('Kuch va momentlar binoning X, Y, Z o‘qlarida. Tayanchning oltita erkinlik darajasi cheklangan. Zamin deformatsiyasi va poydevor hisobi kiritilmagan.');
    }
    if(tab==='member'){
      const v=m.results[c.id];
      return layout(plot(JeyaDiagrams.member(r,m.id,c.id)),'<h3>'+label(m)+'</h3>'+row('Kombinatsiya',esc(c.id))+row('Oraliq',n(m.length,3)+' m')+
        row('Yuk ↓',n(v.q,3)+' kN/m')+'<h3>Mutlaq maksimumlar</h3>'+
        ['N','Vy','Vz','T','My','Mz'].map((k,i)=>row(k,n(m.envelope[k])+(i<3?' kN':' kN·m'))).join('')+
        note('Eng katta qiymatlar barcha kombinatsiyalardan alohida olingan.'))+
        '<h3>Mahalliy o‘qlardagi kuchlar · '+esc(c.id)+'</h3>'+
        table(['x, m','N, kN','Vy, kN','Vz, kN','T, kN·m','My, kN·m','Mz, kN·m'],Array.from({length:9},(_,i)=>{
          const x=m.length*(i/8),d=JeyaAnalysis.at(m,c.id,x);
          return [n(x,3),...['N','Vy','Vz','T','My','Mz'].map(k=>n(d[k],3))];
        }));
    }
    if(tab==='steel'){
      const byRisk=[...list].sort((a,b)=>Number(a.design.currentOK)-Number(b.design.currentOK)||
        (b.design.currentRatio??Infinity)-(a.design.currentRatio??Infinity));
      return layout(plot(JeyaDiagrams.frame(r,c.id,m.id,'steel')),section(m))+
        '<h3>Joriy kesim tekshiruvidan o‘tmaganlar · '+current+'</h3>'+
        note('Jadval har element uchun eng kichik mos diametrni beradi. Chizmada bir xil guruhdagi barcha elementlarga umumiy mos diametr qo‘llanadi. Tekshiruv N, My va Mz bilan cheklangan.')+
        table(['Element','Joriy','Nisbat','Tanlov','As, mm²','Nisbat','Holat','x, m'],byRisk.map(e=>{
          const d=e.design;
          return [memberBtn(e),bar(e.currentDia),`<span class="${d.currentOK?'':'iv-warn'}">${eta(d.currentRatio)}</span>`,bar(d.dia),n(d.area,1),n(d.ratio,3),esc(d.critical?.caseId||'—'),n(d.critical?.x,3)];
        }));
    }
    return layout(plot(JeyaDiagrams.frame(r,c.id,m.id)),
      '<h3>Tugun siljishlari · '+esc(c.id)+'</h3>'+row('|ux|',n(c.ux,3)+' mm')+row('|uy|',n(c.uy,3)+' mm')+row('|uz|',n(c.uz,3)+' mm')+
      row('Δx / h',pct(c.driftX))+row('Δy / h',pct(c.driftY))+'<h3>Tanlangan element</h3>'+
      row(label(m),bar(m.currentDia))+row('Joriy nisbat',eta(m.design.currentRatio))+row('O‘tmaganlar',current)+
      note('Chizmadan elementni tanlang. Siljish chiziqlari tugunlarni bog‘laydi.'))+
      '<h3>Yuk kombinatsiyalari</h3>'+table(['Kod','G','Q','X','Y','|ux|, mm','|uy|, mm','|uz|, mm','Δx/h','Δy/h'],r.combos.map(v=>[
        `<button type="button" data-case="${esc(v.id)}" aria-pressed="${v.id===c.id}">${esc(v.id)}</button>`,...['G','Q','X','Y','ux','uy','uz'].map(k=>n(v[k],3)),pct(v.driftX),pct(v.driftY)]));
  }
  function fields(p){
    return args.map(([title,items,help])=>`<details open><summary>${title}</summary><div class="iv-fields">${Object.entries(items).map(([k,t])=>
      `<label>${t}<input type="number" name="${k}" step="any" required value="${esc(k==='minRatio'?+(p[k]*100).toPrecision(14):p[k])}"></label>`).join('')}</div>${note(help)}</details>`).join('');
  }
  const codes=rows=>`<div class="iv-factors">${['Kod','G','Q','X','Y',''].map(t=>'<small>'+t+'</small>').join('')}${rows.map((c,i)=>
    factorKeys.map(k=>`<input name="c${i}${k}" aria-label="${i+1} · ${k}" required ${k==='id'?'maxlength="12"':'type="number" step="any"'} value="${esc(c[k])}">`).join('')+
      `<button type="button" data-iv="combo-remove" aria-label="${i+1}-qatorni olib tashlash" data-index="${i}" ${rows.length<2?'disabled':''}>${icon('X')}</button>`).join('')}</div>`;
  function open(b,projectName,onApply){
    const saved=b.arch.engineering.analysis,p=saved||JeyaAnalysis.defaults();
    const d=document.createElement('dialog'),one=s=>d.querySelector(s),action=k=>one('[data-iv="'+k+'"]');
    d.className='study-work';d.setAttribute('aria-label','Karkas hisobi');
    d.innerHTML=`<div class="iv-head">${button('close','Ortga','ArrowLeft')}<div class="iv-name"><b>Karkas hisobi</b><small>${esc(projectName)} · ${esc(b.name)}</small></div>
      ${button('params','Parametrlar','SlidersHorizontal','secondary')}${button('csv','CSV','FileSpreadsheet','secondary')}${button('report','A3 hisobot','FileText','secondary')}${button('save','Qoralamaga','Save','primary')}</div>
      <div class="iv-main">
        <form id="iv-form"><div class="iv-inputs"><div class="iv-intro"><b>${saved?'Saqlangan parametrlar':'Namunaviy qiymatlar'}</b>
          ${note('Bino va hudud uchun yuklar, materiallar hamda kombinatsiyalarni muhandis bilan aniqlang.')}</div>
          ${fields(p)}<details open><summary>Kombinatsiyalar</summary><div id="iv-factors">${codes(p.combos)}</div>${button('combo-add','Qator qo‘shish','Plus','secondary')}
          ${note('Har bir qatorda G, Q, X va Y yuklarining koeffitsiyentlari beriladi. Ishorani X va Y uchun alohida belgilang.')}</details>
        </div><div class="iv-run">${button('run','Hisoblash','RotateCw','primary')}</div></form>
        <div class="iv-content">
          <div class="iv-tabs">${Object.entries(tabs).map(([k,t])=>button(k,t)).join('')}</div>
          <div class="iv-picker"><label>Kombinatsiya<select id="iv-combo"></select></label><label>Element<select id="iv-element"></select></label></div>
          <div id="iv-feedback" role="alert" hidden></div><div id="iv-out"></div>
        </div>
      </div>
      <div class="iv-foot"><span>Eskiz hisobi · Qurilish uchun yaroqsiz</span><span id="iv-status" role="status"></span></div>`;
    document.body.append(d);
    let r=null,tab='frame',caseId=p.combos[0].id,memberId='',count=p.combos.length,dirty=false;
    const form=one('#iv-form'),out=one('#iv-out'),status=one('#iv-status'),message=one('#iv-feedback');
    const combo=one('#iv-combo'),element=one('#iv-element'),content=one('.iv-content');
    const value=k=>form.elements.namedItem(k).value.trim();
    const number=k=>{const v=value(k);if(!v||!Number.isFinite(+v))throw Error('Barcha sonli maydonlarni to‘ldiring.');return +v};
    function readRows(parse){
      return Array.from({length:count},(_,i)=>Object.fromEntries(factorKeys.map(k=>
        [k,(parse&&k!=='id'?number:value)('c'+i+k)])));
    }
    function read(){
      const params={combos:readRows(true)};
      for(const [,items] of args)for(const k of Object.keys(items))params[k]=number(k);
      params.minRatio=+(params.minRatio/100).toPrecision(14);
      return params;
    }
    function controls(){
      for(const k of ['save','report','csv',...Object.keys(tabs)])action(k).disabled=!r;
      combo.disabled=element.disabled=!r;
      if(action('apply'))action('apply').disabled=!r?.canApply;
    }
    function invalidate(){
      dirty=true;r=null;out.innerHTML='';message.hidden=true;
      combo.innerHTML=element.innerHTML='';
      status.textContent='Parametrlar o‘zgardi. Qayta hisoblang.';
      out.innerHTML=note('Natijalarni yangilash uchun «Hisoblash»ni bosing.');
      controls();
    }
    function render(){
      const c=r.combos.find(x=>x.id===caseId)||r.combos[0];
      const m=r.members.find(x=>x.id===memberId)||r.members[0];
      caseId=c.id;memberId=m.id;
      for(const k of Object.keys(tabs))action(k).setAttribute('aria-pressed',String(tab===k));
      combo.value=c.id;element.value=m.id;
      combo.parentElement.hidden=tab==='seismic'||tab==='steel';
      element.parentElement.hidden=tab==='seismic'||tab==='reactions';
      const s=r.suggestion;
      out.innerHTML=`<div class="iv-metrics">${metric('Elementlar',r.members.length)}${metric('G / Q, kN',n(r.dead,1)+' / '+n(r.live,1))}${metric('Vx / Vy, kN',n(r.baseX,1)+' / '+n(r.baseY,1))}${metric('T₁, s',n(r.raw.modes?.[0]?.period,4))}</div>`+
        view(r,tab,c,m)+warnings(r)+
        `<div class="iv-apply"><div><small>Umumiy diametr · N, My, Mz</small><b>Ustun ${bar(s.columnDia)} · Rigel ${bar(s.beamDia)}</b></div>${button('apply','Chizmaga qo‘llash','Layers','secondary')}</div>`+
        note('Hisob chiziqli elastik. Tayanchlar mahkam, tugunlar bikr. Plita diafragmasi, darz, ikkinchi tartib ta’siri, qiya kesim, buralish va seysmik detallar tekshirilmagan. Natijalarni muhandis tasdiqlashi kerak.');
      controls();
      status.textContent=r.input.nodes.length+' tugun · '+r.raw.freeDofs+' erkinlik darajasi · '+r.combos.length+' kombinatsiya';
    }
    function solve(){
      r=null;controls();message.hidden=true;
      const params=read();
      r=JeyaAnalysis.run(b,params);
      combo.innerHTML=r.combos.map(c=>`<option value="${esc(c.id)}">${esc(c.id)}</option>`).join('');
      element.innerHTML=r.members.map(m=>`<option value="${esc(m.id)}">${label(m)}</option>`).join('');
      render();content.scrollTop=0;
      d.classList.remove('iv-editing');
    }
    function download(text,type,file){
      const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=file;
      a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
    }
    function run(fn){
      try{fn()}catch(err){
        r=null;controls();out.innerHTML='';message.hidden=false;message.textContent=err.message;
        status.textContent='Hisob yakunlanmadi';content.scrollTop=0;
        d.classList.remove('iv-editing');
      }
    }
    function close(){
      if(!dirty||confirm('Qoralamaga o‘tkazilmagan hisob sozlamalarini bekor qilasizmi?'))d.close();
    }
    function command(k,button){
      if(k==='close')return close();
      if(k==='params'){d.classList.toggle('iv-editing');return}
      if(k==='run')return solve();
      if(k==='combo-add'||k==='combo-remove'){
        const rows=readRows(false);
        if(k==='combo-add'){
          if(count>=24)return;
          let id=1;while(rows.some(c=>c.id==='K'+id))id++;
          rows.push({id:'K'+id,G:1,Q:1,X:0,Y:0});
        }else if(count>1)rows.splice(+button.dataset.index,1);
        count=rows.length;one('#iv-factors').innerHTML=codes(rows);action('combo-add').disabled=count>=24;
        invalidate();return;
      }
      if(!r)return;
      if(Object.hasOwn(tabs,k)){tab=k;render();content.scrollTop=0;return}
      if(k==='csv')return download(JeyaStudyReport.csv(r),'text/csv;charset=utf-8','JEYA_Hisob.csv');
      if(k==='report')return download(JeyaStudyReport.html(r,projectName),'text/html;charset=utf-8','JEYA_Hisob_A3.html');
      if(k==='apply'||k==='save'){
        if(k==='apply'){
          if(!r.canApply)return;
          const s=r.suggestion;
          if(!confirm('Ustunlarga '+bar(s.columnDia)+', rigellarga '+bar(s.beamDia)+' qo‘llansinmi? Barcha qavatlar o‘zgaradi. Bu faqat bo‘ylama kuch va ikki o‘qli egilish bo‘yicha dastlabki tanlov.'))return;
        }
        onApply(r.params,k==='apply');d.close();
      }
    }
    form.oninput=invalidate;form.onsubmit=e=>{e.preventDefault();run(solve)};
    d.onclick=e=>run(()=>{
      const btn=e.target.closest('[data-iv]'),member=e.target.closest('[data-member]'),comb=e.target.closest('[data-case]');
      if(btn)command(btn.dataset.iv,btn);
      else if(r&&(member||comb)){
        if(member)memberId=member.dataset.member;
        if(comb)caseId=comb.dataset.case;
        render();content.scrollTop=0;
      }
    });
    combo.onchange=()=>run(()=>{caseId=combo.value;render()});
    element.onchange=()=>run(()=>{memberId=element.value;render()});
    d.onkeydown=e=>e.stopPropagation();
    d.oncancel=e=>{e.preventDefault();close()};
    d.onclose=()=>d.remove();
    action('combo-add').disabled=count>=24;
    d.showModal();run(solve);
  }
  globalThis.JeyaStudy=Object.freeze({open});
})();
