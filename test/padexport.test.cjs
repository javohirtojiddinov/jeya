'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','padrc','site',
  'working','sitepages','padpages','siteexport'])require('../src/'+key+'.js');

const project=JeyaSite.padDemo(),b=project.cad[1][0],v=JeyaSite.run(b);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' ≠ '+b);

// Interpret the files as a consumer would. CSV permits delimiters within quoted
// text, and DXF XDATA uses two distinct occurrences of group code 1000.
function records(csv){
  const rows=csv.slice(1).trimEnd().split('\r\n').map(row=>{
    const fields=[];
    for(const [,field] of (row+';').matchAll(/("(?:[^"]|"")*"|[^;"]*);/g))
      fields.push(field.startsWith('"')?field.slice(1,-1).replaceAll('""','"'):field);
    return fields;
  });
  const keys=rows.shift();
  assert.equal(new Set(keys).size,keys.length);
  return rows.map(row=>{
    assert.equal(row.length,keys.length);
    return Object.fromEntries(keys.map((k,i)=>[k,row[i]]));
  });
}
const decimal=s=>s===''?null:Number(s.replace(',','.'));
function entities(dxf){
  const entries=[],pairs=dxf.split('0\r\nSECTION\r\n2\r\nENTITIES\r\n')[1].trimEnd().split('\r\n');
  for(let i=0;i<pairs.length;i+=2){
    const code=pairs[i],value=pairs[i+1];
    if(code==='0')entries.push({});
    const e=entries.at(-1);
    if(code==='1000'&&e[1000])e.tag=value;
    else e[code]=value;
  }
  return entries.filter(e=>e[8]?.startsWith('PT_'));
}

test('VI CSV includes all signed combinations, contour actions, service flags and scheduled mats',()=>{
  const rows=records(JeyaSiteExport.csv(v)),select=key=>rows.filter(r=>r['Bo‘lim']==='PT · '+key);
  const cases=select('hisob'),summary=select('natija'),steel=select('armatura');
  assert.equal(select('yuk').length,v.report.combos.length);
  assert.equal(cases.length,v.rc.pads.length*v.report.combos.length);
  assert.equal(summary.length,v.rc.pads.length);
  assert.equal(steel.length,4*v.rc.drawn);
  near(steel.reduce((s,row)=>s+decimal(row['Po‘lat massasi (kg)']),0),v.rc.mass);
  assert.equal(steel.reduce((s,row)=>s+decimal(row['Soni (dona)']),0),v.rc.bars);
  for(const pad of v.rc.pads){
    const row=summary.find(t=>t.Belgi===pad.id);
    assert.equal(row.Nomi,pad.label);
    assert.equal(row['Sterjenlar chizildi'],pad.draw?'Ha':'Yo‘q');
    assert.equal(row['Bosib ezishni belgilovchi yuk'],pad.controlP??'');
    assert.equal(row['Kesilishni belgilovchi yuk'],pad.controlV??'');
    assert.equal(row['Qiya kesimni belgilovchi yuk'],pad.controlI??'');
    assert.equal(row['Tasmani belgilovchi yuk'],pad.controlS??'');
    for(const line of pad.lines){
      const mat=steel.find(r=>r.Belgi===pad.id&&r['Manba yoki izoh']===line.key.toUpperCase());
      near(decimal(mat['Ankerlash talabi (mm)']),line.anchor);
      near(decimal(mat['Mavjud uzunlik (mm)']),line.available);
      near(decimal(mat['Sath (m)']),line.z);
    }
    for(const c of pad.cases){
      const r=cases.find(t=>t.Belgi===pad.id&&t.Kombinatsiya===c.id);
      const combo=v.report.combos.find(t=>t.id===c.id);
      near(decimal(r['Rz (kN)']),combo.reactions[pad.id][2]);
      for(const [key,name] of Object.entries({force:'F (kN)',mx:'Kontur Mx (kN·m)',my:'Kontur My (kN·m)',
        tau:'τ (MPa)',punch:'Bosib ezish nisbati',shear:'Kesilish nisbati',xb:'X past (kN·m/m)',yt:'Y tepa (kN·m/m)',
        inclined:'Qiya kesim nisbati',strut:'Siqilgan tasma nisbati',critical:'Qiya kesim c (m)'})){
        if(c[key]==null)assert.equal(r[name],'');
        else near(decimal(r[name]),c[key]);
      }
    }
  }
});

test('DXF exports individual bars at actual cover, pitch, orientation and four z elevations',()=>{
  const model=JeyaSite.run(b,{...v.settings,ground:{...v.settings.ground,width:2.45,length:2.2}});
  const {rc,ground:{config:g}}=model,cover=rc.config.cover/1000;
  const bars=entities(JeyaSiteExport.dxf(model)).filter(e=>e[0]==='LINE');
  assert.ok(rc.drawn>0);
  assert.equal(bars.length,rc.bars);
  for(const p of rc.pads){
    const here=bars.filter(e=>e[1000]===p.id);
    if(!p.draw){assert.equal(here.length,0);continue}
    assert.equal(new Set(here.map(e=>e.tag)).size,here.length);
    assert.equal(new Set(here.map(e=>e[30])).size,4);
    for(const bar of p.lines){
      const layer='PT_'+bar.key.toUpperCase(),group=here.filter(e=>e[8]===layer),x=bar.axis==='X';
      assert.equal(group.length,bar.count);
      for(const [i,e] of group.entries()){
        assert.equal(e[1001],'JEYA');
        assert.equal(e.tag,bar.key.toUpperCase()+'-'+(i+1));
        near(+e[1040],bar.dia/1000);
        const cross=cover+bar.dia/2000+i*bar.spacing/1000;
        near(+e[10],p.x-g.width/2+(x?cover:cross));
        near(+e[11],x?p.x+g.width/2-cover:+e[10]);
        near(-e[20],p.y-g.length/2+(x?cross:cover));
        near(-e[21],x?-e[20]:p.y+g.length/2-cover);
        near(+e[30],bar.z);near(+e[31],bar.z);
      }
    }
  }
});

test('Blocked pads retain an explicit DXF and CSV review status without any steel quantity',()=>{
  const model=JeyaSite.run(b,{...v.settings,ground:{...v.settings.ground,width:2,length:2}});
  const blocked=model.rc.pads.filter(p=>!p.draw);
  assert.ok(blocked.length);
  const dxf=entities(JeyaSiteExport.dxf(model)),rows=records(JeyaSiteExport.csv(model));
  const open=rows.filter(r=>r['Bo‘lim']==='PT · hisob'&&r['To‘liq tutashuv']==='Yo‘q');
  assert.ok(open.length);
  for(const row of open){
    assert.equal(row['Bosib ezish nisbati'],'');
    assert.equal(row['Qiya kesim nisbati'],'');
    assert.ok(decimal(row['Minimum (kPa)'])<=0);
  }
  for(const p of blocked){
    assert.ok(dxf.some(e=>e[8]==='PT_REVIEW'&&e[1]===p.label+' / PT STOP'));
    assert.ok(!dxf.some(e=>e[1000]===p.id));
    assert.ok(!rows.some(r=>r.Belgi===p.id&&r['Bo‘lim']==='PT · armatura'));
    assert.equal(rows.find(r=>r.Belgi===p.id&&r['Bo‘lim']==='PT · natija')['Po‘lat massasi (kg)'],'');
  }
  const stale=structuredClone(v.rc);
  stale.pads.find(p=>p.draw).lines[0].z+=.03;
  assert.throws(()=>JeyaSiteExport.dxf({...v,rc:stale}),/Taglik/);
});

test('VI appends the PT series to the printable and downloadable album only for RC studies',async()=>{
  const base=JeyaSite.run(JeyaSite.demo().cad[1][0]);
  assert.ok(!JeyaSiteExport.sheets(base,'V').some(s=>s.code.startsWith('PT-')));
  assert.deepEqual(entities(JeyaSiteExport.dxf(base)),[]);
  assert.ok(!JeyaSiteExport.csv(base).includes('PT · '));
  const pages=JeyaSiteExport.sheets(v,project.name),start=pages.findIndex(p=>p.code==='PT-01');
  assert.ok(start>0);
  assert.equal(new Set(pages.map(p=>p.code)).size,pages.length);
  const html=JeyaSiteExport.html(pages,project.name);
  const zip=Buffer.from(await JeyaSiteExport.bundle(v,pages,project.name).arrayBuffer());
  assert.equal(zip.readUInt16LE(zip.length-12),pages.length+3);
  assert.ok(zip.includes(html)&&zip.includes(JeyaSiteExport.csv(v))&&zip.includes(JeyaSiteExport.dxf(v)));
  for(const p of pages.slice(start)){
    assert.match(p.code,/^PT-\d+$/);
    assert.ok(html.includes(p.svg)&&zip.includes('A3/'+p.code+'.svg'));
  }
});
