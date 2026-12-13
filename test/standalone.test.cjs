'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('The portable build keeps embedded report templates and script order intact',()=>{
  let html;
  const io={readFileSync:fs.readFileSync,writeFileSync:(file,data)=>{html=data}};
  vm.runInNewContext(read('tools/standalone.cjs'),{__dirname:path.join(root,'tools'),
    Buffer,require:n=>n==='node:fs'?io:require(n)});
  const refs=[...read('index.html').matchAll(/<script src="([^"]+)"/g)];
  const bodies=[...html.matchAll(/<script>\n([\s\S]*?)\n<\/script>/g)];
  assert.equal(bodies.length,refs.length);assert.ok(bodies.length>20);
  for(const [i,match] of refs.entries()){
    const source=bodies[i][1];
    assert.ok(source===read(match[1]),match[1]+' changed during inlining');
    new vm.Script(source,{filename:match[1]});
  }
  for(const [,file] of read('index.html').matchAll(/rel="stylesheet" href="([^"]+)"/g))
    assert.ok(html.includes(read(file)),file);
});
