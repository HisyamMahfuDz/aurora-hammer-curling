// Aurora Hammer — broadcast rink rendering (canvas, no assets).
// One uniform scale for both axes, so the house is a true circle.
// The camera zooms on the playing end: delivery stretch, the hog line
// 6.4 m in front of the tee, the free-guard zone and the house fill the
// frame at ~69 px/m (house ~250 px across); the hack sits off-frame
// left, marked by an arrow where stones enter.
import { SHEET, RINGS } from './physics.js';
import { isExtraEnd } from './rules.js';

export const W = 1280, H = 720;
const SCALE = 69;                 // px per sheet metre, x and y alike
const VIEW_X0 = 21.5;             // sheet metre at the left ice edge
const OX = 14, CY = 326;          // ice left edge, centre-line height
export const px = x => OX + (x - VIEW_X0) * SCALE;
export const py = y => CY + y * SCALE;
export const invY = screenY => (screenY - CY) / SCALE;
export const STONE_PX = 17;       // drawn stone radius (readability)

export const TEAMS = [
  { name: 'YOU · AURORA', short: 'AUR', color: '#e33f4e', dark: '#8f1d2c', glow: '#ffb3ba' },
  { name: 'RIVAL · BASALT', short: 'BAS', color: '#f2b63c', dark: '#96690f', glow: '#ffe1a1' },
];

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function text(c, str, x, y, font, fill, align = 'left') {
  c.font = font; c.fillStyle = fill; c.textAlign = align;
  c.fillText(str, x, y); c.textAlign = 'left';
}

export function drawBackdrop(c, t) {
  const sky = c.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#0a1a30');
  sky.addColorStop(0.5, '#0d2742');
  sky.addColorStop(1, '#081222');
  c.fillStyle = sky;
  c.fillRect(0, 0, W, H);
  // Aurora ribbons drifting over the roofline.
  const ribbons = ['rgba(64,255,190,.20)', 'rgba(90,200,255,.16)', 'rgba(190,120,255,.13)'];
  ribbons.forEach((col, i) => {
    c.beginPath();
    for (let x = 0; x <= W; x += 16) {
      const y = 24 + i * 14 + Math.sin(x * 0.006 + t * 0.0004 + i * 1.7) * 12;
      if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.strokeStyle = col;
    c.lineWidth = 9 - i * 2;
    c.stroke();
  });
  c.fillStyle = '#ffffff';
  for (let i = 0; i < 70; i++) {
    c.globalAlpha = 0.25 + ((i * 37) % 10) / 18;
    c.fillRect((i * 173) % W, (i * 97) % 74, 2, 2);
  }
  c.globalAlpha = 1;
  drawStands(c, t);
}

// One slim crowd row + sponsor boards: trimmed so the zoomed sheet
// (69 px/m) owns the frame instead of the stands.
function drawStands(c, t) {
  const top = 90, boardY = 112;
  c.fillStyle = '#10283f';
  c.fillRect(0, top, W, boardY - top);
  const kit = ['#e33f4e', '#f2b63c', '#7ee8c7', '#d7ecff', '#9fd8ff', '#ffffff'];
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 118; i++) {
      const x = 8 + i * 10.8 + (row % 2) * 5;
      const bob = Math.sin(t / 420 + i * 1.31 + row * 2.2) * 1.4;
      c.fillStyle = kit[(i * 7 + row * 3) % kit.length];
      c.globalAlpha = 0.5 + ((i * 13 + row) % 5) / 9;
      c.beginPath();
      c.arc(x, top + 6 + row * 9 + bob, 3.2, 0, 6.29);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  const boards = ['AURORA HAMMER', 'CURLING UNDER THE LIGHTS', 'BASALT', 'SWEEP HARD', 'END BY END'];
  boards.forEach((label, i) => {
    const x = 14 + i * 252;
    rr(c, x, boardY, 240, 21, 5);
    c.fillStyle = i % 2 ? '#123a5e' : '#0e2c49';
    c.fill();
    c.strokeStyle = 'rgba(120,200,255,.35)';
    c.lineWidth = 1.2;
    c.stroke();
    text(c, label, x + 120, boardY + 15, '900 13px system-ui',
      i % 2 ? '#ffd94d' : '#9fd8ff', 'center');
  });
}

export function drawSheet(c) {
  const iceL = OX, iceR = W - OX, iceT = 140, iceB = 558;
  const sheetT = py(-SHEET.width / 2), sheetB = py(SHEET.width / 2);
  c.save();
  c.shadowColor = 'rgba(0,0,0,.55)';
  c.shadowBlur = 24;
  c.shadowOffsetY = 8;
  const ice = c.createLinearGradient(0, iceT, 0, iceB);
  ice.addColorStop(0, '#d9ecfa');
  ice.addColorStop(0.5, '#f4faff');
  ice.addColorStop(1, '#c9e0f4');
  c.fillStyle = ice;
  rr(c, iceL, iceT, iceR - iceL, iceB - iceT, 16);
  c.fill();
  c.restore();

  // Free-guard zone shading: hog line to tee, house cut out by overpaint.
  c.fillStyle = 'rgba(64,160,255,.13)';
  c.fillRect(px(SHEET.hogX), sheetT, px(SHEET.teeX) - px(SHEET.hogX), sheetB - sheetT);
  // Playing width boundaries.
  c.strokeStyle = 'rgba(30,80,140,.55)';
  c.lineWidth = 2.6;
  [sheetT, sheetB].forEach(y => {
    c.beginPath(); c.moveTo(iceL + 6, y); c.lineTo(iceR - 6, y); c.stroke();
  });
  // Pebble sparkle, seeded so the ice never shimmers.
  c.fillStyle = 'rgba(140,180,215,.32)';
  for (let i = 0; i < 520; i++) {
    c.fillRect(iceL + ((i * 271) % 1240), iceT + 6 + ((i * 149) % 316), 2, 1.4);
  }
  c.strokeStyle = 'rgba(120,165,205,.25)';
  c.lineWidth = 1.3;
  for (let i = 0; i < 22; i++) {
    const y = sheetT + 12 + ((i * 61) % 196);
    c.beginPath();
    c.moveTo(iceL + 30 + ((i * 197) % 420), y);
    c.quadraticCurveTo(iceL + 480 + ((i * 131) % 420), y + ((i % 5) - 2) * 6,
      iceR - 70, y + ((i % 3) - 1) * 8);
    c.stroke();
  }

  const vline = (x, col, w, dash) => {
    c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash || []);
    c.beginPath(); c.moveTo(px(x), sheetT + 3); c.lineTo(px(x), sheetB - 3); c.stroke();
    c.setLineDash([]);
  };
  vline(SHEET.hogX, '#d23b4a', 6);
  vline(SHEET.guardX, 'rgba(40,90,160,.4)', 2, [8, 8]);
  vline(SHEET.teeX, 'rgba(40,90,160,.65)', 3);
  vline(SHEET.backX, 'rgba(40,90,160,.65)', 3);
  c.strokeStyle = 'rgba(40,90,160,.5)';
  c.lineWidth = 2.4;
  c.beginPath(); c.moveTo(iceL + 8, CY); c.lineTo(iceR - 8, CY); c.stroke();

  // The house: concentric true circles at the shared scale.
  const ringCols = ['#2b6cb8', '#f7fbff', '#d23b4a', '#f7fbff'];
  RINGS.forEach((r, i) => {
    c.beginPath();
    c.arc(px(SHEET.teeX), CY, r * SCALE, 0, 6.29);
    c.fillStyle = ringCols[i];
    c.fill();
    c.strokeStyle = 'rgba(20,60,110,.4)';
    c.lineWidth = 1.8;
    c.stroke();
  });
  c.beginPath();
  c.arc(px(SHEET.teeX), CY, 6, 0, 6.29);
  c.fillStyle = '#123a66';
  c.fill();

  // Hack arrow: stones are delivered from off-frame left.
  c.fillStyle = '#24344a';
  c.beginPath();
  c.moveTo(iceL + 4, CY - 13); c.lineTo(iceL + 34, CY); c.lineTo(iceL + 4, CY + 13);
  c.closePath(); c.fill();
  text(c, 'HACK', iceL + 8, CY - 22, '800 12px system-ui', 'rgba(25,60,100,.8)');

  // Neighbouring sheets sharing the rink, faint on the apron.
  [iceT + 27, iceB - 27].forEach(ny => {
    c.strokeStyle = 'rgba(40,90,160,.3)';
    c.lineWidth = 2;
    c.beginPath(); c.moveTo(iceL + 8, ny); c.lineTo(iceR - 8, ny); c.stroke();
  });
  // Labels ride inside the top of the ice: the announcement banner
  // owns the bottom strip, and hog->tee is only 6.4 m of label room.
  const labelFont = '800 14px system-ui', labelCol = 'rgba(25,60,100,.82)';
  text(c, 'HOG LINE', px(SHEET.hogX), sheetT + 20, labelFont, labelCol, 'center');
  text(c, 'FREE-GUARD ZONE · 5-ROCK', px((SHEET.hogX + SHEET.teeX) / 2),
    sheetT + 20, labelFont, 'rgba(20,90,160,.9)', 'center');
  text(c, 'TEE', px(SHEET.teeX) + 52, sheetT + 20, labelFont, labelCol, 'center');
  text(c, 'BACK LINE', px(SHEET.backX) - 18, sheetT + 20, labelFont, labelCol, 'center');
}

export function drawStone(c, s, opts = {}) {
  const x = px(s.x), y = py(s.y), r = opts.r || STONE_PX, team = TEAMS[s.team];
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.ellipse(3, 5, r, r * 0.8, 0, 0, 6.29);
  c.fillStyle = 'rgba(30,60,95,.32)';
  c.fill();
  const body = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  body.addColorStop(0, '#9aa7b8');
  body.addColorStop(0.55, '#5b6774');
  body.addColorStop(1, '#2f3945');
  c.beginPath();
  c.arc(0, 0, r, 0, 6.29);
  c.fillStyle = body;
  c.fill();
  c.strokeStyle = 'rgba(15,25,40,.65)';
  c.lineWidth = 1.6;
  c.stroke();
  c.beginPath();
  c.arc(0, 0, r * 0.79, 0, 6.29);
  c.strokeStyle = 'rgba(255,255,255,.3)';
  c.lineWidth = 2.2;
  c.stroke();
  // Handle in team colour, rotated by the stone's spin.
  c.rotate(s.angle);
  c.beginPath();
  c.arc(0, 0, r * 0.56, 0, 6.29);
  c.fillStyle = team.color;
  c.fill();
  c.strokeStyle = team.dark;
  c.lineWidth = 1.8;
  c.stroke();
  rr(c, -r * 0.46, -r * 0.19, r * 0.92, r * 0.38, r * 0.18);
  c.fillStyle = team.dark;
  c.fill();
  c.fillStyle = 'rgba(255,255,255,.9)';
  c.beginPath();
  c.arc(r * 0.32, 0, r * 0.1, 0, 6.29);
  c.fill();
  c.restore();
  if (opts.shot) {
    c.beginPath();
    c.arc(x, y, r + 7 + Math.sin(Date.now() / 240) * 1.6, 0, 6.29);
    c.strokeStyle = '#e8a400';
    c.lineWidth = 3.4;
    c.setLineDash([7, 5]);
    c.stroke();
    c.setLineDash([]);
    text(c, 'SHOT', x, y + r + 24, '900 13px system-ui', '#8a6100', 'center');
  }
  if (opts.counting) {
    c.beginPath();
    c.arc(x + r * 0.78, y - r * 0.78, 8, 0, 6.29);
    c.fillStyle = '#123a66';
    c.fill();
    text(c, '1', x + r * 0.78, y - r * 0.78 + 4.5, '900 11px system-ui', '#ffd94d', 'center');
  }
}

export function drawTrail(c, s) {
  if (s.trail.length < 2) return;
  for (let i = 1; i < s.trail.length; i++) {
    const a = s.trail[i - 1], b = s.trail[i];
    c.beginPath();
    c.moveTo(px(a.x), py(a.y));
    c.lineTo(px(b.x), py(b.y));
    // Swept ice shines teal; the untouched line stays faint, so the
    // curl bend and the brush work read at thumbnail size.
    const swept = b.sweep > 0.25;
    c.strokeStyle = swept ? 'rgba(0,185,185,.8)' : 'rgba(90,140,190,.36)';
    c.lineWidth = swept ? 9 : 4;
    c.lineCap = 'round';
    c.stroke();
  }
}

// Two sweepers with brooms working the ice ahead of the stone.
export function drawSweepers(c, s, sweep, t) {
  if (!s.moving) return;
  const x = px(s.x), y = py(s.y), v = Math.hypot(s.vx, s.vy) || 1;
  const fx = s.vx / v, fy = s.vy / v;
  [-1, 1].forEach((side, i) => {
    const bob = Math.sin(t / 90 + i * 2.4) * (2 + sweep * 5);
    const bx = x + fx * 42 - fy * side * 27 + side * 13;
    const by = y + fy * 42 + fx * side * 27 + bob * 0.4;
    const scrub = Math.sin(t / 55 + i * 3.1) * (4 + sweep * 10);
    c.strokeStyle = '#5a3d22';
    c.lineWidth = 4.4;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(bx, by - 16);
    c.lineTo(bx + scrub, by + 7);
    c.stroke();
    rr(c, bx + scrub - 15, by + 5, 30, 9, 3);
    c.fillStyle = sweep > 0.25 ? '#00b8b8' : '#7d8ea3';
    c.fill();
    const kit = TEAMS[s.team].color;
    c.strokeStyle = '#1d2c42';
    c.lineWidth = 5.4;
    c.beginPath();
    c.moveTo(bx, by - 20); c.lineTo(bx - 9 + bob, by - 1);
    c.moveTo(bx, by - 20); c.lineTo(bx + 10 - bob, by - 2);
    c.stroke();
    c.strokeStyle = kit;
    c.lineWidth = 9;
    c.beginPath();
    c.moveTo(bx, by - 40); c.lineTo(bx, by - 20);
    c.stroke();
    c.beginPath();
    c.arc(bx, by - 48, 7.6, 0, 6.29);
    c.fillStyle = '#f2c79b';
    c.fill();
    c.beginPath();
    c.arc(bx, by - 51, 7.6, 3.2, 6.1);
    c.fillStyle = kit;
    c.fill();
    if (sweep > 0.25) {
      c.fillStyle = 'rgba(190,240,255,.95)';
      for (let k = 0; k < 8; k++) {
        c.fillRect(bx + scrub + ((k * 37 + (t / 16 | 0)) % 28) - 14,
          by + 2 - ((k * 23) % 16), 2.6, 2.6);
      }
    }
  });
  if (sweep > 0.25) {
    text(c, 'SWEEPING — LINE HELD STRAIGHT!', x, y - 84,
      '900 18px system-ui', '#007d86', 'center');
  }
}

export function drawScoreboard(c, g, counting) {
  rr(c, 14, 10, 1252, 76, 14);
  c.fillStyle = 'rgba(8,22,40,.92)';
  c.fill();
  c.strokeStyle = 'rgba(120,200,255,.45)';
  c.lineWidth = 1.6;
  c.stroke();
  text(c, 'AURORA HAMMER', 36, 46, '900 27px system-ui', '#ffffff');
  const endLabel = isExtraEnd(g.end) ? 'EXTRA END ' + (g.end - 4) : 'END ' + g.end + ' OF 4';
  text(c, 'CURLING · ' + endLabel + ' · 8 STONES EACH', 38, 70,
    '800 14px system-ui', '#9fd8ff');

  // End-by-end grid; grows a column when an extra end is needed.
  const cols = Math.max(4, g.end), gx = 372, gw = cols > 4 ? 46 : 54;
  for (let e = 0; e < cols; e++) {
    const cx = gx + e * gw + gw / 2;
    text(c, e >= 4 ? 'EXTRA' : 'END ' + (e + 1), cx, 32, '800 12.5px system-ui',
      e + 1 === g.end ? '#ffd94d' : '#8fb6d9', 'center');
    TEAMS.forEach((team, ti) => {
      const val = g.endScores[e] ? g.endScores[e][ti] : '–';
      text(c, String(val), cx, ti === 0 ? 56 : 76, '900 17px system-ui',
        ti === 0 ? '#ff8b96' : '#ffd27a', 'center');
    });
  }

  TEAMS.forEach((team, ti) => {
    const x = 640 + ti * 308;
    rr(c, x, 20, 296, 56, 11);
    c.fillStyle = g.hammer === ti ? 'rgba(255,217,77,.14)' : 'rgba(255,255,255,.07)';
    c.fill();
    c.strokeStyle = g.hammer === ti ? 'rgba(255,217,77,.7)' : 'rgba(255,255,255,.16)';
    c.lineWidth = 1.4;
    c.stroke();
    c.beginPath();
    c.arc(x + 26, 48, 14, 0, 6.29);
    c.fillStyle = team.color;
    c.fill();
    text(c, team.name, x + 50, 42, '900 17px system-ui', '#ffffff');
    const countNote = counting && counting.length && counting[0].team === ti
      ? ' · counting ' + counting.length : '';
    text(c, 'stones left ' + g.stonesLeft[ti] + countNote, x + 50, 64,
      '700 13.5px system-ui', '#bcd9f2');
    if (g.hammer === ti) {
      rr(c, x + 188, 28, 72, 20, 9);
      c.fillStyle = '#ffd94d';
      c.fill();
      text(c, '🔨 HAMMER', x + 224, 43, '900 11.5px system-ui', '#4a3400', 'center');
    }
    text(c, String(g.score[ti]), x + 282, 62, '900 34px system-ui', '#ffffff', 'right');
  });
}
