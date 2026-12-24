// One pointer manager: the first finger is the joystick (walk + steer), a second one peeks.
export class Controls {
  constructor(el) {
    this.keys = new Set(); this.pointers = new Map();
    this.x = 0; this.y = 0; this.drag = 0; this.peek = 0; this.turnVel = 0;
    this.base = Object.assign(document.createElement('div'), { className: 'stick', hidden: true });
    this.base.append(document.createElement('i'));
    el.append(this.base);
    const down = e => {
      el.setPointerCapture(e.pointerId);
      const role = e.pointerType === 'mouse' ? 'mouse'
        : [...this.pointers.values()].some(p => p.role === 'stick') ? 'peek' : 'stick';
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
        const d = -(e.clientX - p.x) * 0.008;
        if (p.role === 'mouse') this.drag += d;
        else this.peek = Math.max(-2, Math.min(2, this.peek + d));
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
    const back = y < -0.3;
    const move = back ? y * 0.6 : Math.max(y, Math.abs(x) * 0.5);
    const target = -x * (0.4 + 0.6 * Math.abs(x)) * (back ? 1.4 : 2.6);
    this.turnVel += (target - this.turnVel) * Math.min(1, dt * 10);
    const turn = this.turnVel * dt + this.drag + (k('KeyQ') - k('KeyE')) * 2.4 * dt;
    this.drag = 0;
    if (![...this.pointers.values()].some(p => p.role === 'peek')) this.peek *= Math.max(0, 1 - dt * 6);
    return { move, turn, peek: this.peek };
  }
  dispose() { this.events.forEach(([t, n, f]) => t.removeEventListener(n, f)); this.base.remove(); }
}
