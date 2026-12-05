// On-screen controls for phones and tablets: a movement stick on the left, a look pad on
// the right and a cluster of action buttons. Only active on coarse-pointer devices; the
// game reads it through input.touch, which merges these signals into the normal input
// state each frame (so pressed()/down() work exactly like keyboard buttons).
const BTN = [
  // action, label, class
  ['fire', 'FIRE', 't-fire'],
  ['aim', 'AIM', 't-aim'],
  ['jump', 'JUMP', 't-jump'],
  ['grapple', 'HOOK', 't-grapple'],
  ['grenade', 'NADE', 't-nade'],
  ['reload', 'RELOAD', 't-reload'],
  ['melee', 'SLASH', 't-melee'],
  ['crouch', 'CROUCH', 't-crouch'],
  ['nextWeapon', 'SWAP', 't-swap'],
  ['dash', 'DASH', 't-dash'],
  ['pause', 'II', 't-pause'],
  ['score', 'SCORE', 't-score'],
];

export class TouchControls {
  constructor() {
    const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    this.active = !!coarse;
    this.held = new Set();      // actions currently held down
    this.move = { x: 0, y: 0 }; // joystick, -1..1 (y positive = down on screen)
    this.look = { x: 0, y: 0 }; // accumulated look delta in px, consumed by Input.update
    this._visible = false;
    this._joyId = null; this._lookId = null; this._btnIds = new Map();
    if (!this.active) return;

    const el = (tag, cls, parent, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; if (parent) parent.appendChild(n); return n; };
    const root = el('div', null, document.body); root.id = 'touchUI'; root.hidden = true;

    // ---- movement stick (bottom left) ----
    const joy = el('div', null, root); joy.id = 'joyBase';
    const knob = el('div', null, joy); knob.id = 'joyKnob';

    // ---- look pad: drag anywhere on the right side to turn ----
    const look = el('div', null, root); look.id = 'lookPad';

    // ---- action buttons ----
    for (const [act, label, cls] of BTN) {
      const b = el('div', cls, root, label); b.dataset.act = act;
    }

    const pos = (t) => ({ x: t.clientX, y: t.clientY });

    joy.addEventListener('touchstart', (e) => {
      if (this._joyId != null) return;
      const t = e.changedTouches[0]; this._joyId = t.identifier;
      this._joyOrigin = this._joyRect(); this._updateJoy(pos(t));
      e.preventDefault();
    }, { passive: false });

    look.addEventListener('touchstart', (e) => {
      if (this._lookId != null) return;
      const t = e.changedTouches[0]; this._lookId = t.identifier; this._lookLast = pos(t);
      e.preventDefault();
    }, { passive: false });

    for (const b of root.querySelectorAll('[data-act]')) {
      b.addEventListener('touchstart', (e) => {
        for (const t of e.changedTouches) {
          if (this._btnIds.has(t.identifier)) continue; // this finger already holds a button
          this._btnIds.set(t.identifier, b.dataset.act);
          this.held.add(b.dataset.act);
          b.classList.add('down');
        }
        e.preventDefault();
      }, { passive: false });
    }

    const onMove = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._joyId) this._updateJoy(pos(t));
        else if (t.identifier === this._lookId) {
          const p = pos(t);
          this.look.x += p.x - this._lookLast.x; this.look.y += p.y - this._lookLast.y;
          this._lookLast = p;
        }
      }
      if (e.cancelable) e.preventDefault();
    };
    const onEnd = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._joyId) { this._joyId = null; this.move.x = 0; this.move.y = 0; knob.style.transform = 'translate(0px, 0px)'; }
        if (t.identifier === this._lookId) { this._lookId = null; this._lookLast = null; }
        const act = this._btnIds.get(t.identifier);
        if (act) {
          this._btnIds.delete(t.identifier);
          // the action stays held while another finger still holds the same button
          if (![...this._btnIds.values()].includes(act)) {
            this.held.delete(act);
            const b = root.querySelector(`[data-act="${act}"]`); if (b) b.classList.remove('down');
          }
        }
      }
      if (e.cancelable) e.preventDefault();
    };
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd, { passive: false });
    window.addEventListener('touchcancel', onEnd, { passive: false });
    // a lost context / rotated screen shouldn't leave buttons stuck down
    window.addEventListener('blur', () => this._releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this._releaseAll(); });

    this.root = root; this.joy = joy; this.knob = knob;
    // keep the stick sized to its rendered box (it scales with the viewport)
    this._joyRect = () => { const r = joy.getBoundingClientRect(); return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, radius: r.width * 0.36 }; };
  }

  _updateJoy({ x, y }) {
    const o = this._joyOrigin; if (!o) return;
    let dx = x - o.cx, dy = y - o.cy;
    const d = Math.hypot(dx, dy);
    if (d > o.radius) { dx = dx / d * o.radius; dy = dy / d * o.radius; }
    this.move.x = dx / o.radius; this.move.y = dy / o.radius;
    this.knob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
  }

  _releaseAll() {
    this.held.clear(); this._btnIds.clear();
    this.move.x = 0; this.move.y = 0; this._joyId = null; this._lookId = null;
    if (this.knob) this.knob.style.transform = 'translate(0px, 0px)';
    if (this.root) for (const b of this.root.querySelectorAll('.down')) b.classList.remove('down');
  }

  setVisible(v) {
    if (!this.active || v === this._visible) return;
    this._visible = v;
    this.root.hidden = !v;
    if (!v) this._releaseAll();
  }

  // true while any finger is driving the controls (used for "any input" checks)
  get busy() { return this.held.size > 0 || this._joyId != null || this._lookId != null; }
}
