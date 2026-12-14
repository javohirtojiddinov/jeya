'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../src/bearing.js');
const {at}=JeyaBearing;

function near(result,ng,nq,nc){
  for(const [key,expected] of Object.entries({ng,nq,nc}))
    assert.ok(Math.abs(result[key]-expected)<1e-12,key+' '+result[key]+' vs '+expected);
}

test('Table 12 keeps regular grid values including the last populated column of each row',()=>{
  const limits=[
    [5,0,0.20,1.57,6.49], [10,5,0.42,2.16,6.57], [15,10,0.61,2.84,6.88],
    [20,15,0.82,3.64,7.26], [25,20,1.05,4.58,7.68],
    [30,25,1.29,5.67,8.09], [35,25,3.38,10.24,13.19]
  ];
  for(const [phi,delta,ng,nq,nc] of limits){
    assert.deepEqual(at(phi,delta),{ng,nq,nc});
    assert.equal(at(phi,delta+1e-8),null);
  }
  assert.deepEqual(at(30,0),{ng:12.39,nq:18.40,nc:30.14});
  assert.deepEqual(at(35,0),{ng:27.50,nq:33.30,nc:46.12});
});

test('Interpolation accepts supported edges and gives unequal weight to each interior corner',()=>{
  near(at(7.5,0),0.40,2.02,7.415);
  near(at(15,7.5),0.815,3.145,8.005);
  near(at(32.5,25),2.335,7.955,10.64);
  // Weights 0.12, 0.28, 0.18, 0.42 at (25,5), (25,10), (30,5), (30,10).
  near(at(28,8.5),5.9502,11.4906,19.3432);
});

test('Missing corners and irregular limiting angles cannot be used as regular 5° nodes',()=>{
  for(const [phi,delta] of [[5,4.9],[7.5,1],[10,9.8],[22,16],[29.999,25],[30,26.5],[35,29.8]])
    assert.equal(at(phi,delta),null);
});

test('Unsupported ranges and nonnumeric inputs return null without extrapolation or coercion',()=>{
  for(const phi of [0,4.99999,35.00001,40,45])assert.equal(at(phi,0),null);
  for(const value of [NaN,Infinity,-Infinity,-0.001,null,undefined,false,'15',[]]){
    assert.equal(at(value,0),null);
    assert.equal(at(30,value),null);
  }
});
