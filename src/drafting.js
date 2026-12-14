/* Screen-space annotation over a true-scale metric plan. Drawing and picking
   share a transform. The preview does not round the coordinates it displays. */
(() => {
  'use strict';
  const rad=Math.PI/180;
  const nice=n=>Number(n.toFixed(3)).toString().replace('.',',');
  function corners(b){
    const c=Math.cos(rad*b.angle),s=Math.sin(rad*b.angle);
    const a=b.width/2,d=b.depth/2;
    return [[-a,-d],[a,-d],[a,d],[-a,d]].map(([u,v])=>[b.x+u*c-v*s,b.y+u*s+v*c]);
  }
  // The four resize handles belong to the oriented bounding box. The
  // selectable silhouette, including a drag preview, is the actual footprint.
  function outline(b){
    return b.arch?JeyaArch.outline(b).map(q=>JeyaArch.world(b,q)):corners(b);
  }
  const quantize=(n,step)=>step?Number((Math.round(n/step)*step).toFixed(6)):Number(n.toFixed(5));
  // Dragging a corner holds the diagonally opposite corner fixed in world space.
  function resize(b,corner,[x,y],snap){
    const other=corners(b)[(corner+2)%4];
    const c=Math.cos(rad*b.angle),s=Math.sin(rad*b.angle);
    const dx=x-other[0],dy=y-other[1],sx=[-1,1,1,-1][corner],sy=[-1,-1,1,1][corner];
    const width=Math.max(.1,quantize((dx*c+dy*s)*sx,snap));
    const depth=Math.max(.1,quantize((dy*c-dx*s)*sy,snap));
    return {...b,width,depth,x:other[0]+(width*sx*c-depth*sy*s)/2,y:other[1]+(width*sx*s+depth*sy*c)/2};
  }
  function frame(w,h,p,cam){
    const base=Math.min(Math.max(w-106,w*.76)/p.width,Math.max(h-110,h*.68)/p.depth);
    const scale=base*cam.zoom,origin=[w/2-cam.x*scale,h/2-cam.y*scale];
    const pixel=([x,y])=>[origin[0]+x*scale,origin[1]+y*scale];
    const world=([x,y])=>[(x-origin[0])/scale,(y-origin[1])/scale];
    return {pixel,world,scale,base};
  }
  function draw(canvas,project,plan,cam,options){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpi=Math.min(devicePixelRatio||1,2);
    if(canvas.width!==Math.round(w*dpi)||canvas.height!==Math.round(h*dpi)){
      canvas.width=Math.round(w*dpi);canvas.height=Math.round(h*dpi);
    }
    const ctx=canvas.getContext('2d');
    ctx.setTransform(dpi,0,0,dpi,0,0);
    ctx.clearRect(0,0,w,h);
    const {pixel,world,scale,base}=frame(w,h,project,cam);
    const {active,ghost,dimensions,light,plotting}=options;
    const accent=light?'#316619':'#ccf48a',wall=light?'#254559':'#e1eaf0',
      border=light?'#1a706e':'#67d8c5',faint=light?'#4a666f':'#9ab1bb',
      bg=light?'#fafcf9':'#162027',grid=light?'#26496016':'#83a5b21d';
    const circle=(q,r,fill,stroke,width=1)=>{
      ctx.beginPath();ctx.arc(...q,r,0,Math.PI*2);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    };
    function path(points,stroke,width=1,fill='',closed=true){
      ctx.beginPath();ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
      if(closed)ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}
    }
    const line=(a,b,color,thick=1)=>path([a,b],color,thick,'',false);
    function label([x,y],text,color,back,size=11){
      ctx.textAlign='center';ctx.textBaseline='middle';
      ctx.font='600 '+size+'px "Segoe UI", system-ui, sans-serif';
      const width=ctx.measureText(text).width;
      if(back){
        ctx.fillStyle=back;ctx.beginPath();ctx.roundRect(x-width/2-5,y-size/2-4,width+10,size+8,4);ctx.fill();
      }
      ctx.fillStyle=color;ctx.fillText(text,x,y);
    }
    function dimension(a,b,metres,offset,color){
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(len<.1)return;
      const dx=(b[0]-a[0])/len,dy=(b[1]-a[1])/len;
      const rel=(q,t,z)=>[q[0]+dx*t+dy*z,q[1]+dy*t-dx*z];
      for(const q of [a,b]){
        line(rel(q,0,4),rel(q,0,offset+5),color,.7);
        line(rel(q,-3,offset-3),rel(q,3,offset+3),color,1.5);
      }
      line(rel(a,-5,offset),rel(b,5,offset),color,.8);
      const mid=rel(a,len/2,offset+(len<60?11:0));
      ctx.save();ctx.translate(...mid);let angle=Math.atan2(dy,dx);
      if(angle>Math.PI/2 || angle< -Math.PI/2)angle+=Math.PI;
      ctx.rotate(angle);label([0,0],nice(metres)+' m',color,bg,11);ctx.restore();
    }
    const extent=world([0,0]),end=world([w,h]);
    const power=10**Math.floor(Math.log10(72/scale));
    const gridUnit=[1,2,5,10].map(n=>power*n).find(n=>n*scale>=55)||power*10;
    const micro=gridUnit/5;
    for(let j=0;j<2;j++){
      for(let n=Math.floor(extent[j]/micro);n<=Math.ceil(end[j]/micro);n++){
        const k=pixel([n*micro,n*micro])[j];
        line(j?[0,k]:[k,0],j?[w,k]:[k,h],n%5===0?grid:faint+'10',1);
      }
    }
    const boundary=plan.boundary.map(pixel);
    path(boundary,border,1.3,border+'07');
    const layers={water:['#36a8c6','#43c0da25'],path:[faint+'82',faint+'1b'],plaza:['#c0a477b0','#cda85e19'],
      sport:['#c2916d','#c891531f'],bed:['#6a965eaa','#71965824'],road:[faint+'bb',faint+'32']};
    for(const item of plan.items){
      if(item.kind==='tree'){
        const q=pixel(item.points[0]),r=item.radius*scale;
        if(q[0]<-r||q[1]<-r||q[0]>w+r||q[1]>h+r)continue;
        const ink=light?'#4c82477d':'#8aba767d';
        circle(q,r,ink.slice(0,7)+'14',ink,.7);
        if(r>4){circle(q,1,ink);if(r>12)circle(q,r*.77,null,ink,.4)}
      }else if(layers[item.kind]){
        const [ink,fill]=layers[item.kind];path(item.points.map(pixel),ink,.8,fill);
      }
    }
    const buildings=plan.items.filter(o=>o.kind==='building');
    const handles=[];
    function footprint(item,selected,num,preview=false){
      const desc=item;
      const cornersPx=corners(desc).map(pixel);
      const ring=preview?outline(desc):item.points;
      const centre=pixel(desc.arch?JeyaArch.world(desc,JeyaEngine.anchor(JeyaArch.outline(desc))):[desc.x,desc.y]);
      const color=preview?(options.invalid?'#f4987e':accent):selected?accent:wall;
      const m=Math.min(desc.width,desc.depth)*scale;
      ctx.save();
      if(preview)ctx.setLineDash([5,3]);
      path(ring.map(pixel),color,selected?2:1.4,selected?accent+'36':light?'#e5eef2':'#354953');
      ctx.restore();
      if(desc.arch){
        if(selected&&!plotting){
          ctx.save();ctx.setLineDash([4,5]);path(cornersPx,color+'8a',.8);ctx.restore();
        }
        if(m>=45&&!preview){
          const planPoint=q=>pixel(JeyaArch.world(desc,q));
          for(const room of desc.arch.levels[1]?.rooms||[]){
            const {x,y,width:w,depth:d}=room;
            path([[x,y],[x+w,y],[x+w,y+d],[x,y+d]].map(planPoint),color+'ad',.7);
          }
        }
      }else if(m>8&&Math.min(desc.width,desc.depth)>.4){
        path(corners({...desc,width:desc.width-.4,depth:desc.depth-.4}).map(pixel),color,.7);
      }
      const mark='B'+String(num).padStart(2,'0');
      if(m>=20||selected)label(centre,mark,selected?bg:wall,selected?accent:bg,10);
      else circle(centre,2,color);
      if(selected&&!plotting){
        const [a,b,c,d]=cornersPx;
        const top=[(a[0]+b[0])/2,(a[1]+b[1])/2];
        const angle=rad*desc.angle,rotate=[top[0]+Math.sin(angle)*42,top[1]-Math.cos(angle)*42];
        if(dimensions){dimension(c,d,desc.width,22,color);dimension(b,c,desc.depth,22,color)}
        line(top,rotate,color);
        if(!preview){
          for(let i=0;i<4;i++){
            const q=cornersPx[i];ctx.fillStyle=bg;ctx.fillRect(q[0]-4,q[1]-4,8,8);
            ctx.strokeStyle=color;ctx.lineWidth=1.7;ctx.strokeRect(q[0]-4,q[1]-4,8,8);
            handles.push({type:'resize',corner:i,q});
          }
          handles.push({type:'rotate',q:rotate});circle(rotate,5,bg,color,2);circle(rotate,1.5,color);
        }
      }
    }
    buildings.forEach((b,i)=>{if(b.id!==active||ghost)footprint(b,false,i+1)});
    const current=buildings.findIndex(b=>b.id===active);
    if(current>=0&&!ghost)footprint(buildings[current],true,current+1);
    if(ghost)footprint(ghost,true,plotting?buildings.length+1:current+1,true);
    if(dimensions&&!project.boundary){
      const a=pixel([0,0]),b=pixel([project.width,0]),d=pixel([0,project.depth]);
      dimension(a,b,project.width,24,faint);dimension(d,a,project.depth,24,faint);
    }
    const pick=(q,tolerance=9)=>{
      for(const handle of handles)if(Math.hypot(q[0]-handle.q[0],q[1]-handle.q[1])<=tolerance)return handle;
      const hit=buildings.find(item=>JeyaEngine.inside(world(q),item.points));
      return hit?{type:'move',id:hit.id}:null;
    };
    return {pixel,world,scale,base,pick,gridUnit};
  }
  globalThis.JeyaDraft={corners,outline,quantize,resize,frame,draw};
})();
