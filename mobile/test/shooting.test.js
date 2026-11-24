const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const fs = require('fs');

const WEAPONS = [
  { id: 'pistol', mag: 8, spread: 0.06, recoil: 0.08, pellets: 1 },
  { id: 'rifle', mag: 5, spread: 0.028, recoil: 0.12, pellets: 1 },
  { id: 'shotgun', mag: 4, spread: 0.18, recoil: 0.2, pellets: 5 },
];

const RANGES = [
  { id: 'near', wind: 0, targetSpeed: 0.35 },
  { id: 'mid', wind: 0.1, targetSpeed: 0.55 },
  { id: 'far', wind: 0.2, targetSpeed: 0.75 },
];

const RINGS = [
  { radius: 0.1, points: 10 },
  { radius: 0.22, points: 7 },
  { radius: 0.38, points: 4 },
  { radius: 0.55, points: 1 },
];

function wrap(i, n) {
  return ((i % n) + n) % n;
}

function scoreHit(dist, scale = 1) {
  for (const ring of RINGS) {
    if (dist <= ring.radius) {
      return { points: Math.round(ring.points * scale), hit: true };
    }
  }
  return { points: 0, hit: false };
}

describe('air-shooting weapons', () => {
  it('has three weapons', () => {
    assert.deepEqual(
      WEAPONS.map((w) => w.id),
      ['pistol', 'rifle', 'shotgun']
    );
  });

  it('rifle is tighter than pistol; shotgun is widest', () => {
    const pistol = WEAPONS.find((w) => w.id === 'pistol');
    const rifle = WEAPONS.find((w) => w.id === 'rifle');
    const shotgun = WEAPONS.find((w) => w.id === 'shotgun');
    assert.ok(rifle.spread < pistol.spread);
    assert.ok(shotgun.spread > pistol.spread);
    assert.equal(shotgun.pellets, 5);
  });

  it('wrap cycles weapon index', () => {
    assert.equal(wrap(-1, 3), 2);
    assert.equal(wrap(3, 3), 0);
  });
});

describe('air-shooting scoring', () => {
  it('bullseye scores 10', () => {
    assert.equal(scoreHit(0.05).points, 10);
    assert.ok(scoreHit(0.05).hit);
  });

  it('miss outside outer ring', () => {
    assert.equal(scoreHit(0.8).points, 0);
    assert.equal(scoreHit(0.8).hit, false);
  });

  it('damage scale rounds points', () => {
    assert.equal(scoreHit(0.05, 0.55).points, 6);
  });
});

describe('air-shooting ranges', () => {
  it('far is windier and faster than near', () => {
    assert.ok(RANGES[2].wind > RANGES[0].wind);
    assert.ok(RANGES[2].targetSpeed > RANGES[0].targetSpeed);
  });
});

describe('project scaffold', () => {
  it('protocol file exists with ring and cane gestures', () => {
    const p = path.join(__dirname, '..', '..', 'protocol', 'air-shooting.json');
    assert.ok(fs.existsSync(p));
    const data = JSON.parse(fs.readFileSync(p, 'utf8'));
    assert.ok(data.gestures.ring);
    assert.ok(data.gestures.cane);
    assert.equal(data.gestures.cane.tap.action, 'fire');
    assert.equal(data.gestures.cane.swing.action, 'reload');
    assert.equal(data.gestures.ring.aim.action, 'aim');
    assert.equal(data.weapons.length, 3);
    assert.equal(data.ranges.length, 3);
  });
});
