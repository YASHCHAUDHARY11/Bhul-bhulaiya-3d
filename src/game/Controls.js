// One pointer manager: the first finger is the joystick (walk + steer), a second one peeks.
export class Controls {
  constructor(el) {
    this.keys = new Set(); this.pointers = new Map();
    this.x = 0; this.y = 0; this.drag = 0;
    this.base = Object.assign(document.createElement('div'), { className: 'stick', hidden: true });
    this.base.append(document.createElement('i'));
    el.append(this.base);
    const down = e => {
      el.setPointerCapture(e.pointerId);
      const busy = [...this.pointers.values()].some(p => p.role === 'stick');
      const left = e.pointerType !== 'mouse' && e.clientX < innerWidth / 2;
      if (left && busy) return;
      const role = left ? 'stick' : 'orbit';
      this.pointers.set(e.pointerId, { role, x: e.clientX, y: e.clientY });
      if (role === 'stick') {
        Object.assign(this.base.style, { left: e.clientX + 'px', top: e.clientY + 'px' });
        this.base.firstChild.style.transform = '';
        this.base.hidden = false;
      }
    };
    const move = e => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      if (p.role === 'stick') {
        let dx = e.clientX - p.x, dy = e.clientY - p.y;
        const k = Math.min(1, 55 / (Math.hypot(dx, dy) || 1));
        dx *= k; dy *= k;
        this.x = dx / 55; this.y = -dy / 55;
        this.base.firstChild.style.transform = `translate(${dx}px,${dy}px)`;
      } else {
        this.drag -= (e.clientX - p.x) * 0.008;
        p.x = e.clientX;
      }
    };
    const up = e => {
      if (this.pointers.get(e.pointerId)?.role === 'stick') { this.x = this.y = 0; this.base.hidden = true; }
      this.pointers.delete(e.pointerId);
    };
    const key = e => {
      if (!/^(Key[WASDQE]|Arrow)/.test(e.code)) return;
      e.preventDefault();
      this.keys[e.type === 'keydown' ? 'add' : 'delete'](e.code);
    };
    const blur = () => { this.keys.clear(); this.pointers.clear(); this.x = this.y = 0; this.base.hidden = true; };
    this.events = [[el, 'pointerdown', down], [el, 'pointermove', move], [el, 'pointerup', up],
      [el, 'pointercancel', up], [el, 'lostpointercapture', up], [el, 'contextmenu', e => e.preventDefault()],
      [window, 'keydown', key], [window, 'keyup', key], [window, 'blur', blur]];
    this.events.forEach(([t, n, f]) => t.addEventListener(n, f));
  }
  read(dt) {
    const k = (...c) => (c.some(x => this.keys.has(x)) ? 1 : 0);
    const clamp = v => Math.max(-1, Math.min(1, Math.abs(v) < 0.12 ? 0 : v));
    const x = clamp(this.x + k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'));
    const y = clamp(this.y + k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown'));
    const len = Math.max(1, Math.hypot(x, y));
    const turn = this.drag * Math.min(1, dt * 20) + (k('KeyQ') - k('KeyE')) * 2.4 * dt;
    this.drag *= 1 - Math.min(1, dt * 20);
    return { x: x / len, y: y / len, turn };
  }
  dispose() { this.events.forEach(([t, n, f]) => t.removeEventListener(n, f)); this.base.remove(); }
}
