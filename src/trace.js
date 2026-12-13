/* Calibrate a flat reference and digitise a single ring. Coordinates are relative
   to the decoded preview, so CSS scaling does not change model units. */
(() => {
  'use strict';
  function calibrate(scale,metres,ring){
    if(scale.length!==2||!Number.isFinite(metres)||metres<=0||metres>50000)
      throw Error('Tayanch kesma uzunligini metrda kiriting.');
    const len=Math.hypot(scale[0][0]-scale[1][0],scale[0][1]-scale[1][1]);
    if(len<5)throw Error('Masshtab uchun uzoqroq joylashgan ikki nuqtani tanlang.');
    if(ring.length<3||ring.length>500)throw Error('Chegaraga 3 dan 500 tagacha nuqta kiriting.');
    const k=metres/len;
    const xs=ring.map(r=>r[0]),ys=ring.map(r=>r[1]);
    const left=Math.min(...xs),top=Math.min(...ys);
    const width=(Math.max(...xs)-left)*k,depth=(Math.max(...ys)-top)*k;
    if([width,depth].some(n=>n<5||n>10000))throw Error('Eni va bo‘yi 5–10 000 m oralig‘ida bo‘lishi kerak.');
    const boundary=ring.map(([x,y])=>[(x-left)*k,(y-top)*k]);
    const sample=JeyaEngine.generate({...JeyaStore.empty(),width,depth,boundary})[0];
    return {crs:'LOCAL',width,depth,boundary,area:sample.area,trace:{scale,metres,ring}};
  }
  async function start(preview,existing,accept){
    const image=new Image();
    image.src=preview;await image.decode();
    const dialog=document.createElement('dialog');dialog.className='glass wide trace';
    dialog.setAttribute('aria-label','Rasmdan chegara olish');
    dialog.innerHTML='<h2>Rasmdan chegara olish</h2><p class="note">Faqat yuqoridan olingan tekis xarita yoki masshtabli chizmadan foydalaning. Perspektivali suratlarda masofa buziladi. Natija taxminiy.</p>'+
      '<div class="tracer"><div class="trace-canvas"><canvas aria-label="Tayanch kesma va chegarani belgilang"></canvas></div><section>'+
      '<button class="secondary" data-action="scale">1. Tayanch kesma</button>'+
      '<label>Haqiqiy uzunlik, m<input type="number" min="0.01" max="50000" step="any" inputmode="decimal" placeholder="Masalan, 100"></label>'+
      '<button class="secondary" data-action="ring">2. Chegara chizish</button><p class="note" role="status"></p>'+
      '<div class="row"><button data-action="undo">Nuqtani qaytarish</button><button data-action="clear">Tozalash</button></div><p class="warn"></p></section></div>'+
      '<div class="modal-bottom"><button data-action="cancel">Bekor qilish</button><button class="primary" data-action="apply">Chegarani olish</button></div>';
    document.body.append(dialog);
    const get=s=>dialog.querySelector(s),canvas=get('canvas'),input=get('input'),hint=get('[role=status]');
    let {scale=[],ring=[],metres=''}=structuredClone(existing||{}),mode=scale.length===2?'ring':'scale';
    input.value=metres;
    const W=image.naturalWidth,H=image.naturalHeight;
    canvas.width=W*2;canvas.height=H*2;
    const c=canvas.getContext('2d');c.scale(2,2);
    function paint(){
      c.drawImage(image,0,0,W,H);
      const f=W/Math.max(canvas.clientWidth,1);
      for(const [pts,color,closed] of [[scale,'#ffbb41',false],[ring,'#69ffdb',true]]){
        if(!pts.length)continue;
        c.beginPath();c.moveTo(...pts[0]);for(const q of pts.slice(1))c.lineTo(...q);
        if(closed){c.closePath();c.fillStyle='#27c5b13e';c.fill()}
        c.strokeStyle='#12312b';c.lineWidth=4*f;c.stroke();c.strokeStyle=color;c.lineWidth=2*f;c.stroke();
        for(const q of pts){
          c.beginPath();c.arc(...q,f*4,0,2*Math.PI);c.fillStyle=color;c.fill();
          c.strokeStyle='#112926';c.lineWidth=1.5*f;c.stroke();
        }
      }
      for(let k of ['scale','ring'])get('[data-action='+k+']').classList.toggle('selected',mode===k);
      hint.textContent=mode==='scale'?'Rasmda masofasi ma’lum ikki nuqtani belgilang. '+scale.length+' / 2':
        'Chegara bo‘ylab ketma-ket bosing. Oxirgi nuqta birinchisiga avtomatik ulanadi. Nuqtalar soni '+ring.length+'.';
      get('.warn').textContent='';
    }
    canvas.onclick=e=>{
      const r=canvas.getBoundingClientRect();
      const pt=[(e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height];
      if(mode==='scale'){
        if(scale.length===2)scale=[];
        scale.push(pt);if(scale.length===2)mode='ring';
      }else if(ring.length<500)ring.push(pt);
      paint();
    };
    dialog.onclick=e=>{
      const cmd=e.target.dataset.action;
      if(!cmd)return;
      if(cmd==='cancel')return dialog.close();
      if(cmd==='undo'){
        const pts=mode==='scale'?scale:ring;
        if(pts.length)pts.pop();else if(mode==='ring'){mode='scale';scale.pop()}
      }
      if(cmd==='ring'||cmd==='scale')mode=cmd;
      if(cmd==='clear'){scale=[];ring=[];mode='scale'}
      if(cmd==='apply'){
        try{const site=calibrate(scale,input.valueAsNumber,ring);accept(site);dialog.close()}
        catch(err){get('.warn').textContent=err.message}
        return;
      }
      paint();
    };
    dialog.onclose=()=>dialog.remove();dialog.showModal();paint();
  }
  globalThis.JeyaTrace={start,calibrate};
})();

