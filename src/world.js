// The road, terrain, trees, rocks, mountains and sky.
// "s" is distance along the stage in metres (world z = -s). "u" is metres left/right of the road centre.
import * as THREE from 'three';

/* ---------- noise ---------- */
function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function vnoise(x, y, wrap = 0) {
  let xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const w = (a) => (wrap ? ((a % wrap) + wrap) % wrap : a);
  const a = hash(w(xi), w(yi)), b = hash(w(xi + 1), w(yi)), c = hash(w(xi), w(yi + 1)), d = hash(w(xi + 1), w(yi + 1));
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

/* ---------- stage shape ---------- */
export const LAKE_PERIOD = 1500, LAKE_START = 900, LAKE_LEN = 260;
export function lakeInfo(s) {
  const k = Math.max(0, Math.round((s - LAKE_START - LAKE_LEN / 2) / LAKE_PERIOD));
  const c = LAKE_START + LAKE_LEN / 2 + k * LAKE_PERIOD;
  return { mask: 1 - smooth(LAKE_LEN / 2 - 25, LAKE_LEN / 2 + 25, Math.abs(s - c)), y: baseY(c), c };
}
function baseY(s) { return 5 * Math.sin(s / 260) + 2.2 * Math.sin(s / 110 + 2); }
export function roadX(s) { return 26 * Math.sin(s / 215) + 11 * Math.sin(s / 97 + 1.3); }
export function roadDX(s) { return (26 / 215) * Math.cos(s / 215) + (11 / 97) * Math.cos(s / 97 + 1.3); }
export function roadCurve(s) { return -(26 / 215 ** 2) * Math.sin(s / 215) - (11 / 97 ** 2) * Math.sin(s / 97 + 1.3); }
export function height(u, s) {
  const L = lakeInfo(s), a = Math.abs(u), side = u > 0 ? 50 : 0;
  const near = smooth(2, 60, Math.abs(s - L.c) - LAKE_LEN / 2 - 10);
  const ry = mix(L.y, baseY(s), near);
  const n1 = vnoise(u / 46 + side, s / 60), n2 = vnoise(u / 13 + side, s / 13), n3 = vnoise(u / 3.1, s / 3.1);
  const bank = smooth(5.2, 8.2, a) * (0.55 + 0.8 * n2);
  const hill = Math.pow(Math.max(a - 9, 0) / 60, 1.3) * 24 * (0.35 + 1.1 * n1);
  const bumps = (n2 * 1.1 + n3 * 0.45) * smooth(6, 14, a);
  const shore = Math.pow(Math.max(a - 62, 0) / 55, 1.2) * 20 * (0.4 + n1) + smooth(56, 66, a) * (0.6 + n2);
  return ry + mix(bank + hill + bumps, shore, L.mask);
}

/* ---------- textures made in code ---------- */
export function noiseTexture() { // R,G,B,A = tileable noise, from coarse to fine
  const n = 256, d = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4;
    for (let c = 0; c < 4; c++) {
      let v = 0, amp = 0.5, f = 4 << c;
      for (let o = 0; o < 4; o++) { v += amp * vnoise((x / n) * f + c * 17 * f, (y / n) * f, f); amp /= 2; f *= 2; }
      d[i + c] = Math.min(255, v * 272);
    }
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function heightToNormal(H, w, h, k) { // RGB = normal, A = height
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (i, j) => H[((j + h) % h) * w + ((i + w) % w)];
    const dx = (at(x + 1, y) - at(x - 1, y)) * k, dy = (at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = 127.5 - (dx / l) * 127.5; d[i + 1] = 127.5 - (dy / l) * 127.5; d[i + 2] = (1 / l) * 255; d[i + 3] = Math.max(0, Math.min(255, at(x, y) * 255));
  }
  const t = new THREE.DataTexture(d, w, h); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true;
  return t;
}
export function trackTexture() { // 12 m across, 6 m along: packed ruts with tyre tread
  const w = 1024, h = 512, H = new Float32Array(w * h), ruts = [-3.05, -1.45, 1.2, 2.8, -2.5, 2.1];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / w - 0.5) * 12, s = (y / h) * 6;
    let v = 0.82 + 0.12 * (vnoise((x / w) * 48, (y / h) * 24, 24) - 0.5) + 0.1 * (vnoise((x / w) * 160, (y / h) * 80, 80) - 0.5);
    ruts.forEach((r, i) => {
      const wob = 0.05 * Math.sin((s / 6) * Math.PI * 2 + i * 1.7), q = Math.abs(u - r - wob), wide = i > 3 ? 0.17 : 0.24, m = 1 - smooth(wide * 0.75, wide * 1.25, q);
      const lip = Math.exp(-(((q - wide * 1.45) / 0.08) ** 2)) * 0.12;
      const tread = (((s * 7 + q * 5) % 1) + 1) % 1 < 0.45 ? 0.17 : 0;
      v = v * (1 - m) + m * ((i > 3 ? 0.45 : 0.22) + tread) + lip;
    });
    H[y * w + x] = v;
  }
  return heightToNormal(H, w, h, 5);
}
export function grainTexture() {
  const n = 512, H = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const a = x / n, b = y / n;
    H[y * n + x] = 0.5 * vnoise(a * 12, b * 12, 12) + 0.28 * vnoise(a * 34, b * 34, 34) + 0.16 * vnoise(a * 90, b * 90, 90) + 0.1 * vnoise(a * 200, b * 200, 200);
  }
  return heightToNormal(H, n, n, 7);
}
function branchTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d'), R = mulberry(7);
  const stem = (x0, y0, x1, y1, len, w) => {
    const L = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0);
    g.strokeStyle = '#2c2119'; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    for (let t = 0; t < L; t += 1.7) for (const sd of [-1, 1]) {
      const k = 1 - (t / L) * 0.6, x = x0 + Math.cos(a) * t, y = y0 + Math.sin(a) * t, aa = a + sd * (0.65 + R() * 0.5), l = len * k * (0.6 + R() * 0.6), v = R();
      g.strokeStyle = `rgb(${14 + v * 26},${32 + v * 34},${22 + v * 18})`; g.lineWidth = 1.9;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(aa) * l, y + Math.sin(aa) * l); g.stroke();
    }
  };
  stem(0, 128, 500, 128, 30, 7);
  for (let i = 0; i < 9; i++) { const x = 30 + i * 47, l = 128 - i * 9; stem(x, 128, x + l * 0.72, 128 - l * 0.78, 24, 4); stem(x + 18, 128, x + 18 + l * 0.72, 128 + l * 0.78, 24, 4); }
  // snow resting on the branches
  g.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < 520; i++) {
    const x = R() * 512, y = R() * 256, r = 3 + R() * 11;
    g.fillStyle = `rgba(${226 + R() * 20},${235 + R() * 15},250,${0.35 + R() * 0.5})`;
    g.beginPath(); g.ellipse(x, y, r * 1.5, r * 0.6, R() * 3, 0, 7); g.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* ---------- geometry ---------- */
function pineGeometry(seed) {
  const R = mulberry(seed), P = [], N = [], U = [], C = [], I = [];
  const H = 1, tiers = 17;
  const push = (p, n, u, c) => { P.push(...p); N.push(...n); U.push(...u); C.push(c, c, c); return P.length / 3 - 1; };
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = 0.1 + Math.pow(f, 0.92) * 0.86 * H, len = (0.275 * Math.pow(1 - f, 0.78) + 0.034) * (0.82 + R() * 0.36), n = f > 0.85 ? 5 : 8;
    for (let b = 0; b < n; b++) {
      const a = (b / n) * Math.PI * 2 + t * 1.13 + R() * 0.5, l = len * (0.75 + R() * 0.5), w = l * 0.52, droop = 0.34 + R() * 0.3 - f * 0.55;
      const dx = Math.cos(a), dz = Math.sin(a), roll = (R() - 0.5) * 0.9, ids = [];
      for (let k = 0; k <= 2; k++) {
        const q = k / 2, r = q * l, yy = y - droop * l * q * q - 0.04 * l * q;
        for (const sd of [-1, 1]) {
          const px = dx * r - dz * w * sd * 0.5, pz = dz * r + dx * w * sd * 0.5;
          const nn = new THREE.Vector3(dx * 0.75, 0.62, dz * 0.75).normalize();
          ids.push(push([px, yy + roll * w * sd * 0.5, pz], [nn.x, nn.y, nn.z], [q, sd < 0 ? 0 : 1], 0.32 + 0.68 * q));
        }
      }
      for (let k = 0; k < 2; k++) { const o = k * 2; I.push(ids[o], ids[o + 1], ids[o + 2], ids[o + 1], ids[o + 3], ids[o + 2]); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  return g;
}
function coneTreeGeometry() {
  const parts = [[0.2, 0.42, 0.33], [0.155, 0.36, 0.57], [0.1, 0.32, 0.82]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 6).toNonIndexed().translate(0, y, 0));
  const P = []; parts.forEach((p) => P.push(...p.attributes.position.array));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
function rockGeometry(seed, detail) {
  let g = new THREE.IcosahedronGeometry(1, detail); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = 0.62 + 0.5 * vnoise(x * 1.7 + seed, z * 1.7 + y * 2.1) + (detail > 1 ? 0.22 * vnoise(x * 5 + y * 3 + seed, z * 5) : 0);
    p.setXYZ(i, x * n, y * n * 0.72, z * n);
  }
  g.computeVertexNormals(); return g;
}

/* ---------- shared shader text ---------- */
const NOISE_HEAD = `uniform sampler2D uNoise; uniform vec3 uSun; uniform float fNoise,fNormal,fRough,fAO,fSky,fSSS,fRefl;`;

export function createWorld(scene, F, quality) {
  const noise = noiseTexture(), track = trackTexture(), grain = grainTexture();
  const shared = { uNoise: { value: noise }, uTrack: { value: track }, uGrain: { value: grain }, uSun: { value: new THREE.Vector3(0.2, 0.158, -1).normalize() }, uRefl: { value: null }, uReflMat: { value: new THREE.Matrix4() }, uTime: { value: 0 }, ...F };

  /* ground */
  const ground = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  ground.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aData; varying vec3 vData; varying vec3 vWP; varying vec3 vWN;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vData=aData; vWP=(modelMatrix*vec4(position,1.)).xyz; vWN=normal;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${NOISE_HEAD} uniform sampler2D uTrack,uGrain,uRefl; uniform mat4 uReflMat; varying vec3 vData; varying vec3 vWP; varying vec3 vWN;
      float gRut,gIce,gFade; vec2 gN; vec4 gTr;`)
      .replace('#include <map_fragment>', `
      float u=vData.x, s=vData.y; vec4 n0=texture2D(uNoise,vec2(u,s)/70.), n1=texture2D(uNoise,vec2(u,s)/11.);
      float dist=length(cameraPosition-vWP); gFade=1.-smoothstep(60.,170.,dist);
      float wob=(texture2D(uNoise,vec2(.37,s/160.)).r-.5)*1.6;
      float road=1.-smoothstep(4.0,5.6,abs(u+wob*.6));
      gTr=texture2D(uTrack,vec2((u+wob)/12.+.5,s/6.));
      gRut=(1.-smoothstep(.35,.75,gTr.a))*road;
      float drift=smoothstep(.47,.6,n0.g*.6+n1.r*.4);
      gIce=vData.z*(1.-drift*.85);
      vec3 snow=mix(vec3(.80,.86,.93),vec3(.95,.965,.985),smoothstep(.3,.7,n1.g*.6+n0.b*.4));
      snow=mix(snow,vec3(.60,.67,.75),road*.35*(.4+n1.b));
      snow=mix(snow,vec3(.36,.42,.49),gRut*.72);
      float steep=1.-smoothstep(.62,.8,vWN.y+ (n1.a-.5)*.25);
      snow=mix(snow,vec3(.23,.22,.22)*(.6+n1.g),steep*smoothstep(14.,30.,abs(u)));
      float crack=1.-smoothstep(.0,.028,abs(n0.r-.5)); crack+=.6*(1.-smoothstep(.0,.03,abs(n1.r-.5)));
      vec3 ice=mix(vec3(.05,.125,.16),vec3(.13,.24,.28),n0.b)+crack*.13;
      snow=mix(snow,ice,gIce);
      diffuseColor.rgb=mix(mix(vec3(.90,.93,.96),vec3(.72,.84,.92),vData.z*.55),snow,fNoise);`)
      .replace('#include <roughnessmap_fragment>', `
      float rr=mix(.92,.34,gRut*.9); rr=mix(rr,.09+.12*n1.g,gIce); float roughnessFactor=mix(1.,rr,fRough);`)
      .replace('#include <normal_fragment_maps>', `
      vec3 g1=texture2D(uGrain,vec2(u,s)/3.3).xyz*2.-1., g2=texture2D(uGrain,vec2(s,u)/17.).xyz*2.-1.;
      gN=(g1.xy*.55*gFade+g2.xy*.75)*(1.-gIce*.93)*(1.-gRut*.6);
      gN+=(gTr.xy*2.-1.)*road*1.25*gFade*(1.-gIce*.85);
      gN*=fNormal*fNoise;
      vec3 wn=normalize(vWN+vec3(gN.x,0.,-gN.y)); normal=normalize((viewMatrix*vec4(wn,0.)).xyz);`)
      .replace('#include <opaque_fragment>', `
      vec3 Vw=normalize(cameraPosition-vWP); float lit=clamp(dot(reflectedLight.directDiffuse,vec3(.6)),0.,1.);
      float back=pow(clamp(dot(-Vw,uSun),0.,1.),3.); float edge=1.-abs(dot(wn,Vw));
      vec3 sss=(vec3(1.,.50,.24)*back*(.25+.75*edge)*1.25+vec3(.10,.26,.42)*.20*edge)*(.22+.78*lit);
      outgoingLight+=sss*fSSS*(1.-gIce)*(1.-gRut*.7)*(.35+smoothstep(4.,8.,abs(u))*.65);
      float sp=texture2D(uNoise,vec2(u,s)*1.9).a*texture2D(uNoise,vec2(s,u)*2.7+Vw.xy*.6).a;
      outgoingLight+=vec3(1.,.86,.7)*smoothstep(.50,.62,sp)*2.2*lit*fSSS*(1.-smoothstep(8.,45.,dist));
      vec4 rp=uReflMat*vec4(vWP,1.); vec2 ruv=rp.xy/rp.w+(texture2D(uGrain,vec2(u,s)/9.).xy-.5)*.018+(n1.rg-.5)*.02;
      vec3 rc=texture2D(uRefl,ruv).rgb; float fr=.16+.84*pow(1.-clamp(Vw.y,0.,1.),4.);
      outgoingLight=mix(outgoingLight,rc*.92+ice*.12,fRefl*gIce*clamp(fr*1.15,0.,.93));
      #include <opaque_fragment>`);
  };

  const LEN = 40, ROWS = quality.rows, cols = [];
  for (let i = -60; i <= 60; i++) { const t = i / 60; cols.push(Math.sign(t) * (Math.abs(t) * 26 + Math.pow(Math.abs(t), 3.2) * 165)); }
  const index = []; const W = cols.length;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < W - 1; c++) { const a = r * W + c; index.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); }
  const chunks = new Map();
  function makeChunk(k) {
    const n = (ROWS + 1) * W, P = new Float32Array(n * 3), N = new Float32Array(n * 3), D = new Float32Array(n * 3);
    let i = 0; const v = new THREE.Vector3();
    for (let r = 0; r <= ROWS; r++) {
      const s = k * LEN + (r / ROWS) * LEN, rx = roadX(s), dx = roadDX(s), L = lakeInfo(s).mask;
      for (let c = 0; c < W; c++, i++) {
        const u = cols[c], e = 0.35, h = height(u, s), hu = (height(u + e, s) - h) / e, hs = (height(u, s + e) - h) / e;
        P.set([rx + u, h, -(s - k * LEN)], i * 3);
        v.set(-hu, 1, hs - hu * dx).normalize(); N.set([v.x, v.y, v.z], i * 3);
        D.set([u, s, L * (1 - smooth(50, 60, Math.abs(u)))], i * 3);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aData', new THREE.BufferAttribute(D, 3)); g.setIndex(index);
    const m = new THREE.Mesh(g, ground); m.position.z = -k * LEN; m.receiveShadow = true; m.frustumCulled = false; scene.add(m);
    // scatter
    const R = mulberry(k * 7919 + 13), trees = [], rocks = [];
    for (let q = 0; q < 92; q++) {
      const s = (k + R()) * LEN, sd = R() < 0.5 ? -1 : 1, a = 11.5 + Math.pow(R(), 1.55) * 150, u = sd * a, L = lakeInfo(s).mask, sz = R(), yw = R() * 6.28, tint = R();
      if (L > 0.02 && a < 68) continue;
      if (vnoise(u / 30 + 9, s / 34) < 0.33) continue;
      trees.push({ x: roadX(s) + u, y: height(u, s) - 0.25, z: -s, h: 8 + sz * 9, w: 0.95 + tint * 0.35, yw, tint });
    }
    for (let q = 0; q < 12; q++) {
      const s = (k + R()) * LEN, sd = R() < 0.5 ? -1 : 1, a = 8.3 + R() * R() * 45, u = sd * a, sz = R(), yw = R() * 6.28; if (lakeInfo(s).mask > 0.02 && a < 62) continue;
      rocks.push({ x: roadX(s) + u, y: height(u, s) + 0.05, z: -s, r: 0.45 + sz * sz * 1.7, yw });
    }
    return { m, trees, rocks };
  }

  /* trees */
  const CAP = 1500, treeMats = [];
  const pineMat = new THREE.MeshStandardMaterial({ map: branchTexture(), alphaTest: 0.32, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95, alphaToCoverage: true });
  pineMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE_HEAD}`)
      // keep both faces of a needle card lit the same way, and stop leaves thinning out far away
      .replace('#include <normal_fragment_begin>', `vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;`)
      .replace('#include <alphatest_fragment>', `diffuseColor.a*=1.6; #include <alphatest_fragment>`.replace('; #', ';\n#'))
      .replace('#include <color_fragment>', `diffuseColor.rgb*=mix(vec3(1.),vColor.rgb,.35+.65*fAO);`)
      .replace('#include <opaque_fragment>', `vec3 vd=normalize(vViewPosition); vec3 sv=(viewMatrix*vec4(uSun,0.)).xyz;
        outgoingLight+=diffuseColor.rgb*vec3(1.,.55,.26)*pow(clamp(dot(-vd,sv),0.,1.),7.)*1.1*fSSS;
        #include <opaque_fragment>`);
  };
  const pines = [11, 29, 47].map((sd) => new THREE.InstancedMesh(pineGeometry(sd), pineMat, CAP));
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.002, 0.016, 0.86, 6).translate(0, 0.43, 0), new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 1 }), CAP);
  const cones = new THREE.InstancedMesh(coneTreeGeometry(), new THREE.MeshStandardMaterial({ color: 0x2f9a57, roughness: 1, flatShading: true }), CAP);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  rockMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN; varying vec3 vWP;').replace('#include <project_vertex>', `#include <project_vertex>
      vWN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*objectNormal); vWP=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE_HEAD} varying vec3 vWN; varying vec3 vWP;`).replace('#include <map_fragment>', `
      vec4 n=texture2D(uNoise,vWP.xz*.21+vWP.y*.17); float cap=smoothstep(.42,.62,vWN.y+(n.g-.5)*.5);
      vec3 rk=mix(vec3(.12,.115,.12),vec3(.33,.31,.30),n.b); diffuseColor.rgb=mix(vec3(.55,.60,.68),mix(rk,vec3(.92,.95,.98),cap),fNoise);`);
  };
  const rockHi = new THREE.InstancedMesh(rockGeometry(3, 4), rockMat, 400), rockLo = new THREE.InstancedMesh(rockGeometry(3, 0), new THREE.MeshStandardMaterial({ color: 0x9aa6b8, roughness: 1, flatShading: true }), 400);
  const inst = [...pines, trunks, cones, rockHi, rockLo];
  inst.forEach((m) => { m.castShadow = true; m.receiveShadow = m !== cones; m.frustumCulled = false; m.count = 0; scene.add(m); });

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();
  function rebuild() {
    const cnt = [0, 0, 0]; let t = 0, r = 0;
    for (const c of chunks.values()) {
      for (const a of c.trees) {
        if (t >= CAP) break;
        M.compose(pos.set(a.x, a.y, a.z), Q.setFromAxisAngle(UP, a.yw), scl.set(a.h * a.w, a.h, a.h * a.w));
        const k = Math.floor(a.tint * 2.999), p = pines[k]; p.setMatrixAt(cnt[k], M); p.setColorAt(cnt[k], col.setRGB(0.75 + a.tint * 0.4, 0.8 + a.tint * 0.3, 0.8 + a.tint * 0.2)); cnt[k]++;
        trunks.setMatrixAt(t, M); cones.setMatrixAt(t, M); t++;
      }
      for (const a of c.rocks) { if (r >= 400) break; M.compose(pos.set(a.x, a.y, a.z), Q.setFromAxisAngle(UP, a.yw), scl.setScalar(a.r)); rockHi.setMatrixAt(r, M); rockLo.setMatrixAt(r, M); r++; }
    }
    pines.forEach((p, i) => { p.count = cnt[i]; p.instanceColor && (p.instanceColor.needsUpdate = true); });
    trunks.count = cones.count = t; rockHi.count = rockLo.count = r; inst.forEach((m) => (m.instanceMatrix.needsUpdate = true));
  }

  /* mountains: a ring that travels with the camera */
  const mg = new THREE.PlaneGeometry(1, 1, 300, 26), mp = mg.attributes.position;
  for (let i = 0; i < mp.count; i++) {
    const a = (mp.getX(i) + 0.5) * Math.PI * 2, q = mp.getY(i) + 0.5, r = 760 + q * 620;
    let v = 0, amp = 1, f = 1; const px = Math.cos(a) * 3.1, py = Math.sin(a) * 3.1 + q * 1.1;
    for (let o = 0; o < 6; o++) { v += amp * (1 - Math.abs(2 * vnoise(px * f + 40, py * f + 80) - 1)) ** 1.6; amp *= 0.47; f *= 2.07; }
    mp.setXYZ(i, Math.sin(a) * r, -20 + Math.pow(q, 0.8) * v * 205 * (1 - 0.6 * Math.exp(-(((a - Math.PI * 2 * (a > Math.PI ? 1 : 0) - 0.2) / 0.3) ** 2))), -Math.cos(a) * r);
  }
  mg.computeVertexNormals();
  const mountMat = new THREE.MeshStandardMaterial({ roughness: 1, side: THREE.DoubleSide });
  mountMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWN=normal; vL=position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE_HEAD} varying vec3 vWN; varying vec3 vL;`).replace('#include <map_fragment>', `
      vec4 n=texture2D(uNoise,vL.xz/310.+vL.y/400.), m=texture2D(uNoise,vec2(vL.x+vL.z,vL.y*2.)/90.);
      float sn=smoothstep(.36,.58,abs(vWN.y)+(n.b-.5)*.5+(m.g-.5)*.45); diffuseColor.rgb=mix(vec3(.80,.87,.94),mix(vec3(.13,.14,.17),vec3(.86,.90,.96),sn),fNoise);`);
  };
  const mountains = new THREE.Mesh(mg, mountMat); mountains.frustumCulled = false; scene.add(mountains);

  /* sky */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: shared, vertexShader: `varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}`,
    fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform vec3 uSun; uniform float fSky,uTime;
    void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 flat_=mix(vec3(.70,.84,.93),vec3(.40,.66,.88),smoothstep(0.,.5,y));
      float sd=max(dot(d,uSun),0.);
      vec3 c=mix(vec3(.95,.62,.42),vec3(.50,.56,.72),smoothstep(.0,.16,y)); c=mix(c,vec3(.07,.17,.42),smoothstep(.08,.5,y)); c=mix(c,vec3(.42,.45,.58),(1.-smoothstep(-.6,.5,dot(normalize(d.xz+1e-4),normalize(uSun.xz))))*(1.-smoothstep(0.,.25,y))*.8);
      vec2 q=d.xz/(d.y+.16); float a=texture2D(uNoise,q*.085+uTime*.0006).r, b=texture2D(uNoise,q*vec2(.21,.33)+a*.12).g, e=texture2D(uNoise,q*.9).b;
      float cl=smoothstep(.47,.74,a*.55+b*.38+e*.14)*smoothstep(.02,.14,d.y);
      vec3 cc=mix(vec3(.50,.47,.60),vec3(1.75,1.02,.64),pow(sd,2.)*.8+.22*smoothstep(.3,.7,e)); c=mix(c,cc,cl*.82);
      c+=vec3(1.,.55,.24)*(pow(sd,12.)*.34+pow(sd,120.)*1.5)+vec3(1.,.80,.52)*pow(smoothstep(.9989,.9999,sd),3.)*42.;
      if(d.y<0.) c=mix(c,vec3(.42,.46,.56),smoothstep(0.,-.15,d.y));
      gl_FragColor=vec4(mix(flat_,c,fSky),1.); }` });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  function envMap(renderer) {
    const s = new THREE.Scene(), was = F.fSky.value; F.fSky.value = 1; const sun = skyMat.clone(); sun.uniforms = { ...shared };
    sun.fragmentShader = skyMat.fragmentShader.replace('*42.', '*0.'); s.add(new THREE.Mesh(sky.geometry, sun));
    const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0, 0.1, 100); F.fSky.value = was; return rt.texture;
  }

  let last = null;
  function update(s, camPos) {
    const k0 = Math.floor(s / LEN) - 1, k1 = k0 + quality.ahead;
    if (k0 !== last) {
      last = k0;
      for (const [k, c] of chunks) if (k < k0 || k > k1) { scene.remove(c.m); c.m.geometry.dispose(); chunks.delete(k); }
      for (let k = k0; k <= k1; k++) if (!chunks.has(k)) chunks.set(k, makeChunk(k));
      rebuild();
    }
    mountains.position.set(camPos.x, 0, camPos.z); sky.position.copy(camPos);
    const hi = F.fNoise.value > 0.5; pines.forEach((p) => (p.visible = hi)); trunks.visible = rockHi.visible = hi; cones.visible = rockLo.visible = !hi;
  }
  return { update, shared, envMap, sunDir: shared.uSun.value };
}
