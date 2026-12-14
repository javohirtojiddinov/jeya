/* Portable calculation package. No server, remote assets, or file writer required. */
(() => {
  'use strict';
  const escape=s=>String(s).toWellFormed().replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c]);
  function sheets(v,name){
    const {report,ground,spectrum,review}=v;
    const design=v.stability?'Elastik statika / '+(name||'Nomsiz loyiha'):name;
    // Keep the model note on H sheets even for long project names.
    const label=Array.from(name||'Nomsiz loyiha');
    const mixed=v.stability?'Elastik statika · bikr tayanchli spektr / '+
      (label.length>32?label.slice(0,31).join('')+'…':label.join('')):name;
    return [...JeyaWorking.sheets(report,ground,design,v.rc),
      ...JeyaSitePages.sheets(report,ground,spectrum,review,mixed,v.rc),
      ...(v.rc?JeyaPadPages.sheets(v,design):[]),
      ...(v.stability?JeyaStabPages.sheets(v,name):[]),
      ...(v.joint?JeyaJoint.sheets(v,name):[])];
  }
  function html(pages,name){
    return '<!doctype html><html lang="uz"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<title>'+escape(name)+' · Zamin va konstruksiyalar</title><style>'+
      '@page{size:A3 landscape;margin:0}body{margin:0;background:#dce5e1}article{max-width:420mm;margin:24px auto;background:white;box-shadow:0 2px 15px #082f261a}'+
      'article>svg{width:100%;height:auto;display:block}@media print{article,body{margin:0;background:white;box-shadow:none}article{break-inside:avoid;width:420mm}'+
      'article>svg{width:420mm;height:297mm}article+article{break-before:page}}</style><body>'+
      pages.map(s=>'<article>'+s.svg+'</article>').join('')+'</body></html>';
  }
  // Preserve the original V columns. Append pad-only fields for studies that
  // include RC, without reusing the drift, displacements or service forces.
  const padFields={
    combo:'Kombinatsiya',coefG:'G koeff.',coefQ:'Q koeff.',coefX:'X koeff.',coefY:'Y koeff.',
    contact:'To‘liq tutashuv',force:'F (kN)',mx:'Kontur Mx (kN·m)',my:'Kontur My (kN·m)',
    tau:'τ (MPa)',punch:'Bosib ezish nisbati',controlP:'Bosib ezishni belgilovchi yuk',
    v:'V (kN/m)',shear:'Kesilish nisbati',controlV:'Kesilishni belgilovchi yuk',
    inclined:'Qiya kesim nisbati',inclinedAxis:'Qiya kesim yo‘nalishi',critical:'Qiya kesim c (m)',
    controlI:'Qiya kesimni belgilovchi yuk',strut:'Siqilgan tasma nisbati',controlS:'Tasmani belgilovchi yuk',
    xb:'X past (kN·m/m)',yb:'Y past (kN·m/m)',xt:'X tepa (kN·m/m)',yt:'Y tepa (kN·m/m)',
    service:'Xizmat yuki',draw:'Sterjenlar chizildi',axis:'Yo‘nalish',face:'To‘r',depth:'Ishchi balandlik (mm)',
    moment:'Talab M (kN·m/m)',capacity:'Qarshilik M (kN·m/m)',required:'Talab As (mm²/m)',
    provided:'Tanlangan As (mm²/m)',dia:'Diametr (mm)',spacing:'Qadam (mm)',count:'Soni (dona)',
    length:'Bitta sterjen (m)',mass:'Po‘lat massasi (kg)',anchor:'Ankerlash talabi (mm)',available:'Mavjud uzunlik (mm)'
  };
  function padRows(v,add){
    const {rc,report}=v,yes=x=>x==null?null:x?'Ha':'Yo‘q';
    const input=(data,units)=>{
      for(const [id,unit] of Object.entries(units))add({type:'PT · kirish',id,unit,value:data[id]});
    };
    add({type:'PT · kirish',id:'blinding',name:'Beton tayyorlov qatlami',value:yes(rc.config.blinding)});
    input(rc.config,{cover:'mm',dia:'mm',pitch:'mm',minRatio:'ulush',rbt:'MPa',xiLimit:'ulush',shearLimit:'MPa'});
    input(report.params,{fcd:'MPa',fyd:'MPa',density:'kN/m³'});
    input(report.frame,{cw:'m',cd:'m'});
    for(const [id,unit] of Object.entries({dx:'mm',dy:'mm',d:'mm',ux:'m',uy:'m'}))
      add({type:'PT · kontur',id,unit,value:rc[id]});
    add({type:'PT · jami',name:'Chizilgan tagliklar',value:rc.drawn,unit:'dona',count:rc.bars,mass:rc.mass,
      source:'Faqat chizilgan to‘g‘ri sterjenlar. Qo‘shimcha ilgak va ulashlar kiritilmagan.'});
    const combos=new Map(report.combos.map(c=>[c.id,c]));
    for(const c of combos.values())
      add({type:'PT · yuk',combo:c.id,coefG:c.G,coefQ:c.Q,coefX:c.X,coefY:c.Y});
    for(const p of rc.pads){
      const tag={id:p.id,name:p.label};
      add({...tag,type:'PT · natija',x:p.x,y:p.y,source:p.issues.join(' '),
        service:p.serviceOK?'Kiritilgan chegaralarda':'Tekshiring',draw:yes(p.draw),
        punch:p.punch,shear:p.shear,controlP:p.controlP,controlV:p.controlV,
        inclined:p.inclined,controlI:p.controlI,strut:p.strut,controlS:p.controlS,mass:p.draw?p.mass:null});
      for(const c of p.cases){
        const [rx,ry,rz,rmx,rmy,rmz]=combos.get(c.id).reactions[p.id];
        add({...c,...tag,type:'PT · hisob',combo:c.id,contact:yes(c.contact),rx,ry,rz,rmx,rmy,rmz});
      }
      if(p.draw)for(const bar of p.lines)add({...bar,...tag,type:'PT · armatura',source:bar.key.toUpperCase(),
        face:bar.face==='bottom'?'Pastki':'Yuqori'});
    }
  }
  // Do not reuse the service pressure limit (bearing, kPa) or bar moment
  // capacity (capacity, kN m/m) for support resistance or utilisation.
  const stabilityFields={
    H:'H (kN)',uz:'uz (mm)',rotX:'θx (rad)',rotY:'θy (rad)',rotZ:'θz (rad)',
    gravity:'Faqat vertikal yuklar',delta:'Yuk og‘ishi δ (°)',bEff:'b′ (m)',lEff:'l′ (m)',
    ng:'Nγ',nq:'Nq',nc:'Nc',eta:'η',xg:'ξγ',xq:'ξq',xc:'ξc',nu:'Nu (kN)',
    resistance:'γc Nu / γn (kN)',utilization:'Yuk ko‘tarish nisbati',
    slide:'Sirpanish nisbati',edgeX:'X chet nisbati',edgeY:'Y chet nisbati',
    controlB:'Yuk ko‘tarishni belgilovchi yuk',controlSld:'Sirpanishni belgilovchi yuk',
    controlX:'X chetni belgilovchi yuk',controlY:'Y chetni belgilovchi yuk',
    columnId:'Ustun belgisi',role:'Tugun sterjeni',clear:'Yuqori to‘rgacha sof oraliq (mm)',
    pedestal:'Ustun osti kesimi nisbati',controlStem:'Ustun ostini belgilovchi yuk'
  };
  function stabilityRows(v,add){
    const {stability:s,ground:g,report:r,joint}=v,c=s.config;
    const yes=x=>x==null?null:x?'Ha':'Yo‘q';
    const fields=(type,data,units)=>{
      for(const [id,unit] of Object.entries(units))add({type,id,unit,value:data[id]});
    };
    add({type:'ZT · model',source:'Statik hisob elastik tayanchlarda. Spektr alohida bikr tayanchlarda. Maksimumlar qo‘shilmaydi.'});
    add({type:'ZT · usul',source:'ShNQ 2.02.01-24, 141, 142 va 150-bandlar. Yuk ko‘tarish faqat G, Q uchun. Seysmik yuk ko‘tarish hisoblanmadi.'});
    add({type:'ZT · cheklov',source:'Sirpanish va chetga ag‘darilish soddalashtirilgan. Bo‘sh katak hisoblanmagan yoki qo‘llanmaydi.'});
    add({type:'ZT · manba',source:c.source,id:'confirmed',value:yes(c.confirmed)});
    fields('ZT · kirish',c,{mode:'',ks:'kN/m³',kh:'kN/m³',phi:'°',cohesion:'kPa',friction:'°',soilType:'',category:''});
    fields('ZT · zamin',g,{area:'m²',overburden:'kPa',pore:'kPa',addWeight:'kN'});
    fields('ZT · hisobiy',s,{ks:'kN/m³',kh:'kN/m³',gammaC:'ulush',gammaN:'ulush',gamma:'kN/m³',preload:'kN'});
    s.k.forEach((value,i)=>add({type:'ZT · prujina',id:['kx','ky','kz','krx','kry','krz'][i],
      unit:i<3?'kN/m':'kN·m/rad',value}));
    const fixed=new Map(s.fixed.combos.map(a=>[a.id,a])),elastic=new Map(r.combos.map(a=>[a.id,a]));
    const reaction=([rx,ry,rz,rmx,rmy,rmz])=>({rx,ry,rz,rmx,rmy,rmz});
    for(const [i,p] of s.pads.entries()){
      const tag={id:p.id,name:p.label,x:p.x,y:p.y};
      const f=s.fixedGround.pads[i];
      add({...tag,type:'ZT · bikr xizmat',...reaction(f.reaction),N:f.N,qmax:f.qmax,settlement:f.settlement,
        source:f.issues.join(' ')||'G + λQ'});
      add({...tag,type:'ZT · natija',utilization:p.bearing,slide:p.slide,edgeX:p.edgeX,edgeY:p.edgeY,
        controlB:p.controlB,controlSld:p.controlS,controlX:p.controlX,controlY:p.controlY,
        source:p.issues.join(' ')||'Dastlabki hisob'});
      for(const a of p.cases){
        const combo=a.id,e=elastic.get(combo),[x,y,z,rotX,rotY,rotZ]=e.displacements[p.id];
        add({...tag,type:'ZT · bikr',combo,...reaction(fixed.get(combo).reactions[p.id])});
        add({...tag,type:'ZT · elastik',combo,...reaction(e.reactions[p.id]),
          ux:x*1000,uy:y*1000,uz:z*1000,rotX,rotY,rotZ,
          gravity:yes(a.gravity),N:a.N,H:a.H,Mx:a.Mx,My:a.My,ex:a.ex,ey:a.ey,contact:yes(a.contact),
          delta:a.delta,axis:a.axis,bEff:a.bEff,lEff:a.lEff,ng:a.ng,nq:a.nq,nc:a.nc,
          eta:a.eta,xg:a.xg,xq:a.xq,xc:a.xc,nu:a.nu,
          resistance:a.capacity,utilization:a.bearing,slide:a.slide,edgeX:a.edgeX,edgeY:a.edgeY,
          source:a.issues.join(' ')});
      }
    }
    if(!joint)return;
    fields('TU · kirish',r.frame,{cover:'mm',columnDia:'mm',tieDia:'mm',spacing:'mm'});
    fields('TU · kirish',r.params,{gap:'mm',minRatio:'ulush'});
    add({type:'TU · jami',value:joint.drawn,unit:'dona',mass:joint.mass,source:'Faqat chizilgan tugunlar. Ustun sterjenining qo‘shimcha qismi va xomutlar. Ilgaklar va ulashlar hisobga olinmagan.'});
    for(const p of joint.pads){
      const tag={id:p.id,name:p.label,columnId:p.columnId};
      add({...tag,type:'TU · natija',draw:yes(p.draw),anchor:p.anchor,available:p.available,clear:p.clear,
        pedestal:p.ratio,controlStem:p.control,source:p.issues.join(' ')});
      if(p.draw)for(const bar of p.lines)add({...tag,type:'TU · armatura',role:bar.role==='main'?'Bo‘ylama':'Xomut',
        count:bar.count,dia:bar.dia,length:bar.length,spacing:bar.spacing,mass:bar.mass});
    }
  }
  // A single typed table. User-entered strings are emitted as inert Excel text.
  function csv(v){
    function cell(x){
      if(x==null)return '';
      if(typeof x==='number'){
        if(!Number.isFinite(x))throw Error('Jadvalda sonli qiymat xatosi.');
        return String(+x.toPrecision(11)).replace('.',',');
      }
      const s=String(x).replace(/[\r\n\t]/g,' ').replaceAll('"','""');
      return '"'+(/^\s*[=+\-@]/.test(s)?"'":'')+s+'"';
    }
    const {ground:g,spectrum:s,review:r}=v;
    const names={type:'Bo‘lim',id:'Belgi',name:'Nomi',source:'Manba yoki izoh',value:'Qiymat',unit:'Birlik',
      thickness:'Qatlam (m)',gamma:'γ (kN/m³)',gammaSat:'γsat (kN/m³)',modulus:'M (MPa)',bearing:'Ruxsat (kPa)',
      x:'X (m)',y:'Y (m)',N:'N (kN)',Mx:'Mx (kN·m)',My:'My (kN·m)',ex:'ex (m)',ey:'ey (m)',
      qavg:'O‘rtacha (kPa)',qmin:'Minimum (kPa)',qmax:'Maksimum (kPa)',qnet:'Sof (kPa)',settlement:'Cho‘kish (mm)',
      c1:'−X −Y (kPa)',c2:'+X −Y (kPa)',c3:'+X +Y (kPa)',c4:'−X +Y (kPa)',
      period:'T (s)',sa:'Sa (g)',wi:'Wi',massX:'X massa (%)',massY:'Y massa (%)',z:'Sath (m)',
      vx:'Vx (kN)',vy:'Vy (kN)',ux:'ux (mm)',uy:'uy (mm)',dx:'Δx/h (%)',dy:'Δy/h (%)',
      rx:'Rx (kN)',ry:'Ry (kN)',rz:'Rz (kN)',rmx:'RMx (kN·m)',rmy:'RMy (kN·m)',rmz:'RMz (kN·m)'};
    if(v.rc)Object.assign(names,padFields);
    if(v.stability)Object.assign(names,stabilityFields);
    const keys=Object.keys(names),rows=[],add=o=>rows.push(keys.map(k=>cell(o[k])).join(';'));
    add(names);
    add({type:'Maydon',name:r.site,source:'Eskiz. Qurilish uchun yaroqsiz. Spektral maksimumlar alohida, ishorasiz.'});
    add({type:'Geologiya',source:r.geologySource});
    add({type:'Spektr',name:s.config.method,source:r.spectrumSource,vx:s.baseX,vy:s.baseY,massX:s.massX*100,massY:s.massY*100});
    for(const source of v.warnings)add({type:'Nazorat',source});
    for(const [id,unit] of Object.entries({depth:'m',width:'m',length:'m',thickness:'m',water:'m',liveFactor:'ulush',limit:'mm'}))
      add({type:'Taglik',id,value:g.config[id],unit});
    for(const [id,unit] of Object.entries({damping:'ulush',count:'dona',target:'ulush'}))add({type:'Spektr',id,unit,value:s.config[id]});
    for(const id of ['region','soil'])add({type:'Wi',id,value:r[id]||null});
    g.config.layers.forEach((l,i)=>add({type:'Qatlam',id:i+1,...l}));
    for(const p of g.pads){
      const [c1,c2,c3,c4]=p.corners,[rx,ry,rz,rmx,rmy,rmz]=p.reaction;
      add({...p,type:'Poydevor',name:p.label,source:p.issues.join(' ')||'G + λQ',c1,c2,c3,c4,rx,ry,rz,rmx,rmy,rmz});
      p.contributions.forEach((x,i)=>add({type:'Cho‘kish',id:p.label,name:g.config.layers[i].name,value:x,unit:'mm'}));
    }
    if(v.rc)padRows(v,add);
    if(v.stability)stabilityRows(v,add);
    for(const [period,sa] of s.config.points)add({type:'T Sa',period,sa});
    s.modes.forEach((m,i)=>add({...m,type:'Shakl',id:m.index,massX:m.massX*100,massY:m.massY*100,vx:m.baseX,vy:m.baseY,wi:r.factors[i]?.value}));
    for(const l of s.levels)add({...l,type:'Qavat',id:l.floor,dx:l.driftX*100,dy:l.driftY*100});
    for(const axis of ['X','Y'])for(const [id,[rx,ry,rz,rmx,rmy,rmz]] of Object.entries(s.reactions[axis]))
      add({type:'Spektr · '+axis,id,rx,ry,rz,rmx,rmy,rmz,source:'Ishorasiz maksimumlar. Jamlanmaydi.'});
    for(const e of r.items)add({type:'Me’yor',id:e.code,name:e.title,source:e.url,value:e.checked?'O‘qildi':'Ko‘rilmagan'});
    return '\uFEFF'+rows.join('\r\n')+'\r\n';
  }

  // Separate analysis alternative. Building-local axes in metres, CAD Y up.
  // Preserve true bar Z coordinates. Every line is linked to its source by XDATA.
  const matLayers={xb:30,yb:40,xt:150,yt:160};
  function padSteel(rc,pads,line,mark){
    const same=(a,b)=>Math.abs(a-b)<1e-8,cover=rc.config.cover/1000;
    const check=ok=>{if(!ok)throw Error('Taglik va armatura ma’lumotlari mos emas. Hisobni yangilang.')};
    check(rc.pads.length===pads.length);
    for(const [i,p] of rc.pads.entries()){
      const t=pads[i];
      check(p.id===t.id&&p.label===t.label&&same(p.x,t.x)&&same(p.y,t.y));
      if(!p.draw||!p.serviceOK)mark(p.label+' / '+(p.draw?'XIZMAT !':'PT STOP'),
        [p.x,p.y-t.depth*.33,0],Math.min(.13,t.width*.095),'PT_REVIEW');
      if(!p.draw)continue;
      check(p.lines.length===4&&new Set(p.lines.map(b=>b.key)).size===4);
      for(const bar of p.lines){
        const {key,count,dia,z,length}=bar,step=bar.spacing/1000;
        const xBar=bar.axis==='X',bottom=bar.face==='bottom';
        const offset=cover+dia/2000,level=offset+(xBar?0:dia/1000);
        const span=xBar?t.width:t.depth,across=xBar?t.depth:t.width;
        // Recheck the physical extents against the current pad. Bar ends
        // stop at clear cover. First and last bar axes include the radius.
        check(Object.hasOwn(matLayers,key)&&key===(xBar?'x':'y')+(bottom?'b':'t')&&
          Number.isInteger(count)&&count>=2&&step>0&&dia===rc.config.dia&&length>0&&
          same(length+2*cover,span)&&same((count-1)*step+2*offset,across)&&
          same(z,t.bottom+(bottom?level:t.height-level)));
        for(let j=0;j<count;j++){
          const delta=(j-(count-1)/2)*step,dx=xBar?length/2:0,dy=xBar?0:length/2;
          const x=p.x+(xBar?0:delta),y=p.y+(xBar?delta:0);
          line('PT_'+key.toUpperCase(),[x-dx,y-dy,z],[x+dx,y+dy,z],p.id,dia,key.toUpperCase()+'-'+(j+1));
        }
      }
    }
  }
  function jointSteel(v,pads,bars,line,mark){
    const check=ok=>{if(!ok)throw Error('Tugun va ustun armaturasi mos emas. Hisobni yangilang.')};
    const same=(a,b)=>Math.abs(a-b)<1e-8;
    check(v.joint.pads.length===pads.length);
    const columns=new Map(bars.filter(b=>b.floor===1&&b.role==='main').map(b=>[b.memberId,b]));
    for(const [i,p] of v.joint.pads.entries()){
      const t=pads[i];
      check(p.id===t.id&&p.label===t.label&&same(p.x,t.x)&&same(p.y,t.y));
      if(!p.draw){
        mark(p.label+' / TU STOP',[t.x,t.y,0],Math.min(.13,t.width*.095),'TU_REVIEW');
        continue;
      }
      const column=columns.get(p.columnId),groups=JeyaJoint.bars(v,p);
      check(column&&v.rc.pads[i].draw&&p.lines.length===2&&groups.length===2&&
        new Set(groups.map(b=>b.role)).size===2);
      for(const {role,dia,paths} of groups){
        const spec=p.lines.find(b=>b.role===role),main=role==='main';
        check((main||role==='tie')&&spec&&spec.dia===dia&&spec.count===paths.length&&
          (main?dia===column.dia&&column.count===paths.length:dia===v.report.frame.tieDia));
        const endpoints=new Set(),layer=main?'TU_MAIN':'TU_TIE';
        for(const [j,path] of paths.entries()){
          check(path.length===(main?2:5));
          if(main){
            // Each added length must end exactly at a different KR column bar.
            const index=column.paths.findIndex(([base])=>path.some(pt=>base.every((a,k)=>same(a,pt[k]))));
            check(index>=0&&!endpoints.has(index));
            endpoints.add(index);
          }else check(path[0].every((a,k)=>same(a,path.at(-1)[k])));
          let length=0;
          for(let a=1;a<path.length;a++){
            const u=path[a-1],w=path[a];
            length+=Math.hypot(u[0]-w[0],u[1]-w[1],u[2]-w[2]);
            line(layer,u,w,t.id,dia,(main?'M-':'T-')+(j+1));
          }
          check(same(length,spec.length));
        }
      }
    }
  }
  function dxf(v){
    const {report:r,ground:g}=v,{pads,members,bars}=JeyaWorking.geometry(r,g);
    const {width:w,depth:h,floors,levelHeight}=r.building;
    const chunks=[],put=(...a)=>chunks.push(a.join('\r\n'));
    const layers=[['0',7],['KR_GRID',8],['KR_PAD',3],['KR_STEM',4],['KR_REVIEW',1],['KR_MARK',7]];
    if(v.rc){
      layers.push(['PT_REVIEW',1]);
      for(const [mat,color] of Object.entries(matLayers))layers.push(['PT_'+mat.toUpperCase(),-color]);
    }
    if(v.joint)layers.push(['TU_MAIN',-24],['TU_TIE',-140],['TU_REVIEW',1]);
    const group=f=>'KR_'+String(f).padStart(2,'0');
    for(let f=1;f<=floors;f++)for(const [key,color] of [['COLUMN',3],['BEAM',5],['BAR',30],['TIE',32]])
      layers.push([group(f)+'_'+key,key==='BAR'||key==='TIE'?-color:color]);
    let handle=256;
    const next=()=>(handle++).toString(16).toUpperCase();
    const num=x=>{if(!Number.isFinite(x))throw Error('DXF koordinatasi topilmadi.');return +x.toFixed(8)};
    const pos=(k,[x,y,z])=>[k,num(x),k+10,num(-y),k+20,num(z)];
    const pad=Math.max(g.config.width,g.config.length,1);
    put(0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,6,9,'$MEASUREMENT',70,1,
      9,'$EXTMIN',10,-pad,20,-h-pad,30,-g.config.depth,9,'$EXTMAX',10,w+pad,20,pad,30,levelHeight*floors,
      9,'$HANDSEED',5,'SEED',0,'ENDSEC',0,'SECTION',2,'TABLES');
    const table=(name,id,count)=>put(0,'TABLE',2,name,5,id,330,0,100,'AcDbSymbolTable',70,count);
    const rec=(k,owner,t,id=next())=>put(0,k,5,id,330,owner,100,'AcDbSymbolTableRecord',100,t);
    table('LTYPE','1',1);rec('LTYPE','1','AcDbLinetypeTableRecord');
    put(2,'CONTINUOUS',70,0,3,'Solid',72,65,73,0,40,0,0,'ENDTAB');
    table('LAYER','2',layers.length);
    for(const [name,c] of layers){rec('LAYER','2','AcDbLayerTableRecord');put(2,name,70,0,62,c,6,'CONTINUOUS')}
    put(0,'ENDTAB');table('APPID','3',1);rec('APPID','3','AcDbRegAppTableRecord');put(2,'JEYA',70,0,0,'ENDTAB');
    table('STYLE','4',1);rec('STYLE','4','AcDbTextStyleTableRecord');
    put(2,'Standard',70,0,40,0,41,1,50,0,71,0,42,.15,3,'arial.ttf',4,'',0,'ENDTAB');
    const blocks=[['6','*Model_Space'],['7','*Paper_Space']];
    table('BLOCK_RECORD','5',2);
    for(const [id,name] of blocks){rec('BLOCK_RECORD','5','AcDbBlockTableRecord',id);put(2,name)}
    put(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'BLOCKS');
    for(const [id,name] of blocks)put(0,'BLOCK',5,next(),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockBegin',
      2,name,70,0,10,0,20,0,30,0,3,name,1,'',0,'ENDBLK',5,next(),330,id,100,'AcDbEntity',8,'0',100,'AcDbBlockEnd');
    put(0,'ENDSEC',0,'SECTION',2,'ENTITIES');
    function line(layer,a,b,id,diameter,barId){
      put(0,'LINE',5,next(),330,6,100,'AcDbEntity',8,layer,100,'AcDbLine',...pos(10,a),...pos(11,b),
        1001,'JEYA',1000,id,...(diameter?[1040,num(diameter/1000)]:[]),...(barId?[1000,barId]:[]));
    }
    function mark(t,pt,height=.14,layer='KR_MARK'){
      put(0,'TEXT',5,next(),330,6,100,'AcDbEntity',8,layer,100,'AcDbText',...pos(10,pt),
        40,num(height),1,t,7,'Standard',72,1,...pos(11,pt),100,'AcDbText',73,2);
    }
    function box(layer,ring,z,d,id){
      if(d<=0)return;
      for(const [i,a] of ring.entries()){
        const b=ring[(i+1)%ring.length];
        for(const y of [z,z+d])line(layer,[...a,y],[...b,y],id);
        line(layer,[...a,z],[...a,z+d],id);
      }
    }
    r.frame.xs.forEach((x,i)=>{line('KR_GRID',[x,-pad*.8,0],[x,h+pad*.8,0],'X'+(i+1));mark(String(i+1),[x,-pad*.92,0])});
    r.frame.ys.forEach((y,i)=>{line('KR_GRID',[-pad*.8,y,0],[w+pad*.8,y,0],'Y'+(i+1));mark(String.fromCharCode(65+i),[-pad*.92,y,0])});
    for(const t of pads){
      box(t.status==='within'?'KR_PAD':'KR_REVIEW',t.points,t.bottom,t.height,t.id);
      box('KR_STEM',t.stem,t.stemBottom,t.stemHeight,t.id);
      mark(t.label+(t.status==='review'?' !':''),[t.x,t.y+t.depth*.33,0],Math.min(.18,t.width*.12));
    }
    if(v.rc)padSteel(v.rc,pads,line,mark);
    if(v.joint)jointSteel(v,pads,bars,line,mark);
    for(const m of members)box(group(m.floor)+'_'+m.kind.toUpperCase(),m.points,m.z,m.height,m.id);
    for(const b of bars)for(const p of b.paths)for(let i=1;i<p.length;i++)
      line(group(b.floor)+(b.role==='main'?'_BAR':'_TIE'),p[i-1],p[i],b.memberId,b.dia);
    const model=v.stability?'KR + PT + TU / ELASTIK STATIKA':'KR';
    mark('JEYA / '+model+' / ESKIZ - QURILISH UCHUN YAROQSIZ / m',[w/2,h+pad*.94,0],Math.min(.18,w/60));
    put(0,'ENDSEC',0,'EOF','');
    return chunks.join('\r\n').replace('SEED',next());
  }

  // Uncompressed UTF-8 ZIP records, usable from file:// and offline.
  const crcTable=Uint32Array.from({length:256},(_,i)=>{
    for(let k=0;k<8;k++)i=i&1?0xedb88320^(i>>>1):i>>>1;
    return i;
  });
  function zip(entries){
    const data=[],directory=[],enc=new TextEncoder();
    const le=(...fields)=>new Uint8Array(fields.flatMap(([n,len])=>Array.from({length:len},(_,i)=>n>>>(8*i)&255)));
    const a=v=>[v,2],b=v=>[v,4];
    let bytes=0,central=0;
    for(const [name,content] of entries){
      const label=enc.encode(name),v=enc.encode(content);
      let crc=0xffffffff;
      for(let i=0;i<v.length;i++)crc=crcTable[(crc^v[i])&255]^(crc>>>8);
      const common=[a(20),a(2048),a(0),a(0),a(33),b(~crc),b(v.length),b(v.length),a(label.length),a(0)];
      const header=le(b(0x04034b50),...common);
      const entry=le(b(0x02014b50),a(20),...common,a(0),a(0),a(0),b(0),b(bytes));
      directory.push(entry,label);central+=entry.length+label.length;
      data.push(header,label,v);bytes+=header.length+label.length+v.length;
    }
    return new Blob([...data,...directory,le(b(0x06054b50),a(0),a(0),a(entries.length),a(entries.length),b(central),b(bytes),a(0))],
      {type:'application/zip'});
  }
  function bundle(v,pages,name){
    return zip([['JEYA_A3.html',html(pages,name)],['JEYA_KR.dxf',dxf(v)],['JEYA_Hisob.csv',csv(v)],
      ...pages.map(s=>['A3/'+s.code+'.svg',s.svg])]);
  }
  globalThis.JeyaSiteExport=Object.freeze({csv,html,dxf,sheets,bundle});
})();
