// You: walking, looking, and the lantern in your hand. Computer, phone and headset.
import * as THREE from 'three';
import { at, heading, where, SIDE, GATE } from './street.js';

const ease = (a, b, k) => a + (b - a) * k, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export class Player {
  constructor(renderer, scene, lantern, { still = false } = {}) {
    this.r = renderer; this.cam = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, .05, 260); this.cam.rotation.order = 'YXZ'; this.dolly = new THREE.Group(); this.dolly.add(this.cam); scene.add(this.dolly); this.still = still;
    this.s = -3; this.u = 0; this.dir = 0; this.pitch = -.02; this.v = 0; this.side = 0; this.want = 0; this.wantSide = 0; this.keys = {}; this.hold = false; this.up = 0; this.arm = 0; this.limit = GATE - 3.6; this.blocks = []; this.free = false; this.can = false; this.walked = 0; this.eye = new THREE.Vector3(); this.fwd = new THREE.Vector3(); this.upv = new THREE.Vector3(0, 1, 0); this.onRaise = () => {}; this.onFirst = () => {}; this.bob = 0;
    // the lantern: a short stick, and the paper lantern swinging under its tip
    const L = this.lan = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: '#b0713c', emissive: '#6a3514' }); scene.add(L); this.tip = new THREE.Vector3(-.27, .5, -.46); const st = new THREE.Mesh(new THREE.CylinderGeometry(.005, .008, this.tip.length(), 7).translate(0, this.tip.length() / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), this.tip.clone().normalize())), wood); L.add(st);
    this.mat = new THREE.MeshLambertMaterial({ map: lantern.map, emissive: '#ffffff', emissiveMap: lantern.map, emissiveIntensity: .9 }); this.paper = new THREE.Mesh(lantern.geo, this.mat); this.paper.scale.setScalar(.54); this.hang = new THREE.Group(); this.hang.position.copy(this.tip); this.hang.add(this.paper); L.add(this.hang); this.light = new THREE.PointLight('#ffa860', 14, 19, 1.65); scene.add(this.light); this.flame = new THREE.Vector3(); this.swing = new THREE.Vector2(); this.sv = new THREE.Vector2(); this.last = new THREE.Vector3(); this.lampPos = new THREE.Vector3(); this.lit = 1;
    this.listen(renderer.domElement); this.pads();
  }
  listen(el) {
    const K = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
    addEventListener('keydown', e => { if (e.repeat && e.code !== 'Space') return; if (K[e.code]) { this.take(); this.keys[K[e.code]] = 1; e.preventDefault(); this.first('walk'); } if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) { this.take(); this.raise(true); } } }); addEventListener('keyup', e => { if (K[e.code]) this.keys[K[e.code]] = 0; if (e.code === 'Space') this.raise(false); }); addEventListener('blur', () => { this.keys = {}; this.hold = false; this.raise(false); });
    let id = null, x = 0, y = 0, far = 0, t0 = 0; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { if (id !== null) return; id = e.pointerId; x = e.clientX; y = e.clientY; far = 0; t0 = performance.now(); el.setPointerCapture?.(id); });
    el.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY; far += Math.abs(dx) + Math.abs(dy); const k = 2.6 / Math.min(innerHeight, 900); if (this.can) { this.dir += dx * -k; this.pitch = Math.max(-1.1, Math.min(1.1, this.pitch + dy * k)); this.looked = performance.now(); if (far > 40) this.first('look'); } });
    const end = e => { if (e.pointerId !== id) return; id = null; if (far < 9 && performance.now() - t0 < 350 && this.can) { this.raise(true); setTimeout(() => this.raise(false), 650); } }; el.addEventListener('pointerup', end); el.addEventListener('pointercancel', e => { if (e.pointerId === id) id = null; });
  }
  first(what) { if (this.can) this.onFirst(what); }
  take() { if (this.auto) { this.auto = false; this.want = 0; this.raise(false); } } // the walk was being done for you; a key or a button hands it over
  raise(on) { if (!this.can && on) return; if (on && !this.up) { this.onRaise(); this.first('raise'); } this.up = on ? 1 : 0; }
  /* ---------- headset ---------- */
  pads() {
    const xr = this.r.xr; this.hands = [0, 1].map(i => { const c = xr.getController(i), g = xr.getControllerGrip(i); this.dolly.add(c, g); c.addEventListener('connected', e => { c.userData.src = e.data; }); c.addEventListener('disconnected', () => { c.userData.src = null; }); c.addEventListener('selectstart', () => { c.userData.go = 1; this.first('walk'); }); c.addEventListener('selectend', () => { c.userData.go = 0; }); return c; });
    const n = document.createElement('canvas'); n.width = n.height = 128; const k = n.getContext('2d'), g = k.createRadialGradient(64, 64, 26, 64, 64, 64); g.addColorStop(0, 'rgba(3,4,14,0)'); g.addColorStop(1, 'rgba(3,4,14,1)'); k.fillStyle = g; k.fillRect(0, 0, 128, 128); this.tunnel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(n), transparent: true, opacity: 0, depthTest: false, fog: false, toneMapped: false })); this.tunnel.position.z = -.35; this.tunnel.renderOrder = 99; this.tunnel.visible = false; this.cam.add(this.tunnel);
  }
  xrInput(dt) { // stick or pinch walks; a hand above your eyes raises the lantern
    let go = 0, turn = 0, best = null; for (const c of this.hands) { const s = c.userData.src; if (!s) continue; if (!best || s.handedness === 'right') best = c; go = Math.max(go, c.userData.go || 0); const a = s.gamepad?.axes; if (a && a.length > 3) { if (Math.abs(a[3]) > .2) go = Math.abs(a[3]) > Math.abs(go) || a[3] > 0 ? -a[3] : go; if (Math.abs(a[2]) > .7) turn = Math.sign(a[2]); } if (s.gamepad?.buttons?.[4]?.pressed) this.btn = 1; }
    if (turn && !this.turned) { const h = this.cam.getWorldPosition(new THREE.Vector3()), q = new THREE.Quaternion().setFromAxisAngle(this.upv, -turn * Math.PI / 6); this.dolly.position.sub(h).applyQuaternion(q).add(h); this.dolly.position.y = 0; this.dolly.quaternion.premultiply(q); } this.turned = turn; this.hand = best; if (best) { const y = best.getWorldPosition(this.last.clone()).y - this.eye.y; if (y > .02 || this.btn) this.raise(true); else if (y < -.08) this.raise(false); } this.btn = 0; return go;
  }
  begin() { const h = heading(this.s); at(this.s, this.u, 0, this.dolly.position); this.dolly.rotation.set(0, -h, 0); this.cam.position.set(0, 0, 0); this.tunnel.visible = true; }
  end() { this.tunnel.visible = false; this.dolly.position.set(0, 0, 0); this.dolly.rotation.set(0, 0, 0); this.cam.up.set(0, 1, 0); }
  /* ---------- every frame ---------- */
  clamp(p) { // stay on the road, and out of the stalls
    if (p.s < GATE + 2.2 && Math.abs(p.u) > SIDE + .3 && this.out) p.s = GATE + 2.2; this.out = p.s >= GATE + 2.2; /* the houses' wall: back into the street only through the gate */ if (!this.out) { if (Math.abs(p.u) > SIDE) p.u = Math.sign(p.u) * (p.s > GATE ? Math.max(SIDE, Math.abs(p.u) - .03) : SIDE); } else p.u = Math.max(-11.5, Math.min(12.5, p.u)); p.s = Math.max(-3.4, Math.min(this.limit, p.s)); for (const [s, u, r] of this.blocks) { const a = p.s - s, b = p.u - u, d = Math.hypot(a, b); if (d < r) { p.s = s + a / d * r; p.u = u + b / d * r; } }
  }
  update(dt, T) {
    const xr = this.r.xr.isPresenting, k = this.keys; let f = 0, sd = 0; if (xr) f = this.can ? this.xrInput(dt) : 0; else if (this.can) { f = (k.f ? 1 : 0) - (k.b ? 1 : 0) + (this.hold ? 1 : 0); sd = (k.r ? 1 : 0) - (k.l ? 1 : 0); if (k.tl || k.tr) this.dir += ((k.tr ? 1 : 0) - (k.tl ? 1 : 0)) * dt * 1.6; } if (this.auto) { f = this.want; sd = 0; }
    f = Math.max(-1, Math.min(1, f)); this.v = ease(this.v, f * 1.42, Math.min(1, dt * 5)); this.side = ease(this.side, sd * 1.1, Math.min(1, dt * 5)); const h = heading(this.s);
    if (xr) { this.cam.getWorldPosition(this.eye); this.cam.getWorldDirection(this.fwd); const w = where(this.eye), d = Math.atan2(this.fwd.x, -this.fwd.z) - h, q = { s: w.s + Math.cos(d) * this.v * dt, u: w.u + Math.sin(d) * this.v * dt }; this.clamp(q); const a = at(w.s, w.u), b = at(q.s, q.u); this.dolly.position.x += b.x - a.x; this.dolly.position.z += b.z - a.z; this.walked += Math.hypot(b.x - a.x, b.z - a.z); this.s = q.s; this.u = q.u; this.dir = d + h; this.tunnel.material.opacity = Math.min(.85, Math.abs(this.v) * .5); }
    else {
      const off = wrap(this.dir - h); if (Math.abs(this.v) > .3 && !this.auto && !this.free && Math.abs(off) < 1.05 && performance.now() - (this.looked || 0) > 700) this.dir -= off * Math.min(1, dt * .9); const d = wrap(this.dir - h), q = { s: this.s + (Math.cos(d) * this.v - Math.sin(d) * this.side) * dt, u: this.u + (Math.sin(d) * this.v + Math.cos(d) * this.side) * dt }; if (!this.free && Math.abs(this.v) > .3) q.u -= q.u * Math.min(1, dt * .35); this.clamp(q); this.dir += heading(q.s) - h; const m = Math.hypot(q.s - this.s, q.u - this.u); this.walked += m; this.s = q.s; this.u = q.u; this.bob += m; const amp = this.still ? 0 : Math.min(1, Math.abs(this.v)) * .017;
      at(this.s, this.u, 1.58 + Math.sin(this.bob * 8.7) * amp, this.cam.position); this.cam.rotation.set(this.pitch, -this.dir, Math.sin(this.bob * 4.35) * amp * .25); this.cam.updateMatrixWorld(); this.eye.copy(this.cam.position); this.cam.getWorldDirection(this.fwd);
    }
    // the arm, and the swing of the lantern
    this.arm = ease(this.arm, this.up, Math.min(1, dt * (this.up ? 8 : 4))); const L = this.lan;
    if (xr && this.hand) { this.hand.getWorldPosition(L.position); this.hand.getWorldQuaternion(L.quaternion); } else { const a = this.arm, wide = Math.min(1, this.cam.aspect); L.position.set((.5 + .05 * (1 - a)) * (.42 + .58 * wide), -.56 + .36 * a + Math.sin(T * 1.7) * .006, -.42 - .08 * a).applyEuler(this.cam.rotation).add(this.cam.position); L.rotation.set(this.pitch * .5 + .1 - a * .12, -this.dir, 0, 'YXZ'); }
    L.updateMatrixWorld(); this.lampPos.copy(this.tip).applyMatrix4(L.matrixWorld); const ax = (this.lampPos.x - this.last.x) / Math.max(dt, .004), az = (this.lampPos.z - this.last.z) / Math.max(dt, .004); this.last.copy(this.lampPos); const step = Math.min(dt, .03); for (const [n, a] of [['x', ax], ['y', az]]) { const acc = -this.swing[n] * 34 - this.sv[n] * 2.4 - Math.max(-6, Math.min(6, a)) * 1.5; this.sv[n] += acc * step; this.swing[n] = Math.max(-.6, Math.min(.6, this.swing[n] + this.sv[n] * step)); }
    this.hang.quaternion.copy(L.quaternion).invert(); this.hang.rotateZ(0); const q = this.q ||= new THREE.Quaternion(); q.setFromEuler((this.e ||= new THREE.Euler()).set(-this.swing.y * .5, 0, this.swing.x * .5)); this.hang.quaternion.multiply(q); this.hang.updateMatrixWorld(); this.flame.set(0, -.14, 0).applyMatrix4(this.hang.matrixWorld);
    const fl = 1 + Math.sin(T * 11) * .03 + Math.sin(T * 23.7) * .025, b = (.75 + this.arm * .75 + (this.flash || 0)) * fl * this.lit; this.flash = (this.flash || 0) * Math.exp(-dt * 2.6); this.light.position.copy(this.flame); this.light.position.y -= .06; this.light.intensity = 17 * b * (1 - (this.dim || 0)); this.mat.emissiveIntensity = .55 + .5 * b; this.glow = b;
  }
}
