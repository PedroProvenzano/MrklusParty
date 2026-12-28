// =====================================================
// 4-Button Simultaneous Multi-Touch + Keyboard Input
// Supports 2 buttons for Player 1 + 2 buttons for Player 2
// =====================================================

import { Audio } from './audio.js';

const KEY_MAP = {
  // Player 1 (Bottom): A/D or ArrowLeft/ArrowRight
  KeyA: { player: 1, btn: 0 },
  ArrowLeft: { player: 1, btn: 0 },
  KeyD: { player: 1, btn: 1 },
  ArrowRight: { player: 1, btn: 1 },
  // Player 2 (Top rotated): Q/E or J/L (note: btn 0 = P2 left, btn 1 = P2 right)
  KeyQ: { player: 2, btn: 0 },
  KeyJ: { player: 2, btn: 0 },
  KeyE: { player: 2, btn: 1 },
  KeyL: { player: 2, btn: 1 },
};

export class MultiTouchInput {
  constructor() {
    this.state = {
      1: [false, false],
      2: [false, false],
    };
    this.activePointers = new Map(); // pointerId -> { player, btn, el }
    this.buttons = new Map(); // "1-0" -> HTMLElement
    this.pressListeners = new Set();
    this.enabled = false;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  attach(buttonElements) {
    this.detach();
    buttonElements.forEach((el) => {
      const player = Number(el.dataset.player);
      const btn = Number(el.dataset.btn);
      const key = `${player}-${btn}`;
      this.buttons.set(key, el);

      el.addEventListener('pointerdown', this._onPointerDown);
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  detach() {
    this.buttons.forEach((el) => {
      el.removeEventListener('pointerdown', this._onPointerDown);
    });
    window.removeEventListener('pointerup', this._onPointerUp);
    window.removeEventListener('pointercancel', this._onPointerUp);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.buttons.clear();
    this.reset();
  }

  setEnabled(val) {
    this.enabled = !!val;
    if (!this.enabled) this.reset();
  }

  reset() {
    this.activePointers.clear();
    this.state[1] = [false, false];
    this.state[2] = [false, false];
    this.buttons.forEach((el) => el.classList.remove('pressed'));
  }

  onPress(fn) {
    this.pressListeners.add(fn);
    return () => this.pressListeners.delete(fn);
  }

  clearListeners() {
    this.pressListeners.clear();
  }

  isDown(player, btn) {
    return !!(this.state[player] && this.state[player][btn]);
  }

  _setButtonState(player, btn, down, triggerPress = false) {
    const prev = this.state[player][btn];
    this.state[player][btn] = down;
    const el = this.buttons.get(`${player}-${btn}`);
    if (el) el.classList.toggle('pressed', down);

    if (down && !prev && triggerPress && this.enabled) {
      this.pressListeners.forEach((fn) => fn(player, btn));
    }
  }

  _recomputeFromPointers() {
    const next = { 1: [false, false], 2: [false, false] };
    this.activePointers.forEach(({ player, btn }) => {
      next[player][btn] = true;
    });
    for (const p of [1, 2]) {
      for (const b of [0, 1]) {
        const el = this.buttons.get(`${p}-${b}`);
        this.state[p][b] = next[p][b];
        if (el) el.classList.toggle('pressed', next[p][b]);
      }
    }
  }

  _onPointerDown(e) {
    e.preventDefault();
    Audio.unlock();
    const el = e.currentTarget;
    const player = Number(el.dataset.player);
    const btn = Number(el.dataset.btn);

    try {
      el.setPointerCapture(e.pointerId);
    } catch {}

    const alreadyDown = this.state[player][btn];
    this.activePointers.set(e.pointerId, { player, btn, el });
    this._setButtonState(player, btn, true, !alreadyDown);
  }

  _onPointerUp(e) {
    if (!this.activePointers.has(e.pointerId)) return;
    this.activePointers.delete(e.pointerId);
    this._recomputeFromPointers();
  }

  _onKeyDown(e) {
    if (!this.enabled) return;
    const mapping = KEY_MAP[e.code];
    if (!mapping) return;
    e.preventDefault();
    if (e.repeat) return;
    Audio.unlock();
    this._setButtonState(mapping.player, mapping.btn, true, true);
  }

  _onKeyUp(e) {
    const mapping = KEY_MAP[e.code];
    if (!mapping) return;
    e.preventDefault();
    this._setButtonState(mapping.player, mapping.btn, false, false);
  }
}
