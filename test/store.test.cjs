'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../src/engine.js');
require('../src/supervisor.js');
require('../src/store.js');
const {types, empty, validate, createBook, current, record, open, save} = globalThis.JeyaStore;
const draft = (type='house') => ({...empty(type),name:'Sinov',location:'Qibray'});
const approve = book => {
  const {p,index} = current(book);
  return record(book, structuredClone(p), index, 'Tasdiq', {approve:true});
};

test('All seven project templates produce independent, initially unapproved drafts', () => {
  assert.equal(Object.keys(types).length,7);
  for (const kind of Object.keys(types)) {
    const p = draft(kind);
    validate(p);
    assert.equal(p.type,kind);
    assert.equal(p.approved,false);
    assert.equal(p.rate,0);
    p.files.push({name:'bir.pdf'});
    assert.deepEqual(empty(kind).files,[]);
  }
  const a=createBook(), b=createBook();
  assert.equal(a.active,0);
  assert.equal(a.projects.length,1);
  assert.equal(current(a).p.sample,true);
  assert.notEqual(current(a).p,current(b).p);
});

test('New project and edit snapshots isolate nested geometry, files and existing projects', () => {
  const book=createBook(), sample=structuredClone(current(book));
  const p={...draft(),files:[{name:'bog.kml'}],boundary:[[0,0],[20,0],[20,30],[0,30]]};
  const original=structuredClone(p);
  const created=record(book,p,1,'Yangi loyiha',{newProject:true});
  assert.equal(book.active,1);
  assert.equal(book.projects.length,2);
  assert.deepEqual(current(book),created);
  p.files[0].name='changed';
  p.boundary[0][0]=2;
  p.floors=3;
  record(book,p,2,'Tahrir');
  assert.deepEqual(book.projects[1].history[0].p,original);
  assert.equal(current(book).index,2);
  assert.equal(current(book).p.floors,3);
  book.active=0;
  assert.deepEqual(current(book),sample);
});

test('Approval is specific to one snapshot; edits, switching variants and restoration reset it', () => {
  const book=createBook();
  record(book,{...draft(),approved:true,approvedAt:1},1,'Yangi',{newProject:true});
  assert.equal(current(book).p.approved,false);
  assert.equal(current(book).p.approvedAt,undefined);
  const signed=approve(book);
  assert.equal(signed.p.approved,true);
  assert.equal(signed.p.approvedAt,signed.at);
  const changed=record(book,{...signed.p,width:40},signed.index,'Eni');
  assert.equal(changed.p.approved,false);
  assert.equal(changed.p.approvedAt,undefined);
  approve(book);
  const switched=record(book,current(book).p,2,'Boshqa variant');
  assert.equal(switched.p.approved,false);
  const restored=record(book,signed.p,signed.index,'Tiklash');
  assert.equal(restored.index,1);
  assert.equal(restored.p.width,20);
  assert.equal(restored.p.approved,false);
  assert.equal(restored.p.approvedAt,undefined);
  const history=book.projects[1].history;
  assert.equal(history.length,6);
  assert.equal(history[1].p.approved,true);
  assert.equal(history[2].p.width,40);
  assert.equal(history[3].p.approved,true);
});

test('Unrecorded data, a stale variant and a failed supervisor review cannot gain approval', t => {
  const book=createBook();
  record(book,draft(),1,'Yangi',{newProject:true});
  const before=structuredClone(book), p=structuredClone(current(book).p);
  assert.throws(()=>record(book,{...p,floors:4},1,'Tasdiq',{approve:true}));
  assert.throws(()=>record(book,p,0,'Tasdiq',{approve:true}));
  const review=t.mock.method(globalThis.JeyaSupervisor,'review',()=>({issues:[{level:'error'}]}));
  assert.throws(()=>approve(book));
  assert.equal(review.mock.callCount(),1);
  const [,plans,index]=review.mock.calls[0].arguments;
  assert.equal(index,1);
  assert.equal(plans.length,3);
  assert.equal(plans[index].area,p.width*p.depth);
  assert.deepEqual(book,before);
});

test('Numeric endpoints are inclusive and invalid changes leave no partial projects', () => {
  const book=createBook(), before=structuredClone(book), p=draft();
  const limits={width:[5,10000],depth:[5,10000],pathWidth:[.5,30],floors:[1,100],
    greenTarget:[0,100],budget:[0,1e15],rate:[0,1e9]};
  for(const [key,[low,high]] of Object.entries(limits)) {
    for(const value of [low,high]) validate({...p,[key]:value});
    for(const value of [low-1,high+1,NaN,Infinity,-Infinity,null,undefined,String(low),false])
      assert.throws(()=>record(book,{...p,[key]:value},0,'Xato',{newProject:true}),key);
  }
  for(const patch of [{name:' '},{type:'constructor'},{files:null},{floors:2.5}])
    assert.throws(()=>record(book,{...p,...patch},0,'Xato',{newProject:true}));
  for(const index of [NaN,-1,3,1.5,'1',null])
    assert.throws(()=>record(book,p,index,'Xato',{newProject:true}));
  assert.deepEqual(book,before);
});

test('Each project retains its own 40 most recent snapshots in order', () => {
  const book=createBook(), sample=structuredClone(current(book));
  for(let i=0;i<53;i++)
    record(book,{...draft(),width:20+i},i%3,String(i),{newProject:i===0});
  const history=book.projects[1].history;
  assert.equal(history.length,40);
  assert.deepEqual(history.map(h=>h.why),Array.from({length:40},(_,i)=>String(i+13)));
  assert.equal(current(book).p.width,72);
  assert.deepEqual(book.projects[0].history,[sample]);
});

// Exercise the IndexedDB adapter's asynchronous contract, independent of a browser.
test('IndexedDB adapter restores saved data and propagates blocked, read and write failures', async t => {
  await assert.rejects(save(createBook()));
  let saved, fault='blocked';
  const previous=Object.getOwnPropertyDescriptor(globalThis,'indexedDB');
  t.after(()=>{
    if(previous) Object.defineProperty(globalThis,'indexedDB',previous);
    else delete globalThis.indexedDB;
  });
  const db={
    createObjectStore(name) { assert.equal(name,'studio'); },
    transaction(name,mode) {
      assert.equal(name,'studio');
      const tx={objectStore:()=>({
        get(key) {
          assert.equal(key,'book-v1');
          const req={result:structuredClone(saved),error:new Error('read failure')};
          queueMicrotask(()=>fault==='read'?req.onerror():req.onsuccess());
          return req;
        },
        put(value,key) {
          assert.equal(mode,'readwrite');
          assert.equal(key,'book-v1');
          const copied=structuredClone(value);
          queueMicrotask(()=>{
            if(fault==='write') { tx.error=new Error('quota'); tx.onabort(); }
            else { saved=copied; tx.oncomplete(); }
          });
        }
      })};
      return tx;
    }
  };
  globalThis.indexedDB={open(){
    const req={result:db};
    queueMicrotask(()=>{
      if(fault==='blocked') return req.onblocked();
      if(!saved) req.onupgradeneeded();
      req.onsuccess();
    });
    return req;
  }};
  await assert.rejects(open(),/busy/);
  fault='read';
  await assert.rejects(open(),/read failure/);
  fault=null;
  const book=await open();
  assert.equal(current(book).p.sample,true);
  record(book,draft(),0,'Yangi',{newProject:true});
  approve(book);
  const committed=structuredClone(book);
  await save(book);
  record(book,draft(),2,'Tahrir');
  fault='write';
  await assert.rejects(save(book),/quota/);
  fault=null;
  assert.deepEqual(await open(),committed);
});
