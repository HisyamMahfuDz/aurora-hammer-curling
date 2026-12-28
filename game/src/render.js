// Aurora Hammer — broadcast rink rendering (canvas, no assets).
import { SHEET, RINGS, distToButton } from './physics.js';
export const W = 1280, H = 720;
const SX = 27.2, SY = 54, OX = 46, CY = 318;
export const px = x => OX + x * SX;
export const py = y => CY + y * SY;
export const TEAMS = [
  { name: 'YOU · AURORA', short: 'AUR', color: '#e33f4e', dark: '#8f1d2c', glow: '#ffb3ba' },
  { name: 'RIVAL · BASALT', short: 'BAS', color: '#f2b63c', dark: '#96690f', glow: '#ffe1a1' },
];
function rr(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r); c.closePath();
}
export function drawBackdrop(c, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0a1a30'); g.addColorStop(0.55, '#0d2742'); g.addColorStop(1, '#081222');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // Aurora ribbons over the rink roofline.
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 26 + i * 15 + Math.sin(x * 0.006 + t * 0.0004 + i * 1.7) * 13;
      x === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
    }
    c.strokeStyle = ['rgba(64,255,190,.20)', 'rgba(90,200,255,.16)', 'rgba(190,120,255,.13)'][i];
    c.lineWidth = 9 - i * 2; c.stroke();
  }
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 70; i++) {
    const x = (i * 173) % W, y = (i * 97) % 78;
    c.globalAlpha = 0.25 + ((i * 37) % 10) / 18; c.fillRect(x, y, 2, 2);
  }
  c.globalAlpha = 1;
}
export function drawSheet(c) {
  const x0 = px(0), x1 = px(SHEET.length), y0 = py(-SHEET.width / 2), y1 = py(SHEET.width / 2);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.55)'; c.shadowBlur = 26; c.shadowOffsetY = 10;
  const ice = c.createLinearGradient(0, y0, 0, y1);
  ice.addColorStop(0, '#dceefb'); ice.addColorStop(0.5, '#f4faff'); ice.addColorStop(1, '#cfe4f6');
  c.fillStyle = ice; rr(c, x0, y0, x1 - x0, y1 - y0, 18); c.fill();
  c.restore();
  // Pebble sparkle + skate scuffs, seeded so the ice never shimmers.
  c.fillStyle = 'rgba(140,180,215,.35)';
  for (let i = 0; i < 420; i++) {
    const x = x0 + ((i * 271) % 1130), y = y0 + ((i * 149) % 268);
    c.fillRect(x, y, 2, 1.4);
  }
  c.strokeStyle = 'rgba(120,165,205,.28)'; c.lineWidth = 1.4;
  for (let i = 0; i < 26; i++) {
    c.beginPath();
    const y = y0 + 14 + ((i * 61) % 250);
    c.moveTo(x0 + 30 + ((i * 197) % 500), y);
    c.quadraticCurveTo(x0 + 420 + ((i * 131) % 500), y + ((i % 5) - 2) * 7, x1 - 60, y + ((i % 3) - 1) * 9);
    c.stroke();
  }
  // Lines: hack, hog, tee, back, centre.
  const line = (x, col, w, dash) => {
    c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []);
    c.beginPath(); c.moveTo(px(x), y0 + 4); c.lineTo(px(x), y1 - 4); c.stroke(); c.setLineDash([]);
  };
  line(SHEET.hogX, '#d23b4a', 5); line(SHEET.teeX, 'rgba(40,90,160,.65)', 3);
  line(SHEET.backX, 'rgba(40,90,160,.65)', 3); line(SHEET.guardX, 'rgba(40,90,160,.35)', 2, [7, 7]);
  c.strokeStyle = 'rgba(40,90,160,.5)'; c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(x0 + 8, CY); c.lineTo(x1 - 8, CY); c.stroke();
  // The house: blue, white, red, button (broadcast ellipse).
  const cols = ['#2b6cb8', '#f7fbff', '#d23b4a', '#f7fbff'];
  RINGS.forEach((r, i) => {
    c.beginPath(); c.ellipse(px(SHEET.teeX), CY, r * SX, r * SY, 0, 0, 6.29);
    c.fillStyle = cols[i]; c.fill();
    c.strokeStyle = 'rgba(20,60,110,.35)'; c.lineWidth = 1.6; c.stroke();
  });
  c.beginPath(); c.ellipse(px(SHEET.teeX), CY, 5, 8, 0, 0, 6.29);
  c.fillStyle = '#123a66'; c.fill();
  // Hacks + labels.
  c.fillStyle = '#24344a';
  rr(c, px(SHEET.hackX) - 16, CY - 26, 10, 18, 3); c.fill();
  rr(c, px(SHEET.hackX) - 16, CY + 8, 10, 18, 3); c.fill();
  c.font = '700 13px system-ui'; c.fillStyle = 'rgba(25,60,100,.75)'; c.textAlign = 'center';
  c.fillText('HACK', px(SHEET.hackX), y1 + 20);
  c.fillText('HOG LINE', px(SHEET.hogX), y1 + 20);
  c.fillText('FREE-GUARD ZONE', px((SHEET.guardX + SHEET.teeX) / 2), y1 + 20);
  c.fillText('TEE', px(SHEET.teeX), y0 - 9);
  c.fillText('BACK LINE', px(SHEET.backX), y1 + 20);
  c.textAlign = 'left';
}
export function drawStone(c, s, opts = {}) {
  const x = px(s.x), y = py(s.y), r = opts.r || 13.5, team = TEAMS[s.team];
  c.save(); c.translate(x, y);
  c.beginPath(); c.ellipse(2.5, 4, r, r * 0.82, 0, 0, 6.29);
  c.fillStyle = 'rgba(30,60,95,.30)'; c.fill();
  const body = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  body.addColorStop(0, '#8d99a8'); body.addColorStop(0.55, '#5b6774'); body.addColorStop(1, '#333d49');
  c.beginPath(); c.arc(0, 0, r, 0, 6.29); c.fillStyle = body; c.fill();
  c.strokeStyle = 'rgba(15,25,40,.6)'; c.lineWidth = 1.4; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.78, 0, 6.29);
  c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2; c.stroke();
  // Handle in team colour, rotated by the stone's spin.
  c.rotate(s.angle);
  c.beginPath(); c.arc(0, 0, r * 0.52, 0, 6.29); c.fillStyle = team.color; c.fill();
  c.strokeStyle = team.dark; c.lineWidth = 1.6; c.stroke();
  rr(c, -r * 0.42, -r * 0.17, r * 0.84, r * 0.34, r * 0.16);
  c.fillStyle = team.dark; c.fill();
  c.fillStyle = 'rgba(255,255,255,.85)';
  c.beginPath(); c.arc(r * 0.3, 0, r * 0.09, 0, 6.29); c.fill();
  c.restore();
  if (opts.shot) {
    c.beginPath(); c.arc(x, y, r + 6 + Math.sin(Date.now() / 240) * 1.6, 0, 6.29);
    c.strokeStyle = '#ffd94d'; c.lineWidth = 3; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
    c.font = '800 12px system-ui'; c.fillStyle = '#8a6100'; c.textAlign = 'center';
    c.fillText('SHOT', x, y - r - 13); c.textAlign = 'left';
  }
}
export function drawTrail(c, s) {
  if (s.trail.length < 2) return;
  for (let i = 1; i < s.trail.length; i++) {
    const a = s.trail[i - 1], b = s.trail[i];
    c.beginPath(); c.moveTo(px(a.x), py(a.y)); c.lineTo(px(b.x), py(b.y));
    // Swept ice shines teal; untouched line stays faint — the bend is visible.
    c.strokeStyle = b.sweep > 0.25 ? 'rgba(0,190,190,.75)' : 'rgba(90,140,190,.34)';
    c.lineWidth = b.sweep > 0.25 ? 7 : 3.4; c.lineCap = 'round'; c.stroke();
  }
}
// Two sweepers with brooms working the ice ahead of the stone.
export function drawSweepers(c, s, sweep, t) {
  if (!s.moving) return;
  const x = px(s.x), y = py(s.y), v = Math.hypot(s.vx, s.vy) || 1;
  const fx = s.vx / v, fy = s.vy / v;
  [-1, 1].forEach((side, i) => {
    const bob = Math.sin(t / 90 + i * 2.4) * (2 + sweep * 5);
    const bx = x + fx * 34 - fy * side * 20, by = y + fy * 34 + fx * side * 20 + bob * 0.4;
    // Brush head scrubbing side to side.
    const scrub = Math.sin(t / 55 + i * 3.1) * (4 + sweep * 9);
    c.strokeStyle = '#5a3d22'; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(bx, by - 20); c.lineTo(bx + scrub, by + 8); c.stroke();
    rr(c, bx + scrub - 13, by + 6, 26, 8, 3);
    c.fillStyle = sweep > 0.25 ? '#00b8b8' : '#7d8ea3'; c.fill();
    // Sweeper figure: kit, head, legs in stride.
    const kit = TEAMS[s.team].color;
    c.strokeStyle = '#1d2c42'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(bx, by - 26); c.lineTo(bx - 8 + bob, by - 2);
    c.moveTo(bx, by - 26); c.lineTo(bx + 9 - bob, by - 3); c.stroke();
    c.strokeStyle = kit; c.lineWidth = 8;
    c.beginPath(); c.moveTo(bx, by - 48); c.lineTo(bx, by - 26); c.stroke();
    c.beginPath(); c.arc(bx, by - 57, 8, 0, 6.29); c.fillStyle = '#f2c79b'; c.fill();
    c.beginPath(); c.arc(bx, by - 60, 8, 3.2, 6.1); c.fillStyle = kit; c.fill();
    if (sweep > 0.25) { // ice spray off the brush
      c.fillStyle = 'rgba(190,240,255,.9)';
      for (let k = 0; k < 7; k++) {
        c.fillRect(bx + scrub + ((k * 37 + (t / 16 | 0)) % 26) - 13, by + 2 - ((k * 23) % 15), 2.4, 2.4);
      }
    }
  });
  if (sweep > 0.25) {
    c.font = '900 17px system-ui'; c.fillStyle = '#007d86'; c.textAlign = 'center';
    c.fillText('SWEEPING — LINE HELD STRAIGHT!', x, y - 84); c.textAlign = 'left';
  }
}
export function drawScoreboard(c, g) {
  rr(c, 26, 14, 1228, 62, 14);
  c.fillStyle = 'rgba(8,22,40,.88)'; c.fill();
  c.strokeStyle = 'rgba(120,200,255,.4)'; c.lineWidth = 1.6; c.stroke();
  c.font = '900 25px system-ui'; c.fillStyle = '#fff';
  c.fillText('AURORA HAMMER', 46, 55);
  c.font = '700 13px system-ui'; c.fillStyle = '#9fd8ff';
  c.fillText('CURLING · 4 ENDS · 8 STONES EACH', 48, 71);
  // End-by-end grid.
  const gx = 430, gw = 52;
  c.font = '800 13px system-ui'; c.textAlign = 'center';
  for (let e = 0; e < 4; e++) {
    c.fillStyle = e + 1 === g.end ? '#ffd94d' : '#8fb6d9';
    c.fillText('END ' + (e + 1), gx + e * gw + 24, 36);
    TEAMS.forEach((team, ti) => {
      const val = g.endScores[e] ? g.endScores[e][ti] : '–';
      c.fillStyle = ti === 0 ? '#ff8b96' : '#ffd27a';
      c.font = '900 16px system-ui';
      c.fillText(String(val), gx + e * gw + 24, ti === 0 ? 54 : 72);
      c.font = '800 13px system-ui';
    });
  }
  c.textAlign = 'left';
  TEAMS.forEach((team, ti) => {
    const x = 700 + ti * 272;
    rr(c, x, 24, 252, 42, 10); c.fillStyle = 'rgba(255,255,255,.07)'; c.fill();
    c.beginPath(); c.arc(x + 24, 45, 13, 0, 6.29); c.fillStyle = team.color; c.fill();
    c.font = '800 16px system-ui'; c.fillStyle = '#fff';
    c.fillText(team.name, x + 46, 42);
    c.font = '700 12.5px system-ui'; c.fillStyle = '#bcd9f2';
    const left = g.stonesLeft[ti];
    c.fillText('stones left ' + left + (g.hammer === ti ? '  ·  🔨 HAMMER' : ''), x + 46, 60);
    c.font = '900 30px system-ui'; c.fillStyle = '#fff'; c.textAlign = 'right';
    c.fillText(String(g.score[ti]), x + 238, 57); c.textAlign = 'left';
  });
}
export function drawHouseCam(c, stones) {
  const cx = 1128, cy = 196, scale = 52;
  c.save();
  rr(c, cx - 108, cy - 108, 216, 232, 16);
  c.fillStyle = 'rgba(8,22,40,.88)'; c.fill();
  c.strokeStyle = 'rgba(120,200,255,.45)'; c.lineWidth = 1.6; c.stroke();
  c.font = '800 13px system-ui'; c.fillStyle = '#9fd8ff'; c.textAlign = 'center';
  c.fillText('HOUSE CAM · TRUE SCALE', cx, cy - 86);
  const cols = ['#2b6cb8', '#f7fbff', '#d23b4a', '#f7fbff'];
  RINGS.forEach((r, i) => {
    c.beginPath(); c.arc(cx, cy + 8, r * scale, 0, 6.29);
    c.fillStyle = cols[i]; c.fill(); c.strokeStyle = 'rgba(20,60,110,.4)'; c.stroke();
  });
  stones.filter(s => !s.dead && distToButton(s) < 2.6).forEach(s => {
    const x = cx + (s.x - SHEET.teeX) * scale, y = cy + 8 + s.y * scale;
    c.beginPath(); c.arc(x, y, 9, 0, 6.29); c.fillStyle = '#4b5766'; c.fill();
    c.beginPath(); c.arc(x, y, 5.4, 0, 6.29); c.fillStyle = TEAMS[s.team].color; c.fill();
  });
  c.font = '700 12px system-ui'; c.fillStyle = '#d7ecff';
  c.fillText('closest to the button scores', cx, cy + 112);
  c.textAlign = 'left'; c.restore();
}
export { rr };
