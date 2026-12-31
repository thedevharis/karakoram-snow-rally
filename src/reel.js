// Draws the reel one frame at a time, so it is always smooth however slow the computer is.
import { createEngine } from './engine.js';
import { TECHNIQUES } from './techniques.js';
import { Muxer, ArrayBufferTarget } from 'mp4-muxer';
import '@fontsource-variable/onest';
import script from '../reel/script.json';
import { makeAudio, loadVoices } from './audio.js';
const W = 1080, H = 1920, FPS = 30, ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

export async function start(canvas) {
  document.getElementById('menu').remove(); document.getElementById('load').remove();
  const E = createEngine(canvas, { reel: true }); E.resize(W, H); const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d');
  // each shot lasts as long as its spoken line needs
  const voices = await loadVoices(script.shots); script.shots.forEach((s) => { const v = voices[s.voice]; if (v) s.sec = Math.round(Math.max(s.look ? 1.3 : 2.3, v.duration + (s === script.shots.at(-1) ? 1.3 : 0.3)) * FPS) / FPS; });
  // timeline
  const shots = []; let t = 0; for (const s of script.shots) { shots.push({ ...s, t0: t, t1: t + s.sec }); t += s.sec; } const total = t, frames = Math.round(total * FPS);
  let stepNo = 0; shots.forEach((s) => { if (s.add) { s.n = ++stepNo; } });
  const V = 38, s0 = 1230; let at = s0; shots.forEach((s) => { s.jump = s.at !== undefined; if (s.jump) at = s.at; s.s = at; at += s.sec * V; }); // a shot can start anywhere on the stage
  E.reset(s0); E.st.v = V;
  const gaps = (T) => [16 - 24 * ease((T - 21) / 5) - T * 0.02, 30 - 40 * ease((T - 31) / 5), 46 - 58 * ease((T - 37) / 4)];
  let cur = -1;
  function advance(i) {
    const T = i / FPS, dt = 1 / FPS, st = E.st, si = shots.findIndex((s) => T < s.t1 - 1e-6), shot = shots[si < 0 ? shots.length - 1 : si], a = T - shot.t0;
    const set = shot.look === 'full' ? 1 : 0; let seen = shot.look === undefined;
    TECHNIQUES.forEach(([k]) => { const w = shots.find((s) => s.add === k); E.F[k].value = shot.look ? set : seen && w ? (k === 'fNoise' ? +(T >= w.t0) : ease((T - w.t0) / 0.3)) : 0; });
    const weave = 1.15 * Math.sin(T * 0.62 + 0.5) + 0.5 * Math.sin(T * 1.31), wd = 1.15 * 0.62 * Math.cos(T * 0.62 + 0.5) + 0.5 * 1.31 * Math.cos(T * 1.31);
    st.t = T; st.v = V; st.s = shot.s + V * a; st.u = 1.35 + weave; st.steer = wd * 0.55; st.slip = wd * 0.055; st.shake = 0;
    gaps((T * 45.9) / total).forEach((gp, k) => { const r = st.rivals[k]; r.s = st.s + gp; r.v = V; r.u = [-2.7, 2.9, -2.6][k] + Math.sin(T * 0.5 + k * 2) * 0.35 + (k === 1 && gp < 14 ? -5.4 * ease((14 - gp) / 9) : 0); });
    if (si !== cur) { if (shot.jump) st.jump = true; cur = si; } const hit = shot.add || shot.cut ? 1 : 0; E.post.U.punch.value = hit * Math.exp(-a * 7); E.post.U.flash.value = shot.add ? 0.55 * Math.exp(-a * 16) : shot.cut ? 0.8 * Math.exp(-a * 14) : 0;
    E.frame(dt, { fov: hit * 2.5 * Math.exp(-a * 4) }); return { T, shot, a };
  }
  /* captions */
  const DISPLAY = '"Onest Variable"', BODY = DISPLAY; await Promise.all([600, 800].map((w) => document.fonts.load(w + ' 80px ' + DISPLAY, 'Abc123'))); if (!document.fonts.check('800 80px ' + DISPLAY, 'Abc123')) throw new Error('Onest did not load');
  const track = (px) => (g.letterSpacing = px + 'px');
  function wrap(txt, max) { const L = []; for (const para of txt.split('\n')) { let l = ''; for (const w of para.split(' ')) { const n = l ? l + ' ' + w : w; if (g.measureText(n).width > max && l) { L.push(l); l = w; } else l = n; } L.push(l); } return L; }
  function draw({ T, shot, a }) {
    g.drawImage(canvas, 0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const gr = g.createLinearGradient(0, 0, 0, 760); gr.addColorStop(0, 'rgba(8,14,30,.26)'); gr.addColorStop(0.55, 'rgba(8,14,30,.13)'); gr.addColorStop(1, 'rgba(8,12,22,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, 760);
    const x = 84, inn = shot === shots[0] ? 1 : ease(a / 0.18), out_ = 1 - ease((a - (shot.sec - 0.12)) / 0.12); g.save(); g.globalAlpha = Math.min(inn, shot === shots[shots.length - 1] ? 1 : out_); g.translate(0, (1 - inn) * 26);
    g.shadowColor = 'rgba(4,8,18,.6)'; g.shadowBlur = 22; let y = 330;
    if (shot.n) { g.fillStyle = '#f6b81f'; track(-9); g.font = `800 196px ${DISPLAY}`; g.fillText(shot.n, x - 8, y + 152); const nw = g.measureText(shot.n).width + 38; g.fillStyle = '#fff'; track(-2.4); g.font = `800 74px ${DISPLAY}`; const L = wrap(shot.title, W - x - nw - 60); L.forEach((l, i) => g.fillText(l, x + nw, y + (L.length > 1 ? 34 : 74) + i * 80)); track(-0.4); g.font = `600 40px ${BODY}`; g.fillText(shot.sub, x + nw, y + (L.length > 1 ? 34 + 80 : 74) + 64); }
    else { const size = Math.round((shot.size || 124) * 0.86); track(-size * 0.035); g.font = `800 ${size}px ${DISPLAY}`; g.fillStyle = shot.gold ? '#f6b81f' : '#fff'; const lh = size * 1.06, L = wrap(shot.title, W - x * 2); y = 212 + size * 0.76; L.forEach((l, i) => g.fillText(l, x, y + 40 + i * lh)); if (shot.sub) { g.fillStyle = '#fff'; track(-0.4); g.font = `600 44px ${BODY}`; wrap(shot.sub, W - x * 2).forEach((l, i) => g.fillText(l, x, y + 40 + (L.length - 1) * lh + 80 + i * 58)); } }
    g.restore();
    // twelve pips show how many techniques are on
    const n = shot.look === 'full' ? 12 : shot.look === 'plain' ? 0 : shot.n || 0, gap = 10, pw = (W - x * 2 - gap * 11) / 12; for (let i = 0; i < 12; i++) { g.fillStyle = i < n ? '#f6b81f' : 'rgba(255,255,255,.32)'; g.fillRect(x + i * (pw + gap), 196, pw, 10); }
    g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 10; g.fillStyle = 'rgba(255,255,255,.92)'; track(0); g.font = `600 34px ${BODY}`; g.fillText(script.handle, x, 170); g.restore();
  }
  window.reel = { total, frames, shots,
    still(i) { E.st.jump = true; for (let k = Math.max(0, i - 10); k <= i; k++) { const d = advance(k); if (k === i) draw(d); } return out.toDataURL('image/jpeg', 0.9); },
    async record(onProgress) {
      const target = new ArrayBufferTarget(), mux = new Muxer({ target, video: { codec: 'avc', width: W, height: H, frameRate: FPS }, audio: { codec: 'aac', numberOfChannels: 2, sampleRate: 48000 }, fastStart: 'in-memory' }); let err;
      const ve = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => (err = e) }); ve.configure({ codec: 'avc1.640028', width: W, height: H, bitrate: 10e6, framerate: FPS, latencyMode: 'quality' });
      E.st.jump = true; E.reset(s0);
      for (let i = 0; i < frames; i++) { draw(advance(i)); const f = new VideoFrame(out, { timestamp: Math.round((i * 1e6) / FPS), duration: Math.round(1e6 / FPS) }); ve.encode(f, { keyFrame: i % 60 === 0 }); f.close(); if (err) throw err; while (ve.encodeQueueSize > 4) await new Promise((r) => setTimeout(r, 4)); if (i % 30 === 0) { onProgress?.(i, frames); await new Promise((r) => setTimeout(r)); } }
      await ve.flush(); const buf = await makeAudio(shots, total, voices); const ae = new AudioEncoder({ output: (c, m) => mux.addAudioChunk(c, m), error: (e) => (err = e) }); ae.configure({ codec: 'mp4a.40.2', sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 });
      const N = 4800, Lc = buf.getChannelData(0), Rc = buf.getChannelData(1); for (let o = 0; o < buf.length; o += N) { const n = Math.min(N, buf.length - o), d = new Float32Array(n * 2); d.set(Lc.subarray(o, o + n), 0); d.set(Rc.subarray(o, o + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round((o / 48000) * 1e6), data: d }); ae.encode(a); a.close(); }
      await ae.flush(); if (err) throw err; mux.finalize(); return target.buffer;
    } };
  document.title = 'reel-ready';
}
