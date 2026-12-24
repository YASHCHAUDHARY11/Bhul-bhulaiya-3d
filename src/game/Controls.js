export class Controls {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.move = { f: 0, s: 0 }; this.look = 0; this.turn = 0;
    this.pointers = new Map();
    this.base = Object.assign(document.createElement('div'), { className: 'stick', hidden: true });
    this.base.append(document.createElement('i'));
    el.append(this.base);
    const down = e => {
      el.setPointerCapture(e.pointerId);
      const stickBusy = [...this.pointers.values()].some(p => p.stick);
      const stick = e.pointerType !== 'mouse' && !stickBusy &&
        (e.clientX < innerWidth / 2 || e.clientY > innerHeight * 0.65);
      this.pointers.set(e.pointerId, { stick, x: e.clientX, y: e.clientY, x0: e.clientX, t: performance.now() });
      if (stick) {
        Object.assign(this.base.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
        this.base.firstChild.style.transform = '';
        this.base.hidden = false;
      }
    };
    const drag = e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (p.stick) {
        let dx = e.clientX - p.x, dy = e.clientY - p.y;
        const k = Math.min(1, 50 / (Math.hypot(dx, dy) || 1));
        dx *= k; dy *= k;
        this.move = { f: -dy / 50, s: dx / 50 };
        this.base.firstChild.style.transform = `translate(${dx}px,${dy}px)`;
      } else { this.look -= (e.clientX - p.x) * 0.006; p.x = e.clientX; }
    };
    const up = e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      if (p.stick) { this.move = { f: 0, s: 0 }; this.base.hidden = true; }
      else if (performance.now() - p.t < 220 && Math.abs(e.clientX - p.x0) > 80)
        this.turn = -Math.sign(e.clientX - p.x0) * Math.PI / 2 - (-(e.clientX - p.x0) * 0.006);
    };
    const key = e => {
      if (!/^(Key[WASD]|Arrow)/.test(e.code)) return;
      e.preventDefault();
      this.keys[e.type === 'keydown' ? 'add' : 'delete'](e.code);
    };
    const blur = () => this.keys.clear();
    this.events = [[el, 'pointerdown', down], [el, 'pointermove', drag], [el, 'pointerup', up],
      [el, 'pointercancel', up], [window, 'keydown', key], [window, 'keyup', key], [window, 'blur', blur]];
    this.events.forEach(([t, n, f]) => t.addEventListener(n, f));
  }
  read(dt) {
    const k = (a, b) => (this.keys.has(a) || this.keys.has(b) ? 1 : 0);
    let f = this.move.f + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    let s = this.move.s + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft');
    const len = Math.max(1, Math.hypot(f, s));
    const step = this.turn * Math.min(1, dt * 12);
    this.turn -= step;
    const look = this.look + step;
    this.look = 0;
    return { f: f / len, s: s / len, look };
  }
  dispose() { this.events.forEach(([t, n, f]) => t.removeEventListener(n, f)); this.base.remove(); }
}
