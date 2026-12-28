// Aurora Hammer — a complete curling match: aim, weight, curl, sweep.
// You skip Aurora (red) against Basalt (gold): 4 ends, 8 stones each,
// hammer to the team that did not score, closest stones count.
import { SHEET, makeStone, stepStone, collide, scoreEnd, shotStone, speed } from './physics.js';
import { planShot, launchFor, CALL_LABEL } from './ai.js';
import { nextHammer, endOutcome, isExtraEnd, guardProtected, hogViolation,
         countingStones } from './rules.js';
import { W, H, px, py, invY, TEAMS, drawBackdrop, drawSheet, drawStone, drawTrail,
         drawSweepers, drawScoreboard, rr } from './render.js';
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
  touched: false, preThrow: [],
  message: 'Click or press Enter to start the match.',
};
// Virtual clock: advanceTime() (test hook) drives the same update loop
// deterministically instead of waiting on wall-clock animation frames.
let vnow = null;
const nowMs = () => (vnow === null ? performance.now() : vnow);
function announce(text, sub, ms = 2600) {
  g.banner = text; g.bannerSub = sub || ''; g.bannerUntil = nowMs() + ms;
  status.textContent = text + '. ' + g.bannerSub;
}
function newMatch() {
  g.end = 1; g.hammer = 0; g.score = [0, 0]; g.endScores = [];
  startEnd(); announce('END 1 — YOU HOLD THE HAMMER', 'Last stone of the end is yours. Make it count.');
}
function startEnd() {
  g.stones = []; g.stonesLeft = [8, 8]; g.thrown = 0;
  g.turn = g.hammer === 0 ? 1 : 0;              // hammer team throws last
  g.phase = g.turn === 0 ? 'aim' : 'ai-wait'; g.aiTimer = nowMs() + 900;
  g.message = g.turn === 0 ? 'Your stone: aim with the mouse.' : 'Basalt throws first — hammer stays with you.';
}
function throwStone(team, angle, power, spin, label) {
  // Snapshot resting stones: the five-rock rule may need to put a guard back.
  g.preThrow = g.stones.filter(s => !s.dead)
    .map(s => ({ stone: s, x: s.x, y: s.y }));
  g.touched = false;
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
  const delivered = g.active;
  g.active = null; setRumble(0, false);
  // Five-rock rule: through the first five stones, removing an opponent
  // guard from the free-guard zone is illegal — the guard goes back where
  // it rested and the delivered stone is taken out of play.
  let ruled = false;
  if (delivered) {
    for (const snap of g.preThrow) {
      const before = { ...snap.stone, x: snap.x, y: snap.y, dead: false };
      if (snap.stone.dead && guardProtected(before, delivered.team, g.thrown)) {
        snap.stone.dead = false;
        snap.stone.x = snap.x; snap.stone.y = snap.y;
        snap.stone.vx = 0; snap.stone.vy = 0; snap.stone.moving = false;
        delivered.dead = true; delivered.moving = false;
        announce('FREE-GUARD VIOLATION — GUARD RESTORED',
          'Five-rock rule: guards cannot be removed in the first five stones. Delivered stone is out.');
        ruled = true;
        break;
      }
    }
  }
  // Hog-line rule: short of the far hog without touching a stone in play
  // means the delivered stone comes off.
  if (!ruled && delivered && hogViolation(delivered, g.touched)) {
    delivered.dead = true;
    announce('HOGGED — STONE REMOVED', 'Too light: it never crossed the hog line. Add weight.');
  }
  g.stones = g.stones.filter(s => !s.dead || s.trail.length > 4);
  if (g.stonesLeft[0] + g.stonesLeft[1] === 0) return finishEnd();
  g.turn = g.stonesLeft[1 - g.turn] > 0 ? 1 - g.turn : g.turn;
  if (g.turn === 0) { g.phase = 'aim'; g.message = 'Your stone — read the house, pick a call.'; }
  else { g.phase = 'ai-wait'; g.aiTimer = nowMs() + 1100; g.message = 'Basalt skip is reading the house…'; }
}
function finishEnd() {
  const r = scoreEnd(g.stones);
  const pts = [0, 0];
  if (r.team !== null) { pts[r.team] = r.points; g.score[r.team] += r.points; }
  // Blank end keeps the hammer; a scored end passes it to the other team.
  g.hammer = nextHammer(g.hammer, r);
  g.endScores[g.end - 1] = pts;
  chime(r.team === 0);
  const outcome = endOutcome(g.end, g.score);
  if (outcome === 'match-end') {
    g.phase = 'match-end';
    const win = g.score[0] > g.score[1];
    announce(win ? 'AURORA WINS THE MATCH!' : 'BASALT TAKES THE MATCH',
      'Final: Aurora ' + g.score[0] + ' — ' + g.score[1] + ' Basalt' +
      (isExtraEnd(g.end) ? ' after an extra end' : '') + '. Click / Enter for a rematch.', 999999);
    return;
  }
  g.phase = 'end-break';
  const head = r.team === null
    ? 'BLANK END — NO SCORE, HAMMER STAYS WITH ' + TEAMS[g.hammer].short
    : TEAMS[r.team].short + ' SCORES ' + r.points + (r.points > 1 ? ' POINTS' : ' POINT');
  const next = outcome === 'extra-end'
    ? 'Tied after ' + g.end + ' ends — EXTRA END decides it. Click / Enter to play it.'
    : 'Click / Enter for ' + (isExtraEnd(g.end + 1) ? 'the extra end' : 'end ' + (g.end + 1)) + '.';
  announce(head,
    (isExtraEnd(g.end) ? 'Extra end' : 'End ' + g.end) + ' done · Aurora ' + g.score[0] +
    ' — ' + g.score[1] + ' Basalt · hammer to ' + TEAMS[g.hammer].short + '. ' + next, 999999);
}
function nextEnd() {
  g.end++; startEnd();
  announce(isExtraEnd(g.end) ? 'EXTRA END — WINNER TAKES THE MATCH' : 'END ' + g.end,
    'Hammer: ' + TEAMS[g.hammer].name + ' · Aurora ' + g.score[0] + ' — ' + g.score[1] + ' Basalt');
}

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
        const a = g.stones[i], b = g.stones[j];
        if ((a === g.active || b === g.active) && !a.dead && !b.dead &&
            Math.hypot(a.x - b.x, a.y - b.y) < SHEET.stoneR * 2 + 0.01) g.touched = true;
        const hit = collide(a, b);
        if (hit > 0.12) clack(hit);
      }
  }
  if (g.active) setRumble(speed(g.active), g.sweep > 0.3);
  if (!g.stones.some(s => s.moving && !s.dead)) settle();
}
function drawControls(now) {
  rr(c, 14, 566, 1252, 140, 16);
  c.fillStyle = 'rgba(8,22,40,.9)'; c.fill();
  c.strokeStyle = 'rgba(120,200,255,.4)'; c.lineWidth = 1.6; c.stroke();
  c.font = '800 16px system-ui'; c.fillStyle = '#fff';
  c.fillText(g.message, 36, 596);
  // Call buttons.
  CALLS.forEach((call, i) => {
    const x = 36 + i * 196;
    rr(c, x, 610, 182, 64, 12);
    c.fillStyle = g.call === i ? '#e33f4e' : 'rgba(255,255,255,.09)'; c.fill();
    c.strokeStyle = g.call === i ? '#ffb3ba' : 'rgba(255,255,255,.25)'; c.stroke();
    c.font = '900 19px system-ui'; c.fillStyle = '#fff';
    c.fillText((i + 1) + ' · ' + call.label, x + 16, 640);
    c.font = '700 12.5px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText(call.hint, x + 16, 662);
  });
  // Weight meter with call zones.
  const mx = 660, mw = 330;
  c.font = '800 13px system-ui'; c.fillStyle = '#9fd8ff';
  c.fillText('WEIGHT (↑↓ / wheel): ' + g.power.toFixed(2), mx, 610);
  rr(c, mx, 634, mw, 22, 9); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  // Guard weight floor: below ~2.85 the stone dies short of the hog
  // line at 28.1 m and is hogged out, so the GUARD zone starts there.
  const zones = [[2.85, 3.05, '#57c7ff', 'GUARD'], [3.05, 3.6, '#69e58f', 'DRAW'], [3.9, 4.7, '#ff7a5c', 'HIT']];
  zones.forEach(([a, b, col, lab]) => {
    const x = mx + (a - 2.4) / 2.4 * mw, w = (b - a) / 2.4 * mw;
    rr(c, x, 634, w, 22, 6); c.fillStyle = col; c.globalAlpha = 0.75; c.fill(); c.globalAlpha = 1;
    // GUARD zone is narrow on the meter (2.85-3.05): shrink its label to fit.
    c.font = '800 ' + (w < 40 ? '8.5' : '10.5') + 'px system-ui';
    c.fillStyle = '#10233c'; c.textAlign = 'center';
    c.fillText(lab, x + w / 2, 649); c.textAlign = 'left';
  });
  const needle = mx + (g.power - 2.4) / 2.4 * mw;
  c.fillStyle = '#fff'; c.beginPath();
  c.moveTo(needle, 628); c.lineTo(needle - 7, 616); c.lineTo(needle + 7, 616); c.fill();
  c.fillRect(needle - 1.6, 630, 3.2, 32);
  // Curl + sweep indicators.
  c.font = '800 14px system-ui'; c.fillStyle = '#fff';
  c.fillText('CURL (Q/E): ' + (g.spin > 0 ? '↪ bends right late' : '↩ bends left late'), 1024, 624);
  rr(c, 1024, 634, 200, 22, 9); c.fillStyle = 'rgba(255,255,255,.12)'; c.fill();
  if (g.sweep > 0.02) { rr(c, 1024, 634, 200 * g.sweep, 22, 9); c.fillStyle = '#00c8c8'; c.fill(); }
  c.font = '800 11.5px system-ui'; c.fillStyle = '#d7ecff';
  c.fillText(g.phase === 'sliding' ? 'SWEEP! hold mouse / S' : 'sweep meter', 1036, 649);
  c.font = '700 13px system-ui'; c.fillStyle = '#8fb6d9';
  c.fillText('Mouse aim · 1/2/3 call · Space throw · hold mouse/S sweep · R restart', 660, 690);
}
function drawAim() {
  if (g.phase !== 'aim') return;
  const pts = predict();
  pts.forEach((p, i) => {
    if (p.x < 21.7) return;   // camera left edge: guide starts on-frame
    c.beginPath(); c.arc(px(p.x), py(p.y), i === pts.length - 1 ? 11 : 5, 0, 6.29);
    c.fillStyle = i === pts.length - 1 ? 'rgba(227,63,78,.9)' : 'rgba(227,63,78,.55)'; c.fill();
  });
  // Broom target where the skip stands.
  const bx = px(SHEET.teeX), by = py(g.aimY);
  c.strokeStyle = '#007d86'; c.lineWidth = 5; c.lineCap = 'round';
  c.beginPath(); c.moveTo(bx, by - 42); c.lineTo(bx, by + 4); c.stroke();
  rr(c, bx - 19, by + 2, 38, 11, 4); c.fillStyle = '#00b8b8'; c.fill();
  // Label pill: plain teal text vanished against the blue house ring.
  rr(c, bx - 36, by - 68, 72, 20, 9); c.fillStyle = 'rgba(255,255,255,.92)'; c.fill();
  c.font = '900 14px system-ui'; c.fillStyle = '#007d86'; c.textAlign = 'center';
  c.fillText('BROOM', bx, by - 53); c.textAlign = 'left';
  // Delivery preview stone entering past the hack arrow, left edge.
  drawStone(c, makeStone(0, 22.65, 0));
}
function draw(now) {
  drawBackdrop(c, now);
  drawSheet(c);
  for (const s of g.stones) if (!s.dead) drawTrail(c, s);
  drawAim();
  const shot = shotStone(g.stones);
  const counting = countingStones(g.stones);
  for (const s of g.stones) if (!s.dead)
    drawStone(c, s, { shot: s === shot && g.phase !== 'aim', counting: counting.includes(s) });
  if (g.active) drawSweepers(c, g.active, g.sweep, now);
  drawScoreboard(c, g, counting);
  drawControls(now);
  if (g.phase === 'title') {
    rr(c, 290, 186, 700, 300, 22); c.fillStyle = 'rgba(6,18,36,.92)'; c.fill();
    c.strokeStyle = 'rgba(120,220,255,.6)'; c.lineWidth = 2; c.stroke();
    c.textAlign = 'center';
    c.font = '900 58px system-ui'; c.fillStyle = '#fff';
    c.fillText('AURORA HAMMER', 640, 264);
    c.font = '800 20px system-ui'; c.fillStyle = '#7ee8c7';
    c.fillText('C U R L I N G   U N D E R   T H E   L I G H T S', 640, 298);
    c.font = '600 18px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText('Aim the broom, set the weight, choose the curl —', 640, 344);
    c.fillText('then sweep to bend the line into the house.', 640, 372);
    c.fillText('Draws, guards, freezes and take-outs vs the Basalt skip.', 640, 400);
    c.font = '900 22px system-ui'; c.fillStyle = '#ffd94d';
    c.fillText('CLICK OR PRESS ENTER TO PLAY', 640, 454);
    c.textAlign = 'left';
  } else if (now < g.bannerUntil && g.banner) {
    const w = Math.max(560, g.banner.length * 17);
    rr(c, 640 - w / 2, 500, w, 60, 16);
    c.fillStyle = 'rgba(6,18,36,.9)'; c.fill();
    c.strokeStyle = 'rgba(255,217,77,.65)'; c.lineWidth = 1.8; c.stroke();
    c.textAlign = 'center';
    c.font = '900 27px system-ui'; c.fillStyle = '#ffd94d';
    c.fillText(g.banner, 640, 529);
    c.font = '600 15.5px system-ui'; c.fillStyle = '#d7ecff';
    c.fillText(g.bannerSub, 640, 552);
    c.textAlign = 'left';
  }
}
// Screenshot scenes hold their staged state; live play updates normally.
function frame(now) { if (!SHOT) update(now); draw(now); requestAnimationFrame(frame); }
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
  if (g.phase === 'aim') g.aimY = Math.max(-2.1, Math.min(2.1, invY(p.y)));
});
canvas.addEventListener('pointerdown', e => {
  unlockAudio();
  const p = toGame(e);
  if (g.phase === 'title' || g.phase === 'match-end') return newMatch();
  if (g.phase === 'end-break') return nextEnd();
  if (g.phase === 'sliding') { g.sweepHeld = true; return; }
  if (g.phase === 'aim') {
    for (let i = 0; i < 3; i++)
      if (p.x > 36 + i * 196 && p.x < 218 + i * 196 && p.y > 610 && p.y < 674) {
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
// Numbers must be reachable in a real match: end 1 Aurora 2, end 2
// Basalt 3 (hammer back to Aurora), so end 3 runs at 2-3, hammer Aurora.
function stageShot(kind) {
  g.end = 3; g.score = [2, 3]; g.endScores = [[2, 0], [0, 3]]; g.hammer = 0;
  const put = (team, x, y, angle) => {
    const s = makeStone(team, x, y); s.angle = angle;
    s.trail = []; g.stones.push(s); return s;
  };
  if (kind === 'cover' || kind === 'play') {
    put(1, 34.1, 0.42, 1.2); put(0, 34.85, -0.5, 2.6); put(0, 35.6, 0.75, 0.4);
    put(1, 33.2, -1.05, 3.4); put(0, 36.4, -0.15, 5.1); put(1, 30.6, 0.3, 2.2);
    put(0, 31.8, -0.85, 4.4); put(1, 37.3, 1.0, 0.9);
    const live = put(0, 26.4, -0.55, 0.8);
    live.moving = true; live.vx = 1.35; live.vy = 0.16; live.spin = 1;
    // Long brush trail across the zoomed frame: pale unswept curl, then
    // teal swept ice bending back toward the button.
    for (let i = 0; i <= 52; i++) {
      const bend = i < 28 ? -1.7 + i * 0.045 : -0.44 - (i - 28) * 0.005;
      live.trail.push({ x: 21.9 + i * 0.088, y: bend, sweep: i > 28 ? 1 : 0 });
    }
    g.active = live; g.sweep = 1; g.phase = 'sliding';
    g.stonesLeft = [3, 3]; g.thrown = 10; g.turn = 0;
    g.message = 'End 3 · Aurora sweeping hard — the line bends back toward the button.';
    announce('SWEEP! DRAW TO THE BUTTON', 'Basalt holds shot (gold, dashed) — this stone must curl inside it.');
  } else if (kind === 'aim') {
    put(1, 34.2, 0.35, 1.2); put(0, 35.3, -0.8, 2.6); put(1, 30.7, -0.25, 3.4);
    put(0, 33.4, 1.15, 0.4); put(1, 36.2, 0.9, 5.1); put(0, 31.9, 0.95, 2.0);
    put(1, 37.4, -0.7, 4.1);
    g.phase = 'aim'; g.turn = 0; g.stonesLeft = [5, 4]; g.thrown = 7;
    g.aimY = -0.85; g.power = 3.28; g.spin = 1;
    g.message = 'Your call: DRAW around the guard — broom wide, curl brings it home.';
    announce('END 3 · YOUR STONE', 'Dotted line is the predicted curl. Space / click to throw.');
  } else if (kind === 'end') {
    put(0, 34.45, 0.12, 1.2); put(0, 34.9, -0.62, 2.6); put(0, 33.8, 0.78, 0.4);
    put(1, 35.7, 0.55, 3.4); put(1, 33.1, -1.2, 5.1); put(1, 30.6, 0.3, 2.2);
    put(0, 36.3, -0.3, 4.4); put(1, 37.2, -0.9, 0.9);
    g.phase = 'end-break'; g.stonesLeft = [0, 0]; g.thrown = 16;
    g.endScores = [[2, 0], [0, 3], [3, 0]]; g.score = [5, 3]; g.hammer = 1;
    g.message = 'Three Aurora stones count — hammer flips to Basalt for end 4.';
    announce('AURORA SCORES 3 POINTS', 'End 3 done · Aurora 5 — 3 Basalt · hammer to BAS. Click / Enter for end 4.', 999999);
  } else if (kind === 'takeout') {
    put(1, 34.35, 0.18, 1.2); put(0, 35.4, -0.9, 2.6); put(1, 33.3, 1.05, 3.4);
    put(0, 36.1, 0.7, 0.4); put(1, 30.8, -0.6, 2.2); put(0, 37.2, -0.25, 5.0);
    const live = put(0, 31.9, 0.02, 0.8);
    live.moving = true; live.vx = 2.6; live.vy = 0.05; live.spin = -1;
    for (let i = 0; i <= 26; i++)
      live.trail.push({ x: 24.6 + i * 0.28, y: 0.62 - i * 0.023, sweep: i > 18 ? 1 : 0 });
    g.active = live; g.phase = 'sliding'; g.stonesLeft = [4, 4];
    g.thrown = 8; g.turn = 0; g.call = 2; g.power = 4.35;
    g.message = 'Take-out weight: peel the gold shot stone clean out of the house.';
    announce('TAKE-OUT INCOMING!', 'Hit weight 4.35 — nose-on contact sends shot stone through the back.');
  }
}
if (SHOT) stageShot(SHOT);

// Test hooks (develop-web-game loop): read real state as text, and step
// the simulation deterministically without waiting on animation frames.
window.render_game_to_text = () => JSON.stringify({
  phase: g.phase, end: g.end, extraEnd: isExtraEnd(g.end), hammer: g.hammer,
  score: g.score, endScores: g.endScores, stonesLeft: g.stonesLeft,
  thrown: g.thrown, turn: g.turn, banner: g.banner,
  stones: g.stones.filter(s => !s.dead)
    .map(s => ({ team: s.team, x: +s.x.toFixed(2), y: +s.y.toFixed(2), moving: s.moving })),
  counting: countingStones(g.stones).length,
});
window.advanceTime = ms => {
  if (vnow === null) vnow = performance.now();
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) { vnow += 1000 / 60; update(vnow); }
  draw(vnow);
};
requestAnimationFrame(frame);
