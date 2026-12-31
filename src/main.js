import { createEngine } from './engine.js';
import { TECHNIQUES } from './techniques.js';
const $ = (id) => document.getElementById(id), q = new URLSearchParams(location.search);
if (q.has('reel')) import('./reel.js').then((m) => m.start($('c')));
else game();

function game() {
  const E = createEngine($('c')), STAGE = 3000, keys = {}, on = {}; let mode = 'menu', scale = Math.min(devicePixelRatio, 1.25), slow = 0, best = +localStorage.getItem('best') || 0, grid = 0;
  const fit = () => E.resize(innerWidth, innerHeight, scale); fit(); addEventListener('resize', fit); $('load').remove();
  $('list').innerHTML = TECHNIQUES.map(([k, n]) => `<label>${n}<input type="checkbox" checked data-f="${k}"></label>`).join(''); TECHNIQUES.forEach(([k]) => (on[k] = 1));
  $('list').onchange = (e) => { on[e.target.dataset.f] = +e.target.checked; };
  document.querySelectorAll('[data-all]').forEach((b) => (b.onclick = () => { TECHNIQUES.forEach(([k]) => (on[k] = +b.dataset.all)); $('list').querySelectorAll('input').forEach((i) => (i.checked = b.dataset.all === '1')); }));
  const panel = () => { $('panel').hidden = !$('panel').hidden; $('look').setAttribute('aria-expanded', !$('panel').hidden); }; $('look').onclick = panel;
  const map = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', Space: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => { if (map[e.code]) { keys[map[e.code]] = 1; if (mode !== 'menu') e.preventDefault(); } if (e.repeat) return; if (e.code === 'KeyG' && mode !== 'menu') panel(); if (e.code === 'KeyM') { muted = !muted; } });
  addEventListener('keyup', (e) => map[e.code] && (keys[map[e.code]] = 0)); addEventListener('blur', () => Object.keys(keys).forEach((k) => (keys[k] = 0)));
  document.querySelectorAll('#touch button').forEach((b) => { b.onpointerdown = (e) => { b.setPointerCapture(e.pointerId); keys[b.dataset.k] = 1; }; b.onpointerup = b.onpointercancel = () => (keys[b.dataset.k] = 0); });
  let ac, osc, osc2, gain, windG, muted = false;
  function sound() { if (ac) return ac.resume(); ac = new AudioContext(); gain = ac.createGain(); gain.gain.value = 0; const lp = ac.createBiquadFilter(); lp.frequency.value = 520; osc = ac.createOscillator(); osc.type = 'sawtooth'; osc2 = ac.createOscillator(); osc2.type = 'square'; osc.connect(lp); osc2.connect(lp); lp.connect(gain).connect(ac.destination); osc.start(); osc2.start(); const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const n = ac.createBufferSource(); n.buffer = b; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 700; windG = ac.createGain(); windG.gain.value = 0; n.connect(f).connect(windG).connect(ac.destination); n.start(); }
  const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
  $('go').onclick = () => { sound(); E.reset(20); mode = 'race'; grid = 1.2; $('menu').hidden = true; $('hud').hidden = $('touch').hidden = false; $('go').blur(); };
  function finish() { mode = 'menu'; const p = E.position(), t = E.st.t, rec = !best || t < best; if (rec) { best = t; localStorage.setItem('best', t); } $('menu').hidden = false; $('hud').hidden = $('touch').hidden = $('panel').hidden = true; document.querySelector('#menu h1').textContent = p === 1 ? 'You won' : `Finished P${p}`; $('msg').textContent = `Your time was ${fmt(t)}. ${rec ? 'That is your best so far.' : `Your best is ${fmt(best)}.`}`; $('go').textContent = 'Race again'; $('go').focus(); }
  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; const dt = Math.min(raw, 0.05); if (document.hidden) return;
    TECHNIQUES.forEach(([k]) => { const f = E.F[k], d = on[k] - f.value; f.value = Math.abs(d) < 0.02 ? on[k] : f.value + d * Math.min(1, dt * 6); });
    if (mode === 'race') { grid -= dt; for (let i = 0; i < 2; i++) E.drive(dt / 2, { gas: keys.up, brake: keys.down, steer: (keys.right || 0) - (keys.left || 0) }, grid > 0); if (grid > 0) E.st.t = 0; if (E.st.s >= STAGE + 20) finish(); }
    else { const u = E.st.u; E.drive(dt, { gas: E.st.v < 33, steer: Math.max(-1, Math.min(1, (1.6 - u) * 0.5 + 0) ) }); }
    E.frame(dt, { shiftX: mode === 'menu' && innerWidth > innerHeight ? 0.24 : 0 }); const v = E.st.v;
    $('kmh').textContent = Math.round(v * 3.6); $('pos').textContent = 'P' + E.position(); $('time').textContent = fmt(E.st.t); const d = Math.max(0, STAGE + 20 - E.st.s); $('left').textContent = `${(d / 1000).toFixed(1)} km left`; $('prog').style.width = `${100 - (d / STAGE) * 100}%`;
    if (ac) { const g = 45 + ((v % 13) / 13) * 55 + v * 1.1, m = muted || mode !== 'race' ? 0 : 1; osc.frequency.setTargetAtTime(g, ac.currentTime, 0.05); osc2.frequency.setTargetAtTime(g / 2, ac.currentTime, 0.05); gain.gain.setTargetAtTime(m * (keys.up ? 0.07 : 0.035), ac.currentTime, 0.08); windG.gain.setTargetAtTime(m * v * 0.0016, ac.currentTime, 0.1); }
    // drop the resolution a little on slower graphics chips
    if (raw < 0.2) slow = slow * 0.95 + raw * 0.05; if (slow > 0.036 && scale > 0.5) { scale = Math.max(0.5, scale * 0.85); slow = 0.02; fit(); }
  }
  window.__game = { E, on, keys, info: () => ({ scale, ms: slow * 1000, mode }) };
  requestAnimationFrame(loop);
}
