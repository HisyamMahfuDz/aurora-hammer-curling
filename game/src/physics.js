// Aurora Hammer — sheet geometry and stone physics.
// Coordinates are sheet metres: x runs hack -> house, y across the sheet.
// Real sheet proportions at the playing end: the far hog line sits
// 6.4 m (21 ft) in front of the tee, so with teeX 34.5 the hog is at
// 28.1 — guards live in that 6.4 m free-guard stretch, not half the rink.
export const SHEET = {
  length: 42, width: 5.2, hackX: 3.2, hogX: 28.1, teeX: 34.5,
  backX: 38.6, houseR: 1.83, stoneR: 0.145, guardX: 29.6,
};
export const RINGS = [1.83, 1.22, 0.61, 0.15];
export function makeStone(team, x, y) {
  return { team, x, y, vx: 0, vy: 0, spin: 1, angle: Math.random() * 6.28,
           moving: false, dead: false, trail: [], swept: 0 };
}
export function speed(s) { return Math.hypot(s.vx, s.vy); }
// One physics step. Sweeping (0..1) melts a film under the stone: less
// friction, and the curl is held straighter — so hard sweeping carries the
// stone farther AND bends its line back toward the broom.
export function stepStone(s, dt, sweep) {
  if (!s.moving) return;
  const v = speed(s);
  if (v < 0.012) { s.vx = 0; s.vy = 0; s.moving = false; return; }
  const mu = 0.16 * (1 - 0.42 * sweep);             // ice friction (m/s^2)
  const dec = Math.min(v, mu * dt);
  s.vx -= (s.vx / v) * dec; s.vy -= (s.vy / v) * dec;
  // Curl: lateral acceleration grows as the stone slows (the classic hook).
  const hook = 0.0085 * s.spin * (1 - 0.65 * sweep) * Math.min(1, 1.6 / (v + 0.4));
  const px = -s.vy / (v || 1), py = s.vx / (v || 1);
  s.vx += px * hook * dt; s.vy += py * hook * dt;
  s.x += s.vx * dt; s.y += s.vy * dt;
  s.angle += s.spin * dt * (0.6 + v * 0.35);
  s.swept = sweep;
  if (s.trail.length === 0 || Math.hypot(s.x - s.trail[s.trail.length - 1].x,
      s.y - s.trail[s.trail.length - 1].y) > 0.22) {
    s.trail.push({ x: s.x, y: s.y, sweep });
    if (s.trail.length > 220) s.trail.shift();
  }
  if (Math.abs(s.y) > SHEET.width / 2 + 0.1 || s.x > SHEET.backX + 0.9 || s.x < 0.4) {
    s.dead = true; s.moving = false;
  }
}
// Equal-mass elastic collision with a whisper of energy loss: take-outs
// transfer almost all the line, draws kiss and roll.
export function collide(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  const min = SHEET.stoneR * 2;
  if (d === 0 || d >= min) return 0;
  const nx = dx / d, ny = dy / d, overlap = min - d;
  a.x -= nx * overlap / 2; a.y -= ny * overlap / 2;
  b.x += nx * overlap / 2; b.y += ny * overlap / 2;
  const rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
  if (rel <= 0) return 0;
  const j = rel * 0.96;
  a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny;
  a.moving = speed(a) > 0.012; b.moving = speed(b) > 0.012;
  return rel;
}
export function distToButton(s) {
  return Math.hypot(s.x - SHEET.teeX, s.y);
}
// Curling scoring: only the team holding shot stone scores, one per stone
// closer than the opponent's best, and only stones in the house count.
export function scoreEnd(stones) {
  const live = stones.filter(s => !s.dead && distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!live.length) return { team: null, points: 0, shot: null };
  const team = live[0].team;
  const oppBest = live.find(s => s.team !== team);
  const limit = oppBest ? distToButton(oppBest) : Infinity;
  const points = live.filter(s => s.team === team && distToButton(s) < limit).length;
  return { team, points, shot: live[0] };
}
export function shotStone(stones) {
  const live = stones.filter(s => !s.dead && distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  return live[0] || null;
}
