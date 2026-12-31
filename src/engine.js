// Scene, driving, rivals and camera. Used by both the game and the reel recorder.
import * as THREE from 'three';
import { createWorld, roadX, roadDX, roadCurve, height, lakeInfo } from './world.js';
import { createCar, createSpray } from './car.js';
import { createPost } from './post.js';
import { TECHNIQUES } from './techniques.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createEngine(canvas, { reel = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: reel });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = true;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.3, 3200), F = {};
  TECHNIQUES.forEach(([k]) => (F[k] = { value: 1 }));
  const world = createWorld(scene, F, { rows: reel ? 56 : 32, ahead: reel ? 14 : 11 }), { shared } = world;
  scene.environment = world.envMap(renderer);

  const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0xdfe8f2, 1); scene.add(sun, sun.target, hemi);
  const SZ = reel ? 4096 : 2048, EXT = 62; sun.castShadow = true; sun.shadow.mapSize.set(SZ, SZ); Object.assign(sun.shadow.camera, { left: -EXT, right: EXT, top: EXT, bottom: -EXT, near: 1, far: 420 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06; sun.shadow.radius = reel ? 3.2 : 2;
  const spot = new THREE.SpotLight(0xffd9a0, 0, 60, 0.42, 0.8, 1.2); scene.add(spot, spot.target);

  const cars = [createCar(shared), createCar(shared, { color: 0x1c5fb0, art: '#123f7d', plate: 'KKH 07', load: 0x8a6a2f }), createCar(shared, { color: 0xe9e4d6, art: '#0a6b67', plate: 'GLT 11', load: 0x7c2430 }), createCar(shared, { color: 0xe0a312, art: '#7a1022', plate: 'SKD 35', load: 0x2f4654 })];
  cars.forEach((c) => scene.add(c.group));
  const spray = createSpray(scene, shared, reel ? 3600 : 1500), post = createPost(renderer, F, shared, reel ? 4 : 2);
  const reflCam = new THREE.PerspectiveCamera(), reflRT = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 2 }); shared.uRefl.value = reflRT.texture;

  const st = { s: 20, u: 1.9, v: 0, uv: 0, steer: 0, slip: 0, brake: false, shake: 0, t: 0, jump: true, rivals: [] };
  function reset(s = 20) { Object.assign(st, { s, u: 1.9, v: 0, uv: 0, steer: 0, slip: 0, t: 0, jump: true }); st.rivals = [{ s: s + 13, u: -2, v: 0, top: 41.5, ph: 0 }, { s: s + 27, u: 1.8, v: 0, top: 43, ph: 2 }, { s: s + 41, u: -1.8, v: 0, top: 44.2, ph: 4 }]; }
  reset();

  function drive(dt, inp, gridlock) {
    st.t += dt; const off = Math.abs(st.u) > 5.4, ice = lakeInfo(st.s).mask;
    st.steer += (inp.steer - st.steer) * Math.min(1, dt * 7);
    if (!gridlock) {
      const top = off ? 24 : 52; let a = inp.gas ? 15 * (1 - st.v / top) : -3.5; if (st.v > top) a = -20; if (inp.brake) a = -26; st.v = Math.max(0, st.v + a * dt);
    }
    st.brake = !!inp.brake;
    const grip = lerp(3.6, 1.5, ice), want = st.steer * Math.min(st.v, 30) * 0.42; st.uv += (want - st.uv) * dt * grip; st.uv -= roadCurve(st.s) * st.v * st.v * 0.42 * dt;
    st.u += st.uv * dt; st.s += st.v * dt; if (Math.abs(st.u) > 9.2) { st.u = 9.2 * Math.sign(st.u); st.uv *= -0.3; st.v *= 1 - dt * 1.5; st.shake = 0.6; }
    st.slip += ((want - st.uv) * 0.045 + st.steer * 0.07 - st.slip) * dt * 6;
    for (const r of st.rivals) {
      if (!gridlock) r.v += (clamp(r.top + clamp((st.s - r.s) * 0.045, -7, 5), 0, 50) - r.v) * dt * 0.5; r.s += r.v * dt;
      let tu = (r.ph === 2 ? 1 : -1) * 1.9 + Math.sin(st.t * 0.35 + r.ph) * 1.1; if (Math.abs(r.s - st.s) < 9 && Math.abs(tu - st.u) < 2.1) tu = st.u > 0 ? -2.6 : 2.6; r.u += clamp(tu - r.u, -1.6, 1.6) * dt * 1.4;
      const ds = r.s - st.s, du = r.u - st.u; if (Math.abs(ds) < 4.5 && Math.abs(du) < 1.95) { if (Math.abs(du) > 1.35) { st.uv -= Math.sign(du) * 5; r.u += Math.sign(du) * 0.25; } else if (ds > 0) { st.v = Math.min(st.v, r.v * 0.86); r.v += 2; } else { r.v *= 0.9; } st.shake = 0.5; }
    }
  }
  const v3 = new THREE.Vector3(), pr = new THREE.Vector3(), look = new THREE.Vector3(), Lp = new THREE.Vector3();
  function place(c, s, u, v, steer, slip, brake, dt) {
    const h = height(u, s), hf = height(u, s + 1.4), hb = height(u, s - 1.4), hl = height(u - 0.8, s), hr = height(u + 0.8, s), b = Math.sin(s * 1.7 + u) * 0.012 * Math.min(1, v / 20);
    c.group.position.set(roadX(s) + u, Math.max(h, (hf + hb) / 2) + 0.02 + b, -s); c.group.rotation.set(0, 0, 0); c.group.rotation.order = 'YXZ';
    c.group.rotation.y = -Math.atan(roadDX(s)) - slip * 1.5; c.group.rotation.x = Math.atan((hf - hb) / 2.8); c.group.rotation.z = Math.atan((hr - hl) / 1.6) * 0.8;
    c.tilt.rotation.z = steer * 0.045 * Math.min(1, v / 20); c.tilt.rotation.x = brake ? -0.03 : 0.008 + b * 0.4; c.pose(null, dt, v, steer, brake, F.fVol.value); c.group.updateMatrixWorld(true);
  }
  let acc = 0, aspect = 1;
  function frame(dt, camOpt = {}) {
    shared.uTime.value = st.t;
    place(cars[0], st.s, st.u, st.v, st.steer, st.slip, st.brake, dt); st.rivals.forEach((r, i) => place(cars[i + 1], r.s, r.u, r.v, Math.sin(st.t + r.ph) * 0.2, Math.sin(st.t * 0.7 + r.ph) * 0.03, false, dt));
    // tyres throw snow
    const rate = lerp(0.35, 1, F.fPart.value); acc += dt * rate;
    [{ s: st.s, u: st.u, v: st.v, k: 1 + Math.abs(st.slip) * 7, g: cars[0].group }, ...st.rivals.map((r, i) => ({ ...r, k: 0.8, g: cars[i + 1].group }))].forEach((c, ci) => {
      if (c.v < 4 || Math.abs(c.s - st.s) > 90) return; const n = Math.round(dt * 60 * (ci ? 1.2 : 2.2) * rate * (0.4 + c.v / 45) * c.k * (reel ? 1.5 : 0.8));
      for (let i = 0; i < n; i++) for (const m of [-1, 1]) { v3.set(m * 0.92, 0.15, 1.75 - 0.3 * i).applyMatrix4(c.g.matrixWorld); spray.emit(v3.x, v3.y, v3.z, m * (1.6 + c.v * 0.03), 2.0 + c.v * 0.045, -c.v * 0.42, lerp(0.16, 0.42, F.fPart.value), lerp(0.4, 0.75, F.fPart.value)); }
    });
    if (F.fPart.value > 0.5) spray.snowfall(camera.position, Math.round(dt * 150)); spray.step(dt);

    // chase camera
    const asp = aspect, portrait = asp < 1, back = camOpt.back ?? (portrait ? 9.2 : 6.6), up = camOpt.up ?? (portrait ? 3.1 : 2.75), s0 = st.s - back; st.shake *= Math.exp(-dt * 6);
    v3.set(roadX(s0) + st.u * 0.95 + (camOpt.side ?? 0), 0, -s0); v3.y = Math.max(cars[0].group.position.y + up, height(st.u * 0.82, s0) + 1.1); look.set(roadX(st.s + 10) + st.u * 0.86, cars[0].group.position.y * 0.5 + height(0, st.s + 12) * 0.5 + (camOpt.lookY ?? 1.25), -(st.s + 10));
    if (st.jump) { camera.position.copy(v3); pr.copy(look); } else { const k = 1 - Math.exp(-dt * 11); camera.position.x += (v3.x - camera.position.x) * k; camera.position.y += (v3.y - camera.position.y) * k; camera.position.z = v3.z; pr.lerp(look, k); pr.z = look.z; }
    const sx = camOpt.shiftX || 0; if (sx) camera.setViewOffset(1000, 1000, -1000 * sx, 0, 1000, 1000); else if (camera.view) camera.clearViewOffset(); camera.aspect = asp; // keeps the car clear of the menu text
    camera.fov = (portrait ? 50 : 47) + st.v * 0.16 + (camOpt.fov ?? 0); camera.updateProjectionMatrix(); camera.up.set(st.steer * -0.03, 1, 0); camera.lookAt(pr);
    const sh = st.shake * 0.05 + st.v * 0.00016; camera.position.y += Math.sin(st.t * 61) * sh; camera.position.x += Math.sin(st.t * 47) * sh; camera.updateMatrixWorld();

    // light: flat midday look -> low golden sun
    const k = F.fSky.value; sun.color.setRGB(lerp(1, 1, k), lerp(1, 0.66, k), lerp(1, 0.36, k)); sun.intensity = lerp(0.9, 4.4, k); hemi.intensity = lerp(2.6, 0.12, k); scene.environmentIntensity = 0.78 * k; sun.shadow.intensity = F.fShadow.value * 0.97;
    const dir = shared.uSun.value; Lp.set(roadX(st.s + 40), height(0, st.s + 40), -(st.s + 40)); const q = (EXT * 2) / SZ * 8; Lp.x = Math.round(Lp.x / q) * q; Lp.z = Math.round(Lp.z / q) * q; sun.target.position.copy(Lp); sun.position.copy(Lp).addScaledVector(dir, 210);
    v3.set(0, 1, -2.4).applyMatrix4(cars[0].group.matrixWorld); spot.position.copy(v3); v3.set(0, -0.6, -22).applyMatrix4(cars[0].group.matrixWorld); spot.target.position.copy(v3); spot.intensity = 260 * F.fVol.value;
    world.update(st.s, camera.position);
    spray.mat.uniforms.uH.value = renderer.domElement.height; renderer.shadowMap.needsUpdate = true;
    if (F.fShadow.value === 0) sun.shadow.intensity = 0;
    mirror(); post.U.t.value = (st.t * 7.3) % 10; post.render(scene, camera, cars.map((c) => c.group), dt, st.jump); st.jump = false;
  }
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), none = [], T = new THREE.Vector3(), upv = new THREE.Vector3();
  function mirror() {
    const L = lakeInfo(st.s); if (F.fRefl.value === 0 || Math.abs(L.c - st.s) > 480) return; const y = L.y;
    reflCam.position.copy(camera.position); reflCam.position.y = 2 * y - camera.position.y; camera.getWorldDirection(T); T.add(camera.position); T.y = 2 * y - T.y; upv.set(0, 1, 0).applyQuaternion(camera.quaternion); upv.y *= -1; reflCam.up.copy(upv); reflCam.lookAt(T); reflCam.projectionMatrix.copy(camera.projectionMatrix); reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse); reflCam.updateMatrixWorld();
    shared.uReflMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(reflCam.projectionMatrix).multiply(reflCam.matrixWorldInverse);
    plane.constant = -(y + 0.06); renderer.clippingPlanes = [plane]; shared.uRefl.value = null; renderer.setRenderTarget(reflRT); renderer.clear(); renderer.render(scene, reflCam); renderer.clippingPlanes = none; shared.uRefl.value = reflRT.texture;
  }
  function resize(w, h, pr_ = 1) { renderer.setPixelRatio(1); const W = Math.round(w * pr_), H = Math.round(h * pr_); renderer.setSize(W, H, false); post.resize(W, H); reflRT.setSize(W >> 1, H >> 1); aspect = camera.aspect = w / h; camera.updateProjectionMatrix(); st.jump = true; }
  const place4 = () => 1 + st.rivals.filter((r) => r.s > st.s).length;
  return { F, st, drive, frame, resize, reset, post, renderer, position: place4, sun: shared.uSun.value };
}
