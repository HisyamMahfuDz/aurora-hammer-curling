// Aurora Hammer — a complete curling match: aim, weight, curl, sweep.
// You skip Aurora (red) against Basalt (gold): 4 ends, 8 stones each,
// hammer to the team that did not score, closest stones count.
import { SHEET, makeStone, stepStone, collide, scoreEnd, shotStone, speed } from './physics.js';
import { planShot, launchFor, CALL_LABEL } from './ai.js';
import { W, H, px, py, TEAMS, drawBackdrop, drawSheet, drawStone, drawTrail,
         drawSweepers, drawScoreboard, drawHouseCam, rr } from './render.js';
import { unlockAudio, setRumble, clack, chime } from './audio.js';

const canvas = document.getElementById('game');
const c = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = Number(params.get('seed') || 7);
const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };

const CALLS = [
  { id: 'draw', label: 'DRAW', power: 3.28, hint: 'slide into the house' },
  { id: 'guard', label: 'GUARD', power: 2.92, hint: 'stop in front, protect' },
  { id: 'takeout', label: 'TAKE-OUT', power: 4.35, hint: 'peel their shot stone' },
];
const g = {
  phase: 'title', end: 1, hammer: 0, score: [0, 0], endScores: [],
  stones: [], stonesLeft: [8, 8], turn: 0, thrown: 0,
  aimY: 0, power: 3.28, spin: 1, call: 0, sweep: 0, sweepHeld: false,
  active: null, banner: '', bannerSub: '', bannerUntil: 0, aiTimer: 0,
  message: 'Click or press Enter to start the match.',
};
function announce(text, sub, ms = 2600) {
  g.banner = text; g.bannerSub = sub || ''; g.bannerUntil = performance.now() + ms;
  status.textContent = text + '. ' + g.bannerSub;
}
function newMatch() {
  g.end = 1; g.hammer = 0; g.score = [0, 0]; g.endScores = [];
  startEnd(); announce('END 1 — YOU HOLD THE HAMMER', 'Last stone of the end is yours. Make it count.');
}
function startEnd() {
  g.stones = []; g.stonesLeft = [8, 8]; g.thrown = 0;
  g.turn = g.hammer === 0 ? 1 : 0;              // hammer team throws last
  g.phase = g.turn === 0 ? 'aim' : 'ai-wait'; g.aiTimer = performance.now() + 900;
  g.message = g.turn === 0 ? 'Your stone: aim with the mouse.' : 'Basalt throws first — hammer stays with you.';
}
function throwStone(team, angle, power, spin, label) {
  const s = makeStone(team, SHEET.hackX, 0);
  s.vx = Math.cos(angle) * power; s.vy = Math.sin(angle) * power;
  s.spin = spin; s.moving = true; s.trail = [{ x: s.x, y: s.y, sweep: 0 }];
  g.stones.push(s); g.active = s; g.stonesLeft[team]--; g.thrown++;
  g.phase = 'sliding'; g.sweep = 0;
  g.message = label;
  announce(label, team === 0 ? 'Hold mouse / S to sweep — sweeping holds the line straight and carries it farther.' : 'Watch the line…', 2100);
}
function playerThrow() {
  const angle = Math.atan2(g.aimY, SHEET.teeX - SHEET.hackX);
  throwStone(0, angle, g.power, g.spin, 'AURORA: ' + CALLS[g.call].label + ' · weight ' + g.power.toFixed(2));
}
function aiThrow() {
  const plan = planShot(g.stones, 1, g.stonesLeft[1], g.hammer === 1);
  const shot = launchFor(plan, 0.78);
  throwStone(1, shot.angle, shot.power, shot.spin, 'BASALT CALLS: ' + CALL_LABEL[plan.call]);
}
function settle() {
  g.active = null; setRumble(0, false);
  // Hog-line violation: a stone that never crossed the far hog and touched
  // nothing is removed (simplified: still short of the guard zone).
  const last = g.stones[g.stones.length - 1];
  if (last && !last.dead && last.x < SHEET.hogX + 6 && g.thrown > 2) {
    last.dead = true; announce('HOGGED — STONE REMOVED', 'Too light: it never reached the play. Add weight.');
  }
  g.stones = g.stones.filter(s => !s.dead || s.trail.length > 4);
  if (g.stonesLeft[0] + g.stonesLeft[1] === 0) return finishEnd();
  g.turn = g.stonesLeft[1 - g.turn] > 0 ? 1 - g.turn : g.turn;
  if (g.turn === 0) { g.phase = 'aim'; g.message = 'Your stone — read the house, pick a call.'; }
  else { g.phase = 'ai-wait'; g.aiTimer = performance.now() + 1100; g.message = 'Basalt skip is reading the house…'; }
}
function finishEnd() {
  const r = scoreEnd(g.stones);
  const pts = [0, 0];
  if (r.team !== null) { pts[r.team] = r.points; g.score[r.team] += r.points; g.hammer = 1 - r.team; }
  g.endScores[g.end - 1] = pts;
  chime(r.team === 0);
  if (g.end >= 4) {
    g.phase = 'match-end';
    const win = g.score[0] > g.score[1];
    announce(win ? 'AURORA WINS THE MATCH!' : g.score[0] === g.score[1] ? 'A DRAWN MATCH' : 'BASALT TAKES THE MATCH',
      'Final: Aurora ' + g.score[0] + ' — ' + g.score[1] + ' Basalt. Click / Enter for a rematch.', 999999);
    return;
  }
  g.phase = 'end-break';
  announce(r.team === null ? 'BLANK END — NO SCORE' :
      TEAMS[r.team].short + ' SCORES ' + r.points + (r.points > 1 ? ' POINTS' : ' POINT'),
    'End ' + g.end + ' done · Aurora ' + g.score[0] + ' — ' + g.score[1] + ' Basalt · hammer to ' +
    TEAMS[g.hammer].short + '. Click / Enter for end ' + (g.end + 1) + '.', 999999);
}
function nextEnd() { g.end++; startEnd(); announce('END ' + g.end, 'Hammer: ' + TEAMS[g.hammer].name); }

// Predicted line for the aim guide: simulate the same physics silently.
function predict() {
  const s = makeStone(0, SHEET.hackX, 0);
  const angle = Math.atan2(g.aimY, SHEET.teeX - SHEET.hackX);
  s.vx = Math.cos(angle) * g.power; s.vy = Math.sin(angle) * g.power;
  s.spin = g.spin; s.moving = true;
  const pts = [];
  for (let i = 0; i < 900 && s.moving; i++) {
    stepStone(s, 1 / 60, 0);
    if (i % 14 === 0) pts.push({ x: s.x, y: s.y });
    if (g.stones.some(o => !o.dead && Math.hypot(o.x - s.x, o.y - s.y) < 0.3)) break;
  }
  pts.push({ x: s.x, y: s.y });
  return pts;
}
function update(now) {
  if (g.phase === 'ai-wait' && now >= g.aiTimer) aiThrow();
  if (g.phase !== 'sliding') return;
  const sweeping = (g.active && g.active.team === 0 && g.sweepHeld) ||
    (g.active && g.active.team === 1 && speed(g.active) < 1.5 && speed(g.active) > 0.25);
  g.sweep += ((sweeping ? 1 : 0) - g.sweep) * 0.14;
  for (let k = 0; k < 5; k++) { // 1.67x rink time: a draw lands in ~12 s
    for (const s of g.stones) if (!s.dead) stepStone(s, 1 / 180, s === g.active ? g.sweep : 0);
    for (let i = 0; i < g.stones.length; i++)
      for (let j = i + 1; j < g.stones.length; j++) {
        const hit = collide(g.stones[i], g.stones[j]);
        if (hit > 0.12) clack(hit);
      }
  }
  if (g.active) setRumble(speed(g.active), g.sweep > 0.3);
  if (!g.stones.some(s => s.moving && !s.dead)) settle();
}
function drawControls(now) {
  rr(c, 26, 580, 1228, 126, 16);
  c.fillStyle = 'rgba(8,22,40,.9)'; c.fill();
  c.strokeStyle = 'rgba(120,200,255,.4)'; c.lineWidth = 1.6; c.stroke();
  c.font = '800 16px system-ui'; c.fillStyle = '#fff';
  c.fillText(g.message, 48, 610);
  // Call buttons.
  CALLS.forEach((call, i) => {
    const x = 48 + i * 196;
    rr(c, x, 626, 182, 62, 12);
    c.fillStyle = g.call === i ? '#e33f4e' : 'rgba(255,255,255,.09)'; c.fill();
    c.strokeStyle = g.call === i ? '#ffb3ba' : 'rgba(255,255,255,.25)'; c.stroke();
    c.font = '900 19px system-ui'; c.fillStyle = '#fff';
    c.fillText((i + 1) + ' · ' + call.label, x + 16, 654);
    c.font = '700 12.5px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText(call.hint, x + 16, 675);
  });
  // Weight meter with call zones.
  const mx = 660, mw = 330;
  c.font = '800 13px system-ui'; c.fillStyle = '#9fd8ff';
  c.fillText('WEIGHT (↑↓ / wheel): ' + g.power.toFixed(2), mx, 626);
  rr(c, mx, 650, mw, 20, 9); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  const zones = [[2.6, 3.05, '#57c7ff', 'GUARD'], [3.05, 3.6, '#69e58f', 'DRAW'], [3.9, 4.7, '#ff7a5c', 'HIT']];
  zones.forEach(([a, b, col, lab]) => {
    const x = mx + (a - 2.4) / 2.4 * mw, w = (b - a) / 2.4 * mw;
    rr(c, x, 650, w, 20, 6); c.fillStyle = col; c.globalAlpha = 0.75; c.fill(); c.globalAlpha = 1;
    c.font = '800 10.5px system-ui'; c.fillStyle = '#10233c'; c.textAlign = 'center';
    c.fillText(lab, x + w / 2, 664); c.textAlign = 'left';
  });
  const needle = mx + (g.power - 2.4) / 2.4 * mw;
  c.fillStyle = '#fff'; c.beginPath();
  c.moveTo(needle, 644); c.lineTo(needle - 7, 632); c.lineTo(needle + 7, 632); c.fill();
  c.fillRect(needle - 1.6, 646, 3.2, 30);
  // Curl + sweep indicators.
  c.font = '800 14px system-ui'; c.fillStyle = '#fff';
  c.fillText('CURL (Q/E): ' + (g.spin > 0 ? '↪ bends right late' : '↩ bends left late'), 1024, 640);
  rr(c, 1024, 650, 200, 20, 9); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  if (g.sweep > 0.02) { rr(c, 1024, 650, 200 * g.sweep, 20, 9); c.fillStyle = '#00c8c8'; c.fill(); }
  c.font = '800 11.5px system-ui'; c.fillStyle = '#d7ecff';
  c.fillText(g.phase === 'sliding' ? 'SWEEP! hold mouse / S' : 'sweep meter', 1036, 664);
  c.font = '700 13px system-ui'; c.fillStyle = '#8fb6d9';
  c.fillText('Mouse aim · 1/2/3 call · Space throw · hold mouse/S sweep · R restart', 660, 696);
}
function drawAim() {
  if (g.phase !== 'aim') return;
  const pts = predict();
  pts.forEach((p, i) => {
    c.beginPath(); c.arc(px(p.x), py(p.y), i === pts.length - 1 ? 9 : 4.2, 0, 6.29);
    c.fillStyle = i === pts.length - 1 ? 'rgba(227,63,78,.85)' : 'rgba(227,63,78,.55)'; c.fill();
  });
  // Broom target where the skip stands.
  const bx = px(SHEET.teeX), by = py(g.aimY);
  c.strokeStyle = '#007d86'; c.lineWidth = 4; c.lineCap = 'round';
  c.beginPath(); c.moveTo(bx, by - 34); c.lineTo(bx, by + 4); c.stroke();
  rr(c, bx - 15, by + 2, 30, 9, 4); c.fillStyle = '#00b8b8'; c.fill();
  c.font = '800 12px system-ui'; c.fillStyle = '#007d86'; c.textAlign = 'center';
  c.fillText('BROOM', bx, by - 42); c.textAlign = 'left';
  drawStone(c, makeStone(0, SHEET.hackX, 0));
}
function draw(now) {
  drawBackdrop(c, now);
  drawSheet(c);
  for (const s of g.stones) if (!s.dead) drawTrail(c, s);
  drawAim();
  const shot = shotStone(g.stones);
  for (const s of g.stones) if (!s.dead) drawStone(c, s, { shot: s === shot && g.phase !== 'aim' });
  if (g.active) drawSweepers(c, g.active, g.sweep, now);
  drawHouseCam(c, g.stones);
  drawScoreboard(c, g);
  drawControls(now);
  if (g.phase === 'title') {
    rr(c, 290, 168, 700, 330, 22); c.fillStyle = 'rgba(6,18,36,.92)'; c.fill();
    c.strokeStyle = 'rgba(120,220,255,.6)'; c.lineWidth = 2; c.stroke();
    c.textAlign = 'center';
    c.font = '900 58px system-ui'; c.fillStyle = '#fff';
    c.fillText('AURORA HAMMER', 640, 248);
    c.font = '800 20px system-ui'; c.fillStyle = '#7ee8c7';
    c.fillText('C U R L I N G   U N D E R   T H E   L I G H T S', 640, 282);
    c.font = '600 18px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText('Aim the broom, set the weight, choose the curl —', 640, 330);
    c.fillText('then sweep to bend the line into the house.', 640, 358);
    c.fillText('Draws, guards, freezes and take-outs vs the Basalt skip.', 640, 386);
    c.font = '900 22px system-ui'; c.fillStyle = '#ffd94d';
    c.fillText('CLICK OR PRESS ENTER TO PLAY', 640, 446);
    c.textAlign = 'left';
  } else if (now < g.bannerUntil && g.banner) {
    const w = Math.max(560, g.banner.length * 17);
    rr(c, 640 - w / 2, 492, w, 74, 16);
    c.fillStyle = 'rgba(6,18,36,.9)'; c.fill();
    c.strokeStyle = 'rgba(255,217,77,.65)'; c.lineWidth = 1.8; c.stroke();
    c.textAlign = 'center';
    c.font = '900 27px system-ui'; c.fillStyle = '#ffd94d';
    c.fillText(g.banner, 640, 526);
    c.font = '600 15.5px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText(g.bannerSub, 640, 552);
    c.textAlign = 'left';
  }
}
function frame(now) { update(now); draw(now); requestAnimationFrame(frame); }
function resize() {
  const dpr = Math.min(2, devicePixelRatio || 1);
  canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
  const scale = Math.min(canvas.width / W, canvas.height / H);
  c.setTransform(scale, 0, 0, scale, (canvas.width - W * scale) / 2, (canvas.height - H * scale) / 2);
}
addEventListener('resize', resize); resize();
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  const scale = Math.min(r.width / W, r.height / H);
  return { x: (e.clientX - r.left - (r.width - W * scale) / 2) / scale,
           y: (e.clientY - r.top - (r.height - H * scale) / 2) / scale };
}
canvas.addEventListener('pointermove', e => {
  const p = toGame(e);
  if (g.phase === 'aim') g.aimY = Math.max(-2.1, Math.min(2.1, (p.y - 318) / 54));
});
canvas.addEventListener('pointerdown', e => {
  unlockAudio();
  const p = toGame(e);
  if (g.phase === 'title' || g.phase === 'match-end') return newMatch();
  if (g.phase === 'end-break') return nextEnd();
  if (g.phase === 'sliding') { g.sweepHeld = true; return; }
  if (g.phase === 'aim') {
    for (let i = 0; i < 3; i++)
      if (p.x > 48 + i * 196 && p.x < 230 + i * 196 && p.y > 626 && p.y < 688) {
        g.call = i; g.power = CALLS[i].power; return;
      }
    playerThrow();
  }
});
addEventListener('pointerup', () => { g.sweepHeld = false; });
addEventListener('wheel', e => {
  if (g.phase === 'aim') g.power = Math.max(1.95, Math.min(3.95, g.power - Math.sign(e.deltaY) * 0.04));
}, { passive: true });
addEventListener('keydown', e => {
  unlockAudio();
  const k = e.key.toLowerCase();
  if (k === 's') g.sweepHeld = true;
  if (k === 'r') return newMatch();
  if (g.phase === 'title' || g.phase === 'match-end') { if (k === 'enter' || k === ' ') newMatch(); return; }
  if (g.phase === 'end-break') { if (k === 'enter' || k === ' ') nextEnd(); return; }
  if (g.phase !== 'aim') return;
  if (k >= '1' && k <= '3') { g.call = Number(k) - 1; g.power = CALLS[g.call].power; }
  if (k === 'arrowup') g.power = Math.min(3.95, g.power + 0.04);
  if (k === 'arrowdown') g.power = Math.max(1.95, g.power - 0.04);
  if (k === 'arrowleft') g.aimY = Math.max(-2.1, g.aimY - 0.09);
  if (k === 'arrowright') g.aimY = Math.min(2.1, g.aimY + 0.09);
  if (k === 'q') g.spin = -1;
  if (k === 'e') g.spin = 1;
  if (k === ' ' || k === 'enter') { e.preventDefault(); playerThrow(); }
});
addEventListener('keyup', e => { if (e.key.toLowerCase() === 's') g.sweepHeld = false; });

// Deterministic screenshot scenes: real game state, staged mid-action.
function stageShot(kind) {
  g.end = 3; g.score = [4, 3]; g.endScores = [[2, 0], [2, 3]]; g.hammer = 0;
  const put = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle;
    s.trail = []; g.stones.push(s); return s;
  };
  if (kind === 'cover' || kind === 'play') {
    put(1, 34.1, 0.42, 1.2); put(0, 34.85, -0.5, 2.6); put(0, 35.6, 0.75, 0.4);
    put(1, 33.2, -1.05, 3.4); put(0, 36.4, -0.15, 5.1); put(1, 30.6, 0.3, 2.2);
    put(0, 31.8, -0.85, 4.4);
    const live = put(0, 26.4, -0.55, 0.8);
    live.moving = true; live.vx = 1.35; live.vy = 0.16; live.spin = 1;
    // Long brush trail: pale unswept curl, then teal swept ice bending back.
    for (let i = 0; i <= 44; i++) {
      const bend = i < 24 ? -1.55 + i * 0.045 : -0.47 - (i - 24) * 0.004;
      live.trail.push({ x: 14.6 + i * 0.27, y: bend, sweep: i > 24 ? 1 : 0 });
    }
    g.active = live; g.sweep = 1; g.phase = 'sliding';
    g.stonesLeft = [3, 4];
    g.message = 'End 3 · Aurora sweeping hard — the line bends back toward the button.';
    announce('SWEEP! DRAW TO THE BUTTON', 'Basalt holds shot (gold, dashed) — this stone must curl inside it.');
  } else if (kind === 'aim') {
    put(1, 34.2, 0.35, 1.2); put(0, 35.3, -0.8, 2.6); put(1, 30.7, -0.25, 3.4);
    put(0, 33.4, 1.15, 0.4); put(1, 36.2, 0.9, 5.1);
    g.phase = 'aim'; g.turn = 0; g.stonesLeft = [5, 5]; g.aimY = -0.85; g.power = 3.28; g.spin = 1;
    g.message = 'Your call: DRAW around the guard — broom wide, curl brings it home.';
    announce('END 3 · YOUR STONE', 'Dotted line is the predicted curl. Space / click to throw.');
  } else if (kind === 'end') {
    put(0, 34.45, 0.12, 1.2); put(0, 34.9, -0.62, 2.6); put(0, 33.8, 0.78, 0.4);
    put(1, 35.7, 0.55, 3.4); put(1, 33.1, -1.2, 5.1); put(1, 30.6, 0.3, 2.2);
    put(0, 36.3, -0.3, 4.4); put(1, 37.2, -0.9, 0.9);
    g.phase = 'end-break'; g.stonesLeft = [0, 0];
    g.endScores = [[2, 0], [2, 3], [3, 0]]; g.score = [7, 3];
    g.message = 'Three Aurora stones count — hammer flips to Basalt for end 4.';
    announce('AURORA SCORES 3 POINTS', 'End 3 done · Aurora 7 — 3 Basalt · hammer to BAS. Click / Enter for end 4.', 999999);
  } else if (kind === 'takeout') {
    put(1, 34.35, 0.18, 1.2); put(0, 35.4, -0.9, 2.6); put(1, 33.3, 1.05, 3.4);
    put(0, 36.1, 0.7, 0.4);
    const live = put(0, 31.9, 0.02, 0.8);
    live.moving = true; live.vx = 2.6; live.vy = 0.05; live.spin = -1;
    for (let i = 0; i <= 22; i++)
      live.trail.push({ x: 25.8 + i * 0.28, y: 0.55 - i * 0.024, sweep: 0 });
    g.active = live; g.phase = 'sliding'; g.stonesLeft = [2, 3]; g.call = 2; g.power = 4.35;
    g.message = 'Take-out weight: peel the gold shot stone clean out of the house.';
    announce('TAKE-OUT INCOMING!', 'Hit weight 4.35 — nose-on contact sends shot stone through the back.');
  }
}
if (SHOT) stageShot(SHOT);
requestAnimationFrame(frame);
