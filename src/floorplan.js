/* Local metre plan. The canvas, picking and drag preview share a transform.
   A sketch is deliberately independent of the validated wall geometry. */
(() => {
  'use strict';
  const length=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
  const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
  const fmt=(v,d=2)=>String(+v.toFixed(d)).replace('.',',');
  const box=o=>JeyaArch.rectangle(o.x,o.y,o.width,o.depth);
  const contains=(o,[x,y])=>x>=o.x&&x<=o.x+o.width&&y>=o.y&&y<=o.y+o.depth;
  function draw(canvas,b,options={}){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const {floor=1,light=false,zoom=1,offset=[0,0],type='room',selected,vertex,sketch,ghost}=options;
    const dpi=clamp(globalThis.devicePixelRatio||1,1,2);
    if(canvas.width!==Math.round(w*dpi))canvas.width=Math.round(w*dpi);
    if(canvas.height!==Math.round(h*dpi))canvas.height=Math.round(h*dpi);
    const ctx=canvas.getContext('2d');
    const compact=w<530||h<430;
    const gutter=compact?40:69;
    const base=Math.min(Math.max(.64*w,w-2*gutter)/b.width,Math.max(.6*h,h-2*gutter)/b.depth);
    const scale=base*(Number.isFinite(zoom)&&zoom>0?zoom:1);
    const ox=(w-b.width*scale)/2+offset[0],oy=(h-b.depth*scale)/2+offset[1];
    const pixel=([x,y])=>[ox+x*scale,oy+y*scale];
    const world=([x,y])=>[(x-ox)/scale,(y-oy)/scale];
    const shape=type==='shape',cut=type==='window'||type==='door';
    const paper=light?'#eff4f5':'#151f26',surface=light?'#fbfdff':'#202e37';
    const wall=light?'#253e4b':'#deebee',partition=light?'#46606a':'#aabdc4';
    const ink=light?'#16343e':'#eef8fb',muted=light?'#425e70':'#a8c3d1';
    const accent=light?'#397218':'#c4f37f',aqua=light?'#007e9d':'#66dcf9',warm=light?'#a25b12':'#ffc381';
    const palette=light?['#dbedea','#e5edf8','#f4ebdf','#e5e6f4']:['#244449','#293d52','#453e34','#33394d'];
    const shell=JeyaArch.outline(b),arch=b.arch||JeyaArch.defaults();
    const {rooms=[],stairs=[]}=arch.levels[floor]||{};
    const openings=b.arch?JeyaArch.openings(b,floor):[];
    const incoming=arch.levels[floor-1]?.stairs||[];
    const hosts=new Map([['',shell],...rooms.map(r=>[r.id,box(r)])]);
    const edges=[];
    for(const [roomId,points] of hosts){
      points.forEach((a,edge)=>{
        const z=points[(edge+1)%points.length],len=length(a,z);
        const dx=(z[0]-a[0])/len,dy=(z[1]-a[1])/len;
        const at=(t,n=0)=>[a[0]+t*dx-n*dy,a[1]+t*dy+n*dx];
        const coords=([x,y])=>[(x-a[0])*dx+(y-a[1])*dy,(y-a[1])*dx-(x-a[0])*dy];
        edges.push({roomId,edge,len,angle:Math.atan2(dy,dx),thick:roomId ? .1 : .2,at,coords});
      });
    }
    const host=o=>edges.find(e=>e.roomId===o.roomId&&e.edge===o.edge);
    function path(points,closed=true){
      ctx.beginPath();ctx.moveTo(...points[0]);for(const q of points.slice(1))ctx.lineTo(...q);
      if(closed)ctx.closePath();
    }
    function paint(fill,stroke,width=1){
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    function poly(points,fill,stroke,width){
      path(points.map(pixel));paint(fill,stroke,width);
    }
    function line(a,z,color,width=1){
      path([a,z],false);paint(null,color,width);
    }
    function dot(p,r,fill,stroke){
      ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);paint(fill,stroke,1.5);
    }
    function label(p,text,color,size,back,angle=0,max=Infinity){
      if(max<10)return;
      ctx.save();ctx.translate(...p);ctx.rotate(angle);
      ctx.font='600 '+size+'px "Segoe UI", sans-serif';
      ctx.textAlign='center';ctx.textBaseline='middle';
      if(ctx.measureText(text).width>max){
        while(text.length&&ctx.measureText(text+'…').width>max)text=text.slice(0,-1);
        text+='…';
      }
      if(back){
        const sw=ctx.measureText(text).width+9;
        ctx.beginPath();ctx.roundRect(-sw/2,-size/2-3,sw,size+6,4);
        paint(back);
      }
      ctx.fillStyle=color;ctx.fillText(text,0,0);ctx.restore();
    }
    function arrow([x,y],[u,v],color){
      const a=Math.atan2(v-y,u-x),r=Math.min(8,length([x,y],[u,v])*.25);
      line([x,y],[u,v],color,1.6);
      for(const t of [a+.52,a-.52])line([u,v],[u-r*Math.cos(t),v-r*Math.sin(t)],color,1.6);
    }
    ctx.setTransform(dpi,0,0,dpi,0,0);ctx.save();
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    ctx.lineJoin='round';ctx.lineCap='round';
    const step=10**Math.floor(Math.log10(75/scale));
    const gridUnit=[1,2,5,10].map(v=>v*step).find(s=>s*scale>=48)||step*10;
    const minor=scale*gridUnit/5;
    for(const [origin,end,vertical] of [[ox,w,true],[oy,h,false]]){
      for(let n=Math.ceil(-origin/minor);n<=(end-origin)/minor;n++){
        const k=n*minor+origin;
        line(vertical?[k,0]:[0,k],vertical?[k,h]:[w,k],muted+(n%5?'11':'28'),.85);
      }
    }
    function dimensions(){
      const pad=compact?27:43,end=pixel([b.width,b.depth]),size=compact?10:12;
      const x=ox-pad,y=oy-pad;
      for(const u of [ox,end[0]]){
        line([u,oy-5],[u,y-6],muted,.7);line([u-3,y+3],[u+3,y-3],muted,1.5);
      }
      for(const v of [oy,end[1]]){
        line([ox-5,v],[x-6,v],muted,.7);line([x-3,v+3],[x+3,v-3],muted,1.5);
      }
      line([ox-5,y],[end[0]+5,y],muted,.9);line([x,oy-5],[x,end[1]+5],muted,.9);
      label([(ox+end[0])/2,y],fmt(b.width,3)+' m',muted,size,paper);
      label([x,(oy+end[1])/2],fmt(b.depth,3)+' m',muted,size,paper,-Math.PI/2);
    }
    function room(r,i,preview=false){
      const active=preview||r.id===selected;
      const ring=box(r);
      poly(ring,active?accent+'39':partition,active?accent:paper,active?1.8:.8);
      if(r.width>.2&&r.depth>.2){
        const inner=JeyaArch.rectangle(r.x+.1,r.y+.1,r.width-.2,r.depth-.2);
        poly(inner,active?(light?'#e6f5d6':'#324b37'):palette[i%palette.length],active?accent:partition,.9);
      }
    }
    function roomText(r){
      const {x,y,width:rw,depth:rh}=r;
      const width=(rw-.2)*scale,height=(rh-.2)*scale;
      if(width<35||height<22)return;
      const inRoom=o=>contains(r,[o.x+o.width/2,o.y+o.depth/2]);
      const hole=incoming.find(inRoom);
      const area=JeyaEngine.roomArea(b,floor,r);
      const obstacle=hole||stairs.find(inRoom);
      const [a,z]=pixel([x+rw/2,y+rh/2]);
      const size=clamp(Math.min(width/9,height/6),10,15);
      const active=r.id===selected;
      const py=obstacle?z+((obstacle.y+obstacle.depth/2)<y+rh/2?1:-1)*height*.26:z;
      const max=width-10;
      label([a,py-(height>=42?size*.72:0)],r.name,active?accent:ink,size,null,0,max);
      if(height>=42)label([a,py+size*.75],fmt(area)+' m²'+(width>142?' sof':''),muted,size-1,null,0,max);
    }
    function stair(s,lower=false,preview=false){
      const color=preview||(!lower&&selected===s.id)?accent:lower?muted:warm;
      const {x,y,width:sw,depth:sd}=s;
      ctx.save();
      if(lower)ctx.setLineDash([4,3]);
      poly(box(s),paper,color,1.5);ctx.setLineDash([]);
      for(let i=1;i<s.steps;i++){
        const v=y+sd*i/s.steps;
        line(pixel([x,v]),pixel([x+sw,v]),color+(lower?'4a':'a0'),.95);
      }
      const start=pixel([x+sw/2,y+.91*sd]),top=pixel([x+sw/2,y+.09*sd]);
      if(lower)arrow(top,start,color);else arrow(start,top,color);
      dot(lower?top:start,2.8,paper,color);
      if(sw*scale>=34&&sd*scale>65)label(pixel([x+sw/2,y+sd/2]),lower?'↓':String(s.steps),color,11,paper);
      ctx.restore();
    }
    function opening(o,preview=false){
      const e=host(o);
      if(!e||!(o.width>0))return;
      const win=o.kind==='window',active=preview||selected===o.id;
      const color=active?accent:win?aqua:warm;
      const a=pixel(e.at(o.offset)),len=o.width*scale,t=e.thick*scale;
      ctx.save();ctx.translate(...a);ctx.rotate(e.angle);
      ctx.fillStyle=surface;ctx.fillRect(0,-.6,len,t+1.2);
      // A through-cut has jambs but shares its sash / swing and pick ID
      // with the main opening on the other face of the wall.
      if(!o.through&&win){
        ctx.fillStyle=color+'48';ctx.fillRect(0,0,len,t);
        for(const y of [0,t/2,t])line([0,y],[len,y],color,active?1.6:1);
        line([len/2,0],[len/2,t],color,1.5);
      }else if(!o.through){
        ctx.beginPath();ctx.moveTo(0,t);ctx.arc(0,t,len,0,Math.PI/2);ctx.closePath();
        paint(color+(active?'2b':'0e'));
        ctx.beginPath();ctx.arc(0,t,len,0,Math.PI/2);paint(null,color,active?1.7:1.1);
        line([0,t],[0,t+len],color,active?3:2.1);
        dot([0,t],2,color);
      }
      for(const x of [0,len])line([x,-1],[x,t+1],color,active?2.4:1.6);
      ctx.restore();
    }
    function shellView(){
      const roof=type==='roof',spec=roof?arch.roof:arch.foundation;
      const color=roof?aqua:warm,none=spec.type==='none',strip=spec.type==='strip';
      poly(shell,none?surface:color+'2b',none?muted:color,1.8);
      ctx.save();path(shell.map(pixel));ctx.clip();
      if(roof){
        const ridge=oy+b.depth*scale/2;
        if(spec.type==='gable'){
          ctx.fillStyle=color+'27';ctx.fillRect(0,0,w,ridge);
          line([0,ridge],[w,ridge],color,2);
        }
        for(let x=ox%15;x<w;x+=15)line([x,0],[x,h],color+'52',1);
        if(spec.type!=='flat'){
          for(const f of [.2,.5,.8]){
            for(const [start,finish] of (spec.type==='gable'?[[.39,.12],[.61,.88]]:[[.27,.73]])){
              const a=[f*b.width,start*b.depth],z=[f*b.width,finish*b.depth];
              if(JeyaArch.inside(a,shell)&&JeyaArch.inside(z,shell))arrow(pixel(a),pixel(z),color);
            }
          }
        }
      }else if(!none){
        for(let u=-h;u<w;u+=10)line([u,0],[u+h,h],color+'63',1);
        if(strip)poly(JeyaArch.inset(shell,spec.width),surface,color,1.4);
      }
      ctx.restore();
      const name={flat:'Yassi tom',gable:'Ikki nishabli tom',shed:'Bir nishabli tom',slab:'Plita',strip:'Lentasimon poydevor',none:'Poydevorsiz'}[spec.type];
      const size=none?'':' · '+fmt(roof?spec.rise:spec.depth,3)+' m';
      label(pixel(JeyaEngine.anchor(shell)),name+size,color,compact?11:13,paper,0,b.width*scale-8);
    }
    const envelope=type==='roof'||type==='foundation';
    if(sketch)ctx.globalAlpha=.28;
    if(envelope)shellView();
    else{
      poly(shell,wall,wall,1.1);
      poly(JeyaArch.inset(shell,.2),surface,wall,.8);
      rooms.forEach((r,i)=>room(r,i));
      rooms.forEach(roomText);
      incoming.forEach(s=>stair(s,true));stairs.forEach(s=>stair(s));
      openings.filter(o=>o.through).forEach(o=>opening(o));
      openings.filter(o=>!o.through).forEach(o=>opening(o));
      if(shape||cut){
        for(const e of edges){
          if(e.roomId&&(!cut||compact))continue;
          const width=e.len*scale;
          if(width<28)continue;
          const offset=e.roomId?e.thick*scale+12:compact?-11:-17;
          const text=(e.edge+1)+(shape&&width>97?'  ·  '+fmt(e.len)+' m':'');
          const tilt=e.angle+((e.angle>Math.PI/2||e.angle< -Math.PI/2)?Math.PI:0);
          label(pixel(e.at(e.len/2,offset/scale)),text,e.roomId?muted:aqua,compact?10:11,paper,tilt);
        }
      }
    }
    dimensions();
    ctx.globalAlpha=1;
    if(ghost?.type&&ghost.type!=='shape'){
      ctx.save();ctx.globalAlpha=.84;ctx.setLineDash([5,3]);
      if(ghost.type==='room')room(ghost.item,0,true);
      else if(ghost.type==='stair')stair(ghost.item,false,true);
      else opening(ghost.item,true);
      ctx.restore();
    }
    if(shape||sketch){
      const pts=sketch||(ghost?.type==='shape'?ghost.points:shell);
      if(pts.length>1){
        ctx.save();ctx.setLineDash([5,4]);path(pts.map(pixel));paint(sketch||ghost?accent+'1a':null,accent,1.3);
        ctx.restore();
      }
      pts.forEach((q,i)=>{
        const p=pixel(q),active=i===vertex;
        dot(p,active?7:5,active?accent:paper,accent);
        if(!compact||active||sketch)label([p[0]+12,p[1]+12],String(i+1),paper,10,accent);
      });
    }
    ctx.restore();
    function hit(p){
      const q=world(p),tol=(compact?11:8)/scale;
      if(shape){
        const nearest=shell.map((pt,index)=>({index,dist:length(q,pt)})).sort((a,b)=>a.dist-b.dist)[0];
        if(nearest.dist<=tol*1.35)return {type:'vertex',index:nearest.index};
      }
      if(envelope||sketch)return null;
      let pick=null,best=Infinity;
      if(!shape){
        for(const o of openings){
          const e=host(o),[x,y]=e.coords(q);
          const d=Math.hypot(x-clamp(x,o.offset,o.offset+o.width),y-clamp(y,0,e.thick));
          const leaf=!o.through&&o.kind==='door'&&y>=e.thick&&y<=e.thick+o.width&&Math.abs(x-o.offset)<tol*.65;
          if((d<=tol||leaf)&&d<best){best=d;pick={type:o.kind,id:o.id}}
        }
        if(pick)return pick;
        const s=stairs.find(v=>contains(v,q));
        if(s)return {type:'stair',id:s.id};
      }
      for(const e of edges){
        if(shape&&e.roomId)continue;
        const [x,y]=e.coords(q),offset=clamp(x,0,e.len);
        const d=Math.hypot(x-offset,y-e.thick/2);
        if(d<best&&d<=Math.max(tol,e.thick/2+.02)){
          best=d;pick={type:'edge',edge:e.edge,roomId:e.roomId,offset};
        }
      }
      if(shape||cut&&pick)return pick;
      const r=rooms.find(v=>contains(v,q));
      return r?{type:'room',id:r.id}:pick;
    }
    return {pixel,world,hit,scale,base,gridUnit};
  }
  globalThis.JeyaFloorplan=Object.freeze({draw});
})();
