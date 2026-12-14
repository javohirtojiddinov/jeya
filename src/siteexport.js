/* Portable calculation package. No server, remote assets, or file writer required. */
(() => {
  'use strict';
  const escape=s=>String(s).toWellFormed().replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'})[c]);
  function sheets(v,name){
    const {report,ground,spectrum,review}=v;
    return [...JeyaWorking.sheets(report,ground,name),...JeyaSitePages.sheets(report,ground,spectrum,review,name)];
  }
  function html(pages,name){
    return '<!doctype html><html lang="uz"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1">'+
      '<title>'+escape(name)+' · Zamin va konstruksiyalar</title><style>'+
      '@page{size:A3 landscape;margin:0}body{margin:0;background:#dce5e1}article{max-width:420mm;margin:24px auto;background:white;box-shadow:0 2px 15px #082f261a}'+
      'article>svg{width:100%;height:auto;display:block}@media print{article,body{margin:0;background:white;box-shadow:none}article{break-inside:avoid;width:420mm}'+
      'article>svg{width:420mm;height:297mm}article+article{break-before:page}}</style><body>'+
      pages.map(s=>'<article>'+s.svg+'</article>').join('')+'</body></html>';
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
  function dxf(v){
    const {report:r,ground:g}=v,{pads,members,bars}=JeyaWorking.geometry(r,g);
    const {width:w,depth:h,floors,levelHeight}=r.building;
    const chunks=[],put=(...a)=>chunks.push(a.join('\r\n'));
    const layers=[['0',7],['KR_GRID',8],['KR_PAD',3],['KR_STEM',4],['KR_REVIEW',1],['KR_MARK',7]];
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
    function line(layer,a,b,id,diameter){
      put(0,'LINE',5,next(),330,6,100,'AcDbEntity',8,layer,100,'AcDbLine',...pos(10,a),...pos(11,b),
        1001,'JEYA',1000,id,...(diameter?[1040,num(diameter/1000)]:[]));
    }
    function mark(t,pt,height=.14){
      put(0,'TEXT',5,next(),330,6,100,'AcDbEntity',8,'KR_MARK',100,'AcDbText',...pos(10,pt),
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
    for(const m of members)box(group(m.floor)+'_'+m.kind.toUpperCase(),m.points,m.z,m.height,m.id);
    for(const b of bars)for(const p of b.paths)for(let i=1;i<p.length;i++)
      line(group(b.floor)+(b.role==='main'?'_BAR':'_TIE'),p[i-1],p[i],b.memberId,b.dia);
    mark('JEYA / KR / ESKIZ - QURILISH UCHUN YAROQSIZ / m',[w/2,h+pad*.94,0],Math.min(.18,w/60));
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
