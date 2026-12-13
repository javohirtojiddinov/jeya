'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','diagrams','studyreport'])require('../src/'+name+'.js');

const b=JeyaEngineering.demo().cad[1][0],r=JeyaAnalysis.run(b),report=JeyaStudyReport;
const decimal=n=>String(n).replace('.',',');
const occurrences=(s,re)=>(s.match(re)||[]).length;

test('The self-contained A3 report includes all forces, section decisions and limitations without executing project text',()=>{
  const name='<script>X</script> & Chinor';
  const pages=report.sheets(r,name),html=report.html(r,name);
  assert.equal(pages.length,4+b.floors);
  assert.equal(occurrences(html,/<article>/g),pages.length);
  assert.match(html,/&lt;script&gt;X&lt;\/script&gt; &amp; Chinor/);
  assert.doesNotMatch(html,/<script|<iframe|NaN|undefined|Infinity|href=|onload=/i);
  for(const page of pages){
    assert.match(page,/^<svg [^>]*width="420mm" height="297mm" viewBox="0 0 420 297"/);
    assert.match(page,/Qurilish uchun yaroqsiz/);
    assert.ok(html.includes(page));
  }
  assert.match(pages[0],/Karkasning siljishi/);
  assert.ok(pages[0].includes(decimal(+r.weight.toFixed(2))+' kN'));
  assert.ok(pages[1].includes(decimal(+(r.levels[0].driftX*100).toFixed(5))));
  assert.match(pages[2],/Tayanch reaksiyalari/);
  for(const m of r.raw.modes)assert.ok(pages[2].includes(decimal(+m.period.toFixed(5))));
  for(const c of r.combos)assert.ok(pages[3].includes('>'+c.id+'</text>'));
  for(const m of r.members)assert.ok(pages[3+m.floor].includes('>'+m.label+'</text>'));
  for(const note of r.warnings)assert.ok(html.includes(note));
});

test('CSV contains every end without inverting the second cut, all reactions, and matching trial station and case',()=>{
  const csv=report.csv(r);
  assert.equal(csv.charCodeAt(0),0xFEFF);
  const [head,...rows]=csv.trim().split('\r\n').map(line=>line.split(';').map(x=>x.replace(/^"|"$/g,'')));
  assert.ok(rows.every(row=>row.length===head.length));
  assert.equal(rows.filter(v=>v[0]==='Tayanch').length,r.combos.reduce((s,c)=>s+Object.keys(c.reactions).length,0));
  for(const kind of ['Boshlanish','Tugash'])assert.equal(rows.filter(v=>v[0]===kind).length,r.members.length*r.combos.length);
  const cell=(row,name)=>Number(row[head.indexOf(name)].replace(',','.'));
  const near=(value,target)=>assert.ok(Math.abs(value-target)<1e-9);
  const m=r.members.find(m=>m.kind==='beam'&&m.design.critical),d=m.design,c=r.combos[0].id;
  const end=rows.find(v=>v[0]==='Tugash'&&v[1]===m.id&&v[2]===c);
  near(cell(end,'My (kN·m)'),m.results[c].end.My);
  near(cell(end,'Vz (kN)'),m.results[c].end.Vz);
  const trial=rows.find(v=>v[0]==='Nomzod'&&v[1]===m.id);
  assert.equal(trial[2],d.critical.caseId);
  near(cell(trial,'Kesim x (m)'),d.critical.x);
  near(cell(trial,'N (kN)'),d.critical.N);
  near(cell(trial,'η'),d.ratio);
  near(cell(trial,'As (mm²)'),d.area);
});

test('Missing capacity, incomplete combinations, no modes, and unsafe spreadsheet warnings remain explicit',()=>{
  const x=structuredClone(r);
  x.canApply=false;x.raw.modes=[];x.suggestion={columnDia:null,beamDia:null};
  for(const m of x.members)Object.assign(m.design,{currentCritical:null,currentOK:false,currentRatio:null,
    critical:null,dia:null,area:null,ratio:null,currentReason:'Tekshiring.',reason:'Diametr topilmadi.'});
  x.warnings=['\u200b=1+2','@cell','<img src=x>'];
  const html=report.html(x),csv=report.csv(x);
  assert.match(html,/Guruh bo‘yicha armaturani qo‘llash yopiq/);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.doesNotMatch(html,/<img|NaN|Infinity|undefined|Davr, s|Umumiy nomzod/);
  assert.match(csv,/"'\u200b=1\+2"/);
  assert.match(csv,/"'@cell"/);
  assert.doesNotMatch(csv,/NaN|Infinity|undefined/);
});

test('Continued tables retain every combination, reaction and dense storey row',()=>{
  const x=structuredClone(r);
  const c=x.combos[0],values=Object.values(c.reactions)[0];
  for(let i=0;i<33;i++)c.reactions['Test-'+i]=values;
  for(let i=0;i<14;i++)x.combos.push({...c,id:'TestC'+i});
  const m=x.members[0];
  for(let i=0;i<30;i++)x.members.push({...m,label:'TestM'+i,id:'Other'+i});
  const html=report.html(x,'Namuna');
  assert.match(html,/>Test-32<\/text>/);
  assert.match(html,/>TestC13<\/text>/);
  assert.match(html,/>TestM29<\/text>/);
  assert.ok(occurrences(html,/<article>/g)>7);
});
