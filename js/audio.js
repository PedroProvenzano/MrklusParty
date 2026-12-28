// =====================================================
// Web Audio Synthesizer + Mobile Haptics
// Zero external asset dependencies
// =====================================================

import { Storage } from './storage.js';

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = Storage.getSettings().sound;
    this.haptics = Storage.getSettings().haptics;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setEnabled(val) {
    this.enabled = !!val;
    Storage.saveSettings({ sound: this.enabled });
  }

  toggle() {
    this.setEnabled(!this.enabled);
    if (this.enabled) this.play('click');
    return this.enabled;
  }

  vibrate(pattern = 15) {
    if (!this.haptics) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
  }

  tone(freq, duration = 0.08, type = 'sine', gain = 0.14, delay = 0, endFreq = null) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
    }

    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  play(name) {
    if (!this.enabled) return;
    switch (name) {
      case 'click':
        this.tone(520, 0.05, 'triangle', 0.12, 0, 680);
        break;
      case 'diceTick':
        this.tone(360 + Math.random() * 240, 0.035, 'square', 0.07);
        break;
      case 'diceResult':
        this.tone(440, 0.08, 'triangle', 0.16, 0);
        this.tone(660, 0.12, 'triangle', 0.18, 0.06);
        this.vibrate(25);
        break;
      case 'hop':
        this.tone(320, 0.07, 'sine', 0.14, 0, 560);
        break;
      case 'coin':
        this.tone(987, 0.07, 'square', 0.1, 0);
        this.tone(1318, 0.16, 'square', 0.11, 0.06);
        this.vibrate(15);
        break;
      case 'loseCoin':
        this.tone(330, 0.1, 'sawtooth', 0.1, 0, 220);
        this.tone(220, 0.18, 'sawtooth', 0.1, 0.09, 130);
        this.vibrate([20, 30, 20]);
        break;
      case 'star':
        [523, 659, 784, 1046, 1318].forEach((f, i) => {
          this.tone(f, 0.15, 'triangle', 0.16, i * 0.075);
        });
        this.vibrate([30, 40, 60]);
        break;
      case 'event':
        this.tone(420, 0.08, 'sine', 0.14, 0, 740);
        this.tone(620, 0.14, 'sine', 0.14, 0.08, 920);
        break;
      case 'countdown':
        this.tone(440, 0.11, 'triangle', 0.16);
        this.vibrate(12);
        break;
      case 'go':
        this.tone(880, 0.22, 'triangle', 0.2, 0, 1175);
        this.vibrate(35);
        break;
      case 'hit':
        this.tone(480, 0.06, 'square', 0.12, 0, 620);
        this.vibrate(10);
        break;
      case 'wall':
        this.tone(260, 0.04, 'triangle', 0.09);
        break;
      case 'score':
        this.tone(660, 0.08, 'triangle', 0.15, 0);
        this.tone(990, 0.14, 'triangle', 0.15, 0.07);
        this.vibrate(25);
        break;
      case 'dash':
        this.tone(240, 0.11, 'sawtooth', 0.1, 0, 620);
        this.vibrate(12);
        break;
      case 'bump':
        this.tone(160, 0.12, 'square', 0.16, 0, 80);
        this.vibrate(30);
        break;
      case 'wrong':
        this.tone(190, 0.18, 'sawtooth', 0.14, 0, 110);
        this.vibrate([25, 25, 25]);
        break;
      case 'win':
        [523, 659, 784, 1046].forEach((f, i) => {
          this.tone(f, 0.18, 'triangle', 0.17, i * 0.09);
        });
        this.vibrate([30, 30, 70]);
        break;
      case 'fanfare':
        [523, 659, 784, 659, 784, 1046].forEach((f, i) => {
          this.tone(f, 0.18, 'triangle', 0.17, i * 0.1);
        });
        this.vibrate([40, 40, 80]);
        break;
      default:
        break;
    }
  }
}

export const Audio = new SoundEngine();
