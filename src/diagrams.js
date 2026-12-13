// Self-contained engineering SVGs. Coordinates are projected from the analytical
// nodes, not the architectural solids. Shared by the inspector and A3 reports.
(() => {
  'use strict';
  const paper='#f7faf9',ink='#183b38',muted='#4e6867',grid='#d3e1dd',pale='#e5eeea';
  const green='#087562',blue='#2462ad',amber='#b65d0c',red='#b03636',gray='#6e7e82';
  const xml=value=>String(value??'').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g,' ')
    .replace(/[&<>']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&apos;'})[s]).replaceAll('"','&quot;');
  const short=s=>Array.from(String(s)).length>20?Array.from(String(s)).slice(0,19).join('')+'…':s;
  const num=v=>{
    if(!Number.isFinite(v))throw Error('Diagramma uchun sonli natija talab qilinadi.');
    return +v.toFixed(3);
  };
  function fmt(v,places=2){
    num(v);
    const abs=Math.abs(v);
    if(!abs)return '0';
    return (abs>=1e6||abs<10**-places?v.toExponential(2):String(+v.toFixed(places))).replace('.',',');
  }
  const text=(x,y,s,size=12,col=ink,bold=400,anchor='start')=>
    `<text x="${num(x)}" y="${num(y)}" text-anchor="${anchor}" font-size="${size}" fill="${col}" font-weight="${bold}">${xml(s)}</text>`;
  const right=(x,y,s,...opts)=>text(x,y,s,...opts,'end');
  const point=p=>num(p[0])+','+num(p[1]);
  const path=pts=>'M'+pts.map(point).join('L');
  const rule=(a,b,col=grid,w=1,dash='')=>
    `<path d="${path([a,b])}" fill="none" stroke="${col}" stroke-width="${w}"${dash?' stroke-dasharray="'+dash+'"':''}/>`;
  const dot=([x,y],r,fill,stroke='none',w=1)=>
    `<circle cx="${num(x)}" cy="${num(y)}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${w}"/>`;
  const box=(x,y,w,h,fill)=>
    `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" fill="${fill}"/>`;
  const shell=(title,subtitle,body,foot)=>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 440" width="720" height="440" role="img" aria-label="${xml(title)}" font-family="Arial, sans-serif">`+
    box(0,0,720,440,paper)+box(22,20,4,17,green)+text(36,34,title,18,ink,700)+subtitle+
    rule([22,53],[698,53])+body+rule([22,399],[698,399])+foot+'</svg>';
  const legend=(x,y,s,c,dash='')=>rule([x,y-4],[x+21,y-4],c,3,dash)+text(x+28,y,s,12,muted,600);
  const check=data=>{if(!data)throw Error('Diagramma uchun element va yuk birikmasini tekshiring.');return data};
  const label=m=>m.floor+'-qavat · '+m.label;
  const util=m=>{
    const r=m.design.currentRatio;
    if(!Number.isFinite(r))return gray;
    if(r>1)return red;
    if(m.design.currentOK===false)return gray;
    return r>.8?amber:green;
  };

  function frame(report,comboId,memberId,mode='drift'){
    const steel=mode==='steel',{nodes,elements}=report.input;
    const disp=check(report.combos.find(c=>c.id===comboId)).displacements;
    const members=new Map(report.members.map(m=>[m.id,m])),focus=members.get(memberId);
    const yaw=.56,pitch=.385,u=Math.cos(yaw),v=Math.sin(yaw),k=Math.sin(pitch),q=Math.cos(pitch);
    const project=([x,y,z])=>[u*x-v*y,k*(v*x+u*y)-q*z,q*(v*x+u*y)+k*z];
    const xyz=nodes.map(n=>[n.x,n.y,n.z]);
    const moves=nodes.map(n=>n.fixed?[0,0,0]:check(disp[n.id]).slice(0,3));
    const peak=Math.max(...moves.map(d=>Math.hypot(...d)));
    const limits=(pts,i)=>{const a=pts.map(p=>p[i]);return [Math.min(...a),Math.max(...a)]};
    const span=Math.hypot(...[0,1,2].map(i=>{const [a,b]=limits(xyz,i);return b-a}));
    const factor=steel?0:peak>0?Math.min(1e7,Math.max(1,Math.floor(.07*span/peak))):1;
    const original=xyz.map(project);
    const shifted=xyz.map((p,i)=>project(p.map((c,j)=>c+factor*moves[i][j])));
    const all=original.concat(shifted);
    const [left,rightEdge]=limits(all,0),[top,bottom]=limits(all,1);
    const scale=Math.min(545/(rightEdge-left||1),289/(bottom-top||1));
    const fit=([x,y,z])=>[360+scale*(x-(left+rightEdge)/2),225+scale*(y-(top+bottom)/2),z];
    const points=new Map(nodes.map((node,i)=>[node.id,{p:fit(original[i]),s:fit(shifted[i]),fixed:node.fixed}]));
    const lines=elements.map(e=>({a:points.get(e.a),b:points.get(e.b),m:check(members.get(e.id))}));
    const dense=lines.length>120;
    let base='',ghost='',solid='',joints='',hits='',triad='';
    const origin=[54,348];
    for(const [i,axis] of ['X','Y','Z'].entries()){
      const [x,y]=project([0,1,2].map(j=>i===j?1:0));
      const p=[origin[0]+29*x,origin[1]+29*y];
      triad+=rule(origin,p,gray,1.4)+dot(p,2,gray)+
        text(origin[0]+44*x,origin[1]+44*y+4,axis,12,muted,700,'middle');
    }
    triad+=dot(origin,3,muted);
    for(const {p,s,fixed} of points.values()){
      if(fixed){
        const [x,y]=p;
        base+=rule([x-7,y],[x+7,y],muted,2);
        for(const d of [-4,1,6])base+=rule([x+d,y+1],[x+d-3,y+5],muted,1.1);
      }else{
        if(!steel&&!dense)ghost+=rule(p,s,'#ccd8d5',1);
        joints+=dot(s,dense?1.6:2.8,paper,ink,1.2);
      }
    }
    // Paint back to front. Keep a separate wide pick path for thin members.
    lines.sort((l,r)=>l.a.s[2]+l.b.s[2]-r.a.s[2]-r.b.s[2]);
    for(const {a,b,m} of lines){
      if(!steel)ghost+=rule(a.p,b.p,'#8da49f',dense?1.2:1.8,'4 4');
      const color=steel?util(m):green,active=m.id===memberId;
      const w=(dense?2:3)+(active?1:0);
      const ratio=m.design.currentRatio;
      const tooltip=label(m)+(steel?' · '+(Number.isFinite(ratio)?fmt(ratio,3):m.design.currentReason||'Baholanmadi'):'');
      solid+=rule(a.s,b.s,paper,w+1.5)+rule(a.s,b.s,color,w);
      hits+=`<path data-member="${xml(m.id)}" d="${path([a.s,b.s])}" fill="none" stroke="transparent" stroke-width="11" cursor="pointer" pointer-events="stroke"><title>${xml(tooltip)}</title></path>`;
      if(active){
        // A blue outline preserves the actual utilization colour.
        joints+=rule(a.s,b.s,blue,w+5)+rule(a.s,b.s,paper,w+2)+rule(a.s,b.s,color,w)+
          dot(a.s,5,paper,blue,2.5)+dot(b.s,5,paper,blue,2.5);
      }
    }
    const heading=steel?'Mavjud armaturadagi talab nisbati':'Tugunlar siljishi';
    const info=steel?'Barcha yuk birikmalari':short(comboId)+'   ·   |u|max = '+fmt(peak*1000,3)+' mm';
    const key=steel?legend(22,425,'≤ 0,8',green)+legend(112,425,'0,8 – 1',amber)+legend(214,425,'> 1',red)+
      legend(285,425,'Baholanmadi',gray):
      legend(22,425,'Asl holat',gray,'4 3')+legend(144,425,'Siljigan holat',green)+
      text(290,425,'Siljish × '+fmt(factor,0),12,muted,600);
    return shell(heading,right(698,34,info,13,green,700),
      base+ghost+'<g stroke-linecap="round">'+solid+'</g>'+joints+triad+hits,
      key+(focus?right(698,425,label(focus),13,blue,700):''));
  }

  function seismic(report){
    const {levels,baseX,baseY}=report;
    check(levels.length);
    const h=Math.max(...levels.map(l=>l.z)),row=z=>355-z/h*228;
    const gap=Math.min(...levels.map((l,i)=>l.z-(levels[i-1]?.z||0)))/h*228;
    const pair=gap>=22&&levels.length<=10;
    const mark=(x,y,i,r=4)=>i?box(x-r,y-r,2*r,2*r,blue):dot([x,y],r,green);
    const step=Math.ceil(levels.length/10);
    let body=text(24,85,'Z, m',13,muted,600);
    for(let i=levels.length-1;i>=0;i-=step){
      const l=levels[i],y=row(l.z);
      body+=right(63,y+4,fmt(l.z),12,muted,600);
    }
    for(const [x,title,keys,factor] of [[82,'Qavatga ta’sir etuvchi kuch, kN',['fx','fy'],1],
        [417,'Qavatlararo nisbiy siljish, %',['driftX','driftY'],100]]){
      const max=Math.max(...levels.flatMap(l=>keys.map(k=>factor*l[k])));
      const stepSize=10**Math.floor(Math.log10(max||1)-1);
      const limit=max?Math.ceil(max/stepSize/4)*stepSize*4:1;
      const pos=v=>x+262*factor*v/limit;
      body+=text(x,85,title,15,ink,700);
      for(let i=0;i<=4;i++){
        const u=x+262*i/4;
        body+=rule([u,104],[u,355],i?grid:muted,1,i?'3 4':'')+
          text(u,377,fmt(limit*i/4,5),11,muted,500,'middle');
      }
      body+=rule([x,355],[x+262,355],muted);
      for(let i=levels.length-1;i>=0;i-=step){
        const y=row(levels[i].z);
        body+=rule([x,y],[x+262,y],pale);
      }
      keys.forEach((key,i)=>{
        const col=i?blue:green;
        const pts=levels.map(l=>[pos(l[key]),row(l.z)+(pair?(i?5:-5):0)]);
        if(!pair){
          body+=`<path d="${path(pts)}" fill="none" stroke="${col}" stroke-width="2"${i?' stroke-dasharray="6 4"':''}/>`;
        }
        pts.forEach(([px,y],j)=>{
          const l=levels[j];
          const value=fmt(l[key]*factor,factor===1?2:4);
          const hint=String(l.floor)+'-qavat · '+(i?'Y':'X')+' · '+value+(factor===1?' kN':' %');
          body+='<g><title>'+xml(hint)+'</title>';
          if(pair)body+=rule([x,y],[px,y],col,3.5);
          if(gap>=52)body+=text(Math.max(x+32,Math.min(x+240,px)),y+(i?17:-8),value,12,col,700,'middle');
          body+=mark(px,y,i,pair?4:i?1.8:2.7)+'</g>';
        });
      });
    }
    const peak=key=>fmt(Math.max(...levels.map(l=>l[key]))*100,4);
    return shell('Seysmik ta’sir',
      mark(490,29,0)+text(502,34,'X yo‘nalish',13,green,700)+mark(602,29,1)+text(614,34,'Y yo‘nalish',13,blue,700),
      body,text(22,425,'Asosdagi kuch',12,muted,600)+
      text(121,425,'X   '+fmt(baseX)+' kN',12,green,700)+text(235,425,'Y   '+fmt(baseY)+' kN',12,blue,700)+
      text(381,425,'Eng katta nisbat',12,muted,600)+text(497,425,'X   '+peak('driftX')+' %',12,green,700)+
      text(603,425,'Y   '+peak('driftY')+' %',12,blue,700));
  }

  function member(report,memberId,comboId){
    const m=check(report.members.find(v=>v.id===memberId)),L=m.length;
    const at=t=>JeyaAnalysis.at(m,comboId,L*t);
    const samples=Array.from({length:49},(_,i)=>at(i/48));
    const px=t=>160+t*431;
    let body='';
    for(let i=0;i<=4;i++){
      const x=px(i/4);
      body+=rule([x,65],[x,359],grid,1,i===0||i===4?'':'3 5')+
        text(x,380,fmt(L*i/4,3),12,muted,500,'middle');
    }
    body+=right(698,380,'x, m',12,muted,600);
    for(const [i,key] of ['N','My','Mz'].entries()){
      const y=110+101*i;
      // Avoid amplifying numerical roundoff in nominally unloaded components.
      const clean=v=>Math.abs(v)<1e-9?0:v;
      const values=samples.map(s=>clean(s[key]));
      // The only possible interior extremum is where the linear Vz vanishes.
      const t=key==='My'&&samples[0].Vz!==samples[48].Vz?
        samples[0].Vz/(samples[0].Vz-samples[48].Vz):-1;
      const peak=Math.max(...values.map(Math.abs));
      const vertex=t>0&&t<1&&peak?clean(at(t)[key]):null;
      const max=Math.max(peak,Math.abs(vertex??0));
      const py=v=>y-(max?v/max:0)*33;
      const pts=values.map((v,i)=>[px(i/48),py(v)]);
      if(vertex!==null)pts.splice(Math.ceil(t*48),0,[px(t),py(vertex)]);
      const color=i===0?ink:i===1?green:blue;
      const signed=v=>Math.abs(v)<1e-9?'0':(v>0?'+':'')+fmt(v,2);
      body+=text(22,y-2,key,17,color,700)+text(22,y+16,i?'kN·m':'kN',12,muted,500)+
        `<path d="${path(pts.concat([[px(1),y],[px(0),y]]))}Z" fill="${color}" fill-opacity=".11"/>`+
        rule([px(0),y],[px(1),y],'#92a9a6')+
        `<path d="${path(pts)}" stroke="${color}" stroke-width="2.4" fill="none"/>`;
      for(const end of [0,1]){
        const v=values[end*48];
        body+=dot([px(end),py(v)],3.4,color)+
          text(end?603:148,py(v)+4,signed(v),12,color,700,end?'start':'end');
      }
      if(vertex!==null){
        const note=signed(vertex)+' · '+fmt(t*L,3)+' m';
        body+=dot([px(t),py(vertex)],3.5,paper,color,2)+
          text(Math.min(517,Math.max(234,px(t))),py(vertex)+(samples[0].Vz>0?-8:15),note,12,color,700,'middle');
      }
    }
    return shell('Ichki kuchlar',right(698,34,label(m)+'   /   '+short(comboId),14,green,700),
      body,text(22,425,'N > 0  ·  siqilish',12,muted,600)+right(698,425,'Har bir epyuraning tik masshtabi alohida',12,muted,600));
  }
  globalThis.JeyaDiagrams=Object.freeze({frame,seismic,member});
})();
