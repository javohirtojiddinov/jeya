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
  assert.deepEqual(chat('Yashil hududni 72% ga oshir').patch, {greenTarget:72});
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
