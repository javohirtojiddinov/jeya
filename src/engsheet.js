// Engineering coordination sheet. Paper geometry uses physical millimetres.
// Local axes follow the plan editor, X right and Y down, with Z measured up.
(() => {
  'use strict';
  const ink='#193830',pine='#12694f',muted='#506e65',rule='#c9d8d1',white='#fff';
  const beam='#91b9b0',warn='#a53d18',steel='#b44b20',light='#f1f6f3',lime='#c0ef79';
  const clean=v=>String(v??'').toWellFormed().replace(/[\x00-\x1f\ufffe\uffff\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim();
  const esc=v=>clean(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c]);
  const n=v=>{
    if(!Number.isFinite(v))throw Error('Muhandislik o‘lchamlarini tekshiring.');
    return +v.toFixed(6);
  };
  const fmt=(v,d=2)=>n(v).toLocaleString('en-US',{maximumFractionDigits:d}).replaceAll(',',' ').replace('.',',');
  const mm=v=>fmt(v*1000,1);
  const sum=(arr,key)=>arr.reduce((s,o)=>s+o[key],0);
  const group=(role,s,id='')=>'<g data-role="'+role+'"'+(id?' data-id="'+esc(id)+'"':'')+'>'+s+'</g>';
  const box=(x,y,w,h,fill=white,stroke='none',sw=.25)=>
    '<rect x="'+n(x)+'" y="'+n(y)+'" width="'+n(w)+'" height="'+n(h)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+n(sw)+'"/>';
  const line=(x,y,u,v,col=rule,sw=.25,dash='')=>
    '<path d="M'+n(x)+' '+n(y)+'L'+n(u)+' '+n(v)+'" stroke="'+col+'" stroke-width="'+n(sw)+'" fill="none"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const dot=(x,y,r,fill=white,stroke=ink,sw=.3)=>
    '<circle cx="'+n(x)+'" cy="'+n(y)+'" r="'+n(r)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+n(sw)+'"/>';
  const poly=(pts,fill,stroke,sw=.26)=>
    '<polygon points="'+pts.map(([x,y])=>n(x)+','+n(y)).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+n(sw)+'"/>';
  function text(x,y,t,size=3,weight=400,color=ink,anchor='start',width){
    let str=clean(t),fit='';
    if(width){
      const max=Math.max(1,Math.floor(width/(size*.58)));
      if(Array.from(str).length>max)str=Array.from(str).slice(0,max-1).join('')+'…';
      if(str.length*size*.75>width)fit=' textLength="'+n(width)+'" lengthAdjust="spacingAndGlyphs"';
    }
    return '<text x="'+n(x)+'" y="'+n(y)+'" text-anchor="'+anchor+'" font-size="'+size+'" font-weight="'+weight+'" fill="'+color+'"'+fit+'>'+esc(str)+'</text>';
  }
  const mid=(x,y,t,s=3,bold=600,c=ink,width)=>text(x,y,t,s,bold,c,'middle',width);
  const end=(x,y,t,s=3,bold=600,c=ink,width)=>text(x,y,t,s,bold,c,'end',width);
  const move=(x,y,angle,s)=>'<g transform="translate('+n(x)+' '+n(y)+') rotate('+angle+')">'+s+'</g>';
  const dash={water:'',drain:'4 1.2',heat:'6 1.2 1.2 1.2',power:'1.1 1.1',air:'7 1.2'};
  // Use the editor hues at print contrast; line patterns work in grayscale too.
  const colors={water:'#107ab9',drain:'#7947ae',heat:'#c84428',power:'#af7300',air:'#008e79'};
  const service=(x,y,u,v,key)=>line(x,y,u,v,white,1.6)+line(x,y,u,v,colors[key],.85,dash[key]);
  const sectionHead=(y,no,title,caption='')=>text(282,y,no,3,700,pine)+text(291,y,title,3.6,700)+
    end(405,y,caption,2.9,500,muted)+line(282,y+4,405,y+4);
  function ratioFor(w,h){
    const need=1000*Math.max(w/212,h/143);
    for(let unit=1;unit<=1e7;unit*=10){
      for(const k of [1,1.25,1.5,2,2.5,3,4,5,6,7.5]){
        const scale=unit*k;
        if(Number.isInteger(scale)&&scale>=need)return scale;
      }
    }
    throw Error('Reja masshtabini tekshiring.');
  }

  // Keep axis lines for even the densest grid. Suppress dimension text or
  // markers that would intersect, never shift their associated grid axes.
  function axes(arr,len,perp,k,vertical){
    const span=len*k,offset=perp*k;
    let drawing='',last=-Infinity;
    const axisText=(x,y,t)=>vertical?move(x,y,-90,mid(0,1,t,2.8,700,pine)):mid(x,y+1,t,2.8,700,pine);
    for(const [i,v] of arr.entries()){
      const u=v*k;
      drawing+=line(u,-6.5,u,offset+6,muted,.19,'3 1 0.6 1');
      if(u-last>7.3){
        drawing+=dot(u,-10,3.4,white,pine,.32)+axisText(u,-10,vertical?String.fromCharCode(65+i):String(i+1));
        last=u;
      }
      if(!i)continue;
      const prev=arr[i-1]*k,mark=mm(v-arr[i-1]);
      if(u-prev>mark.length*1.8+3)drawing+=mid((u+prev)/2,offset+4,mark,2.6,500,muted);
    }
    const tick=(u,d)=>line(u-.85,d+.85,u+.85,d-.85,ink,.38);
    if(arr.length){
      drawing+=line(arr[0]*k,offset+5.4,arr.at(-1)*k,offset+5.4,muted,.2);
      for(const v of arr)drawing+=tick(v*k,offset+5.4);
    }
    for(const u of [0,span])drawing+=line(u,offset+7,u,offset+13,muted,.2)+tick(u,offset+12);
    return drawing+line(0,offset+12,span,offset+12,muted,.2)+mid(span/2,offset+10.8,mm(len),2.9,700);
  }

  function plan(b,f,frame,members,segments,ratio){
    const k=1000/ratio,w=b.width*k,h=b.depth*k;
    const left=142-w/2,top=146-h/2;
    const xy=([x,y])=>[x*k,y*k];
    const ring=JeyaArch.outline(b).map(xy);
    const inner=JeyaArch.inset(JeyaArch.outline(b),.2).map(xy);
    let s=poly(ring,'#d4ddd9',muted,.38)+poly(inner,white,rule);
    const level=b.arch.levels[f],hosts=new Map([['',JeyaArch.outline(b)]]);
    const labels=[];
    function overlaps(x,y,w,h,items){
      return items.some(r=>{
        const [[x1,y1],,[x2,y2]]=r.points;
        return x1*k<x+w/2&&x2*k>x-w/2&&y1*k<y+h/2&&y2*k>y-h/2;
      })||labels.some(([a,c,d,e])=>2*Math.abs(a-x)<w+d&&2*Math.abs(c-y)<h+e);
    }
    for(const room of level?.rooms||[]){
      const {x,y,width,depth}=room;
      hosts.set(room.id,JeyaArch.rectangle(x,y,width,depth));
      s+=box(x*k,y*k,width*k,depth*k,'none','#a2b6af',.33);
      // Find a free slot for the label. Omit it when every position crosses
      // a member or route, so the engineering geometry always takes priority.
      const rw=width*k,rh=depth*k;
      if(rw<16||rh<11)continue;
      const space=Math.min(rw-4,room.name.length*1.85+4);
      for(const [dx,dy] of [[.5,.5],[.5,.33],[.5,.68],[.33,.5],[.68,.5]]){
        const cx=(x+width*dx)*k,cy=(y+depth*dy)*k;
        if(Math.min(dx,1-dx)*rw<space/2+1)continue;
        if(overlaps(cx,cy,space,5.2,[...members,...segments]))continue;
        labels.push([cx,cy,space,5.2]);
        s+=mid(cx,cy+.9,room.name,2.6,400,muted,space);
        break;
      }
    }
    for(const o of JeyaArch.openings(b,f)){
      const t=o.roomId?.length ? .1 : .2;
      const edge=JeyaArch.edge(hosts.get(o.roomId),o.edge,t);
      const a=o.offset,c=o.offset+o.width;
      const opening=[edge.at(a),edge.at(c),edge.at(c,t),edge.at(a,t)].map(xy);
      s+=poly(opening,white,white,.38);
      if(o.kind==='window')s+=line(...xy(edge.at(a,t/2)),...xy(edge.at(c,t/2)),'#7f9890',.42);
    }
    for(const stair of b.arch.levels[f-1]?.stairs||[]){
      const {x,y,width,depth}=stair;
      s+=box(x*k,y*k,width*k,depth*k,white,'#7f9890')+
        line(x*k,y*k,(x+width)*k,(y+depth)*k,muted,.2,'2 1')+
        line((x+width)*k,y*k,x*k,(y+depth)*k,muted,.2,'2 1');
    }
    for(const stair of level?.stairs||[]){
      const {x,y,width,depth,steps}=stair;
      s+=box(x*k,y*k,width*k,depth*k,light,'#7f9890');
      for(let i=1;i<steps;i++)s+=line(x*k,(y+depth*i/steps)*k,(x+width)*k,(y+depth*i/steps)*k,'#89a49b',.18);
    }
    s+=axes(frame?.xs||[],b.width,b.depth,k,false);
    // Rotate the Y axis in paper space. Its bubbles sit to the right of the
    // building and the dimension chain is on the left.
    s+=move(w,0,90,axes(frame?.ys||[],b.depth,b.width,k,true));
    for(const role of ['beam','column']){
      for(const r of members.filter(o=>o.kind===role)){
        const solid=role==='column';
        const polygon=poly(r.points.map(xy),solid?ink:beam,solid?ink:pine,solid ? .26 : .22);
        const title='<title>'+esc(r.label)+' · '+mm(r.width)+' × '+mm(r.depth)+' mm</title>';
        s+=group(role,title+polygon,r.id);
      }
    }
    // Use the same member marks as the CSV. Keep the centreline of any
    // crossing visible, shifting or omitting the label on a narrow sheet.
    for(const r of members){
      const wide=2+r.label.length*1.55;
      const [[x,y],,[u,v]]=r.points.map(xy);
      const cx=(x+u)/2,cy=(y+v)/2;
      if(r.kind==='column'){
        for(const [a,c] of [[1,1],[-1,1],[1,-1],[-1,-1]]){
          const tx=(a>0?u:x)+a*(wide/2+.7),ty=(c>0?v:y)+c*2.7;
          if(tx-wide/2<0||tx+wide/2>w||ty<2||ty>h-2)continue;
          if(overlaps(tx,ty,wide,4.2,[...members,...segments]))continue;
          labels.push([tx,ty,wide,4.2]);
          s+=box(tx-wide/2,ty-1.8,wide,3.6,light)+mid(tx,ty+.8,r.label,2.3,700,pine);
          break;
        }
      }else{
        const vertical=r.axis==='Y',length=r.length*k;
        if(r.width*k<2.8||length<wide+5)continue;
        for(const offset of [0,.18,-.18]){
          const tx=cx+(vertical?0:offset*length),ty=cy+(vertical?offset*length:0);
          const tag=[tx,ty,vertical?4:wide,vertical?wide:4];
          if(overlaps(...tag,segments))continue;
          labels.push(tag);
          s+=move(tx,ty,vertical?-90:0,mid(0,.8,r.label,2.15,700,ink));
          break;
        }
      }
    }
    for(const seg of segments){
      const [x,y]=xy(seg.start),[u,v]=xy(seg.end);
      const title='<title>'+esc(seg.name)+' · '+fmt(seg.size)+' mm · '+fmt(seg.length,3)+' m</title>';
      const mark=seg.axis==='Z'?dot(x,y,1.6,white,colors[seg.system],.42)+dot(x,y,.55,colors[seg.system],'none'):
        service(x,y,u,v,seg.system);
      s+=group('route-'+seg.system,title+mark,seg.id);
    }
    const scale=10**Math.floor(Math.log10(46/k)),step=[5,2,1].find(r=>r*scale*k<=46.000001)*scale;
    let legend=box(15,241,3.6,3.6,ink)+text(21,244,'Ustun',2.9,600)+
      box(43,241.5,8,2.6,beam,pine)+text(54,244,'Rigel',2.9,600)+
      dot(80,243,1.6,white,muted,.42)+dot(80,243,.55,muted,'none')+text(84,244,'Tik tarmoq',2.9,600)+
      line(115,243,126,243,muted,.25,'3 1 .6 1')+text(129,244,'O‘q chizig‘i',2.9,600);
    const bar=step*k;
    for(let i=0;i<4;i++)legend+=box(269-bar+i*bar/4,241.5,bar/4,1.55,i%2?white:ink,ink,.2);
    legend+=text(269-bar,248,'0',2.6,500,muted)+end(269,248,fmt(step,4)+' m',2.6,600,muted);
    return group('plan',text(15,45,'01',3,700,pine)+text(24,45,f+'-qavat · Karkas va tarmoqlar rejasi',3.8,700)+
      end(269,45,'1:'+fmt(ratio,0),3.2,700)+line(15,49,269,49)+box(15,53,254,181,'#f7f9f8')+
      move(left,top,0,s)+legend+text(15,251,'Mahalliy o‘qlar · Burilish '+fmt(b.angle??0)+'° · O‘lchamlar mm, sathlar m',2.8,400,muted));
  }

  function crossSection(cx,title,width,depth,dia,frame){
    const k=34/Math.max(width,depth),w=width*k,h=depth*k;
    const x=cx-w/2,y=80-h/2;
    const cover=k*frame.cover/1000,tie=k*frame.tieDia/1000,rod=k*dia/1000;
    const centre=cover+tie+rod/2,edge=cover+tie/2;
    let s=mid(cx,59,title+'  /  '+mm(width)+' × '+mm(depth),3.1,700)+
      box(x,y,w,h,'#e3ebe7',muted,.36)+
      box(x+edge,y+edge,w-2*edge,h-2*edge,'none',steel,tie);
    for(const a of [centre,w-centre])for(const b of [centre,h-centre]){
      s+=dot(x+a,y+b,rod/2,ink,'none');
    }
    return group('section',s+mid(cx,103,'4 Ø'+fmt(dia)+' mm',3.5,700,pine));
  }
  function sections(frame){
    let s=sectionHead(45,'02','Armaturalash kesimlari','Sxema · mm');
    if(!frame)return s+text(282,77,'Karkas kiritilmagan',4.2,700)+
      text(282,85,'Ko‘rsatilgan tarmoqlar bino konturiga bog‘langan.',3,400,muted);
    s+=line(343.5,54,343.5,105)+crossSection(312,'Ustun',frame.cw,frame.cd,frame.columnDia,frame)+
      crossSection(375,'Rigel',frame.bw,frame.bh,frame.beamDia,frame);
    return s+box(282,108,123,14,light)+text(285,114,'Xomut Ø'+fmt(frame.tieDia)+' mm',3,700,ink)+
      end(402,114,'Berilgan qadam '+fmt(frame.spacing)+' mm',3,600)+
      text(285,119,'Himoya qatlami '+fmt(frame.cover)+' mm · Ilgak va ulanishlar kiritilmagan.',2.7,400,muted);
  }

  function networks(segments){
    let s=sectionHead(133,'03','Muhandislik tarmoqlari','Qavat bo‘yicha');
    const row=(y,t,r,l,weight=500,color=ink)=>{
      s+=text(297,y,t,2.95,weight,color,'start',51)+end(371,y,r,2.95,weight,color)+end(404,y,l,2.95,weight,color);
    };
    row(143,'Tizim','Yo‘nalishlar','Uzunlik, m',600,muted);
    for(const [index,key] of Object.keys(colors).entries()){
      const matches=segments.filter(a=>a.system===key),y=151+index*8;
      if(index%2===0)s+=box(282,y-5.5,123,8,light);
      s+=service(284,y-1,294,y-1,key);
      row(y,JeyaMEP.systems[key].label,new Set(matches.map(o=>o.routeId)).size,fmt(sum(matches,'length'),3));
    }
    s+=line(282,186,405,186);
    row(192,'Jami',new Set(segments.map(o=>o.routeId)).size,fmt(sum(segments,'length'),3),700,pine);
    return s;
  }

  function schedule(members,bars,issues){
    let s=sectionHead(204,'04','Karkas miqdorlari','Qavat bo‘yicha');
    const row=(y,title,count,concrete,steel,weight=400,color=ink)=>{
      s+=text(282,y,title,3,weight,color)+end(328,y,count,3,weight,color)+
        end(368,y,concrete,3,weight,color)+end(404,y,steel,3,weight,color);
    };
    row(214,'Element','Soni','Beton, m³','Po‘lat, kg',600,muted);
    for(const [kind,y,title] of [['column',221,'Ustun'],['beam',228,'Rigel']]){
      const group=members.filter(o=>o.kind===kind),ids=new Set(group.map(r=>r.id));
      row(y,title,group.length,fmt(sum(group,'volume'),3),fmt(sum(bars.filter(r=>ids.has(r.memberId)),'kg')));
    }
    s+=line(282,231,405,231);
    row(237,'Jami',members.length,fmt(sum(members,'volume'),3),fmt(sum(bars,'kg')),700,pine);
    const color=issues.length?warn:muted;
    return s+box(282,240,123,14,issues.length?'#fff1e9':light)+
      text(285,246,'Ko‘rib chiqiladigan holatlar',3.1,600,color)+end(402,246,issues.length,4,700,color)+
      text(285,251,issues[0]?.message||'Faqat model geometriyasi tekshirildi.',2.6,400,color,'start',116);
  }

  function svg(b,data,floor=1,projectName=''){
    if(!b?.arch||!Number.isInteger(floor)||floor<1||floor>b.floors)throw Error('Chizma uchun mavjud qavatni tanlang.');
    const frame=b.arch.engineering?.frame,ratio=ratioFor(b.width,b.depth);
    const {members,bars,segments,issues}=data;
    const here=r=>r.floor===floor;
    const onFloor=members.filter(here),routes=segments.filter(here);
    const name=clean(projectName)||'Nomsiz loyiha',building=clean(b.name)||'Bino';
    const code='KR–MT / '+String(floor).padStart(2,'0');
    const level=(floor-1)*b.levelHeight;
    const title='Karkas va tarmoqlar';
    const notice='Dastlabki eskiz. Qurilish uchun yaroqsiz.';
    const stamp=box(9,9,402,279,white,ink,.38)+line(9,36,411,36,ink,.36)+line(276,36,276,288)+
      line(276,126,411,126)+line(276,196,411,196)+line(9,257,411,257,ink,.36)+
      box(15,15,15,15,lime)+
      '<path d="M17 20l5.5-3 5.5 3-5.5 3zM17 21.6l2 1.1v1.6l3.5 2 3.5-2v-1.6l2-1.1v4l-5.5 3-5.5-3z" fill="'+ink+'"/>'+
      text(33,22,'JEYA',5.4,700,ink)+text(33,28,'PROJECT',3,600,pine)+line(56,14,56,31)+
      text(63,21.5,name,6,700,ink,'start',248)+text(63,29,building,3.4,500,muted,'start',248)+
      box(323,9,88,27,ink)+text(329,19,'MUHANDISLIK',3.2,700,lime)+end(405,19,'A3',3.2,600,white)+
      text(329,29,title,4.9,600,white)+
      box(15,264,1.2,17,warn)+text(20,268,notice,3.85,700,warn)+
      text(20,275,'Miqdorlar geometrik model bo‘yicha. Armatura diametri va kesimlar loyihachi tomonidan kiritiladi.',3,400,muted)+
      text(20,281,'Yuklar, mustahkamlik, zilzilabardoshlik va tarmoqlarning ishlashini mutaxassis tekshirishi kerak.',3,400,muted)+
      line(347,257,347,288)+text(282,266,'QAVAT SATHI',2.7,600,muted)+
      text(282,276,(level?'+':'±')+level.toFixed(3).replace('.',',')+' m',4.6,700)+
      text(282,282,'Reja 1:'+fmt(ratio,0)+'  ·  A3, 100%',2.9,400,muted)+
      text(353,266,'VARAQ',2.7,600,muted)+text(353,279,code,6.1,700,ink);
    return '<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="297mm" viewBox="0 0 420 297" '+
      'font-family="Arial, sans-serif" role="img" data-floor="'+floor+'">'+
      '<title>'+esc(name)+' · '+esc(building)+' · '+code+'</title><desc>'+notice+' '+title+'</desc>'+
      box(0,0,420,297)+group('stamp',stamp)+plan(b,floor,frame,onFloor,routes,ratio)+
      group('sections',sections(frame))+group('services',networks(routes))+
      group('schedule',schedule(onFloor,bars.filter(here),issues.filter(i=>i.floor==null||here(i))))+'</svg>';
  }

  // Semicolon-delimited, decimal-comma CSV. Untrusted names are always text.
  function cell(v){
    if(typeof v==='number')return String(n(v)).replace('.',',');
    const value=clean(v);
    const lead=/^[\s\u200b-\u200f\uFEFF]*[=+@\-＝＋＠－]/u.test(value)?"'":'';
    return '"'+lead+value.replaceAll('"','""')+'"';
  }
  function csv(b,data){
    const headers=['Bino','Bino ID','Qavat','Tur','Element ID','Nomi','Bog‘langan ID','Soni',
      'Eni (mm)','Bo‘yi (mm)','Diametr (mm)','Birlik uzunligi (m)','Jami uzunlik (m)','Beton (m³)','Po‘lat (kg)',
      'X1 (m)','Y1 (m)','Z1 (m)','X2 (m)','Y2 (m)','Z2 (m)','Yuk (kN/m)','Tayanch reaksiyasi (kN)','Maks. moment (kN·m)','Izoh'];
    const rows=[headers];
    const put=(o,tag,title,id,count,dim,each,volume,kg,coords,forces,note)=>{
      rows.push([b.name,b.id,o.floor,tag,o.id,title,id,count,...dim,each,o.length,volume,kg,
        ...(coords||Array(6).fill('')),...(forces||['','','']),note]);
    };
    const frame=b.arch.engineering?.frame;
    for(const r of data.members){
      const beam=r.kind==='beam';
      const calc=beam?JeyaEngineering.statics(r.length,frame.load):null;
      put(r,beam?'Rigel':'Ustun',r.label,(r.supports||[]).join(' / '),1,[r.width*1000,r.depth*1000,''],
        r.length,r.volume,'',[...r.start,...r.end],calc?[frame.load,calc.reaction,calc.maxMoment]:null,
        beam?'Sof oraliq, ikki oddiy tayanch va tekis yuk. Mustahkamlik tekshirilmagan.':'Geometrik hajm. Qurilish uchun yaroqsiz.');
    }
    for(const r of data.bars)put(r,'Armatura',r.role==='main'?'Bo‘ylama sterjen':'Xomut',r.memberId,
      r.count,['','',r.dia],r.each,'',r.kg,null,null,'Ilgaklar, ankerlash, ustma-ust ulanish va chiqindi kiritilmagan.');
    for(const r of data.segments)put(r,'Tarmoq',r.name,r.routeId,1,[r.size,r.size,''],
      r.length,'','',[...r.start,...r.end],null,JeyaMEP.systems[r.system].label+' · Shartli kvadrat qamrov. Uzunlik o‘q bo‘yicha.');
    for(const issue of data.issues)put(issue,'Nazorat','',issue.otherId,'',['','',''],'','','',null,null,issue.message);
    return '\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')+'\r\n';
  }
  globalThis.JeyaEngSheet=Object.freeze({svg,csv});
})();
