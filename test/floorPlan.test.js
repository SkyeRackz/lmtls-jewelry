import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zones, casePoint } from '../shared/catalog.js';

test('U-shaped case fronts face the open center and staff positions face the perimeter', () => {
  for (const id of ['engagement','rings','necklaces','earrings','featured','mens']) {
    const zone = zones.find(z => z.id === id);
    const visitor = casePoint(zone,0,1.35), staff = casePoint(zone,0,-1.4);
    assert.ok(Math.abs(staff.x)<8.55 && staff.z>-11.5);
    if (zone.x === -6) { assert.ok(visitor.x>-6); assert.ok(staff.x<-6); }
    else if (zone.x === 6) { assert.ok(visitor.x<6); assert.ok(staff.x>6); }
    else { assert.ok(visitor.z>-7); assert.ok(staff.z<-7); }
  }
});
