// An original boxy 4x4 with a truck-art tailgate, plus the snow spray it throws up.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mulberry } from './world.js';

const box = (w, h, d, x, y, z, r = 0.03) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y, z);
const cyl = (r, l, x, y, z, seg = 16, axis = 'x') => { const g = new THREE.CylinderGeometry(r, r, l, seg); axis === 'x' ? g.rotateZ(Math.PI / 2) : axis === 'z' && g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
const merge = (l) => mergeGeometries(l.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k); return n; }));
// side profile in (z, y), extruded across the car
function profile(pts, width, bevel) {
  const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(width / 2 - bevel)).rotateY(-Math.PI / 2);
}

function truckArt(main) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = main; g.fillRect(0, 0, 1024, 512);
  const border = (o, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.strokeRect(o, o, 1024 - o * 2, 512 - o * 2); };
  border(16, 18, '#f6b81f'); border(40, 14, '#0c8f8a'); border(58, 6, '#fff3d6');
  for (let i = 0; i < 26; i++) for (const y of [40, 472]) { g.fillStyle = i % 2 ? '#fff3d6' : '#e8408b'; g.beginPath(); g.arc(50 + i * 37, y, 9, 0, 7); g.fill(); }
  const flower = (x, y, r, a, b) => { for (let i = 0; i < 10; i++) { const t = (i / 10) * 6.283; g.fillStyle = i % 2 ? a : b; g.beginPath(); g.ellipse(x + Math.cos(t) * r * 0.62, y + Math.sin(t) * r * 0.62, r * 0.46, r * 0.22, t, 0, 7); g.fill(); } g.fillStyle = '#f6b81f'; g.beginPath(); g.arc(x, y, r * 0.3, 0, 7); g.fill(); g.fillStyle = '#7a1022'; g.beginPath(); g.arc(x, y, r * 0.13, 0, 7); g.fill(); };
  const leaf = (x, y, a, l, col) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l / 2, -l * 0.32, l, 0); g.quadraticCurveTo(l / 2, l * 0.32, 0, 0); g.fill(); g.restore(); };
  for (const m of [-1, 1]) {
    const X = (x) => 512 + m * x;
    for (let i = 0; i < 7; i++) leaf(X(330), 256, i * 0.9, 128, i % 2 ? '#0fa39c' : '#2f9e4f');
    flower(X(330), 256, 92, '#ff5fa2', '#fff3d6'); flower(X(425), 120, 40, '#ffd84a', '#ff7a2f'); flower(X(425), 392, 40, '#ffd84a', '#ff7a2f'); flower(X(215), 120, 34, '#59d0ff', '#fff3d6'); flower(X(215), 392, 34, '#59d0ff', '#fff3d6');
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}
function plateTexture(txt) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#f3f1e8'; g.fillRect(0, 0, 512, 160); g.strokeStyle = '#111'; g.lineWidth = 8; g.strokeRect(8, 8, 496, 144);
  g.fillStyle = '#111'; g.font = '800 104px "Arial Narrow",Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 86);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

let geo;
function geometry() {
  if (geo) return geo;
  // z- is forward
  const body = merge([
    profile([[-2.05, 0.55], [-2.1, 0.98], [-1.98, 1.09], [-0.85, 1.16], [2.0, 1.16], [2.05, 0.6], [1.85, 0.48], [-1.9, 0.48]], 1.78, 0.05),
    box(1.6, 0.09, 2.62, 0, 1.915, 0.62, 0.04), // roof
    ...[-1, 1].flatMap((m) => [box(0.09, 0.78, 0.12, m * 0.77, 1.52, 1.88), box(0.08, 0.76, 0.12, m * 0.78, 1.52, 0.62), box(0.07, 0.82, 0.1, m * 0.76, 1.52, -0.72).rotateX(0)]),
    box(1.56, 0.13, 0.12, 0, 1.2, 1.9), box(1.56, 0.1, 0.12, 0, 1.86, 1.9),
  ]);
  const arches = [-1, 1].flatMap((m) => [-1.32, 1.28].map((z) => { const g = new THREE.TorusGeometry(0.47, 0.075, 8, 20, Math.PI); g.rotateY(Math.PI / 2).scale(1.9, 1, 1); return g.translate(m * 0.9, 0.46, z); }));
  const dark = merge([
    ...arches, box(1.86, 0.2, 0.2, 0, 0.56, 2.12, 0.05), box(1.86, 0.22, 0.24, 0, 0.56, -2.16, 0.05), box(0.12, 0.1, 2.0, -0.92, 0.5, 0), box(0.12, 0.1, 2.0, 0.92, 0.5, 0),
    box(1.5, 0.2, 3.6, 0, 0.42, 0), // chassis
    ...[-0.72, 0.72].flatMap((x) => [cyl(0.022, 2.3, x, 2.1, 0.6, 8, 'z'), ...[-0.4, 0.6, 1.6].map((z) => cyl(0.018, 0.15, x, 2.03, z, 6, 'y'))]),
    ...[-0.5, 0, 0.55, 1.1, 1.72].map((z) => cyl(0.02, 1.46, 0, 2.1, z, 8)), cyl(0.02, 1.46, 0, 2.22, 1.72, 8), cyl(0.02, 1.46, 0, 2.22, -0.5, 8),
    ...[-1, 1].map((m) => box(0.34, 0.34, 0.03, m * 0.8, 0.36, 1.78, 0.01)), // mud flaps
    ...[-1, 1].map((m) => box(0.2, 0.15, 0.1, m * 1.0, 1.32, -0.72)), cyl(0.045, 0.3, 0.55, 0.42, 2.12, 12, 'z'),
    cyl(0.01, 1.3, 0.7, 2.5, 1.55, 6, 'y'), cyl(0.36, 0.2, 0, 1.05, 2.2, 28, 'z'), cyl(0.4, 0.05, 0, 0.2, 0, 8),
  ]);
  const glass = merge([box(1.44, 0.56, 0.04, 0, 1.53, 1.9, 0.02), ...[-1, 1].flatMap((m) => [box(0.04, 0.58, 1.1, m * 0.775, 1.53, 1.25, 0.01), box(0.04, 0.58, 1.2, m * 0.775, 1.53, -0.05, 0.01)]), box(1.46, 0.64, 0.04, 0, 1.53, -0.74, 0.02)]);
  const load = merge([box(0.62, 0.26, 0.8, -0.34, 2.25, 0.9, 0.08), box(0.5, 0.2, 0.55, 0.36, 2.22, 1.2, 0.07)]);
  const chrome = merge([cyl(0.17, 0.215, 0, 1.05, 2.2, 20, 'z'), ...[-0.5, -0.17, 0.17, 0.5].map((x) => cyl(0.1, 0.09, x, 2.2, -0.62, 18, 'z'))]);
  const tail = merge([-1, 1].flatMap((m) => [box(0.13, 0.34, 0.06, m * 0.79, 0.92, 2.07, 0.02)]));
  const amber = merge([-1, 1].flatMap((m) => [box(0.13, 0.1, 0.06, m * 0.79, 1.17, 2.07, 0.02)]));
  const head = merge([-1, 1].map((m) => cyl(0.14, 0.06, m * 0.62, 0.86, -2.1, 20, 'z')));
  const art = new THREE.PlaneGeometry(1.36, 0.5).translate(0, 0.9, 2.115), plate = new THREE.PlaneGeometry(0.46, 0.145).translate(0, 0.57, 2.226);
  const tyre = merge([new THREE.TorusGeometry(0.3, 0.125, 12, 32).rotateY(Math.PI / 2).scale(1.15, 1, 1), ...Array.from({ length: 22 }, (_, i) => box(0.27, 0.05, 0.05, 0, 0.415, 0, 0.01).rotateX((i / 22) * Math.PI * 2))]);
  const rim = merge([cyl(0.2, 0.2, 0, 0, 0, 20), ...[0, 1, 2].map((i) => box(0.23, 0.36, 0.06, 0, 0, 0, 0.02).rotateX((i * Math.PI) / 3))]);
  geo = { body, dark, glass, load, chrome, tail, amber, head, art, plate, tyre, rim }; return geo;
}

function dirty(mat, shared, base, amount) { // snow and frost build up low down and at the back
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared); sh.uniforms.uBase = { value: base }; sh.uniforms.uAmt = { value: amount };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO=position; vON=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO; varying vec3 vON; uniform sampler2D uNoise; uniform float fNoise,fRough,uBase,uAmt; float gS;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec4 a=texture2D(uNoise,vO.xy*.42+vO.z*.31), b=texture2D(uNoise,vec2(vO.x+vO.z,vO.y)*1.7);
      gS=smoothstep(.62,.72,a.g*.5+b.r*.42+uAmt*(.34*(1.-smoothstep(.45,1.15,vO.y))+.10*step(.5,vON.z)+.42*smoothstep(.75,1.,vON.y)*step(1.8,vO.y)))*fNoise;
      diffuseColor.rgb*=mix(1.,.86+.3*b.g,fNoise); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.90,.95),gS*.94);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.95,mix(uBase,.95,gS),fRough);');
  };
  mat.customProgramCacheKey = () => 'dirty'; return mat;
}

export function createCar(shared, { color = 0xb3122b, art = '#a30f26', plate = 'HRS 24', load = 0x3f5a45 } = {}) {
  const G = geometry(), car = new THREE.Group(), tilt = new THREE.Group(); car.add(tilt);
  const S = (o) => new THREE.MeshStandardMaterial(o), add = (g, m, p = tilt) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
  add(G.body, dirty(S({ color, metalness: 0.15 }), shared, 0.28, 1));
  add(G.dark, dirty(S({ color: 0x15171a }), shared, 0.7, 0.75));
  add(G.glass, dirty(S({ color: 0x0b1016, metalness: 0.3 }), shared, 0.06, 0.15));
  add(G.load, dirty(S({ color: load }), shared, 0.9, 0.8));
  add(G.chrome, dirty(S({ color: 0xc9ced4, metalness: 0.9 }), shared, 0.2, 0.4));
  add(G.art, dirty(S({ map: truckArt(art) }), shared, 0.35, 0.55));
  add(G.plate, dirty(S({ map: plateTexture(plate) }), shared, 0.5, 0.1));
  const tail = S({ color: 0x8f0a10, emissive: 0xff1208, emissiveIntensity: 0.5 }), head = S({ color: 0xffffff, emissive: 0xffe2b0, emissiveIntensity: 0.4 });
  add(G.tail, tail); add(G.amber, S({ color: 0xc46a10, emissive: 0xff7a10, emissiveIntensity: 0.25 })); add(G.head, head);
  const wheels = [], tm = dirty(S({ color: 0x111214 }), shared, 0.85, 0.9), rm = dirty(S({ color: 0xb8bcc0, metalness: 0.6 }), shared, 0.35, 0.5);
  for (const x of [-0.86, 0.86]) for (const z of [-1.32, 1.28]) { const h = new THREE.Group(), w = new THREE.Group(); h.position.set(x, 0.42, z); h.add(w); add(G.tyre, tm, w); add(G.rim, rm, w); car.add(h); wheels.push({ h, w, front: z < 0 }); }
  // contact shade under the car (ambient occlusion) and headlight beams (volumetric light)
  const ao = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 5.6).rotateX(-Math.PI / 2).translate(0, 0.07, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { fAO: shared.fAO }, vertexShader: 'varying vec2 v; void main(){v=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v; uniform float fAO; void main(){ vec2 q=max(abs(v)-vec2(.42,.62),0.)/vec2(.58,.38); float a=1.-smoothstep(0.,1.,length(q)); gl_FragColor=vec4(.02,.035,.06,a*a*.8*fAO);}' })); car.add(ao);
  const beamGeo = new THREE.CylinderGeometry(0.13, 2.7, 17, 28, 1, true).translate(0, -8.5, 0).rotateX(Math.PI / 2 + 0.035);
  const beamMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { fVol: shared.fVol, uNoise: shared.uNoise, uTime: shared.uTime },
    vertexShader: 'varying vec2 v; varying vec3 n,e; void main(){v=uv; n=normalize(normalMatrix*normal); vec4 p=modelViewMatrix*vec4(position,1.); e=-p.xyz; gl_Position=projectionMatrix*p;}',
    fragmentShader: 'varying vec2 v; varying vec3 n,e; uniform float fVol,uTime; uniform sampler2D uNoise; void main(){ float k=abs(dot(normalize(n),normalize(e))); float d=clamp(1.-v.y,0.,1.); k=clamp(k,0.,1.); float sm=texture2D(uNoise,vec2(v.x*2.,d*1.3-uTime*1.4)).r; gl_FragColor=vec4(vec3(1.,.80,.52)*pow(k,2.2)*pow(1.-d,1.7)*(.35+1.2*sm)*.25*fVol,1.); }' });
  for (const m of [-0.62, 0.62]) { const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(m, 0.86, -2.14); b.renderOrder = 5; tilt.add(b); }
  return { group: car, tilt, wheels, tail, head, spin: 0,
    pose(p, dt, v, steer, brake, vol) { this.spin -= (v * dt) / 0.42; wheels.forEach((w) => { w.w.rotation.x = this.spin; w.h.rotation.y = w.front ? -steer * 0.4 : 0; }); tail.emissiveIntensity = brake ? 5 : 0.6 + vol * 1.4; head.emissiveIntensity = 0.4 + vol * 8; } };
}

/* ---------- snow spray ---------- */
export function createSpray(scene, shared, max) {
  const g = new THREE.BufferGeometry(), P = new Float32Array(max * 3), D = new Float32Array(max * 3), st = Array.from({ length: max }, () => ({ t: 9, L: 1, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, r: 0, b: 0 }));
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aD', new THREE.BufferAttribute(D, 3));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uH: { value: 1000 } },
    vertexShader: 'attribute vec3 aD; uniform float uH; varying vec3 vD; varying vec3 vW; void main(){vD=aD; vW=position; vec4 p=modelViewMatrix*vec4(position,1.); gl_PointSize=clamp(aD.x*uH/-p.z,0.,uH*.2); gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 vD; varying vec3 vW; uniform vec3 uSun; uniform float fSky,fPart; uniform sampler2D uNoise; void main(){ vec2 q=gl_PointCoord*2.-1.; float r=length(q); if(r>1.) discard;
      float n=texture2D(uNoise,gl_PointCoord*.35+vD.z*7.).g; float soft=pow(1.-r,1.4)*(.35+1.3*n), a=mix(step(r,.8)*.95,vD.z>.8?(1.-r)*1.4:soft*.62,fPart)*vD.y;
      float back=pow(max(dot(normalize(vW-cameraPosition),uSun),0.),5.); vec3 c=mix(vec3(.93,.95,.98),mix(vec3(.50,.58,.74),vec3(1.45,.98,.66),.12+.7*back),fSky); gl_FragColor=vec4(c,a); }` });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = 6; scene.add(pts);
  let i = 0; const R = mulberry(5);
  return { mat,
    emit(x, y, z, vx, vy, vz, r, L) { const p = st[(i = (i + 1) % max)]; Object.assign(p, { t: 0, L: L * (0.6 + R() * 0.8), x: x + (R() - 0.5) * 0.3, y, z: z + (R() - 0.5) * 1.2, vx: vx + (R() - 0.5) * 2.4, vy: vy * (0.4 + R()), vz: vz + (R() - 0.5) * 4, r: r * (0.5 + R()), b: R() }); if (p.b > 0.8) { p.r *= 0.13; p.vy *= 1.5; } },
    snowfall(c, n) { for (let k = 0; k < n; k++) { const p = st[(i = (i + 1) % max)]; Object.assign(p, { t: 0, L: 1.6, x: c.x + (R() - 0.5) * 26, y: c.y + R() * 8 - 1, z: c.z - 6 - R() * 50, vx: 1.5, vy: -1, vz: 0, r: 0.035 + R() * 0.03, b: 0.95 }); } },
    step(dt) { for (let k = 0; k < max; k++) { const p = st[k]; p.t += dt; const a = p.t / p.L; if (a < 1) { p.vy -= (p.b > 0.8 ? 5 : 2.6) * dt; const d = 1 - (p.b > 0.8 ? 0.6 : 1.9) * dt; p.vx *= d; p.vz *= d; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
      P[k * 3] = p.x; P[k * 3 + 1] = p.y; P[k * 3 + 2] = p.z; D[k * 3] = a < 1 ? p.r * (p.b > 0.8 ? 1 : 1 + a * 2.6) : 0; D[k * 3 + 1] = a < 1 ? (1 - a) * Math.min(1, a * 12) : 0; D[k * 3 + 2] = p.b; }
      g.attributes.position.needsUpdate = g.attributes.aD.needsUpdate = true; } };
}
