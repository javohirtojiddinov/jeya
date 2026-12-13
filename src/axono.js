/* Orthographic CAD viewer. The depth and picking buffers use the same triangles. */
(()=>{
  'use strict';
  const palette={wall:[245,234,213],partition:[224,234,227],stair:[224,170,110],
    foundation:[149,158,162],roof:[93,124,135],window:[103,185,213],door:[163,102,65],slab:[219,201,169]};
  const min=Math.min,max=Math.max;
  function render(c,b,project,w,h,ratio,opts={}){
    const {mode='all',floor=1,selected}=opts;
    const active=typeof selected==='string'?selected:selected?.id;
    const parts=JeyaArch.build(b).filter(o=>mode==='all'||(o.kind!=='roof'&&
      (mode==='floor'?o.floor===floor&&o.kind!=='foundation':o.floor<=floor)));
    const faces=[];
    let left=w,right=0,top=h,bottom=0;
    function face(vertices,part,shade,panel=false){
      for(const [x,y] of vertices){
        left=min(left,x);right=max(right,x);top=min(top,y);bottom=max(bottom,y);
      }
      faces.push({vertices,part,shade,panel});
    }
    for(const part of parts){
      const {points,z,height,kind}=part;
      const low=points.map(p=>project(p,z));
      const high=points.map((p,i)=>project(p,part.top?.[i]??z+height));
      const triangles=JeyaArch.triangles(points);
      for(const indices of triangles){
        const tri=indices.map(i=>high[i]);
        let shade=1;
        if(part.top){
          const [i,j,k]=indices,dx=points[j][0]-points[i][0],dy=points[j][1]-points[i][1];
          const ex=points[k][0]-points[i][0],ey=points[k][1]-points[i][1];
          const rise=part.top[j]-part.top[i],lift=part.top[k]-part.top[i];
          const normal=dx*ey-dy*ex;
          shade=.98+max(-.24,min(.24,((rise*ey-lift*dy)+(lift*dx-rise*ex))*.5/(normal||1)));
        }
        face(tri,part,shade);
      }
      for(let i=0;i<points.length;i++){
        const j=(i+1)%points.length;
        const dx=points[j][0]-points[i][0],dy=points[j][1]-points[i][1];
        const length=Math.hypot(dx,dy)||1;
        const panel=(kind==='door'||kind==='window')&&Math.abs(length-part.width)<.001;
        const light=.81-.12*dy/length-.11*dx/length;
        face([low[i],low[j],high[j],high[i]],part,kind==='roof' ? .58 : light,panel);
      }
    }
    left=max(0,Math.floor(left)-1);top=max(0,Math.floor(top)-1);
    right=min(w,Math.ceil(right)+1);bottom=min(h,Math.ceil(bottom)+1);
    if(right<=left||bottom<=top)return {pick:()=>null};
    const scale=min(ratio,Math.sqrt((opts.moving?420000:2100000)/((right-left)*(bottom-top))));
    const W=Math.ceil((right-left)*scale),H=Math.ceil((bottom-top)*scale);
    const buffer=document.createElement('canvas');buffer.width=W;buffer.height=H;
    const ctx=buffer.getContext('2d'),image=ctx.createImageData(W,H),pixels=image.data;
    const depth=new Float32Array(W*H).fill(-Infinity),ids=new Uint32Array(W*H);
    function triangle(a,d,e,index,second){
      const {part,shade,panel}=faces[index],kind=part.kind;
      const selected=active&&[part.id,part.openingId,part.stairId,part.roomId].includes(active);
      const color=selected?[192,234,123]:palette[kind]||palette.wall;
      const dx=d[0]-a[0],dy=d[1]-a[1],ex=e[0]-a[0],ey=e[1]-a[1],det=dx*ey-dy*ex;
      if(Math.abs(det)<1e-7)return;
      const x0=max(0,Math.floor(min(a[0],d[0],e[0]))),x1=min(W-1,Math.ceil(max(a[0],d[0],e[0])));
      const y0=max(0,Math.floor(min(a[1],d[1],e[1]))),y1=min(H-1,Math.ceil(max(a[1],d[1],e[1])));
      for(let y=y0;y<=y1;y++){
        const ry=y+.5-a[1];
        for(let x=x0;x<=x1;x++){
          const rx=x+.5-a[0],u=(rx*ey-ry*ex)/det,v=(ry*dx-rx*dy)/det;
          if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
          const z=a[2]+u*(d[2]-a[2])+v*(e[2]-a[2]),p=y*W+x;
          if(z<depth[p])continue;
          depth[p]=z;ids[p]=index+1;
          let m=shade;
          if(panel){
            const s=second?u:u+v,t=second?u+v:v;
            if(min(s,1-s)*part.width<.057||min(t,1-t)*part.height<.052)m=.43;
            else if(kind==='window')m=(Math.abs(.5-s)*part.width<.024 ? .51 : .8+.39*t);
            else if(Math.abs(s-.8)<.065&&Math.abs(t-.47)<.012)m=1.65;
            else m=.86+.21*t;
          }
          const k=p*4;
          pixels[k]=color[0]*m;pixels[k+1]=color[1]*m;pixels[k+2]=color[2]*m;pixels[k+3]=255;
        }
      }
    }
    faces.forEach(({vertices},i)=>{
      const [a,d,e,f]=vertices.map(([x,y,z])=>[(x-left)*scale,(y-top)*scale,z]);
      triangle(a,d,e,i,false);
      if(f)triangle(a,e,f,i,true);
    });
    // Trace only silhouettes and real depth discontinuities. Never outline tessellation seams.
    for(let y=1;y<H;y++)for(let x=1;x<W;x++){
      const p=y*W+x;
      if(!ids[p])continue;
      if(Math.abs(depth[p]-depth[p-1])>.23||Math.abs(depth[p]-depth[p-W])>.23){
        const i=4*p;pixels[i]*=.78;pixels[i+1]*=.78;pixels[i+2]*=.78;
      }
    }
    ctx.putImageData(image,0,0);c.drawImage(buffer,left,top,W/scale,H/scale);
    function pick(x,y){
      if(Array.isArray(x))[x,y]=x;
      const i=Math.floor((x-left)*scale),j=Math.floor((y-top)*scale);
      return i<0||j<0||i>=W||j>=H?null:faces[ids[j*W+i]-1]?.part??null;
    }
    return {pick,hit:pick};
  }

  function draw(canvas,b,opts={}){
    const {yaw=.61,pitch=.68,offset=[0,0],zoom=1,floor=1,mode='all'}=opts;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,globalThis.devicePixelRatio||1);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    const c=canvas.getContext('2d');
    c.setTransform(ratio,0,0,ratio,0,0);
    const v=Math.sin(yaw),u=Math.cos(yaw),k=Math.sin(pitch),q=Math.cos(pitch);
    const base=mode==='floor'?(floor-1)*b.levelHeight:-(b.arch.foundation?.depth||0);
    const high=mode==='all'?b.levelHeight*b.floors+(b.arch.roof?.rise||0)+.2:b.levelHeight*floor+.2;
    const outline=JeyaArch.outline(b);
    const raw=([x,y],z)=>[x*u-y*v,(v*x+u*y)*k-z*q,(v*x+u*y)*q+z*k];
    const bounds=outline.flatMap(p=>[raw(p,base),raw(p,high)]);
    const xs=bounds.map(p=>p[0]),ys=bounds.map(p=>p[1]);
    const scale=min(w*.83/(max(...xs)-min(...xs)),h*.78/(max(...ys)-min(...ys)))*zoom;
    const ox=w/2+offset[0]-(max(...xs)+min(...xs))*scale/2;
    const oy=h/2+offset[1]-(max(...ys)+min(...ys))*scale/2;
    function project(p,z=0){
      const [x,y,d]=raw(p,z);return [x*scale+ox,y*scale+oy,d];
    }
    c.lineWidth=.72;c.strokeStyle=opts.light?'#52655e29':'#becbd325';
    const step=10**Math.ceil(Math.log10(17/scale));
    const span=Math.ceil((Math.hypot(w,h)+Math.hypot(ox,oy))/(scale*step*max(.1,k)));
    const grid=(a,b)=>{const p=project(a,base),r=project(b,base);c.moveTo(p[0],p[1]);c.lineTo(r[0],r[1])};
    c.beginPath();
    const m=span*step;
    for(let i=-span;i<=span;i++){
      grid([-m,i*step],[m,i*step]);grid([i*step,-m],[i*step,m]);
    }
    c.stroke();
    const view=render(c,b,project,w,h,opts.moving ? .85 : max(1.5,ratio),opts);
    if(mode!=='all'&&!opts.moving){
      for(const r of b.arch.levels[floor]?.rooms||[]){
        const [x,y]=project([r.x+r.width/2,r.y+r.depth/2],(floor-1)*b.levelHeight+.18);
        const under=view.pick(x,y);
        if(under?.kind!=='slab'||under.floor!==floor)continue;
        const area=Number((globalThis.JeyaEngine?.roomArea?.(b,floor,r)??((r.width-.2)*(r.depth-.2))).toFixed(2)).toString().replace('.',',')+' m² sof';
        c.font='600 12px Segoe UI,sans-serif';
        const width=max(c.measureText(r.name).width,c.measureText(area).width)+15;
        if(width>scale*min(r.width,r.depth))continue;
        c.fillStyle='#17231fda';c.beginPath();c.roundRect(x-width/2,y-18,width,36,6);c.fill();
        c.fillStyle='#fff';c.textAlign='center';c.fillText(r.name,x,y-3);
        c.font='11px Segoe UI,sans-serif';c.fillStyle='#d5e6e2';c.fillText(area,x,y+11);
      }
    }
    return {...view,project};
  }
  globalThis.JeyaAxono=Object.freeze({draw,render});
})();
