'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const name of ['architecture','archcheck','engine','design','imports','rules','supervisor','store','revision',
  'frame','mep','engineering','space','resistance','analysis','diagrams','studyreport',
  'standards','ground','spectrum','site','sitepages'])require('../src/'+name+'.js');

const project=JeyaSite.demo();
const {report,ground,spectrum,review}=JeyaSite.run(project.cad[1][0]);
const sheets=(g=ground,s=spectrum,v=review,name=project.name)=>JeyaSitePages.sheets(report,g,s,v,name);
const cell=(x,d=2)=>'>'+String(+x.toFixed(d)).replace('.',',')+'</text>';
const safe=svg=>assert.doesNotMatch(svg,/<script|<image|<iframe|<foreignObject|NaN|undefined|Infinity|null|href=/i);

test('Review pages and charts reproduce the calculated site, level, mode and support data as inert SVG',()=>{
  const pages=sheets();
  assert.deepEqual(sheets(),pages);
  assert.deepEqual(pages.map(p=>p.code),['H-01','H-02','H-03','H-04','H-05','H-06','H-07']);
  const [geo,pads,seismic,modes,wi,norms,notes]=pages.map(({svg,code,title})=>{
    assert.match(svg,/^<svg [^>]*width="420mm" height="297mm" viewBox="0 0 420 297"/);
    assert.ok(svg.includes(code)&&svg.includes(title));
    assert.match(svg,/Qurilish uchun yaroqsiz/);
    assert.doesNotMatch(svg,/…/);
    safe(svg);
    return svg;
  });
  for(const [chart,page] of [[JeyaSitePages.profile(ground),geo],[JeyaSitePages.spectrum(spectrum),seismic]]){
    assert.match(chart,/^<svg [^>]*width="720" height="400" viewBox="0 0 720 400"/);
    assert.ok(page.includes(chart));
    safe(chart);
  }
  for(const l of ground.config.layers)assert.ok(geo.includes(l.name));
  for(const p of ground.pads){
    assert.ok(pads.includes('>'+p.label+'</text>')&&pads.includes('>'+p.id+'</text>'));
    assert.ok(pads.includes(cell(p.qmax))&&pads.includes(cell(p.settlement,3)));
    for(const issue of p.issues)assert.ok(notes.includes(issue));
  }
  for(const l of spectrum.levels)assert.ok(seismic.includes(cell(l.vx))&&seismic.includes(cell(l.driftY*100,5)));
  for(const m of spectrum.modes)assert.ok(modes.includes(cell(m.period,6))&&modes.includes(cell(m.sa,6)));
  for(const f of review.factors)assert.ok(wi.includes(cell(f.value,6))&&wi.includes(cell(f.minimum,3)));
  assert.match(wi,/38-band, 9-jadval/);
  assert.match(wi,/39-bandda.*istisno ishlatilmadi/);
  assert.match(wi,/o‘lchovsiz.*Sa .*yuklarga avtomatik qo‘shilmaydi/);
  for(const item of review.items)assert.ok(norms.includes(item.code));
  for(const issue of [...review.notes,...ground.warnings,...report.warnings,...spectrum.warnings])assert.ok(notes.includes(issue));
});

test('No Wi page without both site selections. Missing pressure and settlement remain unavailable',()=>{
  const c=structuredClone(ground.config);
  c.width=20;c.length=20;c.water=100;
  const g=JeyaGround.run(report,c);
  const pages=sheets(g,spectrum,{...review,notes:[],soil:0});
  assert.ok(!pages.some(p=>p.title==='Spektral koeffitsiyentlar'));
  assert.match(pages.at(-1).svg,/Wᵢ.*tanlanmagan/);
  assert.match(pages[0].svg,/kesimdan pastda/);
  assert.match(pages[1].svg,/Kesishuv/);
  assert.match(pages[1].svg,/>—<\/text>/);
  assert.match(pages.at(-1).svg,/10% dan ortig‘i/);
  for(const {svg} of pages)safe(svg);
});

test('Hostile names are encoded and long notes survive line and page breaks',()=>{
  const name='<script>test</script> & "Chinor"';
  const g=structuredClone(ground);
  g.config.layers[0].name='<image /> & Qum';
  const notes=Array.from({length:30},(_,i)=>'Birinchi satr '+i+' '+('M'.repeat(130))+' yakun-'+i+'.');
  const pages=sheets(g,spectrum,{...review,site:'<iframe />',notes,geologySource:'G'.repeat(150)+' oxiri.'},name);
  assert.ok(pages.length>8);
  const all=pages.map(p=>p.svg).join('');
  safe(all);
  assert.match(all,/&lt;script&gt;test&lt;\/script&gt; &amp; &quot;Chinor&quot;/);
  assert.match(all,/&lt;image \/&gt; &amp; Qum/);
  assert.match(all,/oxiri\./);
  const last=pages.filter(p=>p.title==='Hisob bo‘yicha qaydlar').map(p=>p.svg).join('');
  assert.doesNotMatch(last,/…/);
  for(let i=0;i<notes.length;i++)assert.ok(last.includes('yakun-'+i+'.'));
});

test('Continuation tables preserve all values beyond a single A3 page',()=>{
  const g=structuredClone(ground),s=structuredClone(spectrum),v=structuredClone(review);
  const list=(n,f)=>Array.from({length:n},(_,i)=>f(i+1));
  g.config.layers=list(12,i=>({...g.config.layers[0],name:'Qatlam-'+i}));
  g.config.layers[1].name='W'.repeat(48);
  v.items=list(23,i=>({...review.items[0],code:'Me’yor-'+i}));
  g.pads=list(35,i=>({...ground.pads[0],label:'P-'+i}));
  s.levels=list(9,i=>({...spectrum.levels[0],floor:i,vx:4444+i}));
  s.modes=list(48,i=>({...spectrum.modes[0],index:i,period:.123+i*.001}));
  s.config.points=list(256,i=>[(i-1)/50,.1+i*.000001]);
  v.factors=list(48,i=>({...review.factors[0],index:i,raw:.89+i*.001,value:.89+i*.001}));
  const pages=sheets(g,s,v);
  assert.equal(new Set(pages.map(p=>p.code)).size,pages.length);
  const group=title=>pages.filter(p=>p.title===title).map(p=>p.svg).join('');
  assert.ok(group('Muhandislik geologiyasi').includes('W'.repeat(48)));
  assert.match(group('ShNQ va QMQ hujjatlari'),/Me’yor-23/);
  assert.match(group('Grunt qatlamlari'),/Qatlam-12/);
  assert.match(group('Alohida poydevorlar hisobi'),/>P-35</);
  assert.match(group('Qavatlar bo‘yicha spektral javoblar'),/>4453</);
  assert.match(group('Tebranish davrlari va massa ulushlari'),/>0,171</);
  assert.match(group('Spektral koeffitsiyentlar'),/>0,938</);
  const tables=group('Kiritilgan spektr nuqtalari')+group('Modal natijalar va spektr nuqtalari');
  for(const [,sa] of s.config.points)assert.ok(tables.includes(cell(sa,7)));
  for(const {svg} of pages)safe(svg);
});
