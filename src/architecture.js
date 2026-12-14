/* Geometry of one building, in metres. The top left of its unrotated
   bounding rectangle is (0,0). Rings are open, Y increases to the south. */
(() => {
  'use strict';
  const eps=1e-8;
  const check=(ok,message)=>{if(!ok)throw new RangeError(message)};
  const add=([x,y],[u,v],t=1)=>[x+u*t,y+v*t];
  const sub=([x,y],[u,v])=>[x-u,y-v];
  const dot=([x,y],[u,v])=>x*u+y*v;
  const cross=([x,y],[u,v])=>x*v-y*u;
  const turn=(a,b,c)=>cross(sub(b,a),sub(c,a));
  const dist=(a,b)=>Math.hypot(...sub(b,a));
  const signed=pts=>pts.reduce((s,a,i)=>s+turn(pts[0],a,pts[(i+1)%pts.length]),0)/2;
  const area=pts=>Math.abs(signed(pts));
  const rectangle=(x,y,w,d)=>[[x,y],[x+w,y],[x+w,y+d],[x,y+d]];
  const on=(a,b,p)=>Math.abs(turn(a,b,p))<=eps&&dot(sub(p,a),sub(p,b))<=eps;
  function intersects(a,b,c,d) {
    return turn(a,b,c)*turn(a,b,d)<0 && turn(c,d,a)*turn(c,d,b)<0 ||
      on(a,b,c)||on(a,b,d)||on(c,d,a)||on(c,d,b);
  }
  function inside(p,pts) {
    let hit=false;
    for(let i=0,j=pts.length-1;i<pts.length;j=i++){
      const a=pts[j],b=pts[i];
      if(on(a,b,p))return true;
      if((a[1]>p[1])!==(b[1]>p[1]) &&
        p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))hit=!hit;
    }
    return hit;
  }
  function simple(pts) {
    const n=pts.length;
    if(n<3||area(pts)<eps)return false;
    for(let i=0;i<n;i++){
      const a=pts[i], b=pts[(i+1)%n], c=pts[(i+2)%n];
      if(dist(a,b)<eps||Math.abs(turn(a,b,c))<eps&&dot(sub(a,b),sub(c,b))>0)return false;
      for(let j=i+2;j<n;j++){
        if(i===0&&j===n-1)continue;
        if(intersects(a,b,pts[j],pts[(j+1)%n]))return false;
      }
    }
    return true;
  }
  // Check whole edges, including a concave notch between two inside corners.
  function contains(outer,inner){
    return inner.every((p,i)=>{
      if(!inside(p,outer))return false;
      const d=sub(inner[(i+1)%inner.length],p), t=[0,1];
      for(let k=0;k<outer.length;k++){
        const a=outer[k], b=outer[(k+1)%outer.length], v=sub(b,a);
        const den=cross(d,v);
        if(Math.abs(den)<eps){
          if(on(p,add(p,d),a))t.push(dot(sub(a,p),d)/dot(d,d));
          continue;
        }
        const u=cross(sub(a,p),v)/den, w=cross(sub(a,p),d)/den;
        if(u>0&&u<1&&w>=-eps&&w<=1+eps)t.push(u);
      }
      t.sort((a,b)=>a-b);
      return t.every((u,k)=>!k||u-t[k-1]<eps||inside(add(p,d,(u+t[k-1])/2),outer));
    });
  }
  const unit=(a,b)=>sub(b,a).map(v=>v/dist(a,b));
  const inward=([x,y],sign)=>[-sign*y,sign*x];
  // Intersect consecutive parallel offsets (mitres). If a reentrant corner
  // pinches the inner contour, reject it instead of exporting crossed walls.
  function inset(pts,t){
    const n=pts.length,sign=Math.sign(signed(pts));
    const dirs=pts.map((p,i)=>unit(p,pts[(i+1)%n]));
    const msg='Kontur juda tor yoki burchak o‘tkir. Devor qalinligini yoki konturni o‘zgartiring.';
    const inner=pts.map((p,i)=>{
      const u=dirs[(i+n-1)%n],v=dirs[i],den=1+dot(u,v);
      check(den>eps,msg);
      return add(p,inward(add(u,v),sign),t/den);
    });
    check(dirs.every((u,i)=>dot(u,sub(inner[(i+1)%n],inner[i]))>eps)&&
      simple(inner)&&Math.sign(signed(inner))===sign&&contains(pts,inner),msg);
    return inner;
  }
  function edge(pts,i,t,inner=inset(pts,t)){
    const j=(i+1)%pts.length,a=pts[i],b=pts[j],c=inner[j],d=inner[i];
    const u=unit(a,b),normal=inward(u,Math.sign(signed(pts))),length=dist(a,b);
    const min=Math.max(0,dot(sub(d,a),u)),max=Math.min(length,dot(sub(c,a),u));
    return {length,min,max,a,b,c,d,u,normal,at:(r,h=0)=>add(add(a,u,r),normal,h)};
  }
  const defaults=()=>({
    outline:rectangle(0,0,1,1),
    roof:{type:'flat',rise:.2},foundation:{type:'slab',depth:.5,width:.4},levels:{}
  });
  const outline=b=>(b.arch?.outline??rectangle(0,0,1,1)).map(([u,v])=>[u*b.width,v*b.depth]);
  function world(b,[x,y]){
    const t=(b.angle??0)*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
    const u=x-b.width/2,v=y-b.depth/2;
    return [b.x+u*c-v*s,b.y+u*s+v*c];
  }
  // Even-odd horizontal decomposition. A stair shaft contributes its four
  // edges as a hole. Only split at actual ring vertices and requested folds.
  // Every resulting open profile is a triangle or a convex trapezoid.
  function bands(rings,folds=[]){
    const ys=new Set(folds),edges=[];
    for(const pts of rings)pts.forEach(([x,y],i)=>{
      ys.add(y);
      const [u,v]=pts[(i+1)%pts.length];
      if(Math.abs(v-y)>eps)edges.push({lo:Math.min(y,v),hi:Math.max(y,v),at:h=>x+(u-x)*(h-y)/(v-y)});
    });
    const cuts=[...ys].sort((a,b)=>a-b),pieces=[];
    for(let k=1;k<cuts.length;k++){
      const y=cuts[k-1],z=cuts[k],mid=(y+z)/2;
      if(z-y<=eps)continue;
      const active=edges.filter(e=>e.lo<mid&&mid<e.hi).sort((a,b)=>a.at(mid)-b.at(mid));
      check(!(active.length%2),'Kontur qirralarini tekshiring.');
      for(let i=0;i<active.length;i+=2){
        const a=active[i],b=active[i+1];
        const p=[[a.at(y),y],[b.at(y),y],[b.at(z),z],[a.at(z),z]];
        const q=p.filter((v,j)=>dist(v,p[(j+1)%p.length])>eps);
        if(q.length>=3&&area(q)>eps)pieces.push(q);
      }
    }
    return pieces;
  }
  // Ear clipping keeps original vertex indices for glTF, STEP and the viewer.
  // A vertex on a candidate diagonal also prevents clipping that ear.
  function triangles(pts){
    const msg='Kontur uchburchaklarga ajralmadi. Nuqtalarni tekshiring.';
    check(pts.length>=3&&Math.abs(signed(pts))>1e-12,msg);
    const remaining=pts.map((_,i)=>i),result=[];
    if(signed(pts)<0)remaining.reverse();
    while(remaining.length>3){
      const n=remaining.length;
      for(let i=0;i<n;i++){
        const a=remaining[(n+i-1)%n],b=remaining[i],c=remaining[(i+1)%n];
        const u=pts[a],v=pts[b],w=pts[c];
        if(turn(u,v,w)<=1e-12)continue;
        if(remaining.some(j=>j!==a&&j!==b&&j!==c&&
          turn(u,v,pts[j])>=-1e-12&&turn(v,w,pts[j])>=-1e-12&&turn(w,u,pts[j])>=-1e-12))continue;
        result.push([a,b,c]);remaining.splice(i,1);break;
      }
      check(remaining.length<n,msg);
    }
    check(turn(...remaining.map(i=>pts[i]))>1e-12,msg);
    result.push(remaining);
    return result;
  }

  const slab=.18, wall=.2, partition=.1;
  const box=o=>rectangle(o.x,o.y,o.width,o.depth);
  // Two adjacent rooms have separate, inward wall leaves. Carry a clear
  // opening through the neighbouring leaf (also along the inner face of an
  // outside wall). Do not duplicate a window/door in the object schedule.
  // This helper is called at the end of per-storey validation as well.
  function openings(b,floor){
    const level=b.arch.levels[floor];
    if(!level)return [];
    const result=level.openings.slice();
    if(!result.length||!level.rooms.length)return result;
    const faces=new Map();
    const key=(id,i)=>id+':'+i;
    function addFaces(ring,id,thickness){
      const inner=inset(ring,thickness);
      ring.forEach((_,i)=>{
        const side=edge(ring,i,thickness,inner);
        const start=id?side.a:side.d, end=id?side.b:side.c;
        faces.set(key(id,i),{...side,start,end,id,i,thickness,holes:[]});
      });
    }
    addFaces(outline(b),'',wall);
    for(const r of level.rooms)addFaces(box(r),r.id,partition);
    for(const o of result)faces.get(key(o.roomId,o.edge)).holes.push(o);
    for(const o of level.openings){
      const src=faces.get(key(o.roomId,o.edge));
      const p=src.at(o.offset,o.roomId?0:wall);
      for(const face of faces.values()){
        if(face.id===src.id||Math.abs(cross(src.u,face.u))>eps)continue;
        const same=dot(src.u,face.u)>0;
        if(same===!!(face.id&&src.id)||Math.abs(dot(sub(p,face.start),face.normal))>eps)continue;
        const x=dot(sub(p,face.a),face.u)-(same?0:o.width),end=x+o.width;
        const lo=dot(sub(face.start,face.a),face.u),hi=dot(sub(face.end,face.a),face.u);
        if(end<=lo+eps||x>=hi-eps)continue;
        check(x>=face.min-eps&&end<=face.max+eps,
          floor+'-qavatda eshik yoki deraza qo‘shni devor burchagiga tushmoqda. O‘rnini tekshiring.');
        const cut=face.holes.find(h=>x<h.offset+h.width-eps&&h.offset<end-eps);
        if(cut){
          check(cut.kind===o.kind&&Math.abs(cut.offset-x)<eps&&Math.abs(cut.width-o.width)<eps&&
            Math.abs(cut.sill-o.sill)<eps&&Math.abs(cut.height-o.height)<eps,
            floor+'-qavatda tutash devorlardagi eshik yoki derazalar bir-biriga mos kelmadi.');
          continue;
        }
        const projected={...o,roomId:face.id,edge:face.i,offset:x,through:true};
        result.push(projected);face.holes.push(projected);
      }
    }
    return result;
  }
  // One wall edge consists of trapezoidal end pieces plus rectangular
  // piers, sills and lintels. Inserts occupy exactly the removed volumes.
  function walls(emit,pts,t,inner,floor,base,height,openings,roomId=''){
    const kind=roomId?'partition':'wall';
    for(let i=0;i<pts.length;i++){
      const {a,b,c,d,at}=edge(pts,i,t,inner);
      const hostId='F'+floor+(roomId?'-P'+(i+1)+'-'+roomId:'-W'+(i+1));
      const host={hostId,roomId,edge:i};
      const cuts=openings.filter(o=>o.edge===i&&o.roomId===roomId).sort((a,b)=>a.offset-b.offset);
      let first=a,last=d,suffix='start';
      function pier(end,back){
        // At a mitre an opening can leave a triangular pier. Two adjacent
        // inserts can also touch directly, leaving no pier between them.
        const poly=[first,end,back,last].filter((p,j,ring)=>dist(p,ring[(j+1)%4])>eps);
        if(poly.length>2&&area(poly)>eps)
          emit(hostId+'.'+suffix,kind,floor,poly,base,height,host);
      }
      for(const o of cuts){
        const x=o.offset,y=o.offset+o.width;
        pier(at(x),at(x,t));
        const panel=[at(x),at(y),at(y,t),at(x,t)];
        const z=base+o.sill,head=height-o.sill-o.height;
        if(o.sill>eps)emit(hostId+'.sill.'+o.id,kind,floor,panel,base,o.sill,host);
        if(head>eps)emit(hostId+'.head.'+o.id,kind,floor,panel,z+o.height,head,host);
        if(!o.through)emit('F'+floor+'-O-'+o.id,o.kind,floor,panel,z,o.height,
          {...host,openingId:o.id,width:o.width,sill:o.sill});
        first=at(y);last=at(y,t);suffix='after.'+o.id;
      }
      pier(b,c);
    }
  }
  function build(b){
    const {levels,roof,foundation}=JeyaArchCheck.validate(b);
    const pts=outline(b),inner=inset(pts,wall),parts=[];
    const emit=(id,kind,floor,points,z,height,info={})=>{
      let volume=area(points)*height;
      if(info.top){
        // Roof folds have already split the profiles into planar faces.
        // Integrate each affine triangle by its three corner heights.
        volume=triangles(points).reduce((sum,[a,b,c])=>sum+
          turn(points[a],points[b],points[c])*(info.top[a]+info.top[b]+info.top[c]-3*z)/6,0);
      }
      check(volume>0&&Number.isFinite(volume)&&height>0&&signed(points)>0,
        'Elementning hajmi aniqlanmadi. O‘lchamlarni tekshiring.');
      parts.push({id,kind,floor,points,z,height,volume,...info});
    };
    if(foundation.type==='slab')emit('Base','foundation',1,pts,-foundation.depth,foundation.depth);
    if(foundation.type==='strip'){
      const back=inset(pts,foundation.width);
      pts.forEach((a,i)=>{
        const j=(i+1)%pts.length;
        emit('Base-'+(i+1),'foundation',1,[a,pts[j],back[j],back[i]],-foundation.depth,foundation.depth,{edge:i});
      });
    }
    for(let floor=1;floor<=b.floors;floor++){
      const prefix='F'+floor+'-', z=(floor-1)*b.levelHeight,base=z+slab, height=b.levelHeight-slab;
      const {rooms=[],stairs=[]}=levels[floor]||{},cuts=openings(b,floor);
      const incoming=levels[floor-1]?.stairs||[];
      const fragments=incoming.length?bands([pts,...incoming.map(box)]):[pts];
      fragments.forEach((ring,i)=>emit(prefix+'S'+(i+1),'slab',floor,ring,z,slab));
      walls(emit,pts,wall,inner,floor,base,height,cuts);
      for(const room of rooms){
        const ring=box(room);
        walls(emit,ring,partition,inset(ring,partition),floor,base,height,cuts,room.id);
      }
      // A conceptual solid stair, rising towards local north, starts on top
      // of the lower slab and its last tread meets the next finished floor.
      for(const stair of stairs){
        const run=stair.depth/stair.steps;
        for(let step=1;step<=stair.steps;step++){
          const ring=rectangle(stair.x,stair.y+run*(stair.steps-step),stair.width,run);
          emit(prefix+'T'+step+'-'+stair.id,'stair',floor,ring,base,b.levelHeight*step/stair.steps,
            {stairId:stair.id,step});
        }
      }
    }
    const z=b.levelHeight*b.floors;
    if(roof.type==='flat')emit('Roof','roof',b.floors,pts,z,roof.rise);
    else{
      // Sloped profiles are solid conceptual volumes with a horizontal
      // soffit. Reserve one tenth of the entered rise at the eaves.
      const gable=roof.type==='gable';
      const profiles=gable?bands([pts],[b.depth/2]):[pts];
      profiles.forEach((ring,i)=>{
        const top=ring.map(([,y])=>z+roof.rise*(1-.9*(gable?Math.abs(2*y/b.depth-1):y/b.depth)));
        emit('Roof-'+(i+1),'roof',b.floors,ring,z,Math.max(...top)-z,{top});
      });
    }
    return parts;
  }
  globalThis.JeyaArch=Object.freeze({defaults,world,outline,edge,rectangle,inset,contains,simple,signed,area,inside,triangles,openings,build});
})();
