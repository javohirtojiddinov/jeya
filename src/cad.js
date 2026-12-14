/* Standalone CAD workspace. Only Save commits a new project revision. */
(() => {
  'use strict';
  const {buildings,create}=JeyaRevision;
  const {quantize,resize}=JeyaDraft;
  const num=(v,d=3)=>v==null?'—':String(+v.toFixed(d)).replace('.',',');
  const fmt=(v,d=2)=>v==null?'—':Number(v).toLocaleString('ru-RU',{maximumFractionDigits:d});
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const icon=(k,n=17)=>'<svg aria-hidden="true" width="'+n+'" height="'+n+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75">'+JEYA_ICONS[k]+'</svg>';
  const btn=(key,k,text,label='',cls='')=>'<button type="button" data-cad="'+key+'" class="'+cls+'" title="'+text+'" aria-label="'+text+'">'+(k?icon(k):'')+(label?'<span>'+label+'</span>':'')+'</button>';
  const fields={width:'Eni, m',depth:'Bo‘yi, m',x:'Markaz X, m',y:'Markaz Y, m',angle:'Burilish, °',floors:'Qavatlar',levelHeight:'Qavat balandligi, m'};
  const ruleLabels={setback:'Chegaradan masofa',gap:'Binolar oralig‘i',height:'Balandlik',coverage:'Qurilish izi',far:'Qavatlar nisbati (FAR)'};
  const tag=i=>'B'+String(i+1).padStart(2,'0');
  const popup=(cls,label)=>{
    const d=document.createElement('dialog');
    d.className=cls;d.setAttribute('aria-label',label);document.body.append(d);
    d.addEventListener('close',()=>d.remove());return d;
  };
  function confirmation(title,body,action,accept){
    const d=popup('glass cad-confirm',title);
    d.innerHTML='<h2>'+title+'</h2><p class="note">'+esc(body)+'</p><div class="row">'+
      btn('back','','Bekor qilish','Bekor qilish','secondary')+btn('accept','Check',action,action,'primary')+'</div>';
    d.querySelector('[data-cad=back]').onclick=()=>d.close();
    d.querySelector('[data-cad=accept]').onclick=()=>{d.close();accept()};
    d.showModal();
  }
  function sheet(project,plan,selected,floor=1){
    const list=buildings(plan);
    if(!list.length)throw Error('Variantda bino mavjud emas.');
    const d=popup('cad-sheet','Arxitektura varag‘i');
    d.innerHTML='<div class="cad-bar"><b>AR · A3</b><select aria-label="Chizma uchun bino">'+list.map((b,i)=>
      '<option value="'+i+'" '+(b.id===selected?'selected':'')+'>'+tag(i)+' · '+esc(b.name)+'</option>').join('')+'</select>'+
      '<select class="ar-level" aria-label="Chizma qavati"></select>'+btn('print','Printer','Chop etish / PDF','PDF','secondary')+btn('svg','Download','SVG olish','SVG','primary')+btn('exit','X','Yopish')+
      '</div><div class="paper"></div>';
    const select=d.querySelector('select'),paper=d.querySelector('.paper');
    const levels=d.querySelector('.ar-level');
    function setLevels(f){
      const obj=list[+select.value];
      levels.hidden=!obj.arch;
      levels.innerHTML=Array.from({length:obj.arch?obj.floors:1},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'-qavat</option>').join('');
      levels.value=String(Math.min(+f,levels.options.length));
    }
    let svg='';
    function paint(){
      const obj=list[+select.value];
      svg=JeyaSheets.svg(project,plan,obj,+levels.value);
      paper.innerHTML=svg.replace(/^<\?xml[^>]*>\s*/,'');
    }
    levels.onchange=()=>{
      svg='';paper.replaceChildren();
      try{paint()}catch(err){paper.textContent=err.message}
      for(const el of d.querySelectorAll('[data-cad=print],[data-cad=svg]'))el.disabled=!svg;
    };
    d.querySelector('[data-cad=exit]').onclick=()=>d.close();
    d.querySelector('[data-cad=svg]').onclick=()=>{
      const a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
      a.download='JEYA_AR_'+('ABC'[plan.index])+'_'+tag(+select.value)+(levels.hidden?'':'_Q'+levels.value)+'.svg';a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    };
    d.querySelector('[data-cad=print]').onclick=()=>window.print();
    select.onchange=()=>{setLevels(1);levels.onchange()};setLevels(floor);levels.onchange();d.showModal();
  }
  function open(project,index,preferredId,onSave){
    const revision=create(project,index,preferredId);
    const d=popup('cad-work','CAD / BIM muharriri');
    const one=s=>d.querySelector(s),all=s=>[...d.querySelectorAll(s)],button=k=>one('[data-cad="'+k+'"]');
    const cam={x:project.width/2,y:project.depth/2,zoom:1};
    const view3={yaw:.55,pitch:.83,zoom:1,offset:[0,0]};
    let tool='select',topic='properties',three=false,dimensions=true,view,drag,ghost,creating,frameId,failTimer;
    const letter='ABC'[index];
    d.innerHTML='<div class="cad-bar">'+btn('exit','ArrowLeft','Bosh rejaga qaytish')+
      '<div class="file-title"><strong>'+esc(project.name)+'</strong><small>'+letter+' variant · CAD / BIM</small></div>'+
      '<div class="cad-history">'+btn('undo','Undo2','Orqaga · Ctrl+Z')+btn('redo','Redo2','Oldinga · Ctrl+Y')+'</div>'+
      '<div class="cad-segment">'+btn('plan','Grid2X2','2D reja','Reja')+btn('volume','Box','3D model','3D')+'</div>'+
      '<div class="cad-right">'+btn('sheet','FileImage','Bino chizmasi','AR · A3','secondary')+
      btn('save','Check','Loyihaga saqlash','Saqlash','primary')+'</div></div>'+
      '<div class="cad-layout"><div class="cad-area"><canvas tabindex="0" aria-label="Tahrirlanadigan metrli bosh reja"></canvas>'+
      '<div class="cad-toolbox glass">'+btn('select','MousePointer2','Tanlash · V')+btn('pan','Hand','Surish · H')+
      '<hr>'+btn('new','Plus','Bino qo‘shish · B')+btn('clone','Copy','Nusxa qo‘yish')+btn('delete','Trash2','Binoni o‘chirish · Del')+
      '<hr>'+btn('dims','Ruler','O‘lchamlar')+btn('focus','Focus','Tanlangan binoga yaqinlashish')+'</div>'+
      '<div class="cad-zoom glass">'+btn('out','Minus','Uzoqlashtirish')+btn('fit','Scan','Hammasini ko‘rsatish · 0')+btn('in','Plus','Yaqinlashtirish')+'</div>'+
      '<div class="cad-snap glass">'+icon('Magnet')+'<select aria-label="Qadam" id="cad-step">'+
      '<option value="0">Erkin</option><option value=".01">1 sm</option><option value=".1" selected>10 sm</option><option value=".5">50 sm</option><option value="1">1 m</option><option value="5">5 m</option></select></div>'+
      '<div class="cad-position"></div><div class="cad-north">N<span>↑</span></div><div class="cad-message" role="status" hidden></div>'+
      '<div class="cad-context"></div></div>'+
      '<div class="cad-panel"><div class="cad-tabs">'+btn('properties','Building2','Bino parametrlari','Bino')+
      btn('checks','ListChecks','Cheklovlarni tekshirish','Cheklovlar')+'<b id="cad-n"></b></div><div class="cad-editor"></div>'+
      '<div class="cad-total"></div></div></div><div class="cad-foot"><span></span><span class="cad-state"></span></div>';
    const canvas=one('canvas'),pane=one('.cad-editor'),message=one('.cad-message');
    const get=()=>revision.selection;
    const snap=()=>Number(one('#cad-step').value);
    function notify(msg,fail=false){
      clearTimeout(failTimer);message.hidden=false;message.classList.toggle('bad',fail);message.textContent=msg;
      failTimer=setTimeout(()=>message.hidden=true,fail?5300:3200);
    }
    function paint(){
      frameId=null;
      const light=document.body.classList.contains('light');
      view=three?JeyaScene.draw(canvas,project,revision.plan,{...view3,selected:get()?.id,light}):
        JeyaDraft.draw(canvas,project,revision.plan,cam,{active:get()?.id,ghost,plotting:!!creating,light,dimensions});
      const label=one('.cad-foot span');
      label.textContent=three?'3D · Ko‘rinishni aylantirish uchun torting':view?
        'To‘r '+num(view.gridUnit)+' m   ·   X sharqqa, Y janubga   ·   Shift bilan surish':'';
    }
    function redraw(){if(!frameId&&d.open)frameId=requestAnimationFrame(paint)}
    function setTool(t){
      tool=t;drag=null;ghost=null;
      if(t!=='new'&&t!=='clone')creating=null;
      for(const key of ['select','new','clone','pan'])button(key).classList.toggle('on',tool===key);
      button('plan').classList.toggle('on',!three);button('volume').classList.toggle('on',three);
      button('dims').classList.toggle('on',dimensions&&!three);
      const hint=one('.cad-context');
      hint.textContent=creating?'Yangi bino markazini belgilang · Esc bilan bekor qilish':
        t==='pan'?'Ko‘rinishni siljiting':three?'Bino tanlang yoki ko‘rinishni aylantiring':
        get()?'Burchakdan tortib o‘lchamni, doiradan tortib burilishni o‘zgartiring':'“+” orqali bino qo‘shing';
      canvas.style.cursor=creating?'crosshair':t==='pan'?'grab':'default';
      one('.cad-snap').hidden=three;one('.cad-north').hidden=three;one('.cad-position').hidden=three;
      redraw();
    }
    function fit(){
      Object.assign(cam,{x:project.width/2,y:project.depth/2,zoom:1});
      Object.assign(view3,{yaw:.55,pitch:.83,zoom:1,offset:[0,0]});redraw();
    }
    function sync(){
      const checks=JeyaRules.check(revision.project,revision.plan);
      const count=checks.issues.length;
      one('#cad-n').textContent=count||'';one('#cad-n').hidden=!count;
      button('undo').disabled=!revision.canUndo;button('redo').disabled=!revision.canRedo;
      for(const key of ['sheet','focus','clone','delete'])button(key).disabled=!get();
      button('save').disabled=!revision.dirty;
      one('.cad-state').textContent=revision.dirty?'Tahrir saqlanmagan':'Saqlangan holat';
      button('checks').classList.toggle('on',topic==='checks');
      button('properties').classList.toggle('on',topic!=='checks');
      if(topic==='checks')rulePanel(checks);else properties();
      const q=revision.plan;
      const data=(name,value,delta)=>'<div><span>'+name+'</span><strong>'+value+'</strong>'+
        (delta?'<small>'+(delta>0?'+':'')+fmt(delta)+'</small>':'')+'</div>';
      one('.cad-total').innerHTML='<div class="cad-total-head"><b>'+letter+' variant</b><small>'+buildings(q).length+' ta bino</small></div>'+
        data('Qurilish izi',fmt(q.builtArea)+' m²',+(q.builtArea-revision.original.builtArea).toFixed(2))+
        data('Qavatlar maydoni',fmt(q.floorArea)+' m²',+(q.floorArea-revision.original.floorArea).toFixed(2))+
        data('Yashil ulush',fmt(q.greenPercent)+'%')+
        (project.rate?data('Taxminiy qiymat',fmt(q.totalCost/1e6)+' mln so‘m'):'')+
        (q.warnings.length?'<details><summary>'+q.warnings.length+' ta izoh</summary>'+q.warnings.map(s=>'<p>'+esc(s)+'</p>').join('')+'</details>':'');
      setTool('select');
    }
    function properties(){
      const list=buildings(revision.plan),obj=get();
      const picker=list.length?'<label>Tanlangan bino<select id="cad-list" aria-label="Binolar">'+
       list.map((x,i)=>'<option value="'+i+'" '+(x.id===obj?.id?'selected':'')+'>'+tag(i)+' · '+esc(x.name)+'</option>').join('')+'</select></label>':'';
      const reset=revision.count?btn('reset','RotateCw','Boshlang‘ich binolarni qaytarish','Binolarni tiklash','cad-reset'):'';
      if(!obj){
        pane.innerHTML='<div class="cad-empty">'+icon('Building2',35)+'<h3>Ushbu rejada bino yo‘q</h3><p class="note">Bino qo‘shing va reja ustida uning markazini belgilang.</p>'+
          btn('insert','Plus','Bino qo‘shish','Bino qo‘shish','secondary')+reset+'</div>';return;
      }
      const field=k=>'<label>'+fields[k]+'<input type="number" step="'+(k==='floors'?'1':'any')+
        '" data-param="'+k+'" value="'+Number(obj[k].toFixed(6))+'" required></label>';
      pane.innerHTML=picker+btn('architect','Building2','Arxitektura muharriri','Arxitektura','ar-launch')+
        btn('engineering','Boxes','Karkas, armatura va tarmoqlar','Muhandislik','ar-launch')+'<details class="bim-data"><summary>'+icon('Boxes')+'BIM elementlari</summary><div></div></details><form id="cad-form"><label>Bino nomi<input data-param="name" value="'+esc(obj.name)+'" maxlength="70" required></label>'+
        '<div class="cad-fields">'+['width','depth','x','y','angle','floors','levelHeight'].map(field).join('')+
        '<label>Jami balandlik<output>'+num(obj.height)+' m</output></label></div>'+
        '<div class="cad-action">'+btn('rotate','RotateCw','90° burish','90°','secondary')+
        '<button type="submit" class="secondary" data-cad="apply">'+icon('Check')+'Qo‘llash</button></div></form>'+
        '<div class="cad-readout"><span>Bitta qavat</span><b>'+fmt(JeyaEngine.area(obj.points))+' m²</b></div>'+
        '<div class="cad-readout"><span>Jami maydon</span><b>'+fmt(JeyaEngine.area(obj.points)*obj.floors)+' m²</b></div>'+reset;
      one('.bim-data').ontoggle=e=>{
        if(!e.target.open||!e.target.isConnected)return;
        if(one('form[data-modified]')){
          e.target.open=false;
          if(flush())one('.bim-data').open=true;
          return;
        }
        const rows=JeyaModel.quantities(revision.project,{...revision.plan,items:[obj]});
        const group=one('.bim-data div');
        if(obj.arch){
          group.innerHTML='<select aria-label="Qavat">'+Array.from({length:obj.floors},(_,i)=>'<option value="'+(i+1)+'">'+(i+1)+'-qavat</option>').join('')+'</select><section class="ar-bim"></section><small>Element hajmlari shartli. To‘liq jadval Eksport → BIM · CSV bo‘limida.</small>';
          const pick=group.querySelector('select');
          pick.onchange=()=>group.querySelector('section').innerHTML=rows.filter(r=>r.storey===+pick.value).map(r=>
            '<div><strong>'+esc(r.kind)+'</strong> · '+fmt(r.volume,4)+' m³<code>'+esc(r.guid)+'</code></div>').join('');
          pick.onchange();return;
        }
        const proxy=rows[0].kind==='IfcBuildingElementProxy';
        const total=kind=>fmt(rows.filter(r=>r.kind===kind).reduce((s,r)=>s+r.volume,0),4)+' m³';
        group.innerHTML='<select aria-label="Qavat">'+Array.from({length:obj.floors},(_,i)=>
          '<option value="'+(i+1)+'">'+(i+1)+'-qavat · +'+num(i*obj.levelHeight)+' m</option>').join('')+
          '</select><div class="bim-view"></div><div class="bim-size" aria-live="polite"></div><section></section><p>'+(proxy?'Tashqi hajm · '+total('IfcBuildingElementProxy'):
          'Bino bo‘yicha devorlar · '+total('IfcWall')+'<br>Plitalar · '+total('IfcSlab'))+'</p>'+
          '<small>Shartli model. Eshik va deraza o‘rinlari ayrilmagan. O‘zgarishdan so‘ng Qo‘llash tugmasini bosing.</small>';
        const select=group.querySelector('select');
        select.onchange=()=>{
          const level=+select.value;
          const parts=JeyaModel.assembly(revision.project,{...revision.plan,items:[obj]},obj.id,level);
          const items=rows.filter(r=>r.storey===level);
          const diagram=group.querySelector('.bim-view');
          const table=group.querySelector('section');
          table.innerHTML=items.map((r,i)=>
            '<button type="button" data-piece="'+i+'"><b>'+esc(r.tag)+' · '+(r.kind==='IfcWall'?'Devor':r.kind==='IfcSlab'?'Plita':'Hajm')+'</b>'+
            '<span>'+fmt(r.volume,4)+' m³</span><code>'+esc(r.guid)+'</code></button>').join('');
          function highlight(i){
            const r=items[i];
            diagram.innerHTML=JeyaAssembly.svg(parts,r.guid);
            group.querySelector('.bim-size').textContent=proxy?'Faqat tashqi hajm':
              r.tag.split('-').at(-1)+' · '+[r.length,r.width,r.height].map(n=>num(n)).join(' × ')+' m';
            for(const el of table.children)el.setAttribute('aria-pressed',String(+el.dataset.piece===i));
          }
          diagram.onclick=table.onclick=ev=>{
            const part=ev.target.closest('[data-piece]');
            if(part)highlight(+part.dataset.piece);
          };
          highlight(0);
        };
        select.onchange();
      };
      one('#cad-list').onchange=e=>{
        const nextId=list[e.target.value].id;
        if(!flush()){e.target.value=list.indexOf(obj);return}
        revision.select(nextId);sync();
      };
      const form=one('#cad-form');
      form.onsubmit=e=>{e.preventDefault();flush()};
      form.oninput=()=>{
        one('.bim-data').open=false;pending(form);
        const read=k=>one('[data-param="'+k+'"]').valueAsNumber;
        const total=read('floors')*read('levelHeight')+(obj.arch?.roof.rise||0);
        one('output').textContent=Number.isFinite(total)?num(total)+' m':'—';
      };
    }
    function rulePanel(checks){
      pane.innerHTML='<p class="cad-help">Topshiriqdagi chegaralarni kiriting. Bo‘sh maydonlar tekshirilmaydi. Natija loyiha uchun hisoblanadi.</p>'+
        '<form id="cad-limits">'+checks.checks.map(c=>{
          const unit=c.unit?' '+c.unit:'',min=['gap','setback'].includes(c.key);
          return '<label class="cad-limit"><span>'+ruleLabels[c.key]+'<small class="'+(c.pass===false?'fail':c.pass?'pass':'')+'">'+
          (c.pass===true?'✓ ':c.pass===false?'! ':'')+fmt(c.value,3)+(c.value==null?'':unit)+'</small></span>'+
          '<b>'+(min?'≥':'≤')+'</b><input type="number" step="any" min="0" placeholder="—" value="'+(c.limit??'')+'" data-limit="'+c.key+'"></label>';
        }).join('')+'<label>Manba va band<input data-limit="source" maxlength="240" placeholder="Masalan, topshiriq, 4-band" value="'+esc(revision.rules.source)+'"></label>'+
        '<button type="submit" class="secondary" data-cad="apply">'+icon('Check')+'Tekshirish</button></form>'+
        checks.issues.map(i=>'<div class="cad-alert"><b>'+esc(i.title)+'</b><p>'+esc(i.detail)+'</p></div>').join('')+
        '<p class="cad-help">Bu solishtirish ekspertiza xulosasini bermaydi. FAR — qavatlar jami maydonining uchastka maydoniga nisbati.</p>';
      const form=one('#cad-limits');
      form.onsubmit=e=>{e.preventDefault();flush()};
      form.oninput=()=>pending(form);
    }
    function pending(form){
      form.dataset.modified='1';button('save').disabled=false;button('undo').disabled=false;
      button('apply').classList.add('ready');
      one('.cad-state').textContent='Tahrir saqlanmagan';
    }
    function attempt(fn){
      try{fn();message.hidden=true;sync();return true}
      catch(e){notify(e.message,true);redraw();return false}
    }
    function flush(){
      const form=one('form[data-modified]');
      if(!form)return true;
      if(!form.reportValidity())return false;
      if(topic==='checks'){
        return attempt(()=>revision.limits(Object.fromEntries(all('[data-limit]').map(el=>[el.dataset.limit,el.value]))));
      }
      const spec=JeyaEngine.parameters(get());
      for(const el of all('[data-param]')){
        if(el.defaultValue===el.value)continue;
        spec[el.dataset.param]=el.type==='number'?el.valueAsNumber:el.value.trim();
      }
      return attempt(()=>revision.update(spec));
    }
    function startInsert(clone){
      const unit=Math.min(project.width,project.depth),size=Math.min(12,unit*.14);
      creating=clone?{...JeyaEngine.parameters(get()),name:(get().name+' nusxasi').slice(0,70)}:
        {name:'Yangi bino',angle:0,width:+size.toFixed(2),depth:+(size*.75).toFixed(2),floors:project.floors,levelHeight:3.3};
      creating.id='custom-'+JeyaStore.uid();three=false;
      setTool(clone?'clone':'new');
    }
    function zoom(f,point=[canvas.clientWidth/2,canvas.clientHeight/2]){
      if(three)view3.zoom=Math.max(.3,Math.min(10,view3.zoom*f));
      else if(view){
        const old=cam.zoom,at=view.world(point);
        cam.zoom=Math.max(.15,Math.min(500,old*f));
        cam.x=at[0]-(at[0]-cam.x)*old/cam.zoom;cam.y=at[1]-(at[1]-cam.y)*old/cam.zoom;
      }
      paint();
    }
    const quit=()=>{
      if(!revision.dirty&&!one('form[data-modified]'))return d.close();
      confirmation('Tahrirdan chiqasizmi?','Saqlanmagan o‘zgarishlar bekor bo‘ladi.','Saqlamay chiqish',()=>d.close());
    };
    function action(key){
      if(key==='exit')return quit();
      if(key==='undo'||key==='redo'){
        if(one('form[data-modified]'))return sync();
        revision[key]();sync();return;
      }
      if(!flush())return;
      const obj=get();
      switch(key){
        case 'save': {
          if(!revision.dirty)return;
          let count=revision.differences.length;
          const next=revision.project;
          const label='CAD · '+letter+' variant · '+(count?count+' ta bino tahrirlandi':'Cheklovlar yangilandi');
          onSave(next,label);d.close();break;
        }
        case 'clone': if(obj)startInsert(true);break;
        case 'new':case 'insert':startInsert(false);break;
        case 'focus':
          if(!obj)break;
          three=false;setTool('select');
          cam.x=obj.x;cam.y=obj.y;
          cam.zoom=Math.max(.25,Math.min(500,.58*Math.min(canvas.clientWidth,canvas.clientHeight)/
            (Math.hypot(obj.width,obj.depth)*JeyaDraft.frame(canvas.clientWidth,canvas.clientHeight,project,cam).base)));
          redraw();break;
        case 'engineering':
          if(obj)JeyaEngEditor.open(revision.project,index,obj,spec=>{
            revision.update(spec);sync();notify('Muhandislik yangilandi. Loyihaga yozish uchun Saqlashni bosing.');
          },true);
          break;
        case 'architect':
          if(obj)JeyaArchitect.open(revision.project,index,obj,spec=>{
            revision.update(spec);sync();notify('Arxitektura yangilandi. Loyihaga yozish uchun Saqlashni bosing.');
          },true);
          break;
        case 'sheet':sheet({...revision.project,approved:!revision.dirty&&project.approved},revision.plan,obj?.id);break;
        case 'fit':fit();break;
        case 'out':zoom(.8);break;
        case 'in':zoom(1.25);break;
        case 'properties':case 'checks':topic=key;sync();break;
        case 'rotate':if(obj)attempt(()=>revision.update({...JeyaEngine.parameters(obj),angle:(obj.angle+90)%360}));break;
        case 'delete':
          if(obj)confirmation('Binoni olib tashlash',obj.name+' joriy variantdan olib tashlanadi.','Olib tashlash',()=>attempt(()=>revision.remove(obj.id)));
          break;
        case 'reset':confirmation('Binolarni tiklash','Joriy variantdagi qo‘lda berilgan bino tahrirlari bekor qilinadi.','Tiklash',()=>attempt(()=>revision.reset()));break;
        case 'dims':three=false;dimensions=!dimensions;setTool('select');break;
        case 'plan':case 'volume':three=key==='volume';setTool('select');break;
        case 'select':case 'pan':setTool(key);break;
      }
    }
    d.onclick=e=>{
      const el=e.target.closest('[data-cad]');
      if(el&&!el.disabled&&el.dataset.cad!=='apply'){
        try{action(el.dataset.cad)}catch(error){notify(error.message,true)}
      }
    };
    d.oncancel=e=>{e.preventDefault();if(creating||drag)setTool('select');else quit()};
    d.onkeydown=e=>{
      e.stopPropagation();
      const cmd=e.ctrlKey||e.metaKey;
      const key=e.key.toLowerCase();
      if(e.target.matches('input,select,textarea')&&!(cmd&&key==='s'))return;
      const op=cmd?({z:e.shiftKey?'redo':'undo',y:'redo',s:'save',d:'clone'})[key]:
        ({v:'select',h:'pan',b:'new',delete:'delete','0':'fit',f:'focus','+':'in','-':'out'})[key];
      if(op){e.preventDefault();try{action(op)}catch(err){notify(err.message,true)}return}
      const delta={arrowup:[0,-1],arrowdown:[0,1],arrowleft:[-1,0],arrowright:[1,0]}[key];
      if(delta&&get()&&!three){
        e.preventDefault();const m=(snap()||.01)*(e.shiftKey?10:1),b=JeyaEngine.parameters(get());
        attempt(()=>revision.update({...b,x:b.x+delta[0]*m,y:b.y+delta[1]*m}));
      }
    };
    const at=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
    canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-Math.sign(e.deltaY)*.16),at(e))};
    function proposed(q){
      const xy=view.world(q);
      if(creating)return {...creating,x:quantize(xy[0],snap()),y:quantize(xy[1],snap())};
      const {b,start,type,corner}=drag;
      if(type==='resize')return resize(b,corner,xy,snap());
      if(type==='rotate'){
        const angle=Math.atan2(xy[1]-b.y,xy[0]-b.x)*180/Math.PI+90;
        return {...b,angle:quantize(angle,snap()?5:.1)};
      }
      const [x,y]=view.world(start);
      return {...b,x:quantize(b.x+xy[0]-x,snap()),y:quantize(b.y+xy[1]-y,snap())};
    }
    canvas.onpointerdown=e=>{
      if(!view||drag||!e.isPrimary||!flush())return;
      canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
      const start=at(e);
      let hit={type:'pan'};
      if(tool!=='pan'&&!e.shiftKey&&e.button!==1){
        if(three)hit={type:'orbit'};
        else if(creating)hit={type:'insert'};
        else hit=view.pick(start,e.pointerType==='touch'?15:9)||hit;
      }
      if(hit.id&&hit.id!==get()?.id){revision.select(hit.id);topic='properties';sync()}
      drag={...hit,start,id:e.pointerId,cam:{...cam},start3:{...view3},b:get()?JeyaEngine.parameters(get()):null};
    };
    canvas.onpointermove=e=>{
      if(!view)return;
      const q=at(e);
      if(!three){
        const [x,y]=view.world(q);
        one('.cad-position').textContent='X '+x.toFixed(2)+'   Y '+y.toFixed(2)+' m';
      }
      if(!drag){
        if(creating){ghost=proposed(q);redraw()}
        else if(tool==='select'&&!three){
          const hit=view.pick(q);
          canvas.style.cursor=({move:'move',rotate:'crosshair',resize:'nwse-resize'})[hit?.type]||'default';
        }
        return;
      }
      if(e.pointerId!==drag.id)return;
      const dx=q[0]-drag.start[0],dy=q[1]-drag.start[1];
      if(Math.hypot(dx,dy)<3&&!drag.moved)return;
      drag.moved=true;
      if(drag.type==='pan'){
        if(three)view3.offset=[drag.start3.offset[0]+dx,drag.start3.offset[1]+dy];
        else {cam.x=drag.cam.x-dx/view.scale;cam.y=drag.cam.y-dy/view.scale}
      }else if(drag.type==='orbit'){
        view3.yaw=drag.start3.yaw+dx*.007;
        view3.pitch=Math.min(1.48,Math.max(.31,drag.start3.pitch+dy*.005));
      }else{
        ghost=proposed(q);
        one('.cad-position').textContent=num(ghost.width)+' × '+num(ghost.depth)+' m  ·  '+num(ghost.angle)+'°';
      }
      redraw();
    };
    canvas.onpointerup=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const q=at(e);
      if(drag.type==='insert'||(drag.moved&&['move','resize','rotate'].includes(drag.type))){
        const spec=proposed(q);ghost=null;topic='properties';
        attempt(()=>revision.update(spec));
      }else if(three&&!drag.moved){
        const item=view.hit(q);
        if(item?.kind==='building'){revision.select(item.id);topic='properties';sync()}
      }
      drag=null;redraw();
    };
    canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;ghost=null;redraw()};
    canvas.onpointerleave=()=>{if(!drag){ghost=null;redraw()}};
    const ro=new ResizeObserver(redraw);
    d.addEventListener('close',()=>{ro.disconnect();clearTimeout(failTimer);cancelAnimationFrame(frameId)});
    d.showModal();sync();ro.observe(canvas);canvas.focus();
  }
  globalThis.JeyaCad={open,sheet};
})();
