import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEBRIS_SIM_ITEMS,
  SIM_ATMOSPHERE_RADIUS,
  SIM_EARTH_RADIUS,
  dist3,
  evaluateDebrisSnapshot,
  getDebrisEntrySec,
  getDebrisPositionAt,
  getSimSatellitePos,
  len3,
} from './debrisSimulation';
import { BASE_ORBIT_RADIUS } from './orbital';

test('Debris simulation defines 7 debris pieces with 2 satellite hits and 5 misses', () => {
  assert.equal(DEBRIS_SIM_ITEMS.length, 7);
  const hits = DEBRIS_SIM_ITEMS.filter((d) => d.hitsSatellite);
  const misses = DEBRIS_SIM_ITEMS.filter((d) => !d.hitsSatellite);
  assert.equal(hits.length, 2);
  assert.equal(misses.length, 5);
});

test('All 7 debris objects start above orbit and impact Earth surface exactly', () => {
  for (const item of DEBRIS_SIM_ITEMS) {
    const startR = len3(getDebrisPositionAt(item, 0));
    assert.ok(startR > 1.9, `${item.id} should start far above Earth`);

    const impactPos = getDebrisPositionAt(item, item.impactSec);
    assert.ok(
      Math.abs(len3(impactPos) - SIM_EARTH_RADIUS) < 1e-6,
      `${item.id} should land exactly on Earth surface`
    );

    const entrySec = getDebrisEntrySec(item);
    assert.ok(entrySec > 0 && entrySec < item.impactSec, `${item.id} enters atmosphere before impact`);
    assert.ok(
      len3(getDebrisPositionAt(item, entrySec)) <= SIM_ATMOSPHERE_RADIUS + 0.01,
      `${item.id} crosses atmosphere boundary`
    );
  }
});

test('Satellite-colliding debris intersect Meghna-Sat 1 exactly and non-colliding pieces miss clearly', () => {
  for (const item of DEBRIS_SIM_ITEMS) {
    if (item.hitsSatellite && item.satHitSec !== null) {
      const satPos = getSimSatellitePos(item.satHitSec);
      const debPos = getDebrisPositionAt(item, item.satHitSec);
      assert.ok(
        Math.abs(len3(satPos) - BASE_ORBIT_RADIUS) < 1e-6,
        'Satellite stays on Live Tracking orbit radius'
      );
      assert.ok(
        dist3(satPos, debPos) < 1e-5,
        `${item.id} must intersect Meghna-Sat 1 precisely at satHitSec=${item.satHitSec}`
      );
    } else {
      let minDist = Infinity;
      for (let t = 0; t <= item.impactSec; t += 0.05) {
        const d = dist3(getDebrisPositionAt(item, t), getSimSatellitePos(t));
        if (d < minDist) minDist = d;
      }
      assert.ok(
        minDist > 0.25,
        `${item.id} must visibly miss the satellite (minDist=${minDist.toFixed(3)})`
      );
    }
  }
});

test('evaluateDebrisSnapshot transitions cleanly through transit, atmospheric entry, and impact', () => {
  const hitter = DEBRIS_SIM_ITEMS.find((d) => d.hitsSatellite)!;
  const early = evaluateDebrisSnapshot(hitter, 0.2);
  assert.equal(early.phase, 'transit');
  assert.equal(early.satHitActive, false);

  const postSat = evaluateDebrisSnapshot(hitter, hitter.satHitSec! + 0.3);
  assert.equal(postSat.satHitActive, true);
  assert.ok(postSat.satHitAge >= 0.29);

  const entry = evaluateDebrisSnapshot(hitter, hitter.impactSec - 0.15);
  assert.equal(entry.phase, 'entry');
  assert.equal(entry.inAtmosphere, true);

  const impacted = evaluateDebrisSnapshot(hitter, hitter.impactSec + 0.5);
  assert.equal(impacted.phase, 'impacted');
  assert.ok(impacted.impactAge >= 0.49);
});
