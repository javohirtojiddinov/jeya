'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/supervisor.js');
const {parse, ask, review, intent} = globalThis.JeyaSupervisor;
const project = {name:'Sinov', location:'Qibray', type:'park', width:100, depth:100,
  rate:10000, budget:120000000, greenTarget:60, pathWidth:2, floors:1, approved:false, files:[]};
const plans = [[55, 95], [65, 105], [75, 130]].map(([green, cost], i) => ({
  name:'Reja ' + (i + 1), area:10000, greenArea:green*100, greenPercent:green,
  builtArea:500, pathArea:9000-green*100, waterArea:500, totalCost:cost*1e6, treeCount:100, warnings:[]
}));
const chat = text => ask(text, project, plans, 0);

test('Explicit dimensions, decimal commas, Latin and Cyrillic briefs', () => {
  const expected = {type:'housing', location:'Samarqand', width:200, depth:150,
    floors:5, pathWidth:2.5, greenTarget:50, budget:3e9};
  assert.deepEqual(parse('Samarqandda 200×150 m 5 qavatli turar joy, yo‘lak 2.5 m, 50% yashil hudud, budjet 3 mlrd'), expected);
  assert.deepEqual(parse('Самарқандда 200х150 м 5 қаватли турар жой, йўлак эни 2,5 м, яшил ҳудуд 50%, бюджет 3 миллиард сўм'), expected);
  assert.deepEqual(parse('Qibray tumani, eni 120 m, bo‘yi 80 m, maktab'), {location:'Qibray', width:120, depth:80, type:'public'});
  assert.deepEqual(parse('Yangi shaharcha'), {type:'district'});
  assert.deepEqual(parse('Sanoat korxonasi'), {type:'industry'});
  assert.deepEqual(parse('Avtomobil yo‘li'), {type:'road'});
  assert.deepEqual(parse('Maslahat kerak'), {});
});

test('Areas and unit rates are separate, inferred shapes carry a flag', () => {
  assert.deepEqual(parse('4 sotixli hovli'), {width:20, depth:20, areaOnly:true, type:'house'});
  assert.deepEqual(parse('3 gektar bog‘, 1 ga 800 mln so‘m'), {type:'park', width:Math.sqrt(30000), depth:Math.sqrt(30000), areaOnly:true, rate:80000});
  assert.deepEqual(parse('1 m² 25 000 so‘m'), {rate:25000});
  assert.deepEqual(parse('1 m² narxi 125 ming so‘m, budjet 1 200 000 000 so‘m'), {rate:125000, budget:1200000000});
  assert.deepEqual(parse('4 ga, eni 160 m'), {width:160, depth:250});
  assert.equal(parse('3 ga 2 qavatli uy').rate, undefined);
  assert.deepEqual(parse('10 000 m2'), {width:100, depth:100, areaOnly:true});
  assert.deepEqual(parse('budjet 3 mln dollar'), {});
  assert.deepEqual(parse('2,4 milliard so‘m'), {budget:2400000000});
});

test('Unit prices do not create a new site or displace an imported boundary', () => {
  const imported = {...project,boundary:[[0,0],[100,0],[100,100],[0,100]]};
  for (const text of ['1 ga 800 million','1 ga 800 000 000','1 gektar 0,8 mlrd so‘m',
    '1 m² narxi 80 ming so‘m','80 000 so‘m / 1 m²','800 mln so‘m/ga','1 га 800 миллион сўм']) {
    assert.deepEqual(parse(text),{rate:80000},text);
    assert.deepEqual(ask(text,imported,plans,0).patch,{rate:80000},text);
  }
  assert.deepEqual(parse('3 ga 2 mlrd so‘m'),{areaOnly:true,width:Math.sqrt(30000),depth:Math.sqrt(30000),budget:2e9});
  assert.equal(parse('1 ga 200 tup daraxt').rate,undefined);
});

test('Compound amounts are added once, conflicting prices do not overwrite one another', () => {
  assert.deepEqual(parse('Budjet 1 milliard va 250 million, 1m² narxi 75 ming so‘m'),{budget:1250000000,rate:75000});
  assert.deepEqual(parse('2 mlrd 500 mln 30 ming 200 so‘m'),{budget:2500030200});
  assert.deepEqual(parse('1 ga uchun 1 mlrd 250 mln so‘m'),{rate:125000});
  assert.deepEqual(parse('Budjet 300 mln yoki 500 mln so‘m'),{});
  assert.deepEqual(parse('Budjet 3 mln USD'),{});
  assert.deepEqual(chat('Budjetni 1 mlrd 250 mln so‘m qil').patch,{budget:1250000000});
});

test('Relative edits require a final target and leave the stored project untouched', () => {
  for (const text of ['Budjetni 800 million so‘mga oshir','Budjetni 10% ga kamaytir',
    'Yo‘lakni 2 m ga kengaytir','Yashil hududni 5% ga oshir','Tarifga 5000 so‘m qo‘sh']) {
    assert.deepEqual(parse(text),{},text);
    assert.equal(chat(text).patch,undefined,text);
    assert.match(chat(text).reply,/Yakuniy qiymatni/,text);
  }
  assert.deepEqual(chat('Budjetni 150 mln so‘mgacha oshir').patch,{budget:150000000});
  assert.equal(project.budget,120000000);
});

test('Dates and green subareas are not dimensions or budgets', () => {
  assert.deepEqual(parse('Budjet 14.12.2026'),{});
  assert.deepEqual(parse('Budjet 2026–2030'),{});
  assert.deepEqual(parse('Budjet 2026-yil 2 mlrd 100 mln so‘m'),{budget:2100000000});
  assert.deepEqual(parse('Yashil loyiha uchun budjet 40%'),{});
  assert.deepEqual(parse('Yashil hudud ulushi kamida 52%'),{greenTarget:52});
  assert.equal(chat('Yashil maydon 2000 m²').patch,undefined);
  assert.equal(chat('2000 m² yashil maydon').patch,undefined);
  assert.equal(chat('Qibrayda yashil hudud qancha?').patch,undefined);
  assert.deepEqual(parse('Yashil zona 500 m², jami 2 ga'),{width:Math.sqrt(20000),depth:Math.sqrt(20000),areaOnly:true});
});

test('Offline intent model routes Uzbek queries and falls back on unknown text', () => {
  for (const [query, expected] of [
    ['Тавсия беринг', 'recommend'], ['Xarajat qancha?', 'cost'], ['камчиликлар', 'check'],
    ['Variantlarni solishtiring', 'compare'], ['Qaysi chizmalar kerak?', 'sections'],
    ['Daraxtlar soni qancha?', 'summary'], ['Salom', 'help']
  ]) assert.equal(intent(query), expected, query);
});

test('Review respects targets and excludes malformed layouts', () => {
  const result = review(project, plans, 0);
  assert.equal(result.recommendation, 1);
  assert.ok(result.issues.some(issue => issue.title.includes('Yashil')));
  assert.ok(result.issues.some(issue => issue.detail.includes('tasdiqlanmagan')));
  assert.ok(!result.issues.some(issue => issue.level === 'error'));
  const broken = plans.map(p => ({...p}));
  broken[1].pathArea = NaN;
  const invalid = review(project, broken, 1);
  assert.notEqual(invalid.recommendation, 1);
  assert.ok(invalid.issues.some(issue => issue.level === 'error'));
  assert.equal(review({...project, rate:0}, plans, 0).recommendation, 2);
});

test('Chat offers reversible changes but never approves or replaces GIS geometry', () => {
  assert.deepEqual(chat('Yo‘lak enini 3 m qil').patch, {pathWidth:3});
  assert.deepEqual(chat('Yashil hududni 72% gacha oshir').patch, {greenTarget:72});
  assert.equal(chat('Qavatlar soni 103').patch, undefined);
  assert.equal(chat('Konsepsiyani tasdiqla').patch, undefined);
  assert.equal(chat('Agar 3 ga bo‘lsa?').patch, undefined);
  assert.equal(ask('200x150 m qil', {...project, boundary:[[0,0],[1,2],[0,5]]}, plans, 0).patch, undefined);
  assert.equal(chat('Eng arzonini tanla').index, 0);
  assert.equal(chat('B variantni tanla').index, 1);
  assert.match(chat('B variant necha so‘m?').reply, /Reja 2/);
  assert.equal(chat('Eng yashilini tanla').index, 2);
  assert.match(chat('Variantlarni solishtir').reply, /Reja 1[\s\S]*Reja 2[\s\S]*Reja 3/);
  assert.match(chat('Qaysi variantni tavsiya qilasiz?').reply, /B varianti/);
  assert.equal(project.approved, false);
  assert.equal(project.pathWidth, 2);
});
