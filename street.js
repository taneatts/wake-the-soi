// The soi: road, houses, windows, poles, strings of bulbs, the gate, the temple fair, the sky, and every light that does not walk.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/* ---------- where things are: s = metres along the soi, u = metres to the walker's right ---------- */
export const GATE = 62, FRONT = 4.5, CURB = 3.1, SIDE = 1.75;
const BOW = 3.2, K = 2 * Math.PI / GATE, HOUSE = 1.36;
export const bend = s => s <= 0 || s >= GATE ? 0 : BOW * (1 - Math.cos(K * s));
export const heading = s => s <= 0 || s >= GATE ? 0 : Math.atan(BOW * K * Math.sin(K * s)); // 0 looks along -z, more is turned to the right
export function at(s, u = 0, y = 0, out = new THREE.Vector3()) { const h = heading(s); return out.set(bend(s) + u * Math.cos(h), y, -s + u * Math.sin(h)); }
export function where(p, out = {}) { let s = -p.z; for (let i = 0; i < 5; i++) { const h = heading(s); s += ((p.x - bend(s)) * Math.sin(h) - (p.z + s) * Math.cos(h)) * Math.cos(h); } const h = heading(s); out.s = s; out.u = (p.x - bend(s)) * Math.cos(h) + (p.z + s) * Math.sin(h); return out; }
export const facing = (s, turn = 0) => Math.PI - heading(s) - turn; // rotation.y of somebody who walks on along the soi; turn > 0 looks further right
export const toLane = (s, side) => side < 0 ? Math.PI / 2 - heading(s) : -Math.PI / 2 - heading(s); // rotation.y of a house on that side (-1 left, 1 right)

const seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const tint = (geo, color) => { const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const bar = (a, b, r, color, sides = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), sides); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); return tint(g, color); };

/* ---------- models ---------- */
const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder); const nap = ms => new Promise(r => setTimeout(r, ms));
const files = new Map(), pull = name => { let p = files.get(name); if (!p) { p = (async () => { for (let k = 1; ; k++) try { const early = window.glb?.[name]; if (early) delete window.glb[name]; const r = await (early || fetch(`models/${name}.glb`)); if (!r.ok) throw new Error(name + ' ' + r.status); return await r.arrayBuffer(); } catch (e) { if (k > 3) throw e; await nap(350 * k * k); } })(); p.catch(() => {}); files.set(name, p); } return p; };
export const ahead = names => names.forEach(pull); // everything comes down side by side, while the street is being built
export async function fetchModel(name) { const b = await pull(name); files.delete(name); return L.parseAsync(b, 'models/'); }
// a paper lantern is a soft ball, not a point: right beside it the light stops growing, so nobody's face burns out
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace('max( pow( lightDistance, decayExponent ), 0.01 )', '( pow( lightDistance, decayExponent ) * .93 + .62 )');
// one plain mesh in metres, standing on the ground, its middle at 0
export function solid(scene, { size: [axis, want], foot = 'bottom', turn = 0 }) {
  scene.updateMatrixWorld(true); const all = []; let mat; const V = new THREE.Vector3(), nm = new THREE.Matrix3();
  scene.traverse(o => {
    if (!o.isMesh) return; const s = o.geometry.attributes, n = s.position.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), t = new Float32Array(n * 2), g = new THREE.BufferGeometry(); nm.getNormalMatrix(o.matrixWorld); mat = o.material;
    for (let i = 0; i < n; i++) { V.fromBufferAttribute(s.position, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); V.fromBufferAttribute(s.normal, i).applyMatrix3(nm).normalize().toArray(q, i * 3); t[i * 2] = s.uv.getX(i); t[i * 2 + 1] = s.uv.getY(i); }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(t, 2)); g.setIndex(o.geometry.index); all.push(g);
  });
  const g = all.length > 1 ? mergeGeometries(all) : all[0]; if (turn) g.rotateY(turn); g.computeBoundingBox(); const b = g.boundingBox, d = b.getSize(V.clone()), k = want / d[axis];
  g.translate(-(b.min.x + b.max.x) / 2, foot === 'top' ? -b.max.y : typeof foot === 'number' ? -(b.min.y + (b.max.y - b.min.y) * foot) : -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(k, k, k); g.computeBoundingBox(); g.computeBoundingSphere();
  return { geo: g, map: mat.map, glow: mat.emissiveMap, size: d.multiplyScalar(k) };
}
const SIZE = {
  house0: ['x', 3.1 * HOUSE], house1: ['x', 3.1 * HOUSE], house2: ['x', 3.1 * HOUSE], pole: ['y', 7.6], plant: ['y', .95], table: ['x', .95], stool: ['y', .42], caddy: ['x', .34], stove: ['x', .7], tuktuk: ['x', 1.45], cat: ['y', .34], sleepdog: ['x', .62],
  noodlestall: ['x', 2.1], icecart: ['x', 1.5], taxistand: ['x', 2.5], speakers: ['y', 1.75], fruitcart: ['x', 1.9], balloons: ['y', 2.3], garland: ['y', 1.5], lantern: ['y', .5], temple: ['x', 15], handbell: ['y', .5], bamboo: ['y', .62], khaen: ['y', 1.15], carousel: ['x', 7.4], soundtruck: ['x', 6.2], gamestall: ['x', 3.6], cabin: ['y', 1.5]
};
const OPT = { garland: { foot: 'top' }, lantern: { foot: 'top' }, cabin: { foot: 'top' }, soundtruck: { turn: -Math.PI / 2 }, handbell: { foot: 'top' }, bamboo: { foot: .2 }, khaen: { foot: .31 } };
const TONE = { house0: .78, house1: .78, house2: .74, table: .8, stool: .9 };

/* ---------- soft round lights that always face you ---------- */
export class Glows {
  constructor(max) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.col = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iAt', this.at); g.setAttribute('iCol', this.col); g.instanceCount = max; this.geo = g; this.n = 0; this.max = max;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'attribute vec4 iAt; attribute vec3 iCol; varying vec2 vP; varying vec3 vC; void main(){ vP = position.xy; vec4 v = modelViewMatrix * vec4(iAt.xyz, 1.); float d = -v.z; vC = iCol * smoothstep(.25, 1.1, d) * exp(-d * d * .00022); v.z += min(iAt.w * .3, d * .5); v.xy += position.xy * iAt.w * (iAt.w > 0. ? 1. : 0.); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'varying vec2 vP; varying vec3 vC; void main(){ float d = length(vP); if (d > 1.) discard; float a = pow(1. - d, 2.4) * .55 + pow(1. - d, 9.) * .9; gl_FragColor = vec4(vC * a, 1.); }' });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8;
  }
  begin() { this.n = 0; }
  add(p, size, c, k = 1) { if (this.n >= this.max || k <= 0) return; const i = this.n++; this.at.setXYZW(i, p.x, p.y, p.z, size); this.col.setXYZ(i, c.r * k, c.g * k, c.b * k); }
  end() { this.geo.instanceCount = this.n; for (const a of [this.at, this.col]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * a.itemSize); a.needsUpdate = true; } }
}

/* ---------- wet ground: every lamp near you is mirrored in it, blurred the way damp asphalt blurs ---------- */
export class Wet {
  constructor(max) { this.max = max; this.u = { uAt: { value: Array.from({ length: max }, () => new THREE.Vector4(0, -50, 0, .1)) }, uGlow: { value: Array.from({ length: max }, () => new THREE.Color(0)) }, uSky: { value: new THREE.Color('#22305f') }, uMoon: { value: new THREE.Vector3(0, .5, -1).normalize() }, uMoonCol: { value: new THREE.Color('#aebfff') } }; }
  material(color, sand = 0) {
    const m = new THREE.MeshLambertMaterial({ color });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
      s.fragmentShader = `varying vec3 vW; uniform vec4 uAt[${this.max}]; uniform vec3 uGlow[${this.max}]; uniform vec3 uSky, uMoon, uMoonCol;
        float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }\n` + s.fragmentShader
        .replace('#include <map_fragment>', `float grit = vn(vW.xz * 34.) * .5 + vn(vW.xz * 9.) * .3 + vn(vW.xz * 1.3) * .5; diffuseColor.rgb *= .62 + grit * .5;`)
        .replace('#include <opaque_fragment>', `{ vec3 V = normalize(vW - cameraPosition); float far = length(vW - cameraPosition);
          float pud = smoothstep(.46, .62, vn(vW.xz * .42 + 7.) * .62 + vn(vW.xz * 1.6) * .38) * ${sand ? '.55' : '1.'}; float ro = mix(.115, .02, pud) / (1. + far * .03);
          vec2 j = vec2(vn(vW.xz * 19.) - .5, vn(vW.xz * 19. + 41.) - .5) * 2.; vec3 Nw = normalize(vec3(j.x * ro, 1., j.y * ro)), R = reflect(V, Nw); R.y = abs(R.y);
          float F = (.035 + .965 * pow(1. - clamp(dot(R, Nw), 0., 1.), 4.)) * mix(${sand ? '.22' : '.5'}, 1., pud);
          vec3 wet = uSky * (.35 + .65 * R.y) + uMoonCol * pow(max(dot(R, uMoon), 0.), mix(60., 900., pud)) * mix(.5, 5., pud);
          for (int i = 0; i < ${this.max}; i++) { vec3 T = uAt[i].xyz - vW; float a = dot(R, T); if (a <= 0.) continue; float r0 = uAt[i].w, r = r0 + ro * a * 1.9, d2 = dot(T, T) - a * a; wet += uGlow[i] * exp(-d2 / (r * r)) * (r0 * r0 + .012) / (r * r + .012); }
          outgoingLight = outgoingLight * mix(1., .6, pud) + wet * F; }
          #include <opaque_fragment>`);
    };
    return m;
  }
  // lamps: [{ p, c, r, k }]. Keeps the ones that matter most from where you stand
  show(lamps, eye) {
    for (const l of lamps) l.w = l.k * (l.c.r + l.c.g + l.c.b) / (6 + l.p.distanceToSquared(eye)); lamps.sort((a, b) => b.w - a.w);
    for (let i = 0; i < this.max; i++) { const l = lamps[i], A = this.u.uAt.value[i], C = this.u.uGlow.value[i]; if (!l || l.k <= 0) { A.set(0, -50, 0, .1); C.setRGB(0, 0, 0); } else { A.set(l.p.x, l.p.y, l.p.z, l.r); C.copy(l.c).multiplyScalar(l.k); } }
  }
}

/* ---------- lights on the mains: dark until the power comes back, then they light from the gate back down the soi ---------- */
const MAINS = 'uniform float uWave, uBeat; attribute float iS; attribute vec3 iCol; varying vec3 vC; float live(){ float on = smoothstep(uWave - .6, uWave + .6, iS); float jolt = 1. + 1.6 * exp(-pow((iS - uWave) * .35, 2.)); return on * jolt * (.82 + .3 * sin(iS * 2.1 + uBeat * 3.14159)); }\n';

const WARM = new THREE.Color('#ffb560'), BULB = ['#ffb84d', '#ff6f91', '#58e0d0', '#ffe08a', '#8f9dff'].map(c => new THREE.Color(c));

export class Street {
  constructor(scene, { lamps = 16 } = {}) {
    this.s = scene; this.g = new THREE.Group(); scene.add(this.g); this.wet = new Wet(lamps); this.mains = { uWave: { value: 900 }, uBeat: { value: 0 } }; this.power = 0; this.ready = {};
    this.houses = []; this.alleys = []; this.lay(); this.sky(); this.ground(); this.strings(); this.gate();
  }
  // which house stands where; the gaps are alleys, where people wait in the dark
  lay() {
    const step = (s, side, d) => { const a = at(s, side * FRONT); let t = s; do t += .04; while (a.distanceTo(at(t, side * FRONT)) < d); return t; }, r = seeded(411);
    for (const side of [-1, 1]) { let s = -5.2, k = side < 0 ? 0 : 1; for (const c of side < 0 ? 'HHAHHHAHHAHHHAHHAHH' : 'HAHHHAHHAHHHAHHAHHH') { const w = c === 'H' ? 4.24 : 1.9, mid = step(s, side, w / 2); if (mid > GATE - 1.6) break; if (c === 'H') this.houses.push({ s: mid, side, kind: (k += 1 + (r() < .3 ? 1 : 0)) % 3, hue: r() }); else this.alleys.push({ s: mid, side }); s = step(mid, side, w / 2); } }
  }
  sky() {
    const u = { uMoon: this.wet.u.uMoon, uParty: { value: 0 } }; this.skyU = u;
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uMoon; uniform float uParty;
        float h3(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        void main(){ vec3 d = normalize(vD); float y = clamp(d.y, 0., 1.); vec3 c = mix(vec3(.085, .075, .19), vec3(.02, .028, .095), smoothstep(0., .45, y)); c = mix(c, vec3(.008, .011, .05), smoothstep(.4, 1., y));
          c += vec3(.2, .09, .05) * exp(-y * 9.) * (.55 + uParty * 1.6 * smoothstep(.2, -.9, d.z)); // the town's own glow, and the fair's
          float m = dot(d, uMoon); c += vec3(.95, .93, .82) * smoothstep(.99935, .99955, m) * (.86 + .14 * h3(floor(d * 60.))) + vec3(.2, .26, .5) * pow(max(m, 0.), 90.) * .5 + vec3(.1, .14, .3) * pow(max(m, 0.), 9.) * .32;
          vec3 q = d * 210., i = floor(q); float s = h3(i); if (s > .9965 && y > .04) { float b = 1. - smoothstep(.0, .42, length(fract(q) - .5)); c += vec3(.85, .9, 1.) * b * (.25 + .75 * h3(i + 9.)) * smoothstep(.04, .3, y); }
          gl_FragColor = vec4(pow(c, vec3(1. / 2.2)), 1.); }` });
    this.wet.u.uMoon.value.set(-.1, .5, -1).normalize(); const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 40, 24), m); dome.frustumCulled = false; dome.renderOrder = -10; this.g.add(dome);
  }
  ground() {
    const strip = (cols, s0, s1, ds = 1) => { const p = [], n = [], ix = [], v = new THREE.Vector3(), rows = Math.round((s1 - s0) / ds); for (let i = 0; i <= rows; i++) { const s = s0 + i * ds; for (const [u, y] of cols) { at(s, u, y, v); p.push(v.x, v.y, v.z); n.push(0, 1, 0); } } const w = cols.length; for (let i = 0; i < rows; i++) for (let j = 0; j < w - 1; j++) { const a = i * w + j; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
    const add = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = true; this.g.add(o); return o; };
    this.road = add(strip([[-CURB, 0], [0, .025], [CURB, 0]], -13, GATE + 1.5), this.wet.material('#4a4d63'));
    const pave = this.wet.material('#6d6a72', 1); for (const k of [-1, 1]) { const a = [[k * CURB, .12], [k * (FRONT + 1.6), .13]]; if (k < 0) a.reverse(); add(strip(a, -13, GATE - .8), pave); }
    const curb = new THREE.MeshLambertMaterial({ color: '#8d8a86' }), side = k => { const p = [], n = [], ix = [], v = new THREE.Vector3(); for (let i = 0; i <= 74; i++) { const s = -13 + i, h = heading(s); for (const y of [0, .12]) { at(s, k * CURB, y, v); p.push(v.x, v.y, v.z); n.push(-k * Math.cos(h), 0, -k * Math.sin(h)); } if (i) { const a = i * 2 - 2; ix.push(...(k < 0 ? [a, a + 1, a + 2, a + 1, a + 3, a + 2] : [a, a + 2, a + 1, a + 1, a + 2, a + 3])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix); return g; };
    curb.side = THREE.DoubleSide; for (const k of [-1, 1]) add(side(k), curb);
    const field = new THREE.PlaneGeometry(130, 84, 1, 1); field.rotateX(-Math.PI / 2); add(field, this.wet.material('#5d5348', 1)).position.set(0, -.03, -GATE - 36); this.field = this.g.children.at(-1);
    const dark = new THREE.PlaneGeometry(130, 70); dark.rotateX(-Math.PI / 2); const under = new THREE.Mesh(dark, new THREE.MeshBasicMaterial({ color: '#0b0c1d' })); under.position.set(0, -.06, -21); this.g.add(under); // behind the houses
    // dark trees all round the fairground
    const r = seeded(77), W = 280, p = [], ix = []; for (let x = 0, i = 0; x <= W; x += 1.1, i++) { const a = -Math.PI + (x - 65) / 150 * Math.PI, out = x < 65 ? 65 - x : x > 215 ? x - 215 : 0, X = out ? (x < 65 ? -52 : 52) : Math.cos(a) * 52, Z = (out ? out * 1.3 : Math.sin(a) * 44) - GATE - 16; p.push(X, -1, Z, X, 4.2 + Math.sin(x * .33) * 1.1 + Math.sin(x * 1.1 + 1) * .7 + r() * 1.1, Z); if (i) ix.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    this.g.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#0a0b1c', side: THREE.DoubleSide })));
  }
  mainsMesh(geo, list, halo) { // list: [x, y, z, s, colour, size]
    const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.attributes.position = geo.attributes.position; g.instanceCount = list.length;
    g.setAttribute('iAt', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(l => [l[0], l[1], l[2], l[5] || 1])), 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(Float32Array.from(list.map(l => l[3])), 1)); g.setAttribute('iCol', new THREE.InstancedBufferAttribute(Float32Array.from(list.flatMap(l => l[4].toArray())), 3));
    const m = new THREE.ShaderMaterial({ uniforms: this.mains, toneMapped: false, ...(halo ? { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending } : {}),
      vertexShader: MAINS + (halo ? 'attribute vec4 iAt; varying vec2 vP; void main(){ vP = position.xy; vec4 v = modelViewMatrix * vec4(iAt.xyz, 1.); float on = live(); vC = iCol * on * smoothstep(.3, 1.4, -v.z); v.xy += position.xy * iAt.w * (on > .01 ? 1. : 0.); v.z += .12; gl_Position = projectionMatrix * v; }'
        : 'attribute vec4 iAt; void main(){ vC = mix(vec3(.05, .05, .07), iCol * 1.25 + .25, min(live(), 1.6)); gl_Position = projectionMatrix * modelViewMatrix * vec4(iAt.xyz + position * iAt.w, 1.); }'),
      fragmentShader: halo ? 'varying vec2 vP; varying vec3 vC; void main(){ float d = length(vP); if (d > 1.) discard; gl_FragColor = vec4(vC * (pow(1. - d, 2.6) * .42 + pow(1. - d, 9.) * .5), 1.); }' : 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }' });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; if (halo) o.renderOrder = 7; this.g.add(o); return o;
  }
  bulbsAt(list) { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); this.mainsMesh(new THREE.SphereGeometry(.062, 8, 6), list.map(l => [...l.slice(0, 5), l[5] || 1])); this.mainsMesh(q, list.map(l => [...l.slice(0, 5), (l[5] || 1) * .62]), true); }
  strings() { // bulbs and paper flags on wires across the soi
    const list = [], wires = [], flags = [], v = new THREE.Vector3(), w = new THREE.Vector3(); this.strung = [];
    for (let s = 3.5, n = 0; s < GATE - 2; s += 3.3, n++) { const y0 = 5.5 + (n % 3) * .3; let last = null; for (let i = 0; i <= 14; i++) { const k = i / 14, y = y0 - Math.sin(k * Math.PI) * .85; at(s + (n % 2 ? .5 : -.5) * (k - .5), (k - .5) * 2 * (FRONT + .1), y, v); if (last) wires.push(bar(last.toArray(), v.toArray(), .009, '#15142a', 3)); last = v.clone(); if (i % 2) list.push([v.x, v.y - .07, v.z, s, BULB[(n + (i >> 1)) % 5]]); else if (i && i < 14) flags.push([v.clone(), heading(s), (n + i) % 5]); } this.strung.push({ s, p: at(s, 0, y0 - .8).clone() }); }
    this.bulbsAt(list); this.wires = wires;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.15, 0, 0, .15, 0, 0, 0, -.34, 0], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    const f = this.flags = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), flags.length), M = new THREE.Matrix4(), c = new THREE.Color(); flags.forEach(([p, h, i], k) => { f.setMatrixAt(k, M.makeRotationY(-h).setPosition(p)); f.setColorAt(k, c.set(['#ff4f79', '#ffc83d', '#4fe0c0', '#6a7dff', '#ff8a3d'][i])); }); f.frustumCulled = false; this.g.add(f);
  }
  gate() { // the way into the fair
    const z = -GATE, geo = [], list = []; for (const x of [-3.7, 3.7]) { geo.push(bar([x, 0, z], [x, 5.7, z], .13, '#c4364a', 10)); geo.push(bar([x, 0, z], [x, .5, z], .24, '#e9b949', 10)); geo.push(bar([x, 5.6, z], [x, 6.2, z], .05, '#e9b949', 6)); }
    geo.push(bar([-3.7, 4.35, z], [3.7, 4.35, z], .07, '#c4364a', 8), bar([-3.7, 5.65, z], [3.7, 5.65, z], .07, '#c4364a', 8)); this.gateGeo = geo;
    const c = document.createElement('canvas'); c.width = 1024; c.height = 352; const k = c.getContext('2d'); for (const [y, th, ts, tx, en, es, ex] of [[0, 'งานวัด', 92, 270, 'Temple Fair', 84, 690], [176, 'เดินทางปลอดภัย', 66, 296, 'Get home safe', 72, 752]]) { k.fillStyle = '#5b1330'; k.fillRect(0, y, 1024, 176); k.strokeStyle = '#e9b949'; k.lineWidth = 8; k.strokeRect(12, y + 12, 1000, 152); k.fillStyle = '#ffe2a0'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = `600 ${ts}px "Leelawadee UI", "Noto Sans Thai", Thonburi, sans-serif`; k.fillText(th, tx, y + 92, 500); k.font = `${es}px Pattaya, "Brush Script MT", cursive`; k.fillText(en, ex, y + 96, 440); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.sign = new THREE.MeshLambertMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .03 }); const half = (g, v) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) * .5 + v); return g; }, b = new THREE.Mesh(half(new THREE.PlaneGeometry(6.9, 1.18), .5), this.sign); b.position.set(0, 5, z + .1); this.g.add(b); const back = new THREE.Mesh(half(new THREE.PlaneGeometry(6.9, 1.18), 0), this.sign); /* what you read on the way home */ back.position.set(0, 5, z - .02); back.rotation.y = Math.PI; this.g.add(back);
    for (let i = 0; i <= 26; i++) { const x = -3.45 + i / 26 * 6.9; list.push([x, 5.66, z + .16, GATE, BULB[i % 5], .9], [x, 4.34, z + .16, GATE, BULB[(i + 2) % 5], .9]); } for (let i = 0; i < 9; i++) for (const x of [-3.7, 3.7]) list.push([x, .7 + i * .42, z + .17, GATE, BULB[i % 5], .9]); this.bulbsAt(list);
  }
  settle() { // the plain shapes become two meshes
    const m = new THREE.MeshLambertMaterial({ vertexColors: true }); const a = new THREE.Mesh(mergeGeometries(this.wires), m), b = new THREE.Mesh(mergeGeometries([...this.gateGeo, ...(this.more || [])]), m); a.frustumCulled = false; b.castShadow = true; this.g.add(a, b); this.wires = this.gateGeo = this.more = null;
  }
  // draws one model at many places, in stretches of 21 metres so what is behind you costs nothing. places: { s, u, y, turn, k, c, sit: p?, ry? }
  many(item, places, tone = 1, o = {}) {
    const { cast, ...extra } = o, mat = new THREE.MeshLambertMaterial({ map: item.map, color: new THREE.Color().setScalar(tone), ...extra }), bins = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), white = new THREE.Color('#fff'), out = [];
    for (const p of places) { const b = Math.floor((p.s + 21) / 21); bins.set(b, [...(bins.get(b) || []), p]); }
    for (const l of bins.values()) { const im = new THREE.InstancedMesh(item.geo, mat, l.length); l.forEach((p, i) => { im.setMatrixAt(i, M.compose(at(p.s, p.u, p.y ?? 0), Q.setFromAxisAngle(Y, p.ry ?? 0), S.setScalar(p.k ?? 1))); im.setColorAt(i, p.c || white); }); im.computeBoundingSphere(); im.castShadow = o.cast ?? true; im.receiveShadow = true; this.g.add(im); out.push(im); (this.far ||= []).push(im); }
    return out;
  }
  async load(names, step = () => {}) { await Promise.all(names.map(async n => { try { const g = await fetchModel(n); this.ready[n] = solid(g.scene, { size: SIZE[n], ...OPT[n] }); } catch (e) { console.warn('model not loaded:', n, e.message); } step(n); })); }
  // houses, windows, poles and wires
  build() {
    const R = this.ready, hues = ['#ffffff', '#ffe3d2', '#dfe9ff', '#e6ffe4', '#fff3c9'].map(c => new THREE.Color(c)); let i = 0;
    const rows = this.houses.map(h => ({ ...h, u: h.side * (FRONT + HOUSE), ry: toLane(h.s, h.side) })); for (const side of [-1, 1]) for (let i = 0; i < (this.sparse ? 3 : 4); i++) rows.push({ s: GATE + .7 - HOUSE, side, u: side * (4.95 + HOUSE + i * 4.3), ry: facing(GATE), kind: (i + (side > 0 ? 1 : 0)) % 3, hue: ((i * 3 + (side > 0 ? 2 : 0)) % 5 + .5) / 5, fair: 1 }); // the last eight look at the fair
    for (let k = 0; k < 3; k++) { const it = R['house' + k]; if (!it) continue; const l = rows.filter(h => h.kind === k).map(h => ({ s: h.s, u: h.u, ry: h.ry, c: hues[Math.floor(h.hue * 5)] })); if (k !== 1) l.push(...[-4.3, 0, 4.3].filter((_, j) => (j % 2 === 0) === (k === 0)).map(u => ({ s: -10.6, u, ry: Math.PI, c: hues[2] }))); this.many(it, l, TONE['house' + k], { cast: false }); }
    // panes
    const P = [[[-.77, -.43, .4, .75], [[3.61, .3, .93], [5.49, .3, .93]], 1.02], [[-.78, -.43, .43, .78], [[3.81, .28, .68], [5.59, .28, .95]], 1.05], [[-.61, -.3, .48, .81], [[3.27, .25, .83], [5.06, .26, .85]], .9]], M = new THREE.Matrix4(), T = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), mats = [], S = [], V = [], r = seeded(909); this.panes = [];
    for (const h of rows) { const [xs, lines, z] = P[h.kind]; M.compose(at(h.s, h.u), Q.setFromAxisAngle(Y, h.ry), new THREE.Vector3(HOUSE, HOUSE, HOUSE)); lines.forEach(([y, w, hh], f) => [0, 1].forEach(j => { const kind = Math.floor(r() * 4), id = this.panes.length; for (const q of [0, 1]) { mats.push(M.clone().multiply(T.makeScale(w, hh, 1).setPosition(xs[j * 2 + q], y, z))); S.push(h.s); V.push(kind + q * .5, id); } this.panes.push({ s: h.s, side: h.side, floor: f, on: 0, want: 0, p: new THREE.Vector3((xs[j * 2] + xs[j * 2 + 1]) / 2, y, z + .1).applyMatrix4(M) }); })); }
    const g = new THREE.PlaneGeometry(1.04, 1.04), n = mats.length, on = this.paneOn = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iOn', on); g.setAttribute('iS', new THREE.InstancedBufferAttribute(Float32Array.from(S), 1)); g.setAttribute('iKind', new THREE.InstancedBufferAttribute(Float32Array.from({ length: n }, (_, j) => V[j * 2]), 1)); this.paneOf = Array.from({ length: n }, (_, j) => V[j * 2 + 1]);
    const m = new THREE.ShaderMaterial({ uniforms: { ...this.mains, uMap: { value: this.curtains() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: 'uniform float uWave; attribute float iOn, iS, iKind; varying vec2 vUv; varying float vOn; void main(){ vUv = vec2((floor(iKind) + fract(iKind) + uv.x * .5) / 4., uv.y); vec4 v = modelViewMatrix * instanceMatrix * vec4(position, 1.); vOn = max(iOn, smoothstep(uWave - .8, uWave + .8, iS) * 1.15) * exp(-dot(v.xyz, v.xyz) * .0003); gl_Position = projectionMatrix * v; }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vUv; varying float vOn; void main(){ if (vOn < .004) discard; gl_FragColor = vec4(texture2D(uMap, vUv).rgb * vOn, 1.); }' });
    const w = new THREE.InstancedMesh(g, m, n); mats.forEach((x, j) => w.setMatrixAt(j, x)); w.frustumCulled = false; w.renderOrder = 3; this.g.add(w);
    // poles and the thick black wires every Thai street has
    if (R.pole) { const l = []; for (let s = -3; s < GATE - 4; s += 11.5) l.push({ s, u: -3.55, ry: -heading(s) }, { s: s + 5.7, u: 3.55, ry: Math.PI - heading(s + 5.7) }); this.many(R.pole, l, .7); for (const side of [-1, 1]) { const p = l.filter(q => q.u * side > 0); for (let j = 0; j < p.length - 1; j++) for (let c = 0; c < 4; c++) { let last = null; for (let q = 0; q <= 8; q++) { const k = q / 8, v = at(THREE.MathUtils.lerp(p[j].s, p[j + 1].s, k), side * (3.55 - .12 * c), 6.9 - c * .24 - Math.sin(k * Math.PI) * (.5 + c * .13)); if (last) this.wires.push(bar(last.toArray(), v.toArray(), .016, '#0d0d1c', 3)); last = v; } } } }
    this.settle();
  }
  curtains() { // four kinds of lit room, two panes each, painted once
    const c = document.createElement('canvas'), W = 1024, H = 256; c.width = W; c.height = H; const k = c.getContext('2d');
    for (let i = 0; i < 4; i++) {
      const x = i * 256, g = k.createRadialGradient(x + 128, 90, 10, x + 128, 130, 200); g.addColorStop(0, ['#ffe2a6', '#ffd08a', '#ffe9c4', '#ffc277'][i]); g.addColorStop(1, ['#b5601f', '#a34a22', '#a8743a', '#8f3b26'][i]); k.fillStyle = g; k.fillRect(x, 0, 256, H);
      k.globalAlpha = .16; k.fillStyle = '#5a1f10'; for (let j = 0; j < 22; j++) k.fillRect(x + j * 12 + (j * 7) % 5, 0, 4, H); k.globalAlpha = .62; k.fillStyle = '#3a140c';
      if (i === 0) { k.beginPath(); k.ellipse(x + 78, 150, 26, 30, 0, 0, 7); k.fill(); k.beginPath(); k.ellipse(x + 78, 250, 52, 78, 0, 0, 7); k.fill(); } // somebody at the window
      if (i === 1) { for (const [a, b, l] of [[60, 200, 60], [80, 190, 74], [100, 204, 56]]) { k.beginPath(); k.ellipse(x + a, b - l / 2, 9, l / 2, (a - 80) * .02, 0, 7); k.fill(); } k.fillRect(x + 58, 204, 46, 52); } // a pot plant
      if (i === 2) { k.beginPath(); k.ellipse(x + 190, 222, 30, 26, 0, 0, 7); k.fill(); k.beginPath(); k.ellipse(x + 176, 190, 15, 14, 0, 0, 7); k.fill(); k.beginPath(); k.moveTo(x + 163, 184); k.lineTo(x + 166, 166); k.lineTo(x + 176, 178); k.lineTo(x + 186, 166); k.lineTo(x + 189, 184); k.fill(); } // a cat
      if (i === 3) { for (const a of [0, 38]) { k.beginPath(); k.ellipse(x + 176 + a, 170 - a * .7, 17, 20, 0, 0, 7); k.fill(); k.beginPath(); k.ellipse(x + 176 + a, 250 - a * .5, 26, 60, 0, 0, 7); k.fill(); } } // two children
      k.globalAlpha = 1; k.fillStyle = 'rgba(0,0,0,.85)'; k.fillRect(x + 124, 0, 8, H);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t;
  }
  // the things on the pavement
  furnish() {
    const R = this.ready, r = seeded(5), l = {}, put = (n, p) => (l[n] ||= []).push(p), beside = (s, side, u) => ({ s, u: side * u, y: Math.abs(u) > CURB ? .12 : 0, ry: toLane(s, side) });
    const free = (s, side) => !this.alleys.some(a => a.side === side && Math.abs(a.s - s) < 1.3) && ![[11, -1], [23, 1], [35, -1], [47, 1]].some(([a, b]) => b === side && Math.abs(a - s) < 3.4);
    for (let s = -3; s < GATE - 3; s += 1.55) for (const side of [-1, 1]) if (r() < (this.sparse ? .2 : .5) && free(s, side)) put('plant', { ...beside(s, side, 4.02 + r() * .16), k: .7 + r() * .55, ry: r() * 6 });
    for (const [s, side] of [[14.6, -1], [17.6, 1], [29.5, -1], [41, 1], [53.5, -1]]) { if (!free(s, side)) continue; put('table', beside(s, side, 3.62)); put('caddy', { ...beside(s, side, 3.62), y: .12 + .7 }); for (const a of this.sparse ? [.5, 3.4] : [.5, 2.6, 4.6]) put('stool', { s: s + Math.cos(a) * .72, u: side * (3.62 + Math.sin(a) * .44), y: .12, ry: a }); }
    put('tuktuk', { s: 5.4, u: 2.72, ry: facing(5.4) - .04 }); put('tuktuk', { s: GATE + 1.5, u: -8.6, ry: 1.9 }); put('fruitcart', beside(19.2, -1, 3.75)); put('cat', { s: 7.7, u: -3.4, y: .12, ry: 1.1 }); put('cat', { s: 43.2, u: -3.5, y: .12, ry: 2 }); put('sleepdog', { s: 26.8, u: -3.5, y: .12, ry: .6 });
    for (const [n, p] of Object.entries(l)) if (R[n]) this.many(R[n], p, TONE[n] ?? .85);
  }
  // the fair beyond the gate
  fair() {
    const R = this.ready, one = (n, x, z, ry, tone, o) => { if (!R[n]) return null; const m = new THREE.Mesh(R[n].geo, new THREE.MeshLambertMaterial({ map: R[n].map, color: new THREE.Color().setScalar(tone), emissive: '#ffffff', emissiveMap: R[n].map, emissiveIntensity: 0, ...o })); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = true; this.g.add(m); (this.lit ||= []).push(m); return m; };
    one('temple', -3, -GATE - 40, 0, .8).userData.glow = .62; this.truck = one('soundtruck', 6.4, -GATE - 17.5, -.34, .8); if (this.truck) this.truck.userData.glow = .4; this.carousel = one('carousel', -12.5, -GATE - 19, 0, .85); if (this.carousel) this.carousel.userData.glow = .42;
    for (const [x, z, ry] of [[-8.6, -8.5, 1.05], [-11.2, -12.6, .9], [9.6, -7.6, -1.15], [12.4, -11.6, -1], [15.6, -16, -.8]]) { const m = one('gamestall', x, -GATE + z, ry, .8); if (m) m.userData.glow = .36; }
    if (R.balloons) this.many(R.balloons, [{ s: GATE + 4.4, u: -5.6, ry: .5 }], .9); if (R.fruitcart) this.many(R.fruitcart, [{ s: GATE + 4.6, u: 5.8, ry: -.6 }], .85); if (R.garland) this.many(R.garland, [-2.6, -1.3, 1.3, 2.6].map(u => ({ s: GATE, u, y: 4.3, ry: 0 })), .95);
    // the big wheel
    const W = this.wheel = new THREE.Group(), spin = this.spin = new THREE.Group(), N = 10, r = 7, geo = [], steel = '#cfc6de'; W.position.set(13.5, 8.7, -GATE - 31); W.rotation.y = -.35; this.g.add(W); W.add(spin);
    for (const z of [-.7, .7]) for (const [q, w] of [[r, .1], [r * .55, .07]]) { const t = new THREE.TorusGeometry(q, w, 6, 56); t.translate(0, 0, z); geo.push(tint(t, steel)); }
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r; for (const z of [-.7, .7]) geo.push(bar([0, 0, z], [x, y, z], .06, steel)); geo.push(bar([x, y, -.7], [x, y, .7], .07, '#ffc83d')); }
    const hub = new THREE.CylinderGeometry(.7, .7, 1.9, 18); hub.rotateX(Math.PI / 2); geo.push(tint(hub, '#ff4f79')); const vc = new THREE.MeshLambertMaterial({ vertexColors: true }); spin.add(new THREE.Mesh(mergeGeometries(geo), vc)); W.add(new THREE.Mesh(mergeGeometries([-1.25, 1.25].flatMap(z => [bar([0, 0, z], [-4.1, -8.7, z], .17, '#9d8fbb'), bar([0, 0, z], [4.1, -8.7, z], .17, '#9d8fbb')])), vc));
    if (R.cabin) { this.cabins = new THREE.InstancedMesh(R.cabin.geo, new THREE.MeshLambertMaterial({ map: R.cabin.map, emissive: '#ffffff', emissiveMap: R.cabin.map, emissiveIntensity: 0 }), N); this.cabins.frustumCulled = false; this.cabins.userData.glow = .3; this.lit.push(this.cabins); W.add(this.cabins); }
    const bulbs = []; for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; bulbs.push([Math.cos(a) * r, Math.sin(a) * r, .85, i]); } for (let i = 0; i < N; i++) for (let k = 1; k < 5; k++) { const a = i / N * Math.PI * 2; bulbs.push([Math.cos(a) * r * k / 5, Math.sin(a) * r * k / 5, .85, i * 4 + k]); }
    const mine = this.g; this.g = spin; this.bulbsAt(bulbs.map(([x, y, z, i]) => [x, y, z, GATE + 6 + (i % 5) * .4, BULB[i % 5], 2.1])); this.g = mine;
    // strings of bulbs over the open ground
    const list = []; for (const [a, b] of [[[-9, 4.6, -5], [9, 4.8, -9]], [[-11, 5, -13], [9, 5.4, -14]], [[-10, 4.7, -9], [3, 6.5, -24]], [[10, 4.8, -5], [-9, 5.6, -18]]]) for (let i = 0; i <= 18; i++) { const k = i / 18; list.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k - Math.sin(k * Math.PI) * .9, -GATE + a[2] + (b[2] - a[2]) * k, GATE + 3 + k * 2, BULB[i % 5], 1.15]); } this.bulbsAt(list);
    this.fairLamps = [[-3, 6, -36, '#ffcf80', 5, 1.4], [13.5, 8.7, -31, '#ff9ac0', 5, 3], [-12.5, 3, -19, '#ffd27a', 6, 1.3], [6.4, 2.2, -17, '#ff5fd0', 6, .9], [-8.6, 1.8, -8.5, '#ffb85c', 5, .7], [9.6, 1.8, -7.6, '#7fe6ff', 5, .7]].map(([x, y, z, c, k, r]) => ({ p: new THREE.Vector3(x, y, -GATE + z), c: new THREE.Color(c), k: 0, on: k, r }));
  }
  update(dt, T, beat, power, eye, lamps) { // power 0 to 1: how far the current has come back; lamps: the lights people carry
    this.power = power; this.mains.uBeat.value = beat; this.mains.uWave.value = power <= 0 ? 900 : GATE + 12 - (1 - (1 - power) ** 1.6) * 90; this.skyU.uParty.value = Math.min(1, power * 3);
    const lit = Math.min(1, power * 5), pulse = Math.exp(-(((beat % 1) + 1) % 1) * 3.2); if (this.lit) for (const m of this.lit) m.material.emissiveIntensity = (m.userData.glow || .3) * lit * (.85 + .3 * pulse); this.sign.emissiveIntensity = .03 + .75 * lit;
    if (this.spin) { this.turn = (this.turn || 0) + dt * .16 * lit; this.spin.rotation.z = this.turn; if (this.cabins) { const M = this.M ||= new THREE.Matrix4(); for (let i = 0; i < 10; i++) { const a = this.turn + i / 10 * Math.PI * 2; this.cabins.setMatrixAt(i, M.makeRotationZ(Math.sin(T * 1.3 + i * 1.9) * .06).setPosition(Math.cos(a) * 7, Math.sin(a) * 7, 0)); } this.cabins.instanceMatrix.needsUpdate = true; } if (this.carousel) this.carousel.rotation.y += dt * .45 * lit; if (this.truck) this.truck.scale.set(1, 1 + pulse * .02 * lit, 1); }
    if (this.lit) { const near = power > 0 || eye.z < -18; for (const m of this.lit) m.visible = near; this.wheel.visible = near; }
    if (this.far) for (const m of this.far) m.visible = m.boundingSphere.center.distanceTo(eye) - m.boundingSphere.radius < (this.reach || 60);
    let moved = false; for (const p of this.panes || []) if (Math.abs(p.want - p.on) > .003) { p.on += (p.want - p.on) * Math.min(1, dt * 2.6); moved = true; } if (moved) { this.paneOf.forEach((id, i) => { this.paneOn.array[i] = this.panes[id].on; }); this.paneOn.needsUpdate = true; }
    const l = lamps.slice(); if (this.panes) for (const p of this.panes) { const k = Math.max(p.on, power > 0 ? THREE.MathUtils.smoothstep(p.s, this.mains.uWave.value - .8, this.mains.uWave.value + .8) : 0); if (k > .05) l.push({ p: p.p, c: WARM, k: k * 1.5, r: .42 }); }
    if (power > 0) { this.strung.forEach((q, i) => { const k = THREE.MathUtils.smoothstep(q.s, this.mains.uWave.value - .6, this.mains.uWave.value + .6); if (k > .02) l.push({ p: q.p, c: BULB[i % 5], k: k * 2.2, r: .55 }); }); if (this.fairLamps) for (const f of this.fairLamps) { f.k = f.on * lit; l.push(f); } }
    this.wet.show(l, eye);
  }
}
