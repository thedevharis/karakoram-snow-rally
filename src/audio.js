// Original sound, made in code: engine, wind, a hit on every upgrade and a beat that builds. No licensed music.
const FILES = import.meta.glob('../reel/voice/*.wav', { query: '?url', import: 'default', eager: true });
export async function loadVoices(shots) {
  const ac = new OfflineAudioContext(1, 48000, 48000), out = {};
  for (const s of shots) { const u = FILES[`../reel/voice/${s.voice}.wav`]; if (u) out[s.voice] = await ac.decodeAudioData(await (await fetch(u)).arrayBuffer()); }
  return out;
}
const VOICE_AT = 0.12; // the line starts just after the cut
export async function makeAudio(shots, total, voices = {}) {
  const R = 48000, ac = new OfflineAudioContext(2, Math.ceil(total * R), R), master = ac.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; const mg = ac.createGain(); mg.gain.value = 0.9; master.connect(mg).connect(ac.destination);
  const nb = ac.createBuffer(1, R * 3, R), nd = nb.getChannelData(0); let sd = 1; for (let i = 0; i < nd.length; i++) { sd = (sd * 16807) % 2147483647; nd[i] = (sd / 2147483647) * 2 - 1; }
  const noise = (t, d, type, f0, f1, vol, q = 1, att = 0.01) => { const s = ac.createBufferSource(); s.buffer = nb; s.loop = true; const f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + d); const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f).connect(g).connect(master); s.start(t); s.stop(t + d + 0.02); };
  const tone = (t, d, type, f, vol, lp = 4000, f1 = f, att = 0.008, pan = 0) => { const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + d * 0.6); const l = ac.createBiquadFilter(); l.frequency.value = lp; const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + d); const p = ac.createStereoPanner(); p.pan.value = pan; o.connect(l).connect(g).connect(p).connect(master); o.start(t); o.stop(t + d + 0.02); };
  // engine and wind
  const eg = ac.createGain(); eg.gain.value = 0.05; const el = ac.createBiquadFilter(); el.frequency.value = 420; el.connect(eg).connect(master); for (const [ty, m] of [['sawtooth', 1], ['square', 0.5], ['sawtooth', 1.51]]) { const o = ac.createOscillator(); o.type = ty; for (let t = 0; t < total; t += 0.1) o.frequency.linearRampToValueAtTime((92 + 16 * Math.sin(t * 0.9) + 5 * Math.sin(t * 5.3)) * m, t + 0.1); o.connect(el); o.start(); }
  const w = ac.createBufferSource(); w.buffer = nb; w.loop = true; const wf = ac.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 900; wf.Q.value = 0.5; const wg = ac.createGain(); wg.gain.value = 0.03; w.connect(wf).connect(wg).connect(master); w.start();
  const plain = (t) => shots.some((s) => s.look === 'plain' && t >= s.t0 - 1e-3 && t < s.t1 - 1e-3), level = (t) => { const s = shots.find((x) => t < x.t1) || shots[shots.length - 1]; return s.look === 'full' ? 12 : s.n || 0; };
  shots.forEach((s) => { if (s.add || s.cut) { noise(s.t0, 0.5, 'bandpass', 5200, 500, 0.32, 0.8); tone(s.t0, 0.7, 'sine', 120, 0.6, 900, 38); if (s.t0 > 0.4) noise(s.t0 - 0.35, 0.36, 'bandpass', 500, 6000, 0.13, 1.2, 0.33); } });
  // D minor, 100 bpm; more parts join as techniques are added
  const beat = 0.6, chords = [[146.8, 174.6, 220], [116.5, 146.8, 174.6], [174.6, 220, 261.6], [130.8, 164.8, 196]], arp = [0, 1, 2, 1, 0, 2, 1, 2];
  for (let b = 0; b * beat < total - 0.05; b++) { const t = b * beat, L = level(t), ch = chords[Math.floor(b / 4) % 4]; if (plain(t)) { tone(t, 0.12, 'square', b % 2 ? 330 : 262, 0.035, 1400); continue; }
    tone(t, 0.32, 'sine', 125, 0.62, 700, 42); tone(t, 0.55, 'sawtooth', ch[0] / 2, 0.17, 260 + L * 26); if (L > 1) noise(t + beat / 2, 0.06, 'highpass', 8000, 7000, 0.07);
    if (L > 3 && b % 2) noise(t, 0.2, 'bandpass', 1900, 1300, 0.26, 0.7); if (b % 4 === 0) ch.forEach((f, i) => { tone(t, 2.5, 'sawtooth', f, 0.03 + L * 0.0018, 500 + L * 130, f, 0.35, i - 1); tone(t, 2.5, 'sawtooth', f * 1.006, 0.03, 500 + L * 130, f * 1.006, 0.35, 1 - i); });
    if (L > 5) for (let k = 0; k < 4; k++) tone(t + (k * beat) / 4, 0.17, 'triangle', ch[arp[(b * 4 + k) % 8]] * 2, 0.06 + L * 0.002, 3200, undefined, 0.005, k % 2 ? 0.45 : -0.45); }
  // bring it up to a normal social-video loudness, with soft limiting so it never clips
  const buf = await ac.startRendering(), ch = [0, 1].map((c) => buf.getChannelData(c)); let sq = 0; for (const x of ch[0]) sq += x * x; const has = Object.keys(voices).length > 0, k = (has ? 0.1 : 0.19) / Math.sqrt(sq / buf.length);
  // the music steps back under the voice, then each line is levelled and laid on top
  const duck = new Float32Array(buf.length).fill(1), say = new Float32Array(buf.length);
  for (const s of shots) { const v = voices[s.voice]; if (!v) continue; const d = v.getChannelData(0), o = Math.round((s.t0 + VOICE_AT) * R); let q = 0, n = 0; for (const x of d) if (Math.abs(x) > 0.01) { q += x * x; n++; } const g = 0.21 / Math.sqrt(q / Math.max(1, n)); for (let i = 0; i < d.length && o + i < say.length; i++) { say[o + i] += d[i] * g; duck[o + i] = 0.5; } }
  let e = 1; for (let i = 0; i < duck.length; i++) { e += (duck[i] - e) * (duck[i] < e ? 0.0008 : 0.00012); duck[i] = e; }
  for (const d of ch) for (let i = 0; i < d.length; i++) d[i] = 0.89 * Math.tanh((d[i] * k * duck[i] + say[i]) / 0.89);
  return buf;
}
