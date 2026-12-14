/* Engineering view in building-local metres. The frame and routing preview,
   the geometry used for picking and the exported PNG all share this camera. */
(()=>{
  'use strict';
  const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const fmt=v=>String(+v.toFixed(3)).replace('.',',');
  const box=r=>JeyaArch.rectangle(r.x,r.y,r.width,r.depth);
  const dist=([x,y],[u,v])=>Math.hypot(u-x,v-y);
  function lineDist([x,y],[a,b],[c,d]){
    const dx=c-a,dy=d-b;
    const t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(x-a-dx*t,y-b-dy*t);
  }
  function draw(canvas,b,data,opts={}){
    const w=canvas.clientWidth??canvas.width,h=canvas.clientHeight??canvas.height;
    if(!w||!h)return;
    const {floor=1,mode='plan',yaw=.58,pitch=.66,zoom=1,offset=[0,0],selected,
      frame=true,services=true,arch=true,bars=false,sketch=[],light=false,moving=false}=opts;
    const dpi=clamp(globalThis.devicePixelRatio||1,1,2);
    if(canvas.width!==Math.round(w*dpi))canvas.width=Math.round(w*dpi);
    if(canvas.height!==Math.round(h*dpi))canvas.height=Math.round(h*dpi);
    const ctx=canvas.getContext('2d'),plan=mode==='plan',all=mode==='all';
    const compact=w<550||h<430,level=b.levelHeight,z0=(floor-1)*level;
    const bottom=all?0:z0,top=all?b.floors*level:z0+level;
    const shell=JeyaArch.outline(b),spec=b.arch?.engineering?.frame;
    const u=plan?1:Math.cos(yaw),v=plan?0:Math.sin(yaw);
    const tilt=clamp(pitch,.08,Math.PI/2);
    const k=plan?1:Math.sin(tilt),q=plan?0:Math.cos(tilt);
    const raw=([x,y,z=z0])=>[x*u-y*v,(x*v+y*u)*k-z*q];
    const bounds=shell.flatMap(([x,y])=>[raw([x,y,bottom]),raw([x,y,top])]);
    const xs=bounds.map(p=>p[0]),ys=bounds.map(p=>p[1]);
    const xmin=Math.min(...xs),ymin=Math.min(...ys),xmax=Math.max(...xs),ymax=Math.max(...ys);
    const pad=compact?42:74;
    const base=Math.min(Math.max(w-2*pad,w*.66)/(xmax-xmin),Math.max(h-2*pad,h*.62)/(ymax-ymin));
    const scale=base*(Number.isFinite(zoom)&&zoom>0?zoom:1);
    const ox=w/2+offset[0]-(xmax+xmin)*scale/2,oy=h/2+offset[1]-(ymax+ymin)*scale/2;
    function pixel(p){
      const [x,y]=raw(p);
      return [ox+x*scale,oy+y*scale];
    }
    function unproject([px,py],z){
      const a=(px-ox)/scale,b=((py-oy)/scale+z*q)/k;
      return [u*a+v*b,u*b-v*a];
    }
    const world=p=>unproject(p,z0);
    const at=z=>([x,y])=>pixel([x,y,z]);
    const paper=light?'#edf2f3':'#141d24',deck=light?'#f9fbfc':'#1d2b35';
    const ink=light?'#24394a':'#e4f0f6',muted=light?'#4f6679':'#9ebacf';
    const accent=light?'#476d16':'#c7f485',edge=light?'#344b59':'#111d26';
    const steel=light?'#a94c1d':'#ffad61',hoop=light?'#415990':'#85c8e9';
    const sand=light?'#b27131':'#f3bf79',blue=light?'#597e9d':'#9dbcd4';
    const picks=[];
    function stroke(points,color,width=1,fill=null,closed=false){
      ctx.beginPath();ctx.moveTo(...points[0]);
      for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
      if(closed)ctx.closePath();
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(color&&width){ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke()}
    }
    const poly=(p,fill,color,width)=>stroke(p,color,width,fill,true);
    function dot([x,y],r,color,fill,width=1){
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      ctx.fillStyle=fill;ctx.fill();ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
    }
    function label([x,y],s,color,size=11,back=null,angle=0,max=Infinity){
      ctx.font='600 '+size+'px "Segoe UI",sans-serif';
      const width=ctx.measureText(s).width;
      if(width>max)return;
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);
      if(back){
        ctx.beginPath();ctx.roundRect(-width/2-4,-size/2-3,width+8,size+6,4);
        ctx.fillStyle=back;ctx.fill();
      }
      ctx.fillStyle=color;ctx.fillText(s,0,0);ctx.restore();
    }
    function grid(){
      // Compute only the visible range, even when zoomed far from the origin.
      const corners=[[0,0],[0,h],[w,0],[w,h]].map(p=>unproject(p,bottom));
      const base=10**Math.floor(Math.log10(65/scale));
      const step=([1,2,5,10].find(n=>n*base*scale>=52)||10)*base/5;
      const plane=at(bottom);
      const ranges=[0,1].map(axis=>corners.map(p=>p[axis]));
      for(let i=0;i<2;i++){
        const start=Math.ceil(Math.min(...ranges[i])/step),end=Math.floor(Math.max(...ranges[i])/step);
        const lo=Math.min(...ranges[1-i]),hi=Math.max(...ranges[1-i]);
        for(let iLine=0;iLine<=end-start;iLine++){
          const n=start+iLine;
          const line=[lo,hi].map(t=>plane(i?[t,n*step]:[n*step,t]));
          stroke(line,muted+(n%5?'11':'25'),.8);
        }
      }
    }
    function axes(){
      if(!plan||!frame||!spec)return;
      const r=compact?9:12,margin=compact?20:35,sz=compact?10:12;
      for(const [vertical,values] of [[true,spec.xs],[false,spec.ys]]){
        const start=vertical?oy:ox,end=start+scale*(vertical?b.depth:b.width);
        let last=-Infinity;
        values.forEach((value,i)=>{
          const t=(vertical?ox:oy)+value*scale;
          const point=(s,c=t)=>vertical?[c,s]:[s,c];
          ctx.setLineDash([10,4,2,4]);
          stroke([point(start-margin),point(end+margin)],muted+'83',.9);
          ctx.setLineDash([]);
          if(t-last>r*2+3){
            const anchor=point(start-margin);
            dot(anchor,r,muted,paper);
            label(anchor,vertical?String(i+1):String.fromCharCode(65+i),ink,sz);
            last=t;
          }
          const y=end+margin;
          stroke([point(y),point(y-8)],muted,.7);
          stroke([point(y+3,t-3),point(y-3,t+3)],muted,1.4);
          if(!i)return;
          const gap=value-values[i-1],prev=t-gap*scale;
          stroke([point(y,prev),point(y)],muted,.9);
          label(point(y,(prev+t)/2),fmt(gap)+' m',muted,sz,paper,vertical?0:-Math.PI/2,gap*scale-14);
        });
      }
    }
    function underlay(f){
      const z=(f-1)*level,plane=at(z),levelData=b.arch?.levels?.[f];
      const base=shell.map(plane);
      if(!plan&&arch&&f>1)base.forEach((p,i)=>stroke([p,at(z-level)(shell[i])],muted+'40',.9));
      poly(base,arch?deck+(plan?'dc':f===1?'92':'34'):null,muted+(arch?'ac':'50'),1.1);
      if(!arch)return;
      const rooms=levelData?.rooms||[];
      const shade=muted+(plan?'86':'4d');
      const outline=new Map([['',shell],...rooms.map(o=>[o.id,box(o)])]);
      for(const [id,points] of outline){
        const line=points.map(plane);
        poly(line,null,shade,.9);
        if(plan){
          const inner=JeyaArch.inset(points,id ? .1 : .2);
          poly(inner.map(plane),null,shade,.8);
        }
      }
      if(plan)for(const o of levelData?.openings||[]){
        const points=outline.get(o.roomId),wall=o.roomId ? .1 : .2;
        const edge=JeyaArch.edge(points,o.edge,wall);
        const [a,c]=[o.offset,o.offset+o.width].map(n=>plane(edge.at(n,wall/2)));
        stroke([a,c],deck,wall*scale+1.5);
        if(o.kind==='window')stroke([a,c],muted+'bf',1.6);
        else{
          const angle=Math.atan2(c[1]-a[1],c[0]-a[0]);
          ctx.beginPath();ctx.moveTo(...a);ctx.arc(...a,o.width*scale,angle+Math.PI/2,angle,true);
          ctx.lineWidth=1;ctx.strokeStyle=shade;ctx.stroke();
        }
      }
      for(const s of levelData?.stairs||[]){
        poly(box(s).map(plane),null,shade,.8);
        for(let i=0;i<=s.steps;i++){
          const y=s.y+s.depth*i/s.steps,zz=plan?z:z+.18+level*(1-i/s.steps);
          stroke([pixel([s.x,y,zz]),pixel([s.x+s.width,y,zz])],shade,.85);
        }
      }
      for(const s of b.arch?.levels?.[f-1]?.stairs||[]){
        ctx.setLineDash([5,4]);poly(box(s).map(plane),paper+'a8',shade,.9);ctx.setLineDash([]);
      }
    }

    const cages=new Map();
    if(bars)for(const group of data.bars){
      if(!cages.has(group.memberId))cages.set(group.memberId,[]);
      cages.get(group.memberId).push(group);
    }
    function cage(m,focus){
      for(const group of cages.get(m.id)||[]){
        const main=group.role==='main',column=m.kind==='column';
        const color=focus&&main?accent:main?steel:hoop;
        const size=clamp(scale*group.dia/1000,main ? 1.2 : .7,8);
        if(moving&&!main)continue;
        ctx.beginPath();
        // In plan the tie loops of a column coincide exactly. Project one.
        const n=plan&&column&&!main?Math.min(1,group.paths.length):group.paths.length;
        for(let i=0;i<n;i++){
          const path=group.paths[i];
          const a=pixel(path[0]);
          ctx.moveTo(...a);
          if(plan&&column&&main)ctx.arc(...a,Math.max(1.2,size*.55),0,2*Math.PI);
          else for(let j=1;j<path.length;j++)ctx.lineTo(...pixel(path[j]));
        }
        if(plan&&column&&main){ctx.fillStyle=color;ctx.fill()}
        else {ctx.lineWidth=size;ctx.strokeStyle=color+(main?'fa':'bb');ctx.stroke()}
      }
    }
    // Leave clearance around service crossings when labelling the frame.
    const crossings=plan&&services?data.segments.filter(s=>s.floor===floor).map(s=>({
      a:pixel(s.start),b:pixel(s.end),radius:Math.max(5,s.size*scale/2000+2)
    })):[];
    function beamTag(m,a,c,focus){
      const span=dist(a,c);
      if(span<70)return;
      const tag=focus?m.label+' · '+fmt(m.length)+' m':m.label;
      ctx.font='600 10px "Segoe UI",sans-serif';
      const halfWidth=ctx.measureText(tag).width/2+7;
      for(const t of [.5,.3,.7,.18,.82]){
        if(Math.min(t,1-t)*span<halfWidth+3)continue;
        const p=[a[0]+(c[0]-a[0])*t,a[1]+(c[1]-a[1])*t];
        if(crossings.some(s=>lineDist(p,s.a,s.b)<halfWidth+s.radius))continue;
        label(p,tag,focus?accent:ink,10,paper+'ef',m.axis==='X'?0:-Math.PI/2);
        break;
      }
    }
    function member(m){
      const column=m.kind==='column',focus=m.id===selected;
      const color=focus?accent:column?sand:blue;
      const high=m.points.map(at(m.z+m.height)),low=m.points.map(at(m.z));
      const sides=[];
      const edgeColor=focus?accent:bars?color+'88':edge;
      if(!plan)for(let i=0;i<low.length;i++){
        const j=(i+1)%low.length;
        const dx=m.points[j][0]-m.points[i][0],dy=m.points[j][1]-m.points[i][1];
        if(dy*v-dx*u<=1e-10)continue;
        const face=[low[i],low[j],high[j],high[i]];
        sides.push(face);
        poly(face,bars?color+'14':color,edgeColor,focus?1.5:.85);
        if(!bars)poly(face,dx ? '#12203042':'#12203076',null);
      }
      poly(high,color+(bars?'1f':plan&&!column&&!focus?'aa':'ff'),edgeColor,focus?1.6:1);
      const a=pixel(m.start),c=pixel(m.end);
      picks.push({id:m.id,a,c,faces:[high,...sides]});
      if(bars)cage(m,focus);
      else if(plan&&column&&scale*m.width>9){
        // Cross marks are picked as their parent column, not a separate bar.
        for(let i=0;i<2;i++)stroke([high[i],high[i+2]],edge+'8c',.85);
      }
      if(plan&&!compact&&!column&&!moving&&(!bars||focus))beamTag(m,a,c,focus);
    }
    function service(s){
      const a=pixel(s.start),c=pixel(s.end);
      const color=JeyaMEP.systems[s.system].color;
      const focus=selected===s.routeId||selected===s.id;
      const size=Math.max(compact?3:4,s.size/1000*scale),r=Math.max(3,size/2+.75);
      const vertical=plan&&s.axis==='Z';
      stroke([a,c],focus?accent:paper,size+(focus?5:2.5));
      stroke([a,c],color,size);
      stroke([a,c],'#ffffff52',Math.max(.7,size*.25));
      for(const p of [a,c]){
        dot(p,r+1,paper,color,.9);
        dot(p,r*.51,color,paper,.75);
      }
      if(vertical){
        dot(a,r+2,color,paper,1.5);
        const length=r*.77;
        for(const sign of [1,-1])stroke([[a[0]-length,a[1]-sign*length],[a[0]+length,a[1]+sign*length]],color,1.3);
      }
      picks.push({id:s.routeId,a,c,r});
    }
    function elevations(){
      if(plan||compact||moving)return;
      const right=shell.reduce((r,p)=>raw(p)[0]>raw(r)[0]?p:r);
      let previous=Infinity;
      for(let f=all?0:floor-1;f<=(all?b.floors:floor);f++){
        const [x,y]=pixel([...right,f*level]);
        if(previous-y<21||y<10||y>h-10)continue;
        const name='+'+fmt(f*level)+' m';
        const width=ctx.measureText(name).width;
        if(x+width+28>w)continue;
        stroke([[x+5,y],[x+17,y]],muted,1);
        label([x+25+width/2,y],name,muted,11,paper);
        previous=y;
      }
    }
    function preview(){
      if(!sketch?.length)return;
      const pts=sketch.map(([x,y,z=0])=>pixel([x,y,z0+z]));
      ctx.setLineDash([6,4]);stroke(pts,accent,2.4);ctx.setLineDash([]);
      pts.forEach((p,i)=>dot(p,i===pts.length-1?5:3.5,accent,paper,1.7));
    }
    function depth(p){return p[0]*v+p[1]*u}
    ctx.save();
    ctx.setTransform(dpi,0,0,dpi,0,0);
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=paper;ctx.fillRect(0,0,w,h);
    grid();
    for(let f=all?1:floor;f<=(all?b.floors:floor);f++){
      underlay(f);axes();
      const members=data.members.filter(o=>o.floor===f);
      if(!plan&&frame&&!moving){
        const ground=at((f-1)*level);
        for(const m of members)poly(m.points.map(ground),'#04142136',null);
      }
      // Members are disjoint prisms between neighbouring axes. Draw each
      // storey from the far side toward the eye, including the end faces.
      if(frame||bars){
        members.sort(plan?(a,b)=>Number(b.kind==='beam')-Number(a.kind==='beam'):
          (a,b)=>depth(a.start)+depth(a.end)-depth(b.start)-depth(b.end));
        members.forEach(member);
      }
      // Services form a visible coordination overlay, even behind beams.
      if(services)data.segments.filter(s=>s.floor===f)
        .sort((a,b)=>Number(a.routeId===selected)-Number(b.routeId===selected)||a.z-b.z).forEach(service);
    }
    elevations();preview();
    ctx.restore();
    function hit(p){
      let best=compact?10:6,id=null;
      for(let i=picks.length-1;i>=0;i--){
        const o=picks[i];
        if(o.faces?.some(face=>JeyaArch.inside(p,face)))return o.id;
        const distance=lineDist(p,o.a,o.c);
        if(distance<=(o.r||.5))return o.id;
        if(distance<best){best=distance;id=o.id}
      }
      return id;
    }
    return {pixel,world,hit,scale,base};
  }
  globalThis.JeyaEngView=Object.freeze({draw});
})();
