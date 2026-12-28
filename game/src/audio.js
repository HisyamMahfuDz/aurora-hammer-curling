// Aurora Hammer — tiny WebAudio rink: stone rumble, broom swish, clack.
let ctx = null, rumble = null, rumbleGain = null;
export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  if (!ctx) return;
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0); let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.04 * w) / 1.04; d[i] = last * 3.2; }
  rumble = ctx.createBufferSource(); rumble.buffer = buf; rumble.loop = true;
  const filt = ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 420;
  rumbleGain = ctx.createGain(); rumbleGain.gain.value = 0;
  rumble.connect(filt).connect(rumbleGain).connect(ctx.destination); rumble.start();
}
export function setRumble(level, sweeping) {
  if (!ctx || !rumbleGain) return;
  rumbleGain.gain.setTargetAtTime(Math.min(0.24, level * 0.09) + (sweeping ? 0.05 : 0), ctx.currentTime, 0.08);
}
export function clack(strength) {
  if (!ctx) return;
  const t = ctx.currentTime, osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = 'triangle'; osc.frequency.setValueAtTime(1900 + strength * 700, t);
  osc.frequency.exponentialRampToValueAtTime(620, t + 0.09);
  g.gain.setValueAtTime(Math.min(0.5, 0.12 + strength * 0.3), t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.18);
}
export function chime(good) {
  if (!ctx) return;
  const notes = good ? [523, 659, 784] : [392, 330, 262];
  notes.forEach((f, i) => {
    const t = ctx.currentTime + i * 0.13, osc = ctx.createOscillator(), g = ctx.createGain();
    osc.type = 'sine'; osc.frequency.value = f;
    g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + 0.55);
  });
}
