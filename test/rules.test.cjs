'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/rules.js');
const {check, validate} = globalThis.JeyaRules;
const box = (x,y,w,h) => [[x,y],[x+w,y],[x+w,y+h],[x,y+h]];
const block = (id,points,height=6,floors=2) => ({kind:'building',id,name:'Korpus '+id,points,height,floors});
const all = {setback:2,gap:3,height:9,coverage:30,far:1,source:'Buyurtmachi topshirig‘i 4.1'};
const get = (result,key) => result.checks.find(c => c.key === key);
const approx = (n,target) => assert.ok(Math.abs(n-target) < 1e-8, n+' vs '+target);

test('Defaults are inactive. Numeric zero remains a limit. Input is sanitized without mutation', () => {
  assert.deepEqual(validate(), {setback:null,gap:null,height:null,coverage:null,far:null,source:''});
  const input = Object.freeze({setback:' 3,5 ',gap:' ',coverage:0,height:'4',far:'.5',source:'  TZ\n 12-b  ',other:3});
  assert.deepEqual(validate(input),{setback:3.5,gap:null,coverage:0,height:4,far:.5,source:'TZ 12-b'});
  const result = check({width:20,depth:30},{items:[block('A',box(2,3,4,5))]});
  assert.deepEqual(result.checks.map(c=>c.key),['setback','gap','height','coverage','far']);
  assert.ok(result.checks.every(c=>c.pass===null && c.limit===null && !c.source));
  assert.deepEqual(result.issues,[]);
  assert.equal(result.metrics.setback,2);
  assert.equal(result.metrics.gap,null);
  assert.equal(result.metrics.height,6);
  approx(result.metrics.coverage,100/30);
  approx(result.metrics.far,40/600);
});

test('Validation rejects invalid types, nonfinite data, ambiguous numeric formats and out-of-bounds values', () => {
  for (const key of ['setback','gap','height','coverage','far']) {
    for (const v of [-1,NaN,Infinity,'Infinity','1e3','1,2.3','6 m',false,{},[]]) assert.throws(()=>validate({[key]:v}));
  }
  for (const rules of [true,[],{coverage:100.1},{gap:100001},{height:10001},{setback:100001},
    {far:1001},{source:'x'.repeat(241)},{source:'a\u0000b'},{source:['TZ']}]) assert.throws(()=>validate(rules));
  assert.equal(validate({coverage:100}).coverage,100);
});

test('Exact rotated distances use edges. Equal limits pass and closest IDs refer to the correct buildings', () => {
  const angle = .73;
  const rotate = points => points.map(([x,y])=>[x*Math.cos(angle)-y*Math.sin(angle)+15,x*Math.sin(angle)+y*Math.cos(angle)+2]);
  const plan = {boundary:rotate(box(0,0,40,20)),items:[
    block('A',rotate(box(3,2,10,15))),block('B',rotate(box(16,5,4,3)),9,3),
    block('C',rotate(box(27,5,6,8))),{kind:'tree',height:25,points:[[0,0]]}
  ]};
  const before = JSON.stringify(plan);
  const result = check({rules:all},plan);
  assert.equal(JSON.stringify(plan),before);
  approx(result.metrics.setback,2);
  approx(result.metrics.gap,3);
  approx(result.metrics.coverage,26.25);
  approx(result.metrics.far,432/800);
  assert.deepEqual(get(result,'gap').ids,['A','B']);
  assert.deepEqual(get(result,'setback').ids,['A']);
  assert.deepEqual(get(result,'height').ids,['B']);
  assert.ok(result.checks.every(c=>c.pass===true && c.source===all.source));
  assert.deepEqual(result.issues,[]);
});

test('Notches, boundary contact, crossing, containment and touching', () => {
  const boundary = [[0,0],[20,0],[20,20],[12,20],[12,8],[8,8],[8,20],[0,20],[0,0]];
  const rule = {rules:{setback:1,gap:1}};
  const near = check(rule,{boundary,items:[block('A',box(3,9,4,4)),block('B',box(12,11,4,4))]});
  assert.equal(near.metrics.setback,0);
  assert.equal(near.metrics.gap,5);
  assert.equal(near.issues.length,1);
  assert.match(near.issues[0].detail,/Korpus B \(B\)/);
  // Both endpoints of a long side can be inside a parcel even as the edge crosses the notch.
  assert.equal(check(rule,{boundary,items:[block('A',box(3,10,13,2))]}).metrics.setback,0);
  assert.equal(check(rule,{boundary,items:[block('A',box(3,3,13,4))]}).metrics.setback,1);
  for (const b of [box(3,3,1,1),box(6,2,2,3),box(3,1,1,6)]) {
    const res = check(rule,{boundary,items:[block('A',box(2,2,4,4)),block('B',b)]});
    assert.equal(res.metrics.gap,0);
    assert.equal(get(res,'gap').pass,false);
    assert.match(res.issues[0].detail,/Korpus A \(A\), Korpus B \(B\)/);
  }
});

test('Coverage and FAR use site area and the engine totals, with zero limits and source-specific warnings', () => {
  const plan = {area:200,builtArea:30,floorArea:70,items:[block('A',box(2,2,5,4)),block('B',box(4,2,5,4),9,3)]};
  const result = check({rules:{coverage:0,far:.3,height:8,source:'TZ 2.1'}},plan);
  assert.equal(result.metrics.coverage,15);
  assert.equal(result.metrics.far,.35);
  assert.equal(result.issues.length,3);
  assert.ok(result.issues.every(i=>i.level==='warn' && i.detail.includes('TZ 2.1') && i.detail.includes('Korpus B (B)')));
  assert.equal(get(result,'gap').pass,null);
});

test('No buildings or partial data yield unknowns only where meaningful, never invented heights', () => {
  const empty = check({rules:all,width:50,depth:20},{items:[{kind:'path',points:box(0,0,10,3)}]});
  assert.deepEqual(empty.metrics,{setback:null,gap:null,height:null,coverage:0,far:0});
  assert.deepEqual(empty.checks.map(c=>c.pass),[null,null,null,true,true]);
  assert.equal(empty.issues.length,3);
  const one = check({rules:all,width:20,depth:20},{items:[{kind:'building',id:'D',name:'Uy',points:box(1,3,6,7)}]});
  assert.equal(one.metrics.height,null);
  assert.equal(one.metrics.far,null);
  assert.equal(one.metrics.gap,null);
  assert.ok(one.issues.every(i=>i.detail.includes('Uy (D)')));
  const bad = check({rules:{setback:1,height:10}},{boundary:box(0,0,10,10),items:[block('D',[[0,1],[2,2],[NaN,5]],NaN)]});
  assert.equal(bad.issues.length,2);
  assert.equal(bad.metrics.setback,null);
  assert.equal(bad.metrics.height,null);
});

test('Generated concepts preserve exact shared area totals across all types', () => {
  require('../src/engine.js');
  for (const type of ['park','house','housing','public','industry','road','district']) {
    const p={type,width:200,depth:150,pathWidth:2.2,floors:3,rules:all};
    for (const plan of JeyaEngine.generate(p)) {
      const result = check(p,plan);
      approx(result.metrics.coverage,100*plan.builtArea/plan.area);
      approx(result.metrics.far,plan.floorArea/plan.area);
      assert.ok(result.checks.every(c=>c.value===null || Number.isFinite(c.value)));
    }
  }
});
