import * as THREE from 'three';
import { N, rng } from '../maze/generator.js';

const NIGHT = 0x0d0a24;
const ZONES = [0xffb52e, 0xff4f93, 0x35e0ff, 0x3ddc84];
const zone = (x, z) => ZONES[(x > N / 2 ? 1 : 0) + (z > N / 2 ? 2 : 0)];
const ICONS = { chai: '⚡', swap: '🔄', banana: '🍌', ghost: '👻', freeze: '🥶' };
export const COLORS = { host: 0xffb52e, guest: 0xff4f93 };

function canvasTexture(size, paint, repeat = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const glowTex = () => canvasTexture(64, g => {
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  f.addColorStop(0, '#fff'); f.addColorStop(1, 'transparent');
  g.fillStyle = f; g.fillRect(0, 0, 64, 64);
});

export class Scene3D {
  constructor(el, maze, seed, role) {
    const r = rng(seed ^ 99);
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    el.prepend(this.renderer.domElement);
    this.el = el;
    const scene = (this.scene = new THREE.Scene());
    scene.background = new THREE.Color(NIGHT);
    scene.fog = new THREE.FogExp2(NIGHT, 0.3);
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 60);
    this.camera.rotation.order = 'YXZ';
    scene.add(new THREE.HemisphereLight(0x8877ff, 0x332211, 0.7));
    this.torch = new THREE.PointLight(0xffb066, 5, 6, 1.4);
    scene.add(this.torch);

    scene.background = new THREE.Color(0x1a1645);
    scene.fog = new THREE.FogExp2(0x1a1645, 0.24);
    const moonlight = new THREE.DirectionalLight(0xaabbff, 0.9);
    moonlight.position.set(-5, 10, 3);
    scene.add(moonlight);
    const sand = canvasTexture(128, (g, s) => {
      g.fillStyle = '#8a6a45'; g.fillRect(0, 0, s, s);
      for (let i = 0; i < 700; i++) {
        g.fillStyle = `hsl(32 ${25 + r() * 25}% ${28 + r() * 30}%)`;
        g.fillRect(r() * s, r() * s, 1 + r() * 3, 1 + r() * 2);
      }
    }, N);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshLambertMaterial({ map: sand }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((N - 1) / 2, 0, (N - 1) / 2);
    scene.add(floor);

    const o = new THREE.Object3D();
    const inst = (geo, mat, items) => { // items: [x, y, z, rotationY, scaleY, color]
      const m = new THREE.InstancedMesh(geo, mat, items.length);
      items.forEach(([x, y, z, ry = 0, sy = 1, c], i) => {
        o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(1, sy, 1); o.updateMatrix();
        m.setMatrixAt(i, o.matrix);
        if (c !== undefined) m.setColorAt(i, new THREE.Color(c));
      });
      scene.add(m);
    };
    const lambert = color => new THREE.MeshLambertMaterial({ color });
    const basic = color => new THREE.MeshBasicMaterial({ color });
    const pick = a => a[(r() * a.length) | 0];
    const houses = [], roofs = [], doors = [], lit = [], dark = [], rails = [], posts = [], bushes = [], stones = [];
    maze.grid.forEach((row, z) => row.forEach((w, x) => {
      if (!w) return;
      const h = 0.9 + r() * 0.4;
      houses.push([x, h / 2, z, 0, h, pick([0xf2dfb8, 0xc8684a, 0xd9a036, 0x9cc4b2, 0xe3a3a0, 0xa9b4d9])]);
      roofs.push([x, h + 0.22, z, 0, 0.8 + r() * 0.5, pick([0xa8442c, 0x8c3b2a, 0xb08a45])]);
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (maze.grid[z + b]?.[x + a] !== 0) continue;
        const ry = Math.atan2(a, b), at = (d, y, side = 0) => [x + a * d + b * side, y, z + b * d - a * side, ry];
        const k = r();
        if (k < 0.2) doors.push(at(0.502, 0.29));
        else if (k < 0.5) lit.push(at(0.502, 0.55));
        else if (k < 0.62) dark.push(at(0.502, 0.55));
        const d = r();
        if (d < 0.1) { rails.push(at(0.56, 0.2)); for (const s of [-0.3, 0, 0.3]) posts.push(at(0.56, 0.13, s)); }
        else if (d < 0.2) bushes.push(at(0.56, 0.08, r() * 0.5 - 0.25));
        else if (d < 0.28) stones.push(at(0.57, 0.03, r() * 0.6 - 0.3));
      }
    }));
    const white = () => lambert(0xffffff);
    inst(new THREE.BoxGeometry(1, 1, 1), white(), houses);
    inst(new THREE.ConeGeometry(0.76, 0.45, 4).rotateY(Math.PI / 4), white(), roofs);
    inst(new THREE.PlaneGeometry(0.32, 0.58), lambert(0x5a331c), doors);
    inst(new THREE.PlaneGeometry(0.28, 0.24), basic(0xffc766), lit);
    inst(new THREE.PlaneGeometry(0.28, 0.24), lambert(0x2b1c22), dark);
    inst(new THREE.BoxGeometry(0.72, 0.04, 0.03), lambert(0x8b5a2b), rails);
    inst(new THREE.BoxGeometry(0.05, 0.26, 0.05), lambert(0x8b5a2b), posts);
    inst(new THREE.IcosahedronGeometry(0.11, 0), lambert(0x3f7d44), bushes);
    inst(new THREE.DodecahedronGeometry(0.06), lambert(0x8d8791), stones);

    this.glow = glowTex();
    const add = (geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m;
    };
    maze.chowks.forEach(({ x, z, kind }) => {
      if (kind === 'well') {
        add(new THREE.CylinderGeometry(0.33, 0.35, 0.34, 12, 1, true),
          new THREE.MeshLambertMaterial({ color: 0x9a8f86, side: THREE.DoubleSide }), x, 0.17, z);
        add(new THREE.CircleGeometry(0.31, 12).rotateX(-Math.PI / 2), basic(0x2d5f8f), x, 0.22, z);
        for (const a of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.06, 1.1, 0.06), lambert(0x6b4423), x + a, 0.55, z);
        add(new THREE.ConeGeometry(0.55, 0.3, 4), lambert(0xa8442c), x, 1.25, z);
      } else {
        add(new THREE.CylinderGeometry(0.1, 0.18, 1.3, 7), lambert(0x6b4423), x, 0.65, z);
        for (const [a, y, b] of [[0, 1.75, 0], [-0.4, 1.45, 0.15], [0.4, 1.5, -0.15]])
          add(new THREE.IcosahedronGeometry(0.45, 1), basic(0x58c47a), x + a, y, z + b);
      }
      const halo = this.halo(kind === 'well' ? 0x66bbff : 0x7dffa0, 2.6);
      halo.position.set(x, 1.6, z); scene.add(halo);
      for (let i = 0; i < 12; i++) // string lights around the chowk
        add(new THREE.SphereGeometry(0.03, 6, 6), basic(ZONES[i % 4]),
          x + Math.cos(i * 0.524) * 1.4, 1.15 + (i % 2) * 0.08, z + Math.sin(i * 0.524) * 1.4);
    });

    const flame = new THREE.SphereGeometry(0.05, 8, 8);
    maze.open.forEach(({ x, z }, i) => {
      if (i % 6) return;
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => maze.grid[z + b][x + a]);
      if (!side) return;
      add(flame, basic(zone(x, z)), x + side[0] * 0.42, 0.95, z + side[1] * 0.42).add(this.halo(zone(x, z), 0.6));
    });

    const stars = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 250 },
      () => new THREE.Vector3(r() * 50 - 15, 7 + r() * 14, r() * 50 - 15)));
    scene.add(new THREE.Points(stars, new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, fog: false })));
    const moon = this.halo(0xfff2c4, 4);
    moon.material.fog = false; moon.position.set(-8, 12, -8); scene.add(moon);

    const bowl = new THREE.ConeGeometry(0.11, 0.08, 10).rotateX(Math.PI);
    this.diyas = maze.diyas.map(({ x, z }) => {
      const m = add(bowl, lambert(0xd9822b), x, 0.3, z), halo = this.halo(0xffd24a, 0.45);
      halo.position.y = 0.12; m.add(halo);
      return m;
    });
    this.bursts = [];

    this.traps = maze.traps.map(t => {
      const map = canvasTexture(64, g => {
        g.textAlign = 'center'; g.font = '40px sans-serif'; g.fillText(ICONS[t.type], 30, 46);
        g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.fillText('?', 54, 22);
      });
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map }));
      s.position.set(t.x, 0.55, t.z); s.scale.setScalar(0.42);
      s.add(this.halo(0x33ffcc, 1.4));
      scene.add(s);
      return s;
    });

    const beamGeo = new THREE.CylinderGeometry(0.14, 0.14, 16, 12, 1, true);
    this.beams = {};
    for (const who of ['me', 'peer']) {
      const m = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({
        color: COLORS[(who === 'me') === (role === 'host') ? 'host' : 'guest'], transparent: true,
        opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.visible = false; m.until = 0;
      scene.add(m);
      this.beams[who] = m;
    }

    this.partner = this.avatar(COLORS[role === 'host' ? 'guest' : 'host']);
    this.partner.visible = false;
    this.colors = { me: COLORS[role], peer: COLORS[role === 'host' ? 'guest' : 'host'] };
    this.printGeo = new THREE.CircleGeometry(0.055, 8);
    this.prints = []; this.last = {};

    const dust = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 200 },
      () => new THREE.Vector3(r() * N, 0.2 + r() * 1.4, r() * N)));
    this.dust = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0xd8ff70, size: 0.035 }));
    scene.add(this.dust);

    const mat = new THREE.MeshBasicMaterial({ color: 0xffe08a, depthTest: false, fog: false, transparent: true });
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4).rotateX(-Math.PI / 2), mat);
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.008, 6, 32).rotateX(Math.PI / 2), mat);
    this.arrow.add(this.ring);
    this.arrow.renderOrder = this.ring.renderOrder = 9;
    this.arrow.visible = false; this.arrowUntil = 0;
    scene.add(this.arrow);

    this.resize = () => {
      const { clientWidth: w, clientHeight: h } = this.el;
      this.renderer.setSize(w, h);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', this.resize);
    this.resize();
  }
  halo(color, size) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.7 }));
    s.scale.setScalar(size);
    return s;
  }
  avatar(color) {
    const g = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), mat);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.26, 12).rotateX(Math.PI), mat);
    tail.position.y = -0.2;
    const eyeMat = new THREE.MeshBasicMaterial({ color: NIGHT });
    for (const x of [-0.06, 0.06]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
      eye.position.set(x, 0.03, -0.155);
      g.add(eye);
    }
    g.add(body, tail, this.halo(color, 0.9));
    this.scene.add(g);
    return g;
  }
  footprint(who, x, z, now) {
    const p = this.last[who];
    if (p && Math.hypot(p.x - x, p.z - z) < 0.35) return;
    this.last[who] = { x, z };
    const m = new THREE.Mesh(this.printGeo, new THREE.MeshBasicMaterial({ color: this.colors[who], transparent: true }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z);
    this.scene.add(m);
    this.prints.push({ m, at: now });
  }
  beam(who, x, z, ms) {
    const b = this.beams[who];
    b.position.set(x, 9.2, z); b.until = Date.now() + ms;
  }
  burst(i) {
    const { x, z } = this.diyas[i].position;
    const dirs = Array.from({ length: 24 }, () => new THREE.Vector3(Math.random() - 0.5, Math.random(), Math.random() - 0.5));
    const p = new THREE.Points(new THREE.BufferGeometry().setFromPoints(dirs),
      new THREE.PointsMaterial({ color: 0xffdd55, size: 0.05, transparent: true }));
    p.position.set(x, 0.35, z);
    this.scene.add(p);
    this.bursts.push({ p, at: Date.now() });
  }
  showArrow(angle, ms) { this.angle = angle; this.arrowUntil = Date.now() + ms; }
  render(me, peer, used, spin, got) {
    const now = Date.now();
    this.camera.position.set(me.x, 0.72, me.z);
    this.camera.rotation.set(-0.08, me.yaw + spin, 0);
    this.torch.position.set(me.x, 1, me.z);
    this.footprint('me', me.x, me.z, now);
    const fov = now < me.boost ? 90 : 75;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov += (fov - this.camera.fov) * 0.1;
      this.camera.updateProjectionMatrix();
    }
    for (const b of Object.values(this.beams)) b.visible = now < b.until;
    if (peer) {
      const p = this.partner;
      if (!p.visible || Math.hypot(peer.x - p.position.x, peer.z - p.position.z) > 1.5) p.position.set(peer.x, 0.55, peer.z);
      p.visible = true;
      p.position.x += (peer.x - p.position.x) * 0.2;
      p.position.z += (peer.z - p.position.z) * 0.2;
      p.position.y = 0.55 + Math.sin(now / 300) * 0.04;
      p.rotation.y = peer.yaw;
      this.footprint('peer', peer.x, peer.z, now);
    }
    this.prints = this.prints.filter(({ m, at }) => {
      m.material.opacity = 1 - (now - at) / 12000;
      if (now - at < 12000) return true;
      this.scene.remove(m); m.material.dispose();
      return false;
    });
    this.traps.forEach((t, i) => { t.visible = !used[i]; t.position.y = 0.55 + Math.sin(now / 400 + i) * 0.08; });
    this.diyas.forEach((d, i) => { d.visible = !(i in got); d.position.y = 0.3 + Math.sin(now / 350 + i) * 0.04; });
    this.bursts = this.bursts.filter(({ p, at }) => {
      const k = (now - at) / 700;
      p.scale.setScalar(0.1 + k * 0.7); p.material.opacity = 1 - k;
      if (k < 1) return true;
      this.scene.remove(p); p.geometry.dispose(); p.material.dispose();
      return false;
    });
    this.dust.position.x = Math.sin(now / 2300) * 0.2;
    this.dust.position.y = Math.sin(now / 1500) * 0.1;
    this.arrow.visible = now < this.arrowUntil;
    if (this.arrow.visible) {
      this.arrow.position.set(me.x - Math.sin(me.yaw) * 0.8, 0.45, me.z - Math.cos(me.yaw) * 0.8);
      this.arrow.rotation.y = this.angle;
      this.ring.scale.setScalar(1 + (now % 700) / 400);
    }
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
