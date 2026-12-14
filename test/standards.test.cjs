'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/standards.js');
const {asOf, entries, archive, domains, search, guidance} = globalThis.JeyaStandards;
const ids = (term, domain) => search(term, domain).map(e => e.id);

test('ShNQ manbalari, sanalari va bandlari har bir hujjatga biriktirilgan', () => {
  const all = [...entries, ...archive];
  assert.equal(new Set(all.map(e => e.id)).size, all.length);
  assert.equal(new Set(all.map(e => e.code)).size, all.length);
  assert.ok(Object.isFrozen(entries) && Object.isFrozen(archive) && Object.isFrozen(domains));
  for (const e of entries) {
    assert.ok(Object.isFrozen(e) && Object.isFrozen(e.replaces));
    assert.equal(e.archived, false);
    assert.match(e.code, /^ShNQ \d\.\d\d\.\d\d-\d\d$/);
    assert.match(e.url, /^https:\/\/lex\.uz\/uz\/docs\/-\d+$/);
    assert.ok(e.title && e.note && e.clause && e.registration && e.order);
    assert.ok(e.issued <= e.effective && e.effective <= asOf);
    assert.ok(domains.includes(e.domain));
    assert.deepEqual(ids(e.code), [e.id]);
  }
});

test('Arxivdagi QMQ raqami uni almashtirgan buyruqqa bog‘langan', () => {
  assert.deepEqual(search(), entries);
  assert.deepEqual(search('', 'Arxiv'), archive);
  assert.ok(archive.length >= 6);
  for (const old of archive) {
    assert.equal(old.state, 'retired');
    assert.equal(old.archived, true);
    assert.equal(old.effective, null);
    assert.match(old.code, /^QMQ /);
    const [next] = search(old.code);
    assert.ok(next.replaces.includes(old.code));
    assert.equal(next.code, old.replacedBy);
    assert.equal(next.effective, old.retiredOn);
    assert.equal(next.url, old.url);
    assert.deepEqual(search(old.code, 'Arxiv'), [old]);
  }
  assert.equal(search('QMQ 2.01.03-19')[0].url, 'https://lex.uz/uz/docs/-8540314');
  assert.equal(search('QMQ 2.01.07-96')[0].effective, '2025-10-01');
});

test('Qidiruv bitta tahrirning raqamini ajratadi va eski yozuvni taniydi', () => {
  for (const query of ['ШНҚ 2.01.03–26', 'ShNQ2010326', '2.01.03', 'ҚМҚ 2.01.03-19 seysmik'])
    assert.deepEqual(ids(query), ['quake']);
  assert.deepEqual(ids('КМК 2.01.07-96'), ['loads']);
  assert.deepEqual(ids('ШНК 1.02.09'), ['survey']);
  assert.deepEqual(ids('2.01'), ['loads','quake','highrise','monitor']);
  assert.deepEqual(ids('ShNQ 2.02'), ['base','piles']);
  assert.deepEqual(ids('263'), ['rc']);
  assert.deepEqual(ids('QMQ 2.01.03-26'), []);
  assert.deepEqual(ids('ShNQ 2.01.03-19'), []);
  assert.deepEqual(ids('2.01.07-26'), []);
});

test('Lotin, kirill va mavzu filtrlari birga ishlaydi', () => {
  assert.deepEqual(ids('қозиқ', 'Poydevor'), ['piles']);
  assert.deepEqual(ids('қозиқ', 'Geologiya'), []);
  assert.deepEqual(ids('qoziq'), ['piles']);
  assert.deepEqual(ids('темир-бетон'), ['rc']);
  assert.deepEqual(ids('конструкция', 'Konstruksiya'), ['rc','corrosion']);
  assert.deepEqual(ids('choʼkish'), ['base']);
  assert.deepEqual(ids('чизмалар'), ['design']);
  assert.deepEqual(ids('зилзила', 'Seysmika'), ['quake', 'highrise']);
  assert.deepEqual(ids('ер ости'), ['corrosion']);
  assert.deepEqual(ids('', 'Begona'), []);
  assert.deepEqual(ids('<script>'), []);
});

test('Spektral hisobda elastik javob va Wᵢ ajratiladi, shakllar soni T₁ ga bog‘liq', () => {
  const messages = (period, n) => guidance({}, {modes:Array.from({length:n}, () => ({period}))}).join(' ');
  assert.match(messages(.4, 2), /Wᵢ.*Sa \(g\)/);
  assert.match(messages(.4, 2), /46–47-bandlar.*reduksiya/);
  assert.doesNotMatch(messages(.4, 2), /45-band/);
  assert.match(messages(.401, 2), /45-band/);
  assert.doesNotMatch(messages(.401, 3), /45-band/);
});

test('Balandlik bo‘yicha qaydlar 40 va 70 m dan oshganda chiqadi', () => {
  const messages = z => guidance({levels:[{z},{z:0}]}).join(' ');
  assert.doesNotMatch(messages(40), /28–29-bandlar/);
  assert.match(messages(40.1), /28–29-bandlar/);
  assert.doesNotMatch(messages(70), /2\.01\.06-25/);
  assert.match(messages(70.1), /2\.01\.06-25/);
});

test('Armatura himoya qatlamida xomut va bo‘ylama sterjen farqlanadi', () => {
  const frame = {cover:15,tieDia:8,columnDia:20,beamDia:16,bh:.25,cw:.22,cd:.22};
  const messages = patch => guidance({frame:{...frame,...patch}}).join(' ');
  assert.doesNotMatch(messages({}), /376-band|378-band/);
  assert.match(messages({cover:14}), /378-band.*15 mm/);
  assert.doesNotMatch(messages({cover:14,bh:.249}), /378-band/);
  assert.match(messages({columnDia:25}), /376-band/);
  assert.match(messages({beamDia:25}), /376-band/);
  assert.match(messages({tieDia:16}), /378-band.*16 mm/);
});

test('Vazirlik katalogidagi kodlar huquqiy holat va hisob ro‘yxatidan ajratilgan',()=>{
  const {catalog}=JeyaStandards;
  assert.equal(catalog.length,139);
  assert.equal(catalog.filter(e=>e.code.startsWith('QMQ')).length,34);
  for(const e of catalog){
    assert.equal(e.state,'unverified');
    assert.deepEqual(search(e.code,'Katalog'),[e]);
    assert.deepEqual(search(e.code),[]);
    assert.match(e.url,/^https:\/\/gov\.uz\/oz\/mc\//);
    assert.ok(!e.id&&!e.effective);
  }
  assert.deepEqual(search('КМК 2.01.03-19','Katalog'),[]);
  assert.equal(search('КМК 3.03.01-98','Katalog')[0].code,'QMQ 3.03.01-98');
  assert.equal(search('чўкувчан','Katalog')[0].code,'QMQ 2.01.09-19');
  assert.equal(search('ШНҚ 2.07.05','Katalog')[0].code,'ShNQ 2.07.05-19');
});
