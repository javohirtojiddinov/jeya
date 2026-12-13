/* Orthographic exploded drawing in building coordinates. The displacements
   below are for legibility only. Quantities always use the IFC profiles. */
(() => {
  'use strict';
  function svg(parts,selected) {
    if(!parts.length)return '';
    const [w,d]=parts[0].size,gap=.12*Math.min(w,d);
    const project=([x,y,z])=>[(x-y)*.86,(x+y)*.45-z*.92];
    const displaced=parts.map((p,i)=>{
      const [x,y,z]=p.origin,[dx,dy,dz]=p.size;
      const ux=i&&Math.abs(x+dx/2-w/2)>1e-8?Math.sign(x+dx/2-w/2):0;
      const uy=i&&!ux?Math.sign(y+dy/2-d/2):0;
      const points=[[x,y],[x+dx,y],[x+dx,y+dy],[x,y+dy]];
      const at=h=>points.map(([a,b])=>project([a+ux*gap,b+uy*gap,h+(i?gap*1.9:0)]));
      return {i,base:at(z),top:at(z+dz),depth:ux+uy,active:p.guid===selected};
    });
    const coords=displaced.flatMap(p=>[...p.base,...p.top]);
    const bounds=axis=>{
      const vs=coords.map(p=>p[axis]);return [Math.min(...vs),Math.max(...vs)];
    };
    const [left,right]=bounds(0),[top,bottom]=bounds(1);
    const scale=Math.min(282/(right-left),179/(bottom-top));
    const at=([x,y])=>[(150+(x-(left+right)/2)*scale).toFixed(3),(100+(y-(top+bottom)/2)*scale).toFixed(3)].join(',');
    const face=(pts,fill)=>'<polygon points="'+pts.map(at).join(' ')+'" fill="'+fill+'"/>';
    const guide=parts[0].size[2]+gap*1.9;
    const guides=[[0,0],[w,0],[w,d],[0,d]].map(([x,y])=>
      '<polyline points="'+[0,guide].map(z=>at(project([x,y,z]))).join(' ')+'"/>').join('');
    const body=displaced.sort((a,b)=>Number(!b.i)-Number(!a.i)||a.depth-b.depth)
      .map(({i,base:b,top:t,active})=>{
        const [roof,left,right]=active?['#dcff9b','#9dcd59','#67973d']:
          i?['#ebf4f1','#a3beb9','#71918f']:['#7f9aac','#456076','#243d52'];
        return '<g data-piece="'+i+'" stroke="'+(active?'#e4ffad':'#24464d')+'" stroke-width="'+
          (active?1:.6)+'">'+face([b[2],b[3],t[3],t[2]],left)+face([b[1],b[2],t[2],t[1]],right)+face(t,roof)+'</g>';
      }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" role="img" aria-label="Qavat elementlari ajratib ko‘rsatilgan">'+
      '<rect width="300" height="200" rx="9" fill="#152329"/><g stroke="#91bbbe" stroke-dasharray="2 3" stroke-width=".9">'+guides+
      '</g><g stroke-linejoin="round">'+body+'</g></svg>';
  }
  globalThis.JeyaAssembly=Object.freeze({svg});
})();
