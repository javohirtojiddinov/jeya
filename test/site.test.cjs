'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','engine','design','imports','rules','supervisor','store',
  'revision','frame','mep','engineering','space','resistance','analysis','standards','ground','spectrum',
  'site','working','sitepages','siteexport','siteeditor'])require('../src/'+name+'.js');

const p=JeyaSite.demo(),b=p.cad[1][0],v=JeyaSite.run(b);
const draft=project=>JeyaEngineering.create(JeyaRevision.buildings(JeyaEngine.preview(project,1))[0]);
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y);
const reversed=obj=>Object.fromEntries(Object.entries(obj).reverse());

test('Site inputs survive a v6 round trip without saving any computed result',()=>{
  const d=draft(JeyaEngineering.demo());
  const s=JeyaSite.defaults();
  s.checks=[JeyaStandards.entries[0].id];
  d.setSite(s);s.ground.width=123;
  const copy=JSON.parse(JSON.stringify(d.value));
  JeyaArchCheck.validate(copy);
  const e=copy.arch.engineering;
  assert.equal(e.siteStudy.ground.width,2);
  assert.deepEqual(e.analysis,JeyaAnalysis.defaults());
  assert.equal(e.siteStudy.ground.pads,undefined);
  assert.equal(e.siteStudy.spectrum.modes,undefined);
  const calc=JeyaSite.run(copy);
  assert.ok(calc.review.items[0].checked);
  assert.equal(calc.review.factors.length,0);
  d.undo();assert.equal(d.spec.siteStudy,undefined);d.redo();
  d.setFrame(null);
  assert.equal(d.spec.siteStudy,undefined);assert.equal(d.spec.analysis,undefined);
  assert.throws(()=>d.setSite(JeyaSite.defaults()),/karkas/);
  d.undo();assert.deepEqual(d.spec.siteStudy,e.siteStudy);
});

test('Opening and saving unchanged inputs does not create a revision, even after reordering keys',()=>{
  const d=draft(p),s=structuredClone(d.spec.siteStudy);
  s.ground=reversed(s.ground);s.spectrum=reversed(s.spectrum);
  s.ground.layers=s.ground.layers.map(reversed);
  d.setSite(s);
  assert.equal(d.dirty,false);assert.equal(d.undoable,false);
  assert.ok(JeyaSite.run(b,s).warnings.some(t=>t.startsWith('Grunt profili')));
  s.ground.layers[1].bearing=170;
  assert.deepEqual(JeyaSite.changes(d.spec.siteStudy,s),['Zamin va poydevor o‘zgardi']);
  d.setSite(s);assert.ok(d.dirty&&d.undoable);
});

test('Invalid, retired or invented project data cannot enter a frame draft',()=>{
  const d=draft(p);
  for(const change of [{checks:['survey','survey']},{checks:[JeyaStandards.archive[0].id]},
    {results:{}},{region:5},{soil:4},{spectrumSource:'too\nlong'},{site:'a'.repeat(161)},
    {ground:{...v.settings.ground,settlement:0}},{spectrum:{...v.settings.spectrum,count:0}}])
    assert.throws(()=>d.setSite({...v.settings,...change}));
  assert.equal(d.dirty,false);
  const r=structuredClone(b);delete r.arch.engineering.analysis;
  assert.throws(()=>JeyaArchCheck.validate(r));
});

test('Table 9 respects region, I–II / III grouping, interpolation and §38 minima',()=>{
  const wi=JeyaSite.coefficient;
  for(let region=1;region<=4;region++){
    close(wi(0,region,3).value,.4);
    close(wi(2,region,1).value,.32);
    close(wi(5,region,3).value,.4);
    for(let i=0;i<=40;i++)assert.deepEqual(wi(i/20,region,1),wi(i/20,region,2));
  }
  close(wi(.05,4,1).value,.92);close(wi(.2,3,2).value,1.09);
  assert.deepEqual(wi(.075,2,3),{raw:.515,minimum:.4,value:.515,interpolated:true});
  close(wi(2,3,3).raw,.27);
  for(const bad of [[-1,1,1],[NaN,1,1],[1,0,2],[1,1,4]])assert.throws(()=>wi(...bad));
});

test('Reference Wi, spectral maxima, footing loads and static section decisions remain separate',()=>{
  const alternate=JeyaSite.run(b,{...v.settings,soil:3,region:4});
  assert.notDeepEqual(alternate.review.factors,v.review.factors);
  assert.deepEqual(alternate.spectrum,v.spectrum);
  const s=structuredClone(v.settings);
  s.spectrum.points=s.spectrum.points.map(([t,sa])=>[t,sa*2]);
  const high=JeyaSite.run(b,s);
  close(high.spectrum.baseX,2*v.spectrum.baseX);
  assert.deepEqual(high.ground,v.ground);
  assert.deepEqual(high.report.suggestion,v.report.suggestion);
  assert.ok(high.warnings.some(t=>t.includes('25 ta element')));
  const low=JeyaSite.run(b,{...s,spectrum:{...s.spectrum,count:6}});
  assert.ok(low.spectrum.massY<.9&&low.spectrum.warnings.length);
  assert.deepEqual(v.ground.pads.filter(t=>t.status==='review').map(t=>t.label),['P-5']);
  close(v.ground.maxPressure,163.880361);close(v.ground.maxSettlement,10.809571);
});

test('Spectrum input supports decimal commas, CSV, TSV and optional headings',()=>{
  const read=JeyaSiteEditor.points;
  for(const str of ['T (s);Sa (g)\n0;0,4\n2,5;0,1','T,Sa\n0,0.4\n2.5,0.1','0\t0.4\n2,5  0,1'])
    assert.deepEqual(read(str),[[0,.4],[2.5,.1]]);
  for(const str of ['1;','0 1 2','0,3;NaN','0;Infinity','x'.repeat(24001)])assert.throws(()=>read(str));
});

test('Static HTML, CSV, DXF and ZIP preserve units, warnings and markups without executable input',async()=>{
  const name='</title><script>0</script>';
  const data=JeyaSite.run(b,{...v.settings,site:'=1+2',geologySource:'@file',spectrumSource:name});
  const pages=JeyaSiteExport.sheets(data,name);
  assert.equal(pages.length,12);
  for(const page of pages){
    assert.match(page.svg,/Qurilish uchun yaroqsiz/);
    assert.doesNotMatch(page.svg,/<script|NaN|undefined|Infinity/i);
  }
  const html=JeyaSiteExport.html(pages,name);
  assert.doesNotMatch(html,/<script/i);assert.match(html,/A3 landscape/);
  assert.equal(html.split('<article>').length,13);
  const csv=JeyaSiteExport.csv(data);
  assert.ok(csv.startsWith('\ufeff')&&csv.includes("'=1+2")&&csv.includes("'@file"));
  assert.match(csv,/163,88036/);assert.match(csv,/P-5/);
  const dxf=JeyaSiteExport.dxf(data);
  for(const layer of ['KR_PAD','KR_REVIEW','KR_02_BAR','KR_01_TIE'])assert.ok(dxf.includes(layer));
  assert.match(dxf,/\$INSUNITS\r\n70\r\n6\r\n/);
  const zip=Buffer.from(await JeyaSiteExport.bundle(data,pages,name).arrayBuffer());
  assert.equal(zip.readUInt32LE(0),0x04034b50);
  assert.equal(zip.readUInt32LE(zip.length-22),0x06054b50);
  assert.equal(zip.readUInt16LE(zip.length-12),15);
  for(const item of ['A3/KR-01.svg','A3/H-07.svg',csv,html,dxf])assert.ok(zip.includes(item));
});
