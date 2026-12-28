// Aurora Hammer — the rival skip. Reads the house, picks a call
// (draw / take-out / guard / freeze), then throws with human scatter.
import { SHEET, distToButton, shotStone } from './physics.js';
export function planShot(stones, team, stonesLeft, hasHammer) {
  const shot = shotStone(stones);
  const mine = stones.filter(s => !s.dead && s.team === team);
  const guards = stones.filter(s => !s.dead && s.x > SHEET.guardX && s.x < SHEET.teeX - 2.2 && Math.abs(s.y) < 1.1);
  let call = 'draw', tx = SHEET.teeX, ty = 0;
  if (shot && shot.team !== team) {
    // Opponent holds shot: hit it if it is exposed, else draw around.
    const blocked = guards.some(g => g.team !== team && Math.abs(g.y - shot.y) < 0.5);
    if (!blocked && distToButton(shot) < 1.5) { call = 'takeout'; tx = shot.x; ty = shot.y; }
    else { call = 'draw'; tx = SHEET.teeX + 0.25; ty = shot.y > 0 ? -0.55 : 0.55; }
  } else if (shot && shot.team === team) {
    if (mine.length >= 2 && !hasHammer) { call = 'guard'; tx = SHEET.guardX + 0.7; ty = shot.y * 0.7; }
    else { call = 'freeze'; tx = shot.x - 0.42; ty = shot.y; }
  } else if (stonesLeft >= 6) { call = 'guard'; tx = SHEET.guardX + 0.5; ty = 0.35; }
  return { call, tx, ty };
}
// Convert a target into launch parameters, allowing for the curl hook:
// aim wide of the target, let the stone bend back in.
export function launchFor(plan, skill) {
  const scatter = (1 - skill) * 0.55;
  const ty = plan.ty + (Math.random() * 2 - 1) * scatter;
  const spin = ty > 0.15 ? -1 : 1;
  const aimY = ty - spin * 0.85;                       // broom sits wide
  const dx = plan.tx - SHEET.hackX, dy = aimY;
  const angle = Math.atan2(dy, dx);
  const weights = { draw: 3.28, freeze: 3.38, guard: 2.92, takeout: 4.35 };
  const power = (weights[plan.call] || 2.62) * (1 + (Math.random() * 2 - 1) * 0.028 * (2 - skill));
  return { angle, power, spin };
}
export const CALL_LABEL = {
  draw: 'DRAW to the button', takeout: 'TAKE-OUT — peel the shot stone',
  guard: 'GUARD the house', freeze: 'FREEZE onto shot stone',
};
