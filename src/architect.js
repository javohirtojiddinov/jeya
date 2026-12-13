/* A separate working copy is kept until the user commits the whole building.
   Invalid operations never replace the last valid 2D, 3D or export model. */
(() => {
  'use strict';
  const names={shape:'Kontur',room:'Xona',door:'Eshik',window:'Deraza',stair:'Zina',roof:'Tom',foundation:'Poydevor'};
  const paths={
    shape:'M4 3H15V9H21V21H4Z M3 2H5V4H3Z M20 20H22V22H20Z',
    room:'M3 3H21V21H3Z M11 3V11M11 16V21M11 11H21',
    door:'M4 21V3H17V21M2 21H22M4 21L13 18V6L4 3 M10 12H11',
    window:'M3 4H21V20H3ZM12 4V20M3 10H21M1 21H23',
    stair:'M2 21H7V16H12V11H17V6H22 M3 12L11 4M6 4H11V9',
    roof:'M2 13L12 4L22 13M5 11V20H19V11M2 17L12 8L22 17',
    foundation:'M4 2H20V18H4Z M9 6H15V14H9Z M2 21H22'
  };
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const ico=(name,size=17)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+
    (paths[name]?'<path d="'+paths[name]+'"/>':JEYA_ICONS[name])+'</svg>';
  const btn=(action,title,icon='',cls='',plain=false)=>'<button type="button" data-ar="'+action+'" title="'+esc(title)+'" aria-label="'+esc(title)+'" class="'+cls+'">'+
    (icon?ico(icon,paths[icon]?21:17):'')+(plain?'':'<span>'+esc(title)+'</span>')+'</button>';
  const opt=(value,title,current)=>'<option value="'+esc(value)+'" '+(String(value)===String(current)?'selected':'')+'>'+esc(title)+'</option>';
  const nice=(x,d=2)=>String(+x.toFixed(d)).replace('.',',');

  const {keys,profiles,kinds}=JeyaDesign;
  const empty=JeyaDesign.level;
  const field=(key,label,v)=>'<label>'+label+'<input name="'+key+'" required '+(key==='name'?'maxlength="70"':'type="number" step="'+(key==='steps'?'1':'any')+'"')+' value="'+esc(v)+'"></label>';
  const select=(key,title,options)=>'<label>'+title+'<select name="'+key+'">'+options+'</select></label>';
  const info=s=>'<p class="ar-note">'+s+'</p>';
  const opening=t=>t==='door'||t==='window';
  function open(project,index,item,onSave,nested=false){
    const design=JeyaDesign.create(item),b=()=>design.value;
    JeyaArchCheck.validate(b());
    const a=()=>b().arch;
    const d=document.createElement('dialog');
    d.className='architect';d.setAttribute('aria-label','Arxitektura muharriri');
    const one=s=>d.querySelector(s),many=s=>[...d.querySelectorAll(s)],action=k=>one('[data-ar="'+k+'"]');
    let floor=1,mode='plan',type='room',selected,vertex=0,sketch=null,ghost=null,drag=null,view,frame,timer,modified=false;
    const camera={yaw:.61,pitch:.68,offset:[0,0],zoom:1};
    const net=r=>JeyaEngine.roomArea?JeyaEngine.roomArea(b(),floor,r):(r.width-.2)*(r.depth-.2);
    const level=()=>a().levels[floor]||empty();
    const list=t=>(level()[keys[t]]||[]).filter(v=>!opening(t)||v.kind===t);
    const current=()=>list(type).find(v=>v.id===selected);
    selected=list(type)[0]?.id;
    const dirty=()=>design.dirty||modified||!!sketch;
    d.innerHTML='<div class="ar-head">'+btn('exit','Ortga','ArrowLeft','',true)+
      '<div class="ar-project"><b>'+esc(item.name)+'</b><small>'+esc(project.name)+' · '+'ABC'[index]+' variant</small></div>'+
      '<div class="ar-history">'+btn('undo','Bekor qilish · Ctrl+Z','Undo2','',true)+btn('redo','Qaytarish · Ctrl+Y','Redo2','',true)+'</div>'+
      '<div class="ar-mode">'+btn('plan','Reja','Grid2X2')+btn('cut','Kesma','Layers2')+btn('floor','Qavat','Layers')+btn('all','3D','Box')+'</div>'+
      '<div class="ar-commit">'+btn('sheet','AR · A3','FileImage','secondary')+btn('save',nested?'CAD ga o‘tkazish':'Saqlash','Check','primary')+'</div></div>'+
      '<div class="ar-body"><div class="ar-tools">'+Object.keys(names).map(t=>btn(t,names[t],t)).join('')+'</div>'+
      '<div class="ar-stage"><div class="ar-floor"><label>'+ico('Layers')+' <select aria-label="Faol qavat" id="ar-floor">'+Array.from({length:b().floors},(_,i)=>opt(i+1,(i+1)+'-qavat',1)).join('')+
      '</select></label><small id="ar-elevation"></small></div><canvas tabindex="0" aria-label="Binoning mahalliy rejasi va 3D modeli"></canvas>'+
      '<div class="ar-zoom glass">'+btn('png','PNG olish','Camera','',true)+btn('out','Uzoqlashtirish','Minus','',true)+btn('fit','Markazga','Scan','',true)+btn('in','Yaqinlashtirish','Plus','',true)+'</div>'+
      '<div class="ar-snap"><select id="ar-snap" aria-label="To‘r qadami"><option value=".01">1 sm</option><option value=".1" selected>10 sm</option><option value=".5">50 sm</option><option value="1">1 m</option></select></div>'+
      '<div id="ar-message" role="status" hidden></div></div>'+
      '<div class="ar-panel"><div class="ar-caption"></div><div class="ar-editor"></div><div class="ar-totals"></div></div></div>'+
      '<div class="ar-foot"><span id="ar-hint"></span><span id="ar-state"></span></div>';
    document.body.append(d);
    const canvas=one('canvas'),pane=one('.ar-editor'),msg=one('#ar-message');
    function tell(s,error=false){
      clearTimeout(timer);msg.hidden=false;msg.classList.toggle('bad',error);msg.textContent=s;
      timer=setTimeout(()=>msg.hidden=true,error?7200:3000);
    }
    function run(fn){try{fn();return true}catch(err){tell(err.message,true);return false}}
    function cameraReset(){
      Object.assign(camera,{zoom:1,offset:[0,0],yaw:.61,pitch:mode==='all' ? .66 : .92});
    }
    function paint(){
      frame=null;
      if(!d.open)return;
      const active=type==='foundation'||type==='roof'?type:selected;
      const opts={...camera,mode,floor,light:document.body.classList.contains('light'),selected:active,type,vertex,ghost,sketch,moving:!!drag};
      view=(mode==='plan'?JeyaFloorplan:JeyaAxono).draw(canvas,b(),opts);
    }
    function draw(){if(!frame)frame=requestAnimationFrame(()=>run(paint))}
    function refresh(){
      const is2=mode==='plan';
      action('undo').disabled=!design.undoable&&!modified&&!sketch;
      action('redo').disabled=!design.redoable||!!sketch||modified;
      action('save').disabled=!design.changed&&!modified&&!sketch;
      one('#ar-state').textContent=dirty()?'Saqlanmagan tahrir':item.arch?'Saqlangan versiya':'Yangi qobiq · shartli o‘lchamlar';
      one('.ar-snap').hidden=!is2;
      one('#ar-hint').textContent=sketch?'Burchaklarni ketma-ket belgilang · Esc bilan bekor qilish':
        !is2?'Aylantirish uchun torting · Shift bilan suring · G‘ildirak bilan yaqinlashtiring':
        type==='shape'?'Burchakni torting yoki yangi kontur chizing':opening(type)?'Devorni tanlang · Masofa qirra boshidan olinadi':
        'Elementni tanlang yoki torting · To‘r qadami pastki chap burchakda';
      one('#ar-floor').value=String(floor);
      one('#ar-elevation').textContent='+'+nice((floor-1)*b().levelHeight,3)+' m';
      for(const key of ['plan','cut','floor','all',...Object.keys(names)]){
        action(key).setAttribute('aria-pressed',String(key===mode||key===type));
      }
      canvas.style.cursor=sketch?'crosshair':is2?'default':'grab';draw();
    }
    function changeMode(next){
      if(next!==mode){mode=next;cameraReset();view=null}
      refresh();
    }
    function face(roomId){
      const r=level().rooms.find(r=>r.id===roomId);
      return r?JeyaArch.rectangle(r.x,r.y,r.width,r.depth):JeyaArch.outline(b());
    }
    function edges(roomId,index){
      const pts=face(roomId);
      return pts.map(([x,y],i)=>{
        const [u,v]=pts[(i+1)%pts.length];
        return opt(i,(i+1)+'-devor · '+nice(Math.hypot(u-x,v-y))+' m',index);
      }).join('');
    }
    function starter(t){
      if(t==='room')return {name:'Xona '+(list(t).length+1),x:.4,y:.4,width:3,depth:3};
      if(t==='stair')return {x:.4,y:.4,width:1.2,depth:4,steps:16};
      return {roomId:'',edge:0,offset:.5,width:t==='door'?1:1.5,height:t==='door'?2.1:1.5,sill:t==='door'?0:.85};
    }
    function entry(o,i){
      if(type==='room')return o.name+' · '+nice(net(o))+' m²';
      if(type==='stair')return 'Zinapoya · '+o.steps+' pog‘ona';
      const host=level().rooms.find(r=>r.id===o.roomId)?.name||'Fasad';
      return (i+1)+' · '+host+' / '+(o.edge+1)+'-devor';
    }
    function editor(){
      const data=current(),arr=list(type),r=data||starter(type);
      let s='',footer='';
      if(keys[type]){
        if(arr.length)s+='<div class="ar-picker"><select aria-label="Elementlar" id="ar-list">'+arr.map((o,i)=>opt(o.id,entry(o,i),selected)).join('')+
          (!data?opt('','Yangi '+names[type].toLowerCase(),''):'')+'</select>'+((type==='stair'&&arr.length)?'':btn('new','Yangi element','Plus','secondary',true))+'</div>';
        if(type==='room')s+=field('name','Xona nomi',r.name);
        if(type==='stair'&&floor===b().floors){
          s+=info('Zina pastki qavatdan yuqoriga chiziladi. '+(floor>1?'Pastki qavatni tanlang.':'CAD / BIM orqali qavat sonini oshiring.'));
          return s;
        }
        if(opening(type)){
          s+=select('roomId','Devor manbasi',opt('','Tashqi kontur',r.roomId)+level().rooms.map(room=>opt(room.id,room.name,r.roomId)).join(''))+
            select('edge','Qirra',edges(r.roomId,r.edge))+'<div class="ar-grid">'+field('offset','Boshidan, m',r.offset)+field('width','Eni, m',r.width)+
            field('height','Balandlik, m',r.height)+(type==='window'?field('sill','Tokcha sathi, m',r.sill):'')+'</div>';
          footer=info('Masofa devor boshidan soat yo‘nalishida o‘lchanadi. Rejada devorni bosib joyni belgilashingiz mumkin.');
        }else{
          s+='<div class="ar-grid">'+field('x','X, m',r.x)+field('y','Y, m',r.y)+field('width','Eni, m',r.width)+field('depth','Bo‘yi, m',r.depth)+'</div>';
          if(type==='stair'){
            s+=field('steps','Pog‘onalar soni',r.steps);
            footer=info('Zina rejada yuqoriga, −Y tomonga ko‘tariladi. Yuqori qavat plitasida o‘rin ochiladi.');
            if(data)footer=info('Pog‘ona · '+nice(b().levelHeight/r.steps*1000,1)+' × '+nice(r.depth/r.steps*1000,1)+' mm')+footer;
          }else{
            footer=info('X va Y xonaning yuqori chap burchagini bildiradi. Sof maydon 100 mm ichki devorlar hisobga olingan holda ko‘rsatiladi.');
          }
        }
      }else if(type==='shape'){
        if(sketch)return info('Rejada kontur burchaklarini ketma-ket bosing. Nuqtalar bino gabaritiga moslanadi.')+
          '<h3 id="ar-count">'+sketch.length+' ta nuqta</h3>'+btn('finish','Konturni yopish','Check','primary')+btn('cancel','Bekor qilish','X','secondary');
        const pts=JeyaArch.outline(b());
        s+='<div class="ar-profiles">'+Object.entries(profiles).map(([k,v])=>'<button type="button" data-profile="'+k+'" title="'+
          ({rect:'To‘rtburchak',L:'L shakli',U:'U shakli',T:'T shakli',cut:'Kesik burchak'})[k]+'"><svg width="28" height="26" viewBox="-0.1 -0.1 1.2 1.2"><polygon points="'+v.map(p=>p.join(',')).join(' ')+'" fill="currentColor" fill-opacity=".22" stroke="currentColor" stroke-width=".055"/></svg></button>').join('')+'</div>'+
          btn('draw','Yangi kontur chizish','PencilLine','secondary')+info('Gabarit · '+nice(b().width)+' × '+nice(b().depth)+' m. Nuqtalar mahalliy metrda, har qatorda X va Y.')+
          '<label>Kontur nuqtalari<textarea rows="6" name="points" spellcheck="false">'+pts.map(p=>p.map(n=>+n.toFixed(6)).join('  ')).join('\n')+'</textarea></label>';
        footer=info('Qo‘lda chizilgan kontur berilgan en va bo‘yga moslanadi. Kontur barcha qavatlarga tegishli.');
      }else{
        const roof=type==='roof',v=a()[type];
        s+=select('type',roof?'Tom turi':'Poydevor turi',(roof?['flat','shed','gable']:['none','slab','strip']).map(k=>opt(k,kinds[k],v.type)).join(''));
        if(roof){
          s+=field('rise',v.type==='flat'?'Qalinlik, m':'Tom balandligi, m',v.rise);
          footer=info('Jami balandlik · '+nice(b().floors*b().levelHeight+v.rise)+' m. Nishab bino bo‘yi bo‘yicha shakllanadi.');
        }else{
          s+=field('depth','Chuqurlik, m',v.depth)+field('width','Lenta eni, m',v.width);
          footer=info('Chuqurlik nol sathidan pastga olinadi. Lenta kontur ichiga yo‘naladi.');
        }
        footer+=info('Shartli geometriya. Konstruksiya va grunt bo‘yicha mutaxassis hisobi zarur.');
      }
      s+='<div class="ar-ops">'+(data?btn('delete','Olib tashlash','Trash2','secondary',true):'')+
        '<button type="submit" class="primary" id="ar-apply">'+ico(data||!keys[type]?'Check':'Plus')+
        (data||!keys[type]?'Qo‘llash':'Qo‘shish')+'</button></div>'+footer;
      if(a().levels[floor-1]&&type==='room')s+=btn('copy','Pastki qavatdan nusxa','Copy','secondary');
      if(type==='shape'&&Object.keys(a().levels).length)s+=btn('clear','Qavatlarni bo‘shatish','Trash2','secondary');
      return s;
    }
    function sync(){
      modified=false;ghost=null;drag=null;msg.hidden=true;
      const obj=current();
      const title=keys[type]?(obj?names[type]:'Yangi '+names[type].toLowerCase()):names[type];
      one('.ar-caption').innerHTML='<h2>'+esc(title)+'</h2><small>'+(keys[type]?floor+'-qavat':'Butun bino')+'</small>';
      pane.innerHTML='<form id="ar-form">'+editor()+'</form>';
      const f=one('#ar-form'),fields=f.elements;
      f.oninput=()=>{modified=true;refresh()};
      f.onsubmit=e=>{e.preventDefault();run(()=>apply())};
      if(fields.roomId)fields.roomId.onchange=()=>{fields.edge.innerHTML=edges(fields.roomId.value,0)};
      if(fields.type){
        const update=()=>{
          if(type==='roof')fields.rise.parentElement.firstChild.textContent=fields.type.value==='flat'?'Qalinlik, m':'Tom balandligi, m';
          else{
            fields.width.parentElement.hidden=fields.type.value!=='strip';
            fields.depth.parentElement.hidden=fields.type.value==='none';
          }
        };
        fields.type.onchange=update;update();
      }
      if(one('#ar-list')){
        const picker=one('#ar-list');
        picker.oninput=e=>e.stopPropagation();
        picker.onchange=()=>{
          const id=picker.value;
          if(!flush()){picker.value=selected||'';return}
          selected=id;sync();
        };
      }
      const ar=JeyaArch.area(JeyaArch.outline(b()));
      const rooms=level().rooms;
      one('.ar-totals').innerHTML='<div><span>'+rooms.length+' xona · sof maydon</span><b>'+nice(rooms.reduce((s,r)=>s+net(r),0))+' m²</b></div>'+
        '<div><span>Qavat konturi</span><b>'+nice(ar)+' m²</b></div>'+
        '<div><span>Jami · '+b().floors+' qavat</span><b>'+nice(ar*b().floors)+' m²</b></div>';
      refresh();
    }
    function apply(){
      const form=one('#ar-form'),fields=form.elements;
      if(!form.reportValidity())throw Error('Maydonlarni to‘ldiring.');
      const val=k=>fields.namedItem(k).value;
      const numbers=names=>Object.fromEntries(names.map(k=>[k,Number(val(k))]));
      let v;
      if(type==='shape'){
        const pts=val('points').trim().split(/\n+/).map(l=>l.trim().replace(/,/g,'.').split(/[\s;]+/).map(Number));
        v=JeyaDesign.normalize(pts);
      }else if(type==='roof')v={type:val('type'),...numbers(['rise'])};
      else if(type==='foundation')v={type:val('type'),...numbers(['depth','width'])};
      else{
        const id=current()?.id||JeyaStore.uid();
        if(opening(type))v={id,kind:type,roomId:val('roomId'),...numbers(['edge','offset','width','height']),sill:type==='door'?0:Number(val('sill'))};
        else v={id,...numbers(['x','y','width','depth']),...(type==='room'?{name:val('name').trim()}:numbers(['steps']))};
      }
      design.set(floor,type,v);selected=v.id;sync();
    }
    function flush(){
      if(sketch){tell('Avval konturni yoping yoki bekor qiling.',true);return false}
      return !modified||run(apply);
    }
    function activate(key,id){
      type=key;selected=id===undefined?list(type)[0]?.id:id;
      vertex=0;sync();pane.scrollTop=0;
    }
    function fitZoom(mult){
      camera.zoom=Math.max(.2,Math.min(12,camera.zoom*mult));
      draw();
    }
    function confirmChange(title,description,fn){
      const box=document.createElement('dialog');
      box.className='glass cad-confirm';
      box.innerHTML='<h2>'+esc(title)+'</h2><p class="note">'+esc(description)+'</p><div class="row">'+
        btn('no','Bekor qilish','','secondary')+btn('yes','Davom etish','Check','primary')+'</div>';
      box.onclose=()=>box.remove();
      box.querySelector('[data-ar=no]').onclick=()=>box.close();
      box.querySelector('[data-ar=yes]').onclick=()=>{box.close();run(fn)};
      document.body.append(box);box.showModal();
    }
    function leave(){
      if(dirty())confirmChange('Tahrirdan chiqish','Saqlanmagan o‘zgarishlar yo‘qoladi.',()=>d.close());
      else d.close();
    }
    function replay(key){
      if(drag)return;
      if(sketch){sketch.pop();if(!sketch.length)sketch=null;sync();return}
      if(!modified)design[key]();
      if(!current())selected=list(type)[0]?.id;
      sync();
    }
    function png(){
      if(frame)cancelAnimationFrame(frame);
      paint();
      canvas.toBlob(blob=>{
        if(!blob){tell('PNG tayyorlanmadi.',true);return}
        const link=document.createElement('a');
        link.href=URL.createObjectURL(blob);
        link.download='JEYA_AR_'+('ABC'[index])+'_'+item.id+'_Q'+floor+'_'+mode+'.png';
        link.click();setTimeout(()=>URL.revokeObjectURL(link.href),15000);
      });
    }
    function command(k){
      switch(k){
        case 'exit':return leave();
        case 'undo':case 'redo':return replay(k);
        case 'fit':cameraReset();return draw();
        case 'out':return fitZoom(.8);
        case 'in':return fitZoom(1.25);
        case 'png':return png();
        case 'cancel':sketch=null;return sync();
        case 'finish':{
          const pts=JeyaDesign.normalize(sketch);
          design.set(floor,'shape',pts);sketch=null;vertex=0;return sync();
        }
        case 'delete':{
          if(!current())return;
          const id=selected;
          const del=()=>{design.remove(floor,type,id);activate(type)};
          if(type==='room'&&level().openings.some(o=>o.roomId===id))
            return confirmChange('Xonani olib tashlash','Unga biriktirilgan eshik va derazalar ham o‘chiriladi.',del);
          return del();
        }
      }
      if(!flush())return;
      if(Object.hasOwn(names,k)){
        activate(k);
        if(k==='roof'||k==='foundation')changeMode('all');
        else if(k==='shape')changeMode('plan');
        return;
      }
      switch(k){
        case 'plan':case 'cut':case 'floor':case 'all':return changeMode(k);
        case 'new':activate(type,'');changeMode('plan');return;
        case 'draw':sketch=[];changeMode('plan');sync();return;
        case 'copy':{
          const duplicate=()=>{design.copy(floor-1,floor);activate('room')};
          if(level().rooms.length||level().openings.length)
            return confirmChange('Qavatni nusxalash','Bu qavatdagi xona, eshik va derazalar avvalgi qavatdagilari bilan almashtiriladi.',duplicate);
          return duplicate();
        }
        case 'clear':return confirmChange('Qavatlarni bo‘shatish',
          'Barcha qavatlardagi xonalar, eshiklar, derazalar va zinalar olib tashlanadi. Kontur, tom va poydevor saqlanadi.',
          ()=>{design.edit(v=>{v.arch.levels={}});activate('shape')});
        case 'sheet':{
          const rev=JeyaRevision.create(project,index,item.id);
          rev.update(b());JeyaCad.sheet(rev.project,rev.plan,item.id,floor);return;
        }
        case 'save':onSave(structuredClone(b()));d.close();return;
      }
    }
    d.onclick=e=>{
      const el=e.target.closest('button');
      if(!el||el.disabled)return;
      const {ar,profile}=el.dataset;
      if(ar)run(()=>command(ar));
      if(profile&&flush())run(()=>{
        design.set(floor,'shape',structuredClone(profiles[profile]));vertex=0;sync();
      });
    };
    one('#ar-floor').onchange=e=>{
      const n=+e.target.value;
      if(!flush()){e.target.value=String(floor);return}
      floor=n;activate(type);
    };
    d.oncancel=e=>{e.preventDefault();if(sketch)command('cancel');else leave()};
    d.onkeydown=e=>{
      e.stopPropagation();
      const key=e.key.toLowerCase();
      if((e.ctrlKey||e.metaKey)&&(key==='z'||key==='y')){
        e.preventDefault();run(()=>command(key==='y'||e.shiftKey?'redo':'undo'));
      }
      if(!e.target.matches('input,select,textarea')){
        if(key==='delete')run(()=>command('delete'));
        if(key==='enter'&&sketch){e.preventDefault();run(()=>command('finish'))}
      }
    };
    const pos=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
    const snap=x=>{const step=+one('#ar-snap').value;return +(Math.round(x/step)*step).toFixed(4)};
    function edgePosition(o,point){
      const edge=JeyaArch.edge(face(o.roomId),o.edge,o.roomId ? .1 : .2);
      return (point[0]-edge.a[0])*edge.u[0]+(point[1]-edge.a[1])*edge.u[1];
    }
    function placeOpening(hit){
      const fields=one('#ar-form').elements;
      if(!fields.roomId)return;
      const source=hit.roomId||'';
      fields.roomId.value=source;fields.edge.innerHTML=edges(source,hit.edge);
      const width=+fields.width.value;
      const edge=JeyaArch.edge(face(source),hit.edge,source ? .1 : .2);
      fields.offset.value=+Math.max(edge.min,Math.min(edge.max-width,snap(hit.offset-width/2))).toFixed(5);
      modified=true;refresh();tell('O‘lcham va devorni tekshirib, o‘zgarishni qo‘llang.');
    }
    canvas.oncontextmenu=e=>e.preventDefault();
    canvas.onwheel=e=>{e.preventDefault();fitZoom(Math.exp(-e.deltaY*.0012))};
    canvas.onpointerdown=e=>{
      if(drag||!e.isPrimary||(!sketch&&!flush()))return;
      if(!view){if(frame)cancelAnimationFrame(frame);paint()}
      if(!view)return;
      const pt=pos(e);
      const pan=e.shiftKey||e.button!==0;
      const hit=mode==='plan'?view.hit(pt):null;
      let op=pan?'pan':mode!=='plan'?'orbit':sketch?'plot':'pan';
      if(op==='pan'&&!pan){
        if(type==='shape'&&hit?.type==='vertex'){vertex=hit.index;op='corner'}
        else if(opening(type)&&hit?.type==='edge'){run(()=>placeOpening(hit));return}
        else if(keys[hit?.type]&&keys[type]){
          activate(hit.type,hit.id);op='move';
        }else if(!hit&&!current()&&(type==='room'||type==='stair'&&floor<b().floors))op='add';
      }
      canvas.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,op,pt,origin:mode==='plan'?view.world(pt):null,
        yaw:camera.yaw,pitch:camera.pitch,offset:camera.offset,object:current(),moved:false};
      refresh();
    };
    canvas.onpointermove=e=>{
      if(!drag||drag.id!==e.pointerId)return;
      const pt=pos(e),dx=pt[0]-drag.pt[0],dy=pt[1]-drag.pt[1];
      if(!drag.moved&&Math.hypot(dx,dy)<3)return;
      drag.moved=true;
      if(drag.op==='orbit'){
        camera.yaw=drag.yaw+dx*.008;
        camera.pitch=Math.min(1.53,Math.max(.12,drag.pitch+dy*.007));
      }else if(drag.op==='pan')camera.offset=[drag.offset[0]+dx,drag.offset[1]+dy];
      else if(drag.op!=='plot'){
        const point=view.world(pt),[x,y]=point.map(snap),[sx,sy]=drag.origin;
        if(drag.op==='corner'){
          const points=JeyaArch.outline(b());points[vertex]=[x,y];ghost={type:'shape',points};
        }else if(drag.op==='move'){
          const o=drag.object;
          const v=opening(type)?{...o,offset:snap(o.offset+edgePosition(o,point)-edgePosition(o,drag.origin))}:
            {...o,x:snap(o.x+point[0]-sx),y:snap(o.y+point[1]-sy)};
          ghost={type,item:v};
        }else{
          const left=snap(sx),top=snap(sy);
          ghost={type,item:{...starter(type),x:Math.min(x,left),y:Math.min(y,top),
            width:snap(Math.abs(x-left)),depth:snap(Math.abs(y-top))}};
        }
      }
      draw();
    };
    function drop(e,cancel){
      if(!drag||e.pointerId!==drag.id)return;
      const {op,pt,moved}=drag,preview=ghost;
      drag=ghost=null;
      if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
      if(!cancel)run(()=>{
        if(op==='plot'){
          if(sketch.length===32)throw Error('Eng ko‘pi 32 ta nuqta kiriting.');
          const p=view.world(pt).map(snap);
          if(sketch.length>=3&&Math.hypot(p[0]-sketch[0][0],p[1]-sketch[0][1])*view.scale<9)return command('finish');
          sketch.push(p);sync();
        }else if(preview){
          const datum=op==='corner'?JeyaDesign.normalize(preview.points):
            op==='add'?{...preview.item,id:JeyaStore.uid()}:preview.item;
          design.set(floor,type,datum);selected=datum.id;sync();
        }else if(op==='orbit'&&!moved&&view.pick){
          const part=view.pick(...pt);
          if(!part)return;
          floor=part.floor||floor;
          if(part.openingId)activate(part.kind,part.openingId);
          else if(part.stairId)activate('stair',part.stairId);
          else if(part.roomId)activate('room',part.roomId);
          else if(part.kind==='roof'||part.kind==='foundation')activate(part.kind);
          else activate('shape');
        }
      });
      refresh();
    }
    canvas.onpointerup=e=>{canvas.onpointermove(e);drop(e,false)};
    canvas.onpointercancel=canvas.onlostpointercapture=e=>drop(e,true);
    const observer=new ResizeObserver(draw);
    d.onclose=()=>{observer.disconnect();cancelAnimationFrame(frame);clearTimeout(timer);d.remove()};
    d.showModal();observer.observe(canvas);sync();canvas.focus();
  }
  globalThis.JeyaArchitect=Object.freeze({open});
})();
