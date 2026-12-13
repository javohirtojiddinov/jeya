const test=require('node:test');
const assert=require('node:assert/strict');
require('../src/store.js');
require('../src/engine.js');
require('../src/trace.js');
const scale=[[20,60],[120,60]],ring=[[100,100],[260,100],[260,200],[100,200]];
test('Reference length scales area quadratically and removes preview offsets',()=>{
  const site=JeyaTrace.calibrate(scale,50,ring);
  assert.deepEqual(site.boundary,[[0,0],[80,0],[80,50],[0,50]]);
  assert.equal(site.area,4000);
  assert.equal(JeyaTrace.calibrate(scale,100,ring).area,16000);
  assert.equal(site.crs,'LOCAL');
});
test('Invalid calibration and self-intersecting traces do not produce a site',()=>{
  for (const args of [[scale,0,ring],[scale,Infinity,ring],[[[1,1],[2,2]],30,ring],
    [scale,30,[ring[0],ring[2],ring[1],ring[3]]],[scale,20,ring.slice(0,2)]]){
    assert.throws(()=>JeyaTrace.calibrate(...args));
  }
});
