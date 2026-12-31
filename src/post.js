// Camera effects: ambient occlusion, haze, sun shafts, motion blur, bloom and the final colour grade.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const VS = 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}';
const COMMON = `varying vec2 v; uniform sampler2D tC,tD,tA; uniform mat4 iVP,pVP,VP; uniform vec3 cam,sun; uniform vec2 px; uniform float fNoise,fAO,fSky,fVol,fBlur,fGrade,t;
  vec3 wp(vec2 u,float d){ vec4 p=iVP*vec4(vec3(u,d)*2.-1.,1.); return p.xyz/p.w; }
  float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }`;

export function createPost(renderer, F, shared, samples) {
  const U = { tC: { value: null }, tD: { value: null }, tA: { value: null }, tS: { value: null }, iVP: { value: new THREE.Matrix4() }, VP: { value: new THREE.Matrix4() }, pVP: { value: new THREE.Matrix4() }, cam: { value: new THREE.Vector3() }, sun: shared.uSun, px: { value: new THREE.Vector2() }, sunUV: { value: new THREE.Vector3() }, asp: { value: 1 }, t: { value: 0 }, punch: { value: 0 }, flash: { value: 0 }, wipe: { value: -1 }, boxes: { value: [0, 1, 2, 3].map(() => new THREE.Matrix4()) }, ...F };
  const pass = (fs) => new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: COMMON + fs, depthTest: false, depthWrite: false }));

  const ao = pass(`void main(){ float d=texture2D(tD,v).x; if(d>.99999){gl_FragColor=vec4(1.);return;} vec3 p=wp(v,d); float D=length(p-cam);
    vec3 n=normalize(cross(dFdx(p),dFdy(p))); float occ=0., a=h(gl_FragCoord.xy)*6.283; float R=.9, rs=min(R/D*1.1,.13);
    for(int i=0;i<14;i++){ float f=(float(i)+.5)/14.; a+=2.39996; vec2 u=v+vec2(cos(a)*px.x/px.y,sin(a))*rs*sqrt(f)*vec2(1.); vec3 q=wp(u,texture2D(tD,u).x)-p; float l=dot(q,q); occ+=max(dot(q,n)-.025-.0012*D,0.)/(l+.04)*smoothstep(R*R*2.,0.,l); }
    gl_FragColor=vec4(clamp(1.-occ*.26,0.,1.)); }`);
  const blurAO = pass(`void main(){ float s=0.,w=0.,d0=length(wp(v,texture2D(tD,v).x)-cam); for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){ vec2 u=v+vec2(float(x),float(y))*px*2.; float k=exp(-abs(length(wp(u,texture2D(tD,u).x)-cam)-d0)*3.); s+=texture2D(tA,u).r*k; w+=k; } gl_FragColor=vec4(s/w); }`);
  // rgb = hazed picture, a = 1 on a car (so motion blur leaves it sharp)
  const haze = pass(`uniform mat4 boxes[4]; void main(){ vec4 c=texture2D(tC,v); float d=texture2D(tD,v).x; vec3 p=wp(v,d); float D=length(p-cam); vec3 r=(p-cam)/D;
    float a=mix(1.,texture2D(tA,v).r,fAO); c.rgb*=mix(vec3(a),vec3(1.),vec3(.0,.05,.12)*(1.-a)*2.);
    float sd=max(dot(r,sun),0.); vec3 hz=mix(vec3(.70,.84,.93),mix(vec3(.40,.46,.60),vec3(.95,.56,.34),pow(sd,8.)*.7+.04),fSky);
    float dens=mix(.0011,.0015,fSky); float f=1.-exp(-pow(D*dens,1.25)); f*=mix(1.,exp(-max(p.y-cam.y,0.)*.0042),step(.0,fSky)); if(d>.99999) f=0.;
    c.rgb=mix(c.rgb,hz,clamp(f,0.,.94)); float m=0.; if(D<90.) for(int i=0;i<4;i++){ vec3 q=(boxes[i]*vec4(p,1.)).xyz; if(abs(q.x)<1.2&&q.y>.09&&q.y<3.3&&abs(q.z)<2.6) m=1.; } gl_FragColor=vec4(c.rgb,m); }`);
  const shafts = pass(`uniform vec3 sunUV; uniform float asp; void main(){ vec2 st=(sunUV.xy-v)*.9/40.; vec2 u=v+st*h(gl_FragCoord.xy+t); float w=1.; vec3 s=vec3(0.); for(int i=0;i<40;i++){ vec2 q=clamp(u,.001,.999); float sky=step(.99999,texture2D(tD,q).x); vec3 c=min(texture2D(tC,q).rgb,vec3(3.)); vec2 e=(q-sunUV.xy)*vec2(asp,1.); s+=c*sky*w*exp(-dot(e,e)*14.); w*=.965; u+=st; } gl_FragColor=vec4(s/40.*sunUV.z,1.); }`);
  const motion = pass(`void main(){ vec4 c0=texture2D(tC,v); float d=texture2D(tD,v).x; vec4 q=pVP*vec4(wp(v,d),1.); vec2 vel=(v-(q.xy/q.w*.5+.5))*.95*fBlur*(1.-c0.a); float l=length(vel); vel*=min(1.,.085/max(l,1e-5));
    vec3 s=c0.rgb; float w=1., j=h(gl_FragCoord.xy+t)-.5; for(int i=0;i<18;i++){ vec4 c=texture2D(tC,v+vel*((float(i)+.5+j)/18.-.5)); float k=1.-c.a; s+=c.rgb*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`);
  const final = pass(`uniform sampler2D tS; uniform vec3 sunUV; uniform float asp,punch,flash;
    vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
    void main(){ vec2 c=v-.5, u=.5+c*(1.-punch*.05); float ca=dot(c,c)*.0055*fGrade; vec3 x=vec3(texture2D(tC,u+c*ca).r,texture2D(tC,u).g,texture2D(tC,u-c*ca).b); vec3 sh=texture2D(tS,u).rgb; x+=sh*vec3(1.,.78,.55)*.62*fVol;
      vec3 plain=clamp(x*.98,0.,1.); plain=mix(plain,1.-exp(-x*1.35),fSky*.85);
      vec3 g=x*1.12; g*=vec3(1.03,1.,.985); g=aces(g*.92); float l=dot(g,vec3(.25,.65,.1)); g=mix(vec3(l),g,1.06); g=mix(g,g*vec3(.86,1.0,1.08),(1.-smoothstep(.0,.42,l))*.4); g=mix(g,g*vec3(1.09,1.,.87),smoothstep(.4,.95,l)*.75); g=pow(max(g,0.),vec3(1.24)); g=mix(g,smoothstep(0.,1.,g),.35); g*=1.-smoothstep(.18,.62,dot(c*vec2(.9,.8),c*vec2(.9,.8))*1.9)*.45;
      vec3 o=mix(plain,g,fGrade); o=mix(o*12.92,1.055*pow(max(o,1e-5),vec3(1./2.4))-.055,step(.0031308,o)); o+=(h(gl_FragCoord.xy+t*61.)-.5)*.02*fGrade; gl_FragColor=vec4(mix(o,vec3(1.),flash),1.); }`);

  let S, H1, H2, A, B, SH, bloom;
  const mk = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
  function resize(w, h) {
    [S, H1, H2, A, B, SH].forEach((r) => r && r.dispose());
    S = mk(w, h, { depthBuffer: true, samples }); S.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    const hw = w >> 1, hh = h >> 1; H1 = mk(hw, hh); H2 = mk(hw, hh); SH = mk(hw, hh); A = mk(w, h); B = mk(w, h);
    bloom ? bloom.setSize(w, h) : (bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.55, 1.25)); bloom.setSize(w, h);
    U.px.value.set(1 / w, 1 / h); U.asp.value = w / h;
  }
  const run = (q, to) => { renderer.setRenderTarget(to); q.render(renderer); }, p = new THREE.Vector3();
  let first = true;
  function render(scene, camera, cars, dt, jump) {
    camera.updateMatrixWorld(); U.VP.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); U.iVP.value.copy(U.VP.value).invert(); U.cam.value.copy(camera.position);
    if (first || jump) { U.pVP.value.copy(U.VP.value); first = false; }
    cars.forEach((c, i) => i < 4 && U.boxes.value[i].copy(c.matrixWorld).invert());
    p.copy(shared.uSun.value).multiplyScalar(500).add(camera.position).project(camera); const on = p.z < 1 ? 1 : 0;
    U.sunUV.value.set(p.x * 0.5 + 0.5, p.y * 0.5 + 0.5, on);
    renderer.setRenderTarget(S); renderer.clear(); renderer.render(scene, camera);
    U.tD.value = S.depthTexture;
    if (F.fAO.value > 0) { run(ao, H1); U.tA.value = H1.texture; run(blurAO, H2); U.tA.value = H2.texture; }
    U.tC.value = S.texture; run(haze, A); U.tC.value = A.texture;
    if (F.fVol.value > 0) run(shafts, SH); U.tS.value = SH.texture;
    let out = A; if (F.fBlur.value > 0) { run(motion, B); out = B; }
    if (F.fGrade.value > 0) { bloom.strength = 0.16 * F.fGrade.value; bloom.render(renderer, null, out, dt, false); }
    U.tC.value = out.texture; run(final, null); U.pVP.value.copy(U.VP.value);
  }
  return { resize, render, U };
}
