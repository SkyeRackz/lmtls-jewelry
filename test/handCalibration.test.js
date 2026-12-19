import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handCalibration, referenceScale } from '../src/handCalibration.js';
test('photo hand proportions are scale-independent and bounded', () => {
  const points = [{x:100,y:300},{x:100,y:100},{x:57,y:180},{x:143,y:180}];
  assert.equal(handCalibration(points).width, 1);
  assert.equal(handCalibration(points.map(p=>({x:p.x*2,y:p.y*2}))).width, 1);
  assert.throws(()=>handCalibration([]));
  assert.throws(()=>handCalibration(Array(4).fill({x:0,y:0})));
});
test('reference calibration rejects invalid measurements and returns mm per pixel', () => {
  assert.equal(referenceScale([{x:0,y:0},{x:100,y:0}],50),0.5);
  assert.throws(()=>referenceScale([{x:0,y:0},{x:1,y:0}],50));
  assert.throws(()=>referenceScale([{x:0,y:0},{x:100,y:0}],-10));
});
