import * as THREE from 'three';
import { N, rng } from '../maze/generator.js';

export const COLORS = { host: 0xffb52e, guest: 0xff4f93 };
const SKY = 0x324477;
const ICONS = { chai: '⚡', swap: '🔄', banana: '🍌', ghost: '👻', freeze: '🥶' };
const lambert = color => new THREE.MeshLambertMaterial({ color });
const basic = color => new THREE.MeshBasicMaterial({ color });
function texture(paint) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  paint(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// distance along the ray (0..1) at which it enters a box on the ground plane
function hit(x, z, dx, dz, b) {
  let lo = 0, hi = 1;
  for (const [p, d, c, h] of [[x, dx, b.x, b.w / 2 + 0.2], [z, dz, b.z, b.d / 2 + 0.2]]) {
    const a = (c - h - p) / (d || 1e-6), e = (c + h - p) / (d || 1e-6);
    lo = Math.max(lo, Math.min(a, e)); hi = Math.min(hi, Math.max(a, e));
  }
  return lo <= hi ? lo : 1;
}

export class Scene3D {
  constructor(el, map, seed, role) {
    const r = rng(seed ^ 99);
    this.el = el; this.map = map;
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.prepend(this.renderer.domElement);
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(SKY);
    scene.fog = new THREE.FogExp2(SKY, 0.028);
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.1, 120);
    this.dist = 4.1;
    scene.add(new THREE.HemisphereLight(0xbcc8ff, 0x5a4030, 1.5));
    const moonlight = new THREE.DirectionalLight(0xdde4ff, 1.1);
    moonlight.position.set(-4, 10, 6);
    scene.add(moonlight);

    const add = (geo, mat, x, y, z, parent = scene) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); parent.add(m); return m;
    };
    add(new THREE.PlaneGeometry(N + 60, N + 60).rotateX(-Math.PI / 2), lambert(0x57704a), N / 2, -0.01, N / 2);

    const o = new THREE.Object3D();
    const inst = (geo, mat, items) => { // [x, y, z, sx, sy, sz, rotationY, color]
      const m = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, c], i) => {
        o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.set(0, ry, 0); o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (c !== undefined) m.setColorAt(i, new THREE.Color(c));
      });
      scene.add(m);
    };
    const cube = () => new THREE.BoxGeometry(1, 1, 1);
    const pick = a => a[(r() * a.length) | 0];
    const road = [], houses = [], flats = [], roofs = [], doors = [], windows = [], walls = [], crates = [], hay = [], lamps = [], poles = [];
    map.roads.forEach(path => path.slice(1).forEach((b, i) => {
      const a = path[i], len = Math.hypot(b.x - a.x, b.z - a.z), ry = Math.atan2(b.x - a.x, b.z - a.z);
      road.push([(a.x + b.x) / 2, 0.005 + r() * 0.004, (a.z + b.z) / 2, 2.2, 0.01, len + 1.4, ry]);
      if (i === 0) {
        const x = (a.x + b.x) / 2 + Math.cos(ry) * 1.5, z = (a.z + b.z) / 2 - Math.sin(ry) * 1.5;
        poles.push([x, 1, z, 0.08, 2, 0.08]); lamps.push([x, 2.05, z]);
      }
    }));
    map.boxes.forEach(b => {
      const at = [b.x, b.h / 2, b.z, b.w, b.h, b.d];
      if (b.type === 'wall') return walls.push(at);
      if (b.type === 'crate') return crates.push(at);
      if (b.type === 'hay') return hay.push(at);
      houses.push([...at, 0, pick([0xf2dfb8, 0xc8684a, 0xd9a036, 0x9cc4b2, 0xb9674c])]);
      if (b.type === 'flat') flats.push([b.x, b.h + 0.08, b.z, b.w + 0.25, 0.16, b.d + 0.25]);
      else roofs.push([b.x, b.h + 0.5, b.z, b.w * 0.8, 1, b.d * 0.8, 0, pick([0xa8442c, 0xb08a45])]);
      for (const s of [-1, 1]) {
        doors.push([b.x, 0.6, b.z + s * (b.d / 2 + 0.01), 0.6, 1.2, 0.03]);
        windows.push([b.x + s * (b.w / 2 + 0.01), 1.15, b.z, 0.03, 0.45, 0.55]);
      }
    });
    inst(cube(), lambert(0x9b7650), road);
    inst(cube(), lambert(0xffffff), houses);
    inst(cube(), lambert(0x8d8a92), flats);
    inst(new THREE.ConeGeometry(0.9, 1, 4).rotateY(Math.PI / 4), lambert(0xffffff), roofs);
    inst(cube(), lambert(0x5a331c), doors);
    inst(cube(), basic(0xffcf73), windows);
    inst(cube(), lambert(0xc59a73), walls);
    inst(cube(), lambert(0x8b5a2b), crates);
    inst(new THREE.CylinderGeometry(0.4, 0.55, 1, 9), lambert(0xd9b24c), hay);
    inst(cube(), lambert(0x4a3526), poles);
    inst(new THREE.SphereGeometry(0.13, 8, 8), basic(0xffd98a), lamps);

    const trees = map.circles.filter(c => c.type === 'tree');
    inst(new THREE.CylinderGeometry(0.16, 0.24, 1.6, 6), lambert(0x6b4423), trees.map(t => [t.x, 0.8, t.z]));
    inst(new THREE.IcosahedronGeometry(1, 1), lambert(0x3f8a56), trees.map(t => {
      const s = 0.8 + r() * 0.5; return [t.x, 2.2, t.z, s, s * 0.85, s];
    }));
    inst(new THREE.IcosahedronGeometry(0.28, 0), lambert(0x4d9150),
      map.open.filter(() => r() < 0.07).map(p => [p.x, 0.18, p.z]));
    const posts = [];
    for (let i = 0; i <= N; i += 1.5) for (const [x, z] of [[i, 0], [i, N], [0, i], [N, i]]) posts.push([x, 0.4, z, 0.2, 0.8, 0.2]);
    inst(cube(), lambert(0x8b5a2b), posts);
    inst(new THREE.ConeGeometry(9, 8, 7), lambert(0x2c3b5e), [...Array(16).keys()].map(i =>
      [N / 2 + Math.cos(i * 0.393) * 48, 2 + r() * 2, N / 2 + Math.sin(i * 0.393) * 48]));

    add(new THREE.CylinderGeometry(0.8, 0.85, 0.7, 14, 1, true),
      new THREE.MeshLambertMaterial({ color: 0xa39a90, side: THREE.DoubleSide }), N / 2, 0.35, N / 2);
    add(new THREE.CircleGeometry(0.76, 14).rotateX(-Math.PI / 2), basic(0x2d5f8f), N / 2, 0.5, N / 2);
    add(new THREE.ConeGeometry(1.2, 0.6, 4), lambert(0xa8442c), N / 2, 2.3, N / 2);
    for (const s of [-0.75, 0.75]) add(cube(), lambert(0x6b4423), N / 2 + s, 1, N / 2).scale.set(0.12, 2, 0.12);

    this.glow = texture(g => {
      const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      f.addColorStop(0, '#fff'); f.addColorStop(1, 'transparent');
      g.fillStyle = f; g.fillRect(0, 0, 64, 64);
    });
    lamps.forEach(([x, y, z]) => this.halo(0xffa844, 1.6, scene).position.set(x, y, z));
    const bowl = new THREE.ConeGeometry(0.2, 0.14, 10).rotateX(Math.PI);
    this.diyas = map.diyas.map(({ x, z }) => {
      const m = add(bowl, lambert(0xd9822b), x, 0.45, z);
      this.halo(0xffd24a, 0.9, m).position.y = 0.2;
      return m;
    });
    this.traps = map.traps.map(t => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture(g => {
        g.textAlign = 'center'; g.font = '40px sans-serif'; g.fillText(ICONS[t.type], 30, 46);
        g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('?', 54, 22);
      }) }));
      s.position.set(t.x, 0.8, t.z); s.scale.setScalar(0.8);
      this.halo(0x33ffcc, 1.5, s);
      scene.add(s);
      return s;
    });

    const other = role === 'host' ? 'guest' : 'host';
    this.me = this.character(COLORS[role]);
    this.peer = this.character(COLORS[other]);
    this.peer.g.visible = false;
    const beamGeo = new THREE.CylinderGeometry(0.3, 0.3, 30, 12, 1, true);
    this.beams = {};
    for (const [who, color] of [['me', COLORS[role]], ['peer', COLORS[other]]]) {
      const m = add(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7,
        blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), 0, -50, 0);
      m.until = 0; this.beams[who] = m;
    }
    this.arrow = add(new THREE.ConeGeometry(0.18, 0.55, 4).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffe08a, depthTest: false, fog: false }), 0, 0, 0);
    this.arrow.renderOrder = 9; this.arrowUntil = 0;

    const points = (n, color, size, y, h, spread) => {
      const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: n },
        () => new THREE.Vector3(N / 2 + (r() - 0.5) * spread, y + r() * h, N / 2 + (r() - 0.5) * spread)));
      const p = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, fog: false }));
      scene.add(p);
      return p;
    };
    points(300, 0xffffff, 0.25, 20, 30, 110);
    this.flies = points(350, 0xd8ff70, 0.07, 0.3, 1.8, N);
    this.bursts = []; this.prints = []; this.last = {};
    this.printGeo = new THREE.CircleGeometry(0.11, 8).rotateX(-Math.PI / 2);
    this.time = performance.now();

    this.resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this.resize);
    this.resize();
  }
  halo(color, size, parent) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
    s.scale.setScalar(size);
    parent.add(s);
    return s;
  }
  character(color) {
    const g = new THREE.Group(), body = new THREE.Group();
    const cloth = lambert(color), skin = lambert(0xd9a57a), dark = lambert(0x2b2a44);
    const part = (w, h, d, mat, x, y, z, parent = body) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m;
    };
    part(0.42, 0.48, 0.24, cloth, 0, 0.74, 0);
    part(0.28, 0.28, 0.28, skin, 0, 1.15, 0);
    part(0.32, 0.1, 0.32, cloth, 0, 1.32, 0);
    part(0.3, 0.34, 0.16, dark, 0, 0.76, 0.2);
    const limb = (x, y, len, mat) => {
      const pivot = new THREE.Group(); pivot.position.set(x, y, 0); body.add(pivot);
      part(0.13, len, 0.14, mat, 0, -len / 2, 0, pivot);
      return pivot;
    };
    const legs = [limb(-0.11, 0.5, 0.5, dark), limb(0.11, 0.5, 0.5, dark)];
    const arms = [limb(-0.29, 0.96, 0.44, cloth), limb(0.29, 0.96, 0.44, cloth)];
    this.halo(0xffc766, 0.7, body).position.set(0.34, 0.45, 0);
    const trail = this.halo(color, 1.8, g);
    trail.position.set(0, 0.6, 0.5);
    g.add(body);
    this.scene.add(g);
    return { g, body, legs, arms, cloth, trail, phase: 0 };
  }
  animate(c, x, z, face, fx, dt, now) {
    const moved = Math.hypot(x - c.g.position.x, z - c.g.position.z), run = moved > 0.005 && !fx.frozen;
    if (run) c.phase += Math.min(moved, 0.3) * 5;
    const swing = run ? Math.sin(c.phase) * 0.8 : 0;
    c.legs[0].rotation.x = c.arms[1].rotation.x = swing;
    c.legs[1].rotation.x = c.arms[0].rotation.x = -swing;
    c.g.position.set(x, 0, z);
    c.body.position.set(fx.frozen ? Math.sin(now / 20) * 0.025 : 0, run ? Math.abs(Math.cos(c.phase)) * 0.06 : Math.sin(now / 500) * 0.015, 0);
    const turn = Math.atan2(Math.sin(face - c.g.rotation.y), Math.cos(face - c.g.rotation.y));
    c.g.rotation.y += turn * Math.min(1, dt * 12);
    c.body.rotation.y = fx.spin;
    c.cloth.emissive.setHex(fx.frozen ? 0x3388cc : 0);
    c.trail.visible = fx.boost;
    const last = this.last[c === this.me ? 'me' : 'peer'];
    if (!last || Math.hypot(last.x - x, last.z - z) > 0.7) {
      this.last[c === this.me ? 'me' : 'peer'] = { x, z };
      const m = new THREE.Mesh(this.printGeo, new THREE.MeshBasicMaterial({ color: c.cloth.color, transparent: true }));
      m.position.set(x, 0.03, z); this.scene.add(m);
      this.prints.push({ m, at: Date.now() });
    }
  }
  beam(who, x, z, ms) { const b = this.beams[who]; b.position.set(x, 17, z); b.until = Date.now() + ms; }
  showArrow(angle, ms) { this.angle = angle; this.arrowUntil = Date.now() + ms; }
  burst(i) {
    const geo = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 24 },
      () => new THREE.Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5)));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffdd55, size: 0.1, transparent: true }));
    p.position.copy(this.diyas[i].position); this.scene.add(p);
    this.bursts.push({ p, at: Date.now() });
  }
  render(me, peer, used, got) {
    const now = Date.now(), t = performance.now(), dt = Math.min(0.05, (t - this.time) / 1000);
    this.time = t;
    this.animate(this.me, me.x, me.z, me.face, { spin: me.spin, frozen: now < me.frozen, boost: now < me.boost }, dt, now);
    if (peer) {
      const g = this.peer.g;
      const snap = !g.visible || Math.hypot(peer.x - g.position.x, peer.z - g.position.z) > 3;
      const k = snap ? 1 : Math.min(1, dt * 12);
      g.visible = true;
      this.animate(this.peer, g.position.x + (peer.x - g.position.x) * k, g.position.z + (peer.z - g.position.z) * k,
        peer.yaw, peer.fx || {}, dt, now);
    }
    // follow camera, pulled in when a house is behind the player
    const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
    let free = 1;
    for (const b of this.map.boxes) if (b.h > 1.2) free = Math.min(free, hit(me.x, me.z, -fx * 4.1, -fz * 4.1, b));
    const want = Math.max(0.4, free * 4.1 - 0.1);
    this.dist = want < this.dist ? want : this.dist + (want - this.dist) * Math.min(1, dt * 4);
    this.camera.position.set(me.x - fx * this.dist, 2.2 + (4.1 - this.dist) * 0.25, me.z - fz * this.dist);
    this.camera.lookAt(me.x + fx * 1.5, 1.2, me.z + fz * 1.5);
    const fov = now < me.boost ? 78 : 65;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov += (fov - this.camera.fov) * 0.1;
      this.camera.updateProjectionMatrix();
    }
    for (const b of Object.values(this.beams)) b.visible = now < b.until;
    this.arrow.visible = now < this.arrowUntil;
    this.arrow.position.set(me.x - Math.sin(this.angle || 0) * 1.1, 1.7, me.z - Math.cos(this.angle || 0) * 1.1);
    this.arrow.rotation.y = this.angle || 0;
    this.prints = this.prints.filter(({ m, at }) => {
      m.material.opacity = 1 - (now - at) / 12000;
      if (now - at < 12000) return true;
      this.scene.remove(m); m.material.dispose();
      return false;
    });
    this.bursts = this.bursts.filter(({ p, at }) => {
      const k = (now - at) / 700;
      p.scale.setScalar(0.2 + k * 1.4); p.material.opacity = 1 - k;
      if (k < 1) return true;
      this.scene.remove(p); p.geometry.dispose(); p.material.dispose();
      return false;
    });
    this.traps.forEach((s, i) => { s.visible = !used[i]; s.position.y = 0.8 + Math.sin(now / 400 + i) * 0.1; });
    this.diyas.forEach((d, i) => { d.visible = !(i in got); d.position.y = 0.45 + Math.sin(now / 350 + i) * 0.07; });
    this.flies.position.set(Math.sin(now / 2300) * 0.4, Math.sin(now / 1500) * 0.2, 0);
    this.renderer.render(this.scene, this.camera);
  }
  dispose() {
    window.removeEventListener('resize', this.resize);
    this.scene.traverse(o => {
      o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    this.renderer.dispose(); this.renderer.forceContextLoss(); this.renderer.domElement.remove();
  }
}
