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
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 30);
    this.camera.rotation.order = 'YXZ';
    scene.add(new THREE.HemisphereLight(0x8877ff, 0x332211, 0.7));
    this.torch = new THREE.PointLight(0xffb066, 5, 6, 1.4);
    scene.add(this.torch);

    const brick = canvasTexture(128, (g, s) => {
      g.fillStyle = '#4a2c30'; g.fillRect(0, 0, s, s);
      for (let row = 0; row < 6; row++) for (let i = -1; i < 4; i++) {
        g.fillStyle = `hsl(${12 + r() * 18} 35% ${32 + r() * 18}%)`;
        g.fillRect(i * 40 + (row % 2) * 20 + 1, row * s / 6 + 1, 37, s / 6 - 3);
      }
    });
    const cobble = canvasTexture(128, (g, s) => {
      g.fillStyle = '#17122b'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) {
        g.fillStyle = `hsl(250 14% ${24 + r() * 20}%)`;
        g.beginPath(); g.ellipse(x * 26 + 13, y * 26 + 13, 11 + r() * 2, 10 + r() * 2, r(), 0, 7); g.fill();
      }
    }, N);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(N, N), new THREE.MeshLambertMaterial({ map: cobble }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((N - 1) / 2, 0, (N - 1) / 2);
    scene.add(floor);

    const walls = [];
    maze.grid.forEach((row, z) => row.forEach((w, x) => { if (w) walls.push([x, z]); }));
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshLambertMaterial({ map: brick }), walls.length);
    const o = new THREE.Object3D();
    walls.forEach(([x, z], i) => {
      const h = 1.3 + r() * 0.6;
      o.position.set(x, h / 2, z); o.scale.set(1, h, 1); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      mesh.setColorAt(i, new THREE.Color(0xffffff).lerp(new THREE.Color(zone(x, z)), 0.35));
    });
    scene.add(mesh);

    this.glow = glowTex();
    const flame = new THREE.SphereGeometry(0.045, 8, 8);
    const zoneMats = new Map(ZONES.map(c => [c, new THREE.MeshBasicMaterial({ color: c })]));
    maze.open.forEach(({ x, z }, i) => {
      if (i % 5) return;
      const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => maze.grid[z + b][x + a]);
      if (!side) return;
      const m = new THREE.Mesh(flame, zoneMats.get(zone(x, z)));
      m.position.set(x + side[0] * 0.45, 0.95, z + side[1] * 0.45);
      m.add(this.halo(zone(x, z), 0.6));
      scene.add(m);
    });

    const pillar = new THREE.CylinderGeometry(0.05, 0.07, 2.3, 8);
    const arches = new Map();
    maze.open.forEach(({ x, z }) => {
      const c = zone(x, z), n = arches.get(c) || 0;
      const ways = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([a, b]) => !maze.grid[z + b][x + a]).length;
      if (ways < 3 || n >= 2 || r() > 0.4) return;
      arches.set(c, n + 1);
      for (const a of [-0.43, 0.43]) for (const b of [-0.43, 0.43]) {
        const m = new THREE.Mesh(pillar, zoneMats.get(c));
        m.position.set(x + a, 1.15, z + b);
        scene.add(m);
      }
      const top = this.halo(c, 1.8);
      top.position.set(x, 2.35, z);
      scene.add(top);
    });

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
    this.dust = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0xffcc66, size: 0.025 }));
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
  showArrow(angle, ms) { this.angle = angle; this.arrowUntil = Date.now() + ms; }
  render(me, peer, used, spin) {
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
