// Aurora Hammer — curling rules tests. Run: node --test tests/rules.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHEET, makeStone, scoreEnd } from '../game/src/physics.js';
import { nextHammer, endOutcome, isExtraEnd, inFreeGuardZone,
         guardProtected, hogViolation, countingStones } from '../game/src/rules.js';

const stone = (team, x, y) => makeStone(team, x, y);

test('blank end keeps the hammer with the same team', () => {
  const blank = { team: null, points: 0 };
  assert.equal(nextHammer(0, blank), 0);
  assert.equal(nextHammer(1, blank), 1);
  // A blank end really is what scoreEnd returns for an empty house.
  assert.deepEqual(scoreEnd([stone(0, 30.5, 0), stone(1, 31.5, 0.4)]),
    { team: null, points: 0, shot: null });
});

test('scored end passes the hammer to the team that did not score', () => {
  assert.equal(nextHammer(0, { team: 0, points: 2 }), 1);
  assert.equal(nextHammer(1, { team: 0, points: 1 }), 1);
  assert.equal(nextHammer(1, { team: 1, points: 3 }), 0);
});

test('tie after four ends goes to an extra end, not a draw', () => {
  assert.equal(endOutcome(4, [4, 4]), 'extra-end');
  assert.equal(endOutcome(4, [0, 0]), 'extra-end');
  assert.equal(endOutcome(5, [5, 5]), 'extra-end');   // still tied: again
  assert.equal(isExtraEnd(5), true);
  assert.equal(isExtraEnd(4), false);
});

test('decided match ends; early ends just advance', () => {
  assert.equal(endOutcome(4, [5, 4]), 'match-end');
  assert.equal(endOutcome(5, [6, 5]), 'match-end');   // extra end decided
  assert.equal(endOutcome(1, [2, 0]), 'next-end');
  assert.equal(endOutcome(3, [3, 3]), 'next-end');
});

test('sheet geometry: far hog line is 6.4 m in front of the tee', () => {
  // Independent of the constants under test: a real sheet puts the hog
  // 21 ft = 6.4 m before the tee. Asserting SHEET.hogX against itself
  // would pass even with the old 12.5 m hog (22 m of "free-guard zone").
  assert.ok(Math.abs((SHEET.teeX - SHEET.hogX) - 6.4) < 0.01,
    'tee-hog distance is ' + (SHEET.teeX - SHEET.hogX) + ' m, want 6.4');
  assert.ok(SHEET.hogX > 27 && SHEET.hogX < 29, 'hogX ' + SHEET.hogX);
});

test('free-guard zone is hog-to-tee, house excluded', () => {
  assert.equal(inFreeGuardZone(stone(1, 30.6, 0.3)), true);    // classic guard
  assert.equal(inFreeGuardZone(stone(1, 34.5, 0)), false);     // on the button
  assert.equal(inFreeGuardZone(stone(1, 33.4, 0)), false);     // in the house
  assert.equal(inFreeGuardZone(stone(1, 36.5, 0)), false);     // behind tee
  assert.equal(inFreeGuardZone(stone(1, 27.5, 0)), false);     // short of hog (28.1)
  assert.equal(inFreeGuardZone(stone(1, 28.4, 0)), true);      // just past hog
});

test('five-rock rule protects opponent guards through stone five only', () => {
  const guard = stone(1, 30.6, 0.3);
  for (const delivered of [1, 2, 3, 4, 5])
    assert.equal(guardProtected(guard, 0, delivered), true, 'stone ' + delivered);
  assert.equal(guardProtected(guard, 0, 6), false);
  assert.equal(guardProtected(guard, 0, 16), false);
  // Your own guard is never protected from your own stone.
  assert.equal(guardProtected(stone(0, 30.6, 0), 0, 3), false);
  // A stone in the house is not a guard, even early.
  assert.equal(guardProtected(stone(1, 34.2, 0.2), 0, 2), false);
});

test('hog line: short and untouched is out, touching or crossing stays', () => {
  // Absolute positions, not SHEET.hogX arithmetic: 27 m is short of the
  // real 28.1 m hog; 28.6 m has crossed it fully (stone r 0.145).
  assert.equal(hogViolation(stone(0, 27.0, 0), false), true);
  assert.equal(hogViolation(stone(0, 27.0, 0), true), false);
  assert.equal(hogViolation(stone(0, 28.6, 0), false), false);
  assert.equal(hogViolation(stone(0, 30.6, 0), false), false);  // guard weight
});

test('only the shot-stone team scores, one per stone inside the rival best', () => {
  const stones = [
    stone(0, 34.4, 0.1),    // Aurora shot
    stone(0, 34.9, -0.5),   // Aurora second, still inside Basalt best
    stone(1, 35.7, 0.4),    // Basalt best
    stone(0, 33.0, 1.4),    // in house but farther than Basalt best
    stone(1, 30.6, 0),      // guard, never scores
  ];
  const r = scoreEnd(stones);
  assert.equal(r.team, 0);
  assert.equal(r.points, 2);
  assert.equal(countingStones(stones).length, 2);
});

test('stone touching the house edge counts, stone outside does not', () => {
  const edge = stone(1, SHEET.teeX + SHEET.houseR + SHEET.stoneR - 0.01, 0);
  const outside = stone(0, SHEET.teeX + SHEET.houseR + SHEET.stoneR + 0.2, 0);
  const r = scoreEnd([edge, outside]);
  assert.equal(r.team, 1);
  assert.equal(r.points, 1);
});
