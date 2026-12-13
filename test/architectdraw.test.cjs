'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
for(const m of ['architecture','archcheck','engine','sheets','exports','model','imports'])require('../src/'+m+'.js');

function example(){
  const arch=JeyaArch.defaults();
  arch.outline=[[0,0],[1,0],[1,.7],[.6,.7],[.6,1],[0,1]];
  arch.roof={type:'gable',rise:2.2};
  arch.foundation={type:'strip',depth:.5,width:.35};
  arch.levels[1]={
    rooms:[{id:'r1',name:'Zal & uy',x:.5,y:.5,width:5,depth:5}],
    openings:[
      {id:'d1',kind:'door',edge:4,offset:1,width:1,height:2.2,sill:0,roomId:''},
      {id:'w1',kind:'window',edge:2,offset:.6,width:3,height:1.4,sill:.85,roomId:''},
      {id:'d2',kind:'door',edge:2,offset:1,width:1,height:2.2,sill:0,roomId:'r1'}
    ],
    stairs:[{id:'s1',x:9,y:1,width:1.5,depth:5,steps:16}]
  };
  arch.levels[2]={rooms:[{id:'r2',name:'Kutubxona',x:.5,y:.5,width:4,depth:6}],openings:[],stairs:[]};
  const p={name:'Uy',width:30,depth:40,type:'house',floors:2,rate:0,greenTarget:30,pathWidth:1,
    cad:{1:[{id:'b1',name:'L uy',x:15,y:19,width:14,depth:10,floors:2,levelHeight:3.3,angle:12,arch}]}};
  const m=JeyaEngine.preview(p,1), b=m.items.find(o=>o.kind==='building');
  return {p,m,b};
}
test('Architectural sheets retain a rotated L plan, floor-specific labels and physical section extents',()=>{
  const {p,m,b}=example();
  const a=JeyaSheets.svg(p,m,b),c=JeyaSheets.svg(p,m,b,2);
  assert.match(a,/data-floor="1"/);
  assert.match(a,/Zal &amp; uy/);assert.doesNotMatch(a,/Kutubxona/);
  assert.match(c,/Kutubxona/);assert.doesNotMatch(c,/Zal &amp; uy/);
  assert.match(a,/>123,2 m²</);assert.match(a,/>246,4 m²</);
  assert.match(a,/>23,04 m²</); // 5 × 5 less two internal 100 mm walls on both axes
  assert.match(a,/Burilish 12°/);
  assert.match(a,/data-role="window"/);assert.match(a,/data-role="facade-door"/);
  assert.equal(a.match(/data-role="door"/g).length,2);
  assert.equal(a.match(/data-role="stair"/g).length,17);
  assert.match(c,/data-role="stair-void"/);
  const section=a.slice(a.indexOf('-section-envelope'),a.indexOf('-section-levels'));
  assert.match(section,/data-role="foundation"/);
  assert.match(section,/data-role="roof"/);
  assert.match(section,/>7 000</); // cut at the stair, where the L plan only spans 7 m
  assert.doesNotMatch(a+c,/Infinity|undefined|NaN|<script|href=/);
  assert.throws(()=>JeyaSheets.svg(p,m,b,3));
});

test('Architectural DXF uses local metre entities by floor, rotating the room with its building',async()=>{
  const {p,m,b}=example();
  const dxf=JeyaExport.dxf(p,m);
  const entities=dxf.split('\r\nENTITIES\r\n')[1];
  for(const layer of ['AR_01_WALL','AR_01_DOOR','AR_01_WINDOW','AR_01_ROOM','AR_02_ROOM','AR_02_STAIR','AR_ROOF','AR_FOUNDATION'])
    assert.ok(entities.includes('\r\n8\r\n'+layer+'\r\n'),layer);
  const first=entities.split('\r\n8\r\nAR_01_ROOM\r\n')[1];
  const [x,y]=JeyaArch.world(b,[.5,.5]);
  assert.ok(first.includes('\r\n10\r\n'+(+x.toFixed(9))+'\r\n20\r\n'+(+(40-y).toFixed(9))+'\r\n'));
  assert.ok(!entities.includes('\r\nWALL_INNER\r\n'));
  const {site}=await JeyaIO.read(new File([dxf],'L.dxf'));
  assert.ok(Math.abs(site.area-1200)<1e-6);
});

test('Detailed report and CSV keep room names inert and note model-specific quantities',()=>{
  const {p,m,b}=example();
  b.arch.levels[2].rooms[0].name='<img src=x>';
  const html=JeyaExport.report(p,m);
  assert.match(html,/Zal &amp; uy/);assert.match(html,/&lt;img src=x&gt;/);
  assert.match(html,/ikki nishabli/);assert.match(html,/tasma/);assert.match(html,/>16</);
  assert.match(html,/>23,04</);
  const csv=JeyaExport.quantities(p,m);
  assert.match(csv,/IfcDoor/);assert.match(csv,/IfcWindow/);
  assert.doesNotMatch(csv,/o‘rinlari ayrilmagan/);
});
