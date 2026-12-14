'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
for(const key of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum','padrc',
  'bearing','stability','site','working','sitepages','padpages','joint','stabpages','siteexport'])require('../src/'+key+'.js');

const project=JeyaSite.stabilityDemo(),b=project.cad[1][0],v=JeyaSite.run(b);
const near=(a,b)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<1e-7*Math.max(1,Math.abs(b)),a+' ≠ '+b);
function table(model){
  const csv=JeyaSiteExport.csv(model);
  const [header,...rows]=csv.slice(1).trimEnd().split('\r\n').map(row=>
    Array.from((row+';').matchAll(/("(?:[^"]|"")*"|[^;"]*);/g),([,field])=>
      field.startsWith('"')?field.slice(1,-1).replaceAll('""','"'):field===''?null:Number(field.replace(',','.'))));
  assert.equal(new Set(header).size,header.length);
  assert.ok(rows.every(r=>r.length===header.length&&r.every(x=>!Number.isNaN(x))));
  return type=>rows.filter(r=>r[0]===type).map(r=>Object.fromEntries(header.map((k,i)=>[k,r[i]])));
}
function steel(model){
  const dxf=JeyaSiteExport.dxf(model),lines=[];
  for(const entity of dxf.split('\r\n0\r\nLINE\r\n')){
    if(!entity.startsWith('5\r\n')||!entity.includes('\r\n8\r\nTU_'))continue;
    const pairs=entity.split('\r\n0\r\n')[0].split('\r\n'),row={};
    for(let i=0;i<pairs.length;i+=2){
      const k=pairs[i];
      row[k==='1000'&&row[k]?'tag':k]=pairs[i+1];
    }
    if(row[8]?.startsWith('TU_'))lines.push(row);
  }
  return {dxf,lines};
}

test('VII CSV distinguishes elastic statics, fixed results and allowable pressures for every combination',()=>{
  const rows=table(v),elastic=rows('ZT · elastik'),fixed=rows('ZT · bikr');
  assert.equal(elastic.length,v.report.combos.length*v.stability.pads.length);
  assert.equal(fixed.length,elastic.length);
  rows('ZT · prujina').forEach((r,i)=>near(r.Qiymat,v.stability.k[i]));
  for(const p of v.stability.pads){
    const summary=rows('ZT · natija').find(r=>r.Belgi===p.id);
    near(summary['Sirpanish nisbati'],p.slide);
    assert.equal(summary['Sirpanishni belgilovchi yuk'],p.controlS);
    for(const c of p.cases){
      const isCase=r=>r.Belgi===p.id&&r.Kombinatsiya===c.id;
      const a=elastic.find(isCase),f=fixed.find(isCase);
      const combo=report=>report.combos.find(k=>k.id===c.id);
      near(a['Rz (kN)'],combo(v.report).reactions[p.id][2]);
      near(a['uz (mm)'],combo(v.report).displacements[p.id][2]*1000);
      near(a['θx (rad)'],combo(v.report).displacements[p.id][3]);
      near(f['Rz (kN)'],combo(v.stability.fixed).reactions[p.id][2]);
      near(a['N (kN)'],c.N);
      near(a['Y chet nisbati'],c.edgeY);
      assert.equal(a['Ruxsat (kPa)'],null);
      assert.equal(a['Qarshilik M (kN·m/m)'],null);
      if(c.gravity){
        near(a['Nu (kN)'],c.nu);
        near(a['γc Nu / γn (kN)'],c.capacity);
        near(a['Yuk ko‘tarish nisbati'],c.bearing);
      }else{
        assert.equal(a['γc Nu / γn (kN)'],null);
        assert.equal(a['Yuk ko‘tarish nisbati'],null);
      }
    }
  }
});

test('TU centre lines use independent layers, physical lengths, bar diameter, pad id and reinforcement mark',()=>{
  const {lines}=steel(v),rows=table(v);
  assert.ok(v.joint.drawn>0);
  near(rows('TU · armatura').reduce((s,r)=>s+r['Po‘lat massasi (kg)'],0),v.joint.mass);
  for(const p of v.joint.pads.filter(p=>p.draw)){
    for(const spec of p.lines){
      const main=spec.role==='main',layer=main?'TU_MAIN':'TU_TIE';
      const group=lines.filter(t=>t[8]===layer&&t[1000]===p.id);
      assert.equal(group.length,spec.count*(main?1:4));
      const lengths=new Map();
      for(const t of group){
        assert.equal(t[1001],'JEYA');near(+t[1040],spec.dia/1000);
        if(main){near(+t[30],p.low);near(+t[31],p.high)}
        else near(+t[30],+t[31]);
        const span=Math.hypot(t[10]-t[11],t[20]-t[21],t[30]-t[31]);
        lengths.set(t.tag,(lengths.get(t.tag)||0)+span);
      }
      assert.equal(lengths.size,spec.count);
      for(const length of lengths.values())near(length,spec.length);
    }
  }
  const joint=structuredClone(v.joint);
  joint.pads.find(p=>p.draw).ux+=.001;
  assert.throws(()=>JeyaSiteExport.dxf({...v,joint}),/Tugun/);
});

test('Unconfirmed soil retains the reason and a review mark without invented capacity, joint quantities or lines',()=>{
  const settings=structuredClone(v.settings);
  settings.stability.confirmed=false;
  settings.stability.source='=SUM(A;B)"';
  const model=JeyaSite.run(b,settings),rows=table(model),{dxf,lines}=steel(model);
  assert.equal(rows('ZT · manba')[0]['Manba yoki izoh'],"'"+settings.stability.source);
  assert.ok(rows('ZT · elastik').every(r=>r['γc Nu / γn (kN)']===null));
  assert.ok(rows('ZT · natija').every(r=>r['Manba yoki izoh']));
  assert.equal(rows('TU · armatura').length,0);
  assert.equal(lines.length,0);
  for(const p of model.joint.pads)assert.ok(dxf.includes(p.label+' / TU STOP'));
});

test('VII printable set and ZIP identify the two support models, legacy exports keep their old columns and layers',async()=>{
  const pages=JeyaSiteExport.sheets(v,project.name);
  const zip=Buffer.from(await JeyaSiteExport.bundle(v,pages,project.name).arrayBuffer());
  assert.equal(zip.readUInt16LE(zip.length-12),pages.length+3);
  assert.equal(new Set(pages.map(p=>p.code)).size,pages.length);
  assert.ok(pages.some(p=>p.code==='ZT-01')&&pages.some(p=>p.code==='TU-01'));
  for(const p of pages){
    if(/^(KR|PT|H)-/.test(p.code))assert.match(p.svg,/Elastik statika/);
    if(p.code.startsWith('H-'))assert.match(p.svg,/bikr tayanchli spektr/);
    if(/^(ZT|TU)-/.test(p.code))assert.ok(zip.includes('A3/'+p.code+'.svg')&&zip.includes(p.svg));
  }
  const old=JeyaSite.run(JeyaSite.padDemo().cad[1][0]);
  assert.doesNotMatch(JeyaSiteExport.csv(old),/ZT · |TU · |Sirpanish nisbati/);
  assert.doesNotMatch(JeyaSiteExport.dxf(old),/TU_MAIN|TU_TIE|TU_REVIEW/);
});
