'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
const {generate,area,inside} = globalThis.JeyaEngine;
const base = {type:'park',width:200,depth:150,pathWidth:2.5,rate:80000,
  floors:1,greenTarget:60,budget:2500000000};
const approx = (a,b) => assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b);

test('All seven briefs produce three distinct itemised plans and balanced surfaces',()=>{
  for(const type of ['park','house','housing','industry','public','district','road']){
    const plans=generate({...base,type});
    assert.equal(plans.length,3);
    assert.equal(new Set(plans.map(m=>m.name)).size,3);
    assert.equal(new Set(plans.map(m=>m.pathArea)).size,3);
    for(const m of plans){
      assert.equal(new Set(m.items.map(u=>u.id)).size,m.items.length);
      approx(m.area,30000);
      approx(m.area,m.greenArea+m.pathArea+m.waterArea+m.builtArea);
      approx(m.greenPercent,100*m.greenArea/m.area);
      assert.ok(m.greenArea>=0 && m.pathArea>0 && m.waterArea>=0);
      assert.equal(m.builtArea===0,type==='road');
      approx(m.builtArea,m.items.filter(u=>u.kind==='building').reduce((a,b)=>a+area(b.points),0));
      assert.equal(m.totalCost,m.costLines.reduce((a,b)=>a+b.amount,0));
      for(const line of m.costLines) assert.equal(line.amount,Math.round(base.rate*(line.quantity*line.factor)));
      for(const obj of m.items) {
        if(obj.kind==='tree') assert.ok(obj.points.length===1 && obj.radius>0 && obj.height>0);
        else assert.ok(obj.points.length>=3 && area(obj.points)>0);
        for(const p of obj.points) assert.ok(inside(p,m.boundary));
      }
    }
  }
});

test('Park geometry is deterministic with no tree centres on buildings, paths or water',()=>{
  const plans=generate(base);
  assert.deepEqual(plans,generate(base));
  for(const m of plans){
    const planted=m.items.filter(i=>i.kind==='tree');
    assert.ok(m.treeCount>=140);
    assert.equal(m.treeCount,planted.length);
    for(const type of ['bed','plaza','water','path','sport','building'])
      assert.ok(m.items.some(i=>i.kind===type));
    const obstacles=m.items.filter(i=>i.kind!=='tree');
    for(const t of planted) assert.ok(!obstacles.some(u=>inside(t.points[0],u.points)));
  }
});

test('A crossing only contributes its union area; added width changes the estimate',()=>{
  const road={...base,type:'road',width:200,depth:100,pathWidth:2};
  const intersecting=generate(road)[2];
  // Horizontal road and two sidewalks crossed by their vertical counterparts.
  const horizontal=1.75*5+2*1.25*2, vertical=1.35*5+2*2;
  approx(intersecting.pathArea,200*horizontal+100*vertical-horizontal*vertical);
  const wider=generate({...road,pathWidth:3})[2];
  assert.ok(wider.pathArea>intersecting.pathArea && wider.totalCost>intersecting.totalCost);
});

test('Storey changes update height, gross floor area and costs without moving footprints',()=>{
  const p={...base,type:'housing'};
  const single=generate(p)[0], six=generate({...p,floors:6})[0];
  approx(single.floorArea*6,six.floorArea);
  approx(single.builtArea,six.builtArea);
  assert.ok(single.totalCost<six.totalCost);
  approx(single.items.find(i=>i.kind==='building').height*6,six.items.find(i=>i.kind==='building').height);
  assert.equal(generate({...p,rate:0})[0].totalCost,0);
});

test('Concave sites, a narrow notch and a rotated parcel keep whole footprints inside',()=>{
  for(const boundary of [
    [[0,0],[200,0],[200,60],[70,60],[70,150],[0,150],[0,0]],
    [[0,0],[89.99,0],[89.99,120],[90,120],[90,0],[200,0],[200,150],[0,150]],
    [[0,45],[150,0],[180,100],[30,145]],
  ]){
    const before=JSON.stringify(boundary), plans=generate({...base,boundary});
    assert.equal(before,JSON.stringify(boundary));
    for(const m of plans){
      approx(m.area,area(boundary));
      assert.ok(m.warnings.length);
      for(const {points} of m.items) points.forEach((a,k)=>{
        const b=points[(k+1)%points.length];
        for(let j=0;j<10;j++)
          assert.ok(inside(a.map((v,i)=>v+(b[i]-v)*j/10),boundary));
      });
    }
  }
});

test('Invalid boundaries, missing dimensions and degenerate polygons fail explicitly',()=>{
  for(const malformed of [{width:0},{depth:NaN},{width:Infinity},{boundary:[]},
    {boundary:[[0,0],[100,100],[100,10],[5,90]]},{boundary:[[0,0],[12,12],[25,25]]},
    {boundary:[[0,0],[3,NaN],[5,4]]},{boundary:[[0,0],[1,1],[250,10]]}])
    assert.throws(()=>generate({...base,...malformed}),RangeError);
});
