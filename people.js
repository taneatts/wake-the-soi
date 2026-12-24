// Everyone in the soi: the crowd (ten light figures drawn many times over) and the five neighbours.
import * as THREE from 'three';

const rad = Math.PI / 180;
/* ---------- poses ---------- */
// A figure stands in a T-pose, faces +z, its left hand points to +x. Turns are given in degrees around the figure's own axes as it stands there,
// so the same numbers work on every rig, whatever way its bones happen to be turned.
export class Rig {
  constructor(root) {
    this.bones = {}; root.updateMatrixWorld(true); const up = new THREE.Quaternion(), inv = root.getWorldQuaternion(new THREE.Quaternion()).invert();
    root.traverse(o => { if (o.isBone) this.bones[o.name] = { o, rest: o.quaternion.clone(), at: o.position.clone(), p: o.parent.getWorldQuaternion(up).premultiply(inv).clone() }; });
    this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.i = new THREE.Quaternion();
  }
  turn(name, x = 0, y = 0, z = 0, order = 'XYZ') { const b = this.bones[name]; if (!b) return; this.q.setFromEuler(this.e.set(x * rad, y * rad, z * rad, order)); b.o.quaternion.copy(this.i.copy(b.p).invert()).multiply(this.q).multiply(b.p).multiply(b.rest); }
  lift(y, x = 0, scale = 1) { const b = this.bones.Hips; if (b) { const v = new THREE.Vector3(x, y, 0).divideScalar(scale).applyQuaternion(this.i.copy(b.p).invert()); b.o.position.copy(b.at).add(v); } }
}
const wave = (k, sharp = 1) => { const s = Math.sin(k * Math.PI * 2); return Math.sign(s) * Math.abs(s) ** sharp; };
// The three things a person in the crowd does. k runs 0 to 1 over four beats: two steps to the left and right each.
export const MOVES = {
  stand(r, k, v, unit) { // waits, sways, lantern held out in front
    const s = wave(k * 1), b = Math.abs(wave(k * 1));
    r.lift(-.004 * b, .018 * s, unit); r.turn('Spine1', 2, 4 * s, 2 * s); r.turn('Head', 2, -5 * s, -3 * s);
    r.turn('LeftArm', 6, 0, -70 + 3 * s); r.turn('LeftForeArm', -22, 0, 0); r.turn('RightArm', -34, 0, 52 + 2 * s); r.turn('RightForeArm', -62, 0, 0); grip(r);
  },
  march(r, k, v, unit) { // a dancing walk: down on every beat, the free arm swings high
    const step = k * 2, L = wave(step), up = Math.abs(wave(step)), side = wave(k * 2 + .03);
    r.lift(-.03 + .035 * up, .035 * side, unit);
    for (const [n, a] of [['Left', L], ['Right', -L]]) { const fwd = Math.max(0, a), knee = Math.max(0, wave(step + (n === 'Left' ? -.14 : .36))); r.turn(n + 'UpLeg', -20 * a - 7 * fwd, 0, 0); r.turn(n + 'Leg', 8 + 34 * knee, 0, 0); r.turn(n + 'Foot', -6 + 9 * a, 0, 0); }
    r.turn('Hips', 0, 9 * L, 3 * side); r.turn('Spine1', 3, -13 * L, -5 * side); r.turn('Spine2', 0, -5 * L, -3 * side); r.turn('Head', -3 + 5 * up, 9 * L, 5 * side);
    const free = v % 3; // three ways to use the free arm: swing, wave above the head, a rice-harvest curl
    if (free === 0) { r.turn('LeftArm', 26 * L, 0, -58); r.turn('LeftForeArm', -48, 0, 0); }
    else if (free === 1) { r.turn('LeftArm', -10, 0, 38 + 14 * side); r.turn('LeftForeArm', 0, 0, 46 + 18 * side); }
    else { r.turn('LeftArm', -52 + 8 * L, 0, -26 + 10 * side); r.turn('LeftForeArm', 0, 0, 74 + 16 * side); }
    r.turn('RightArm', -46 - 5 * up, 0, 18 + 4 * side); r.turn('RightForeArm', -36, 0, 0); grip(r);
  },
  cheer(r, k, v, unit) { // both arms up and a small jump on every beat
    const j = Math.max(0, Math.sin(k * 8 * Math.PI)), s = wave(k * 2), up = Math.abs(Math.sin(k * 4 * Math.PI));
    r.lift(-.05 * (1 - up) + .13 * up, .02 * s, unit);
    for (const n of ['Left', 'Right']) { r.turn(n + 'UpLeg', -24 * (1 - up), 0, 0); r.turn(n + 'Leg', 46 * (1 - up) + 8, 0, 0); r.turn(n + 'Foot', -20 * (1 - up) + 18 * up, 0, 0); }
    r.turn('Hips', 0, 6 * s, 0); r.turn('Spine1', -5, 6 * s, 4 * s); r.turn('Head', -12, 5 * s, -3 * s);
    r.turn('LeftArm', -8, 0, 54 + 12 * up); r.turn('LeftForeArm', 0, 0, 18 + 20 * j); r.turn('RightArm', -8, 0, -50 - 14 * up); r.turn('RightForeArm', 0, 0, -16 - 8 * j); grip(r);
  }
};
function grip(r) { for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) for (let i = 1; i < 4; i++) r.turn('RightHand' + f + i, 0, 0, 62); } // the right hand closes round the stick

/* ---------- the crowd ---------- */
export const TYPES = ['student', 'office', 'grandma', 'traveller', 'kid', 'vendor', 'builder', 'teen', 'uncle', 'girl'];
const TALL = { student: 1.5, office: 1.62, grandma: 1.46, traveller: 1.74, kid: 1.15, vendor: 1.52, builder: 1.66, teen: 1.58, uncle: 1.58, girl: 1.08 };
const NECK = { student: .63, office: .599, grandma: .5945, traveller: .664, kid: .594, vendor: .602, builder: .5916, teen: .5886, uncle: .668, girl: .62 }; // share of the height where the shirt ends
export const FRAMES = 32, CLIPS = ['stand', 'march', 'cheer'];

// half floats by table, the same sums as three's own toHalfFloat but without a call for every number
const HALF = new Uint16Array(512), SHIFT = new Uint8Array(512); for (let i = 0; i < 256; i++) { const e = i - 127, [b, s] = e < -27 ? [0, 24] : e < -14 ? [0x400 >> (-e - 14), -e - 1] : e <= 15 ? [(e + 15) << 10, 13] : e < 128 ? [0x7c00, 24] : [0x7c00, 13]; HALF[i] = b; HALF[i | 256] = b | 0x8000; SHIFT[i] = SHIFT[i | 256] = s; }

// Plays every move once, and writes down where each point of the figure is. The graphics card plays it back for the whole crowd.
export async function record(model, name, variant, rest = () => new Promise(r => setTimeout(r))) {
  let src; model.traverse(o => { if (o.isSkinnedMesh && !src) src = o; }); if (!src) throw new Error('no rig: ' + name);
  const box = new THREE.Box3().setFromObject(model, true), tall = TALL[name], k = tall / (box.max.y - box.min.y), holder = new THREE.Group(); holder.add(model);
  model.position.y -= box.min.y; model.position.x -= (box.min.x + box.max.x) / 2; model.updateMatrixWorld(true); holder.scale.setScalar(k); holder.updateMatrixWorld(true);
  const rig = new Rig(holder), g = src.geometry, n = g.attributes.position.count, P = g.attributes.position, N = g.attributes.normal, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, nb = src.skeleton.bones.length;
  const W = Math.min(n, 2048), rows = Math.ceil(n / W), H = FRAMES * rows * 2 * CLIPS.length, data = new Uint16Array(W * H * 4), C = new Float32Array(nb * 16), M = new THREE.Matrix4(), T = new THREE.Matrix4(), hand = [], h = new THREE.Vector3();
  const unit = new THREE.Vector3().setFromMatrixScale(rig.bones.Hips.o.parent.matrixWorld).y;
  // everything the inner loop needs, laid out flat once: a slow phone does this 96 times for ten figures before the title shows
  const pos = new Float64Array(n * 3), nor = new Float64Array(n * 3), to = new Uint32Array(n), bone = new Uint16Array(n * 4), wt = new Float64Array(n * 4), out = new Float32Array(n * 6), bits = new Uint32Array(out.buffer); let m = 0;
  for (let i = 0; i < n; i++) { pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i); nor[i * 3] = N.getX(i); nor[i * 3 + 1] = N.getY(i); nor[i * 3 + 2] = N.getZ(i); for (let j = 0; j < 4; j++) { const w = SW.getComponent(i, j); if (w) { bone[m] = SI.getComponent(i, j) * 16; wt[m++] = w; } } to[i] = m; }
  for (let c = 0; c < CLIPS.length; c++) {
    const move = MOVES[CLIPS[c]], track = new Float32Array(FRAMES * 3); hand.push(track);
    for (let f = 0; f < FRAMES; f++) {
      if (f % 16 === 0) await rest();
      move(rig, f / FRAMES, variant, unit); holder.updateMatrixWorld(true); src.skeleton.update(); const bm = src.skeleton.boneMatrices;
      (rig.bones.RightHandMiddle1 || rig.bones.RightHand).o.getWorldPosition(h).toArray(track, f * 3);
      T.multiplyMatrices(src.matrixWorld, src.bindMatrixInverse); for (let b = 0; b < nb; b++) M.fromArray(bm, b * 16).premultiply(T).multiply(src.bindMatrix).toArray(C, b * 16);
      const base = ((c * 2 * FRAMES + f) * rows) * W * 4, back = FRAMES * rows * W * 4;
      for (let i = 0, q = 0, k = 0; i < n; i++) {
        const x = pos[k], y = pos[k + 1], z = pos[k + 2], a = nor[k], b = nor[k + 1], d = nor[k + 2]; k += 3; let X = 0, Y = 0, Z = 0, A = 0, B = 0, D = 0;
        for (const e = to[i]; q < e; q++) { const w = wt[q], o = bone[q], c0 = C[o], c1 = C[o + 1], c2 = C[o + 2], c4 = C[o + 4], c5 = C[o + 5], c6 = C[o + 6], c8 = C[o + 8], c9 = C[o + 9], c10 = C[o + 10]; X += w * (c0 * x + c4 * y + c8 * z + C[o + 12]); Y += w * (c1 * x + c5 * y + c9 * z + C[o + 13]); Z += w * (c2 * x + c6 * y + c10 * z + C[o + 14]); A += w * (c0 * a + c4 * b + c8 * d); B += w * (c1 * a + c5 * b + c9 * d); D += w * (c2 * a + c6 * b + c10 * d); }
        const l = Math.sqrt(A * A + B * B + D * D) || 1, t = i * 6; out[t] = X; out[t + 1] = Y; out[t + 2] = Z; out[t + 3] = A / l; out[t + 4] = B / l; out[t + 5] = D / l;
      }
      for (let i = 0, t = 0, p = base, r = base + back; i < n; i++, p += 4, r += 4) for (let j = 0; j < 3; j++, t++) { const u = bits[t], v = bits[t + 3], e = u >>> 23, g = v >>> 23; data[p + j] = HALF[e] + ((u & 0x7fffff) >> SHIFT[e]); data[r + j] = HALF[g] + ((v & 0x7fffff) >> SHIFT[g]); if (j === 2) t += 3; }
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType); tex.needsUpdate = true;
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.577), 3)); geo.setAttribute('uv', g.attributes.uv); geo.setIndex(g.index);
  for (let i = 0; i < n; i++) { const at = i * 4; geo.attributes.position.setXYZ(i, THREE.DataUtils.fromHalfFloat(data[at]), THREE.DataUtils.fromHalfFloat(data[at + 1]), THREE.DataUtils.fromHalfFloat(data[at + 2])); }
  // the height each point has in the T-pose says whether it is shirt or face
  const V = new THREE.Vector3(), tall0 = new Float32Array(n), m0 = src.matrixWorld; for (let i = 0; i < n; i++) tall0[i] = V.fromBufferAttribute(P, i).applyMatrix4(m0).y / tall; geo.setAttribute('aTall', new THREE.BufferAttribute(tall0, 1));
  return { geo, tex, size: [W, rows], hand, map: src.material.map, neck: NECK[name], tall };
}

const HEAD = `uniform highp sampler2D uVat; uniform vec2 uSize; uniform float uK; attribute float aTall; attribute vec4 iMove; attribute vec3 iTint; varying vec3 vTint; varying float vTall;
vec3 spot(int clip, int part, int f) { int W = int(uSize.x), R = int(uSize.y), row = gl_VertexID / W; return texelFetch(uVat, ivec2(gl_VertexID - row * W, ((clip * 2 + part) * ${FRAMES} + f) * R + row), 0).xyz; }
vec3 played(int part) { float fr = fract(uK + iMove.w) * ${FRAMES}.; int a = int(fr), b = int(mod(fr + 1., ${FRAMES}.)); float t = fract(fr); vec3 v = vec3(0.);
  if (iMove.x > .001) v += iMove.x * mix(spot(0, part, a), spot(0, part, b), t); if (iMove.y > .001) v += iMove.y * mix(spot(1, part, a), spot(1, part, b), t); if (iMove.z > .001) v += iMove.z * mix(spot(2, part, a), spot(2, part, b), t); return v; }
`;
export const SHIRTS = ['#f2c14e', '#e4572e', '#29b6a8', '#7a6ff0', '#f58fb4', '#f4efe6', '#4aa3df', '#a7d676', '#d64a7f', '#ffb06b'];

// One kind of person, up to `count` of them. Each instance: place, share of each move, own phase, shirt colour.
export class Kind {
  constructor(rec, count) {
    const g = rec.geo; this.hand = rec.hand; this.count = count;
    this.move = new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage); this.tint = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3); g.setAttribute('iMove', this.move); g.setAttribute('iTint', this.tint);
    const u = this.u = { uVat: { value: rec.tex }, uSize: { value: new THREE.Vector2(...rec.size) }, uK: { value: 0 }, uNeck: { value: rec.neck } };
    const m = new THREE.MeshLambertMaterial({ map: rec.map });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u);
      s.vertexShader = HEAD + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(played(1));').replace('#include <begin_vertex>', 'vec3 transformed = played(0); vTint = iTint; vTall = aTall;');
      s.fragmentShader = 'uniform float uNeck; varying vec3 vTint; varying float vTall;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { vec3 q = sampledDiffuseColor.rgb; float hi = max(q.r, max(q.g, q.b)), lo = min(q.r, min(q.g, q.b)); // plain white cloth takes the shirt colour
          float cloth = (1. - smoothstep(.4, .62, (hi - lo) / max(hi, .001))) * smoothstep(.12, .3, hi) * (1. - smoothstep(uNeck + .008, uNeck + .02, vTall));
          diffuseColor.rgb = mix(diffuseColor.rgb, vTint * min(1., hi * 1.15) * diffuse, cloth); }`);
    };
    this.mesh = new THREE.InstancedMesh(g, m, count); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.count = count;
  }
  // where this person's right hand is now, in the figure's own space
  handAt(i, k, out) { const a = this.move.array, f = (((k + a[i * 4 + 3]) % 1) + 1) % 1 * FRAMES, lo = Math.floor(f) % FRAMES, hi = (lo + 1) % FRAMES, t = f - Math.floor(f); out.set(0, 0, 0); for (let c = 0; c < 3; c++) { const w = a[i * 4 + c]; if (w < .001) continue; const h = this.hand[c]; out.x += w * (h[lo * 3] * (1 - t) + h[hi * 3] * t); out.y += w * (h[lo * 3 + 1] * (1 - t) + h[hi * 3 + 1] * t); out.z += w * (h[lo * 3 + 2] * (1 - t) + h[hi * 3 + 2] * t); } return out; }
}

/* ---------- the five neighbours ---------- */
// These keep the pose they were modelled in; only heads, chests and legs move, a little (big swings pull their clothes out of shape).
const WHO = {
  auntie: { tall: 1.6, stride: 7, holds: 'bamboo', hand: [-.42, 1.1, .2] },
  iceman: { tall: 1.68, stride: 19, holds: 'handbell', hand: [-.46, 1.14, .1] },
  rider: { tall: 1.66, turn: 0 },
  grandpa: { tall: 1.6, stride: 16, holds: 'khaen', hand: [.02, .98, .34] },
  dog: { tall: .74 }
};
export const lambert = (m, more = {}) => new THREE.MeshLambertMaterial({ map: m.map, ...more });
export class Neighbour {
  constructor(name, scene, held) {
    const w = this.w = WHO[name]; this.name = name; this.g = new THREE.Group(); this.body = new THREE.Group(); this.g.add(this.body); const fit = new THREE.Group(); this.body.add(fit); fit.add(scene); if (w.turn) fit.rotation.y = w.turn;
    scene.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(scene, true), k = w.tall / (b.max.y - b.min.y); scene.position.set(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); fit.scale.setScalar(k); this.size = b.getSize(new THREE.Vector3()).multiplyScalar(k);
    scene.traverse(o => { if (o.isMesh) { o.material = lambert(o.material); o.frustumCulled = false; o.castShadow = true; } }); this.g.updateMatrixWorld(true); this.rig = new Rig(this.body); this.legs = !!this.rig.bones.LeftUpLeg && !!w.stride;
    if (held && w.hand) { // it hangs from the nearer hand, so it goes where the hand goes. The hand spot was measured on a figure 1.75 m tall
      const f = w.tall / (name === 'grandpa' ? 1.7 : 1.75), p = new THREE.Vector3(...w.hand).multiplyScalar(f), pivot = this.pivot = new THREE.Group(), v = new THREE.Vector3(), near = ['LeftHand', 'RightHand'].map(n => this.rig.bones[n]?.o).filter(Boolean).sort((x, y) => x.getWorldPosition(v).distanceTo(p) - y.getWorldPosition(new THREE.Vector3()).distanceTo(p))[0];
      pivot.position.copy(p); this.body.add(pivot); this.g.updateMatrixWorld(true); near?.attach(pivot); held.scale.setScalar(f); pivot.add(held); this.held = held;
    }
    this.awake = 0; this.walk = 0; this.hit = 0; this.up = 0; this.s = 0; this.u = 0; this.yaw = 0; this.joined = false;
  }
  strike(k = 1) { this.hit = Math.max(this.hit, k); }
  update(dt, beat, party = 0) {
    const r = this.rig, s = Math.sin(beat * Math.PI), hop = Math.abs(s), slow = Math.sin(beat * Math.PI / 2), a = this.awake, w = Math.min(1, this.walk), jig = a * Math.max(w * .55, party), hit = this.hit; this.hit *= Math.exp(-dt * 8.5); if (this.hit < .002) this.hit = 0;
    if (this.legs) for (const [n, l] of [['Left', s], ['Right', -s]]) { const f = this.w.stride * w, lift = Math.max(0, Math.cos(beat * Math.PI) * (n === 'Left' ? 1 : -1)); r.turn(n + 'UpLeg', -f * l - f * .3 * lift, 0, 0); r.turn(n + 'Leg', f * 1.5 * lift, 0, 0); r.turn(n + 'Foot', -f * .3 * lift, 0, 0); }
    if (this.name === 'dog') r.turn('Head', -hit * 14 - a * hop * 5, slow * 6 * a, slow * 9 * a);
    else if (this.legs) { r.turn('Head', 20 * (1 - a) - a * hop * 7 - hit * 5, a * slow * 9 * (.4 + jig), a * s * 5 * jig); r.turn('Spine1', 7 * (1 - a), -a * s * 6 * jig, a * slow * 4); }
    const land = jig * (1 - hop) * .045, B = this.body; B.scale.set(1 + hit * .025 + land, 1 - hit * .04 - land, 1 + hit * .025 + land); B.position.y = jig * hop * .05 + (this.name === 'dog' ? hit * .05 : 0); B.rotation.z = a * s * .045 * (.5 + jig);
    if (this.name === 'iceman') this.held.rotation.set(0, 0, -2.8 + a * Math.sin(hit * 9) * .5 * hit); // raised, mouth up and outward
    if (this.name === 'auntie') this.held.rotation.set(0, 0, .25 - a * hit * 2.3); // swings in to strike the piece in the other hand
    if (this.name === 'rider') { B.rotation.z += a * Math.sin(beat * 40) * .006 * (.5 + hit); B.rotation.x = -a * Math.max(0, s) * .03 * (1 + party); B.position.y += a * hit * .02; }
    if (this.name === 'grandpa') { this.up += (a - this.up) * Math.min(1, dt * 3); const k = 1 - this.up; this.held.rotation.set(0, -.5, -1.12 + -.98 * k + s * .08 * this.up); this.held.position.y = -.07 * this.up - .1 * k + hit * .04; }
  }
}

/* ---------- the procession ---------- */
// Everybody lives in street coordinates: s along the soi, u to the side. Behind the walker there are places, filled in the order people arrive.
export const SLOTS = [[3.0, -1.35], [3.2, 1.45], [5.9, -1.2], [4.8, .4]]; // auntie, iceman, rider with the dog, grandpa
// a small paper lantern, light enough to draw forty times
export function paperLantern() { const pts = [[.02, 0], [.05, -.012], [.055, -.03], [.115, -.055], [.142, -.12], [.146, -.17], [.138, -.225], [.11, -.285], [.055, -.31], [.05, -.33], [.0, -.335]].map(([x, y]) => new THREE.Vector2(x, y)), g = new THREE.LatheGeometry(pts.reverse(), 12), p = g.attributes.position, c = new Float32Array(p.count * 3), k = new THREE.Color(); for (let i = 0; i < p.count; i++) { const y = -p.getY(i); k.set(y < .045 || y > .295 ? '#8a3a16' : y < .13 || y > .22 ? '#ff9a3c' : '#ffd58a').toArray(c, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }
export function placesBehind(n) { const l = []; for (let i = 0; i < n; i++) { const row = Math.floor(i / 4), c = i % 4, j = Math.sin(i * 12.9) * .5; l.push([7.6 + row * 1.28 + j * .34, (c - 1.5) * 1.12 + Math.sin(i * 7.7) * .18]); } return l; }
// ramwong, the round dance of every temple fair: two rings go slowly round the band
export const RING = { s: 72.4, u: -1, r: [4.2, 5.6], turn: .105 };
export function ringSpot(i, n, T, out = []) { const a = Math.round(n * .42), inner = i < a, k = inner ? i / a : (i - a) / (n - a), w = k * Math.PI * 2 + T * RING.turn * (inner ? 1.15 : 1), r = RING.r[inner ? 0 : 1]; out[0] = RING.s - Math.cos(w) * r; out[1] = RING.u - Math.sin(w) * r; out[2] = Math.atan2(-Math.cos(w), Math.sin(w)); return out; } // place, and which way the dancer looks
export class Procession {
  constructor(kinds, homes, tools) { // kinds: Kind[], homes: [{ s, side }], tools: { at, facing, lantern: solid item, GATE }
    this.t = tools; this.people = []; this.kinds = kinds; const per = kinds[0].count, n = kinds.length * per, c = new THREE.Color();
    for (let i = 0; i < n; i++) { const kind = kinds[i % kinds.length], idx = Math.floor(i / kinds.length), h = homes[i % homes.length], d = Math.floor(i / homes.length); c.set(SHIRTS[(i * 7 + idx * 3) % 10]).toArray(kind.tint.array, idx * 3); this.people.push({ kind, idx, home: h, s: h.s + (d % 2 ? .42 : -.42), u: h.side * (5.0 + d * .75), joined: false, slot: null, lit: 0, phase: (i * .37) % 1, v: 0, yaw: 0, cheer: 0, delay: d * .5, fan: i % 3 }); }
    for (const k of kinds) k.tint.needsUpdate = true;
    this.lan = new THREE.InstancedMesh(paperLantern(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide }), n); this.stick = new THREE.InstancedMesh(new THREE.CylinderGeometry(.011, .014, 1, 5).translate(0, .5, 0), new THREE.MeshLambertMaterial({ color: '#8a5a32' }), n); for (const m of [this.lan, this.stick]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; }
    for (let i = 0; i < n; i++) this.lan.setColorAt(i, c.set('#000')); this.lan.instanceColor.setUsage(THREE.DynamicDrawUsage); this.places = placesBehind(n); this.next = 0; this.lamps = this.people.map(() => ({ p: new THREE.Vector3(), c: new THREE.Color('#ff9a45'), k: 0, r: .11 })); this.count = 0;
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.h = new THREE.Vector3(); this.one = new THREE.Vector3(1, 1, 1); this.Y = new THREE.Vector3(0, 1, 0); this.w = {};
  }
  add(scene) { for (const k of this.kinds) scene.add(k.mesh); scene.add(this.lan, this.stick); }
  // walks somebody towards a place; returns how fast they went
  step(p, ts, tu, dt, vmax) { const gate = this.t.GATE; if (p.s < gate + .4) tu = Math.max(-2.5, Math.min(2.5, tu)); const out = Math.abs(p.u) > 3 && p.s < gate; if (out) ts = p.s; // out of the alley first
    const ds = ts - p.s, du = tu - p.u, d = Math.hypot(ds, du), v = Math.min(vmax, d * 2.2), k = d > .001 ? Math.min(1, v * dt / d) : 0; p.s += ds * k; p.u += du * k; p.v += (v - p.v) * Math.min(1, dt * 6); return d > .06 ? Math.atan2(du, ds) : null; }
  // the way to a place in the circle goes round the band, never through it, and the circle opens where you stand
  round(p, w, walker, room) {
    const cs = RING.s, cu = RING.u; let ta = Math.atan2(w[1] - cu, w[0] - cs), tr = Math.hypot(w[0] - cs, w[1] - cu); const pa = Math.atan2(p.u - cu, p.s - cs), pr = Math.hypot(p.u - cu, p.s - cs); let d = ta - pa; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > .5) { ta = pa + Math.sign(d) * .5; tr = Math.max(4, Math.min(Math.max(pr, tr), 6.6)); }
    if (walker) { const wr = Math.hypot(walker.s - cs, walker.u - cu), c = Math.cos(ta - Math.atan2(walker.u - cu, walker.s - cs)), R = room + .25, k = R * R - wr * wr * (1 - c * c); if (c > 0 && k > 0) { const near = wr * c - Math.sqrt(k), far = wr * c + Math.sqrt(k); if (tr > near && tr < far) tr = tr < wr && near > 3.2 ? near : far; } }
    w[0] = cs + Math.cos(ta) * tr; w[1] = cu + Math.sin(ta) * tr; return w;
  }
  update(dt, beat, { head, walker, room = 1.05, party = 0, joinTo = head, vmax = 2.1, shout = 0, T = 0 }) {
    const { at, facing } = this.t, k = beat / 4; let i = 0; this.count = 0;
    for (const p of this.people) {
      if (!p.joined && joinTo > p.home.s + 1.2 + p.delay) { p.joined = true; p.slot = this.places[this.next++]; } const near = joinTo > p.home.s - 5; p.lit += ((near ? 1 : 0) - p.lit) * Math.min(1, dt * (1.2 + p.phase)); if (p.joined) this.count++;
      let dir = null; if (p.joined) { const spot = party > .5 ? this.round(p, ringSpot(i, this.people.length, T, this.w), walker, room) : null; dir = spot ? this.step(p, spot[0], spot[1], dt, 2.2) : this.step(p, Math.max(p.home.s - 3, head - p.slot[0]), p.slot[1], dt, vmax); } else p.v *= Math.exp(-dt * 4);
      if (walker) { const ds = p.s - walker.s, du = p.u - walker.u, d = Math.hypot(ds, du); if (d < room + (party > .5 ? 0 : .9)) { const way = Math.abs(du) > .12 ? Math.sign(du) : (i % 2 ? 1 : -1); if (party <= .5) p.u += way * (room + .9 - d) * Math.min(1, dt * 3.4); if (d < room) { p.u = walker.u + (du || way * .01) * room / Math.max(d, .2); p.s = walker.s + ds * room / Math.max(d, .2); } } }
      const settled = party > .5 ? p.v < 1.25 : p.v < .25, want = !p.joined ? facing(p.s, p.home.side < 0 ? Math.PI / 2 : -Math.PI / 2) : settled && party > .5 ? facing(p.s, this.w[2]) : dir != null && !settled ? facing(p.s, dir) : facing(p.s); let dy = want - p.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); p.yaw += dy * Math.min(1, dt * 5);
      const go = Math.min(1, p.v / 1.05), c = p.cheer += (shout - p.cheer) * Math.min(1, dt * 7), march = Math.max(go, p.joined ? .3 + party * .7 : 0) * (1 - c), stand = Math.max(0, 1 - c - march);
      p.kind.move.setXYZW(p.idx, stand, march, c, p.phase * (p.joined ? .04 : 1)); const y = Math.abs(p.u) > 3.1 && p.s < this.t.GATE ? .12 : 0; at(p.s, p.u, y, this.v); this.q.setFromAxisAngle(this.Y, p.yaw); p.kind.mesh.setMatrixAt(p.idx, this.M.compose(this.v, this.q, this.one));
      // the paper lantern on its stick
      p.kind.handAt(p.idx, k, this.h).applyQuaternion(this.q).add(this.v); const up = .5 + .1 * c, S = this.one; this.M.makeRotationFromEuler(this.e ||= new THREE.Euler()); const tip = this.tip ||= new THREE.Vector3(); tip.set(-.2 - .06 * c, up * 1.02, .08).applyQuaternion(this.q); this.sq ||= new THREE.Quaternion(); this.sq.setFromUnitVectors(this.Y, tip.clone().normalize()); this.stick.setMatrixAt(i, this.M.compose(this.h, this.sq, (this.sc ||= new THREE.Vector3()).set(1, tip.length(), 1))); tip.add(this.h);
      const L = this.lamps[i]; this.sq.setFromEuler(this.e.set(Math.sin(T * 2.1 + i) * .1 - go * .12, i, Math.sin(beat * Math.PI + i) * .1)); this.lan.setMatrixAt(i, this.M.compose(tip, this.sq, this.sc.setScalar(.74))); const f = p.lit * (.92 + .08 * Math.sin(T * 9 + i * 2.4)); this.lan.setColorAt(i, this.col ||= new THREE.Color()); this.col.setRGB(.05 + 1.0 * f, .05 + .82 * f, .07 + .62 * f); this.lan.setColorAt(i, this.col); L.p.copy(tip); L.p.y -= .15; L.k = f * 1.7; i++;
    }
    for (const kd of this.kinds) { kd.u.uK.value = k; kd.mesh.instanceMatrix.needsUpdate = true; kd.move.needsUpdate = true; } this.lan.instanceMatrix.needsUpdate = this.stick.instanceMatrix.needsUpdate = this.lan.instanceColor.needsUpdate = true;
  }
}
