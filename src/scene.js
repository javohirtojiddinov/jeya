/* Orthographic scene. All transforms and hit testing use the same metre space. */
(() => {
  'use strict';
  const TAU=2*Math.PI, sin=Math.sin, cos=Math.cos;
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const random=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const circle=(c,x,y,r)=>{c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
  const path=(c,pts,closed=true)=>{
    c.beginPath();c.moveTo(...pts[0]);for(let i=1;i<pts.length;i++)c.lineTo(...pts[i]);if(closed)c.closePath();
  };
  const sprites=new Map();
  // A cached canopy with sunlit leaf clusters and a dark, irregular understorey.
  function canopy(seed){
    if(sprites.has(seed))return sprites.get(seed);
    const el=document.createElement('canvas');el.width=el.height=160;
    const c=el.getContext('2d'), rng=random(850+seed*100);
    const hue=[88,102,116,80,139,97,106,75,125,89,95,66,92,101,80,144,91,87,69,38][seed];
    const tone=(l)=>'hsl('+hue+' '+(28+seed%7*2)+'% '+clamp(l,12,78)+'%)';
    c.fillStyle=tone(19);circle(c,80,83,52);
    const blobs=[];
    for(let i=0;i<72;i++){
      const a=rng()*TAU,r=54*Math.sqrt(rng()),x=80+cos(a)*r,y=80+sin(a)*r;
      const s=10+10*rng(), light=52-(x+y-122)*.17-r*.17+seed%4*4+rng()*12;
      blobs.push({x,y,s,light,r});
    }
    blobs.sort((a,b)=>b.r-a.r);
    for(const {x,y,s,light} of blobs){
      const g=c.createRadialGradient(x-s*.45,y-s*.5,0,x,y,s);
      g.addColorStop(0,tone(light+5));g.addColorStop(1,tone(light-18));c.fillStyle=g;circle(c,x,y,s);
      for(let k=0;k<23;k++){
        const t=rng()*TAU,m=rng()*s,dx=cos(t)*m,dy=sin(t)*m;
        c.fillStyle=tone(light+rng()*18-11-(dx+dy)*.5);circle(c,x+dx,y+dy,1+rng()*2.8);
      }
    }
    sprites.set(seed,el);return el;
  }
  let grass;
  function grain(c){
    if(!grass){
      grass=document.createElement('canvas');grass.width=grass.height=256;
      const a=grass.getContext('2d'),rng=random(129);
      for(let i=0;i<21000;i++){
        a.fillStyle=rng()>.48?'rgba(31,56,27,.085)':'rgba(255,255,205,.14)';
        a.fillRect(rng()*256,rng()*256,.7+rng(),.7+rng());
      }
    }
    return c.createPattern(grass,'repeat');
  }
  const colors={road:'#7b817c',plaza:'#e0c7a1',path:'#f4e5c9',water:'#4faea9',building:'#fff3dc',bed:'#749655',sport:'#c08661'};
  function draw(canvas,p,plan,opts={}){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!(w&&h))return;
    const dpr=Math.min(2,window.devicePixelRatio||1)*(opts.quality||1);
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    }
    const c=canvas.getContext('2d'),{mini=false,flat=false,zoom=1,yaw=.52,pitch=.81,offset=[0,0],hidden=[],selected,measure=[],light=false}=opts;
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
    const a=flat?0:yaw, b=flat?Math.PI/2:pitch, u=cos(a),v=sin(a),k=sin(b),z=cos(b);
    const W=p.width,D=p.depth;
    const items=plan.items.filter(item=>!hidden.includes(item.kind));
    const project=([x,y],height=0)=>[u*x-v*y,(v*x+u*y)*k-height*z];
    const bounds=plan.boundary.map(q=>project(q));
    for(let item of plan.items)if(item.height&&!flat)for(let q of item.points)bounds.push(project(q,item.height));
    const xs=bounds.map(o=>o[0]),ys=bounds.map(o=>o[1]);
    const l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),bt=Math.max(...ys);
    const marginX=w<560?86:Math.min(166,w*.20);
    const marginY=h<550?110:h<710?154:186;
    const fit=mini?Math.min(w/(r-l),h/(bt-t))*.92:
      Math.min(Math.max(100,w-marginX)/(r-l),Math.max(90,h-marginY)/(bt-t));
    const center=mini?[w/2,h/2]:[w/2+(w<560?20:9),h/2-(w<560?15:12)];
    const s=fit*zoom,ox=center[0]+offset[0]-(l+r)*s/2,oy=center[1]+offset[1]-(t+bt)*s/2;
    const screen=(q,height=0)=>{const [x,y]=project(q,height);return [ox+x*s,oy+y*s]};
    const inverse=([px,py])=>{const x=(px-ox)/s,y=(py-oy)/(s*k);return [x*u+y*v,-x*v+y*u]};
    const at=(pts,h=0)=>pts.map(q=>screen(q,h));
    const polygon=(pts,fill,border,width=1)=>{path(c,pts);if(fill){c.fillStyle=fill;c.fill()}if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}};
    const line=(a,b,color,w=1)=>{path(c,[a,b],false);c.strokeStyle=color;c.lineWidth=w;c.stroke()};
    const gradient=(top,bot,left=0,yp=0,right=w,down=h)=>{const g=c.createLinearGradient(left,yp,right,down);g.addColorStop(0,top);g.addColorStop(1,bot);return g};
    const unit=10**Math.floor(Math.log10(65/s));
    const step=[1,2,5,10].map(i=>i*unit).find(x=>x*s>=38)||unit*10;
    if(!mini&&opts.grid!==false){
      const corners=[[0,0],[0,h],[w,h],[w,0]].map(inverse);
      for(let i=0;i<2;i++){
        const values=corners.map(q=>q[i]);
        const max=2*(w+h)/s/k+Math.max(D,W)+Math.hypot(...offset)/s/k;
        for(let n=Math.floor(Math.min(...values)/step);n<=Math.ceil(Math.max(...values)/step);n++){
          const x=n*step;
          line(screen(i?[-max,x]:[x,-max]),screen(i?[max,x]:[x,max]),light?'#52655e22':'#becbd320',n%5?.55:.95);
        }
      }
    }
    const ground=at(plan.boundary);
    const thick=flat?0:Math.min(16,s*Math.min(W,D)*.028)*z*1.25;
    const underside=ground.map(([x,y])=>[x,y+thick]);
    if(!mini){
      c.save();c.shadowColor='rgba(5,12,10,.55)';c.shadowOffsetY=15*dpr;c.shadowBlur=26*dpr;
      polygon(underside,'#354436');c.restore();
      if(!flat)ground.forEach(([x,y],i)=>{
        const j=(i+1)%ground.length;
        polygon([ground[i],ground[j],underside[j],underside[i]],gradient('#ae996f','#60553e',x,y,x,y+thick),'#786747',.5);
      });
    }
    polygon(ground,gradient('#ced78b','#82ae70'),mini?null:'#d2d998',1.1);
    c.save();path(c,ground);c.clip();
    if(!mini){
      const rng=random(459);
      for(let i=0;i<75;i++){
        const [x,y]=screen([rng()*W,rng()*D]),m=(.035+.15*rng())*Math.min(W,D)*s;
        const g=c.createRadialGradient(x,y,0,x,y,m);
        g.addColorStop(0,i%2?'#567d4133':'#fff7c638');g.addColorStop(1,i%2?'#567d4100':'#fff7c600');c.fillStyle=g;circle(c,x,y,m);
      }
      c.fillStyle=grain(c);c.fillRect(0,0,w,h);
    }
    const objects=[],hits=[];
    for(let i=0;i<items.length;i++){
      const item=items[i],{kind,points}=item,pts=at(points);
      if(kind==='tree'||kind==='building'){objects.push({item,pts,i,depth:Math.max(...pts.map(p=>p[1]))});continue}
      let fill=colors[kind],outline='#907f5e55';
      if(kind==='water'){
        fill=gradient('#3d9998','#7bd4c2',...pts[0],...pts[Math.floor(pts.length*.55)]);outline='#2c807e';
        polygon(pts,null,'#d7cfa5',Math.max(1,s*.95));
      }
      polygon(pts,fill,outline,mini?.18:.6);
      if(!mini){
        c.save();path(c,pts);c.clip();
        const rng=random(i+300);
        const left=Math.min(...pts.map(p=>p[0])),top=Math.min(...pts.map(p=>p[1]));
        const width=Math.max(...pts.map(p=>p[0]))-left,height=Math.max(...pts.map(p=>p[1]))-top;
        if(kind==='water'){
          polygon(pts,null,'#b3eee3ab',Math.min(9,3*s));
          polygon(pts,null,'#31696678',Math.min(3,1.2*s));
          for(let j=0;j<165;j++){
            const x=left+width*rng(),y=top+height*rng();line([x,y],[x+2+rng()*12,y],j%3?'#c4fff44d':'#367f8b30',.3+rng());
          }
        }else if(kind==='bed'){
          for(let j=0;j<Math.min(1400,width*height*.48);j++){
            c.fillStyle=['#384c32','#a25968','#adc875','#ebc49c','#e3cf8b','#587744','#819436'][Math.floor(rng()*7)];
            circle(c,left+width*rng(),top+height*rng(),.45+rng()*1.6);
          }
        }else{
          c.globalAlpha=.52;c.fillStyle=grain(c);c.fillRect(left,top,width,height);
          if(['sport','plaza','road'].includes(kind)&&pts.length===4){
            const mid=(a,b)=>a.map((x,i)=>(x+b[i])/2);
            if(kind==='road')c.setLineDash([6,4]);
            if(kind!=='plaza')line(mid(pts[0],pts[3]),mid(pts[1],pts[2]),'#fff',1.2);
            if(kind==='sport'){polygon(pts,null,'#fff',3);line(mid(pts[0],pts[1]),mid(pts[3],pts[2]),'#fff',1)}
          }
        }
        c.restore();
      }
      hits.push({item,pts});
    }
    objects.sort((a,b)=>a.depth-b.depth);
    if(!mini)for(const {item,pts} of objects){
      const [x,y]=pts[0],m=item.height*s*(flat?.25:.7);
      if(item.kind==='tree'){
        const R=item.radius*s;
        c.fillStyle='#193a2866';c.beginPath();c.ellipse(x+m*.35,y+m*.23,R+m*.35,R*k,.47,0,TAU);c.fill();
        c.fillStyle='#2f492e52';circle(c,x,y,R*.75);
      }else{
        polygon(pts.map(([px,py])=>[px+m*.5,py+m*.42]),'#23382f70');
        for(let i=0;i<pts.length;i++){
          let e=pts[i],f=pts[(i+1)%pts.length];
          polygon([e,f,[f[0]+m*.5,f[1]+m*.42],[e[0]+m*.5,e[1]+m*.42]],'#23382f44');
        }
      }
    }
    c.restore();
    for(const {item,pts,i} of objects){
      const {kind,height,points}=item;
      if(kind==='tree'){
        const [x,y]=screen(points[0],height*.71),R=Math.max(.7,item.radius*s);
        if(!mini&&!flat)line(pts[0],[x,y],'#725942',clamp(R*.23,.5,5));
        if(mini||R<2){c.fillStyle=['#548155','#447348','#779849','#396a42'][i%4];circle(c,x,y,R)}
        else c.drawImage(canopy((i*43+Math.floor(points[0][0]))%20),x-R*1.09,y-R*1.09,2.18*R,2.18*R);
        hits.push({item,center:[x,y],radius:R});
      }else{
        if(item.arch&&globalThis.JeyaAxono){
          const project=(p,elevation)=>{
            const [x,y]=JeyaArch.world(item,p);
            return [...screen([x,y],elevation),(v*x+u*y)*z+elevation*k];
          };
          const view=JeyaAxono.render(c,item,project,w,h,dpr,{mode:'all',moving:mini});
          hits.push({item,pts,pick:view.pick});
          continue;
        }
        const roof=at(points,height),faces=[];
        if(!flat)for(let j=0;j<pts.length;j++){
          const d=(j+1)%pts.length;
          faces.push({face:[pts[j],pts[d],roof[d],roof[j]],depth:pts[j][1]+pts[d][1]});
        }
        faces.sort((a,b)=>a.depth-b.depth);
        for(const {face} of faces){
          const [a,b,,d]=face,sunny=(b[0]-a[0])*(b[1]-a[1])>=0;
          polygon(face,sunny?'#e2d1b3':'#a29078','#726852',.45);
          if(!mini){
            const n=item.floors||1,fh=(a[1]-d[1])/n;
            const mix=(t,y)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-y];
            const cnt=clamp(Math.round(Math.abs(b[0]-a[0])/Math.max(4,2.6*s)),1,32);
            for(let row=0;row<n;row++){
              const top=(row+.87)*fh,bottom=(row+.25)*fh;
              polygon([mix(.035,top),mix(.965,top),mix(.965,bottom),mix(.035,bottom)],sunny?'#5c7875':'#405858');
              if(fh>3)for(let col=1;col<cnt;col++)line(mix(col/cnt,row*fh),mix(col/cnt,(row+1)*fh),sunny?'#d7b988':'#a28d73',Math.min(2,s*.35));
            }
          }
          hits.push({item,pts:face});
        }
        polygon(roof,'#f8edd6','#9b8e70',mini?.5:1);
        if(!mini){
          const center=roof.reduce((sum,o)=>sum.map((n,j)=>n+o[j]/roof.length),[0,0]);
          polygon(roof.map(q=>q.map((n,i)=>n*.85+center[i]*.15)),'#e4d6bd','#bcb090',.8);
        }
        hits.push({item,pts:roof});
      }
    }
    if(!mini){
      for(let h of hits.filter(o=>o.item.id===selected)){
        if(h.center){c.beginPath();c.arc(...h.center,h.radius+2,0,TAU);c.lineWidth=2;c.strokeStyle='#fdff83';c.stroke()}
        else polygon(h.pts,'#eefe5b44','#fbff8a',2);
      }
      const tag=(x,y,txt)=>{
        c.font='600 11px Segoe UI, sans-serif';const tw=c.measureText(txt).width+18;
        c.fillStyle='#17231fed';c.beginPath();c.roundRect(x-tw/2,y-11,tw,22,6);c.fill();c.textAlign='center';c.fillStyle='#eef5ed';c.fillText(txt,x,y+4)
      };
      if(opts.dimensions&&!p.boundary&&w>360){
        const pairs=[[[0,D],[W,D],[-v,k*u]],[[0,0],[0,D],[-u,-k*v]]];
        for(const [a,b,dir] of pairs){
          const [x,y]=screen(a),[m,n]=screen(b);
          const dx=27*dir[0],dy=27*dir[1];
          const color=light?'#283633aa':'#e9f3e8a6';
          line([x+dx,y+dy],[m+dx,n+dy],color,.8);
          for(const [j,g] of [[x,y],[m,n]])line([j+dx*.6,g+dy*.6],[j+dx*1.2,g+dy*1.2],color);
          tag((x+m)/2+dx,(y+n)/2+dy,Number(Math.hypot(a[0]-b[0],a[1]-b[1]).toFixed(2))+' m');
        }
      }
      if(measure.length){
        for(const q of measure){c.fillStyle='#192521';circle(c,...screen(q),5);c.fillStyle='#ebff83';circle(c,...screen(q),3)}
        if(measure.length===2){
          const [x,y]=screen(measure[0]),[m,n]=screen(measure[1]);
          line([x,y],[m,n],'#233925',3);line([x,y],[m,n],'#eaff85',1.5);
          tag((x+m)/2,(y+n)/2-12,Math.hypot(...measure[0].map((n,i)=>n-measure[1][i])).toFixed(2)+' m');
        }
      }
    }
    hits.reverse();
    return {inverse,screen,center,step,pixels:step*s,hit:pos=>hits.find(o=>o.pick?o.pick(pos):o.center?Math.hypot(o.center[0]-pos[0],o.center[1]-pos[1])<=o.radius:JeyaEngine.inside(pos,o.pts))?.item};
  }
  globalThis.JeyaScene={draw};
})();
