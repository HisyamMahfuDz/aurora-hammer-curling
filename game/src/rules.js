// Aurora Hammer — match rules, kept pure so node tests can prove them.
// Teams are 0 (Aurora, the player) and 1 (Basalt, the AI).
import { SHEET, distToButton } from './physics.js';

export const REGULATION_ENDS = 4;

// Hammer for the next end. A blank end (nobody scored) keeps the hammer
// with the team that already had it; a scored end hands it to the team
// that did not score.
export function nextHammer(hammer, result) {
  if (!result || result.team === null || result.points === 0) return hammer;
  return 1 - result.team;
}

// What happens when an end finishes. Regulation is four ends; a tie after
// the fourth (or after any extra end) goes to another extra end instead
// of a drawn match.
export function endOutcome(endNumber, score) {
  const tied = score[0] === score[1];
  if (endNumber < REGULATION_ENDS) return 'next-end';
  if (tied) return 'extra-end';
  return 'match-end';
}

export function isExtraEnd(endNumber) {
  return endNumber > REGULATION_ENDS;
}

// Free-guard zone: the strip between the far hog line and the tee line,
// excluding the house itself. A stone resting there is a guard.
export function inFreeGuardZone(stone) {
  if (!stone || stone.dead) return false;
  if (stone.x <= SHEET.hogX || stone.x >= SHEET.teeX) return false;
  return distToButton(stone) > SHEET.houseR + SHEET.stoneR;
}

// Five-rock rule: through the first five delivered stones of an end, an
// opponent guard in the free-guard zone may not be removed from play.
// From the sixth stone on, guards are fair game.
export function guardProtected(stone, deliveredTeam, stonesDelivered) {
  if (stonesDelivered > 5) return false;
  if (stone.team === deliveredTeam) return false;
  return inFreeGuardZone(stone);
}

// Hog-line rule: the delivered stone must cross the far hog line
// completely, unless it touched a stone already in play on the way.
export function hogViolation(stone, touchedStoneInPlay) {
  if (!stone || stone.dead || touchedStoneInPlay) return false;
  return stone.x + SHEET.stoneR <= SHEET.hogX;
}

// Stones currently counting, best first, for the scoreboard readout.
export function countingStones(stones) {
  const inHouse = stones
    .filter(s => !s.dead && distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return [];
  const holder = inHouse[0].team;
  const rival = inHouse.find(s => s.team !== holder);
  const cut = rival ? distToButton(rival) : Infinity;
  return inHouse.filter(s => s.team === holder && distToButton(s) < cut);
}
