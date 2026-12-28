// =====================================================
// Minigame Registry & Unified Split-Screen Runner
// Manages 3-2-1 countdown, dual-orientation overlays,
// 4-button multitouch setup, and results reporting
// =====================================================

import { Audio } from '../audio.js';
import { Storage } from '../storage.js';
import { PongMinigame } from './pong.js';
import { PinballMinigame } from './pinball.js';
import { TronMinigame } from './tron.js';
import { SpaceDuelMinigame } from './spaceduel.js';
import { SwordDuelMinigame } from './swordduel.js';
import { CarRacerMinigame } from './carracer.js';
import { TugOfWarMinigame } from './tugofwar.js';
import { SumoMinigame } from './sumo.js';
import { ReflexMinigame } from './reflex.js';
import { MeteorsMinigame } from './meteors.js';
import { StarCatchMinigame } from './starcatch.js';

export const MINIGAMES = [
  PongMinigame,
  CarRacerMinigame,
  PinballMinigame,
  TronMinigame,
  SpaceDuelMinigame,
  SwordDuelMinigame,
  SumoMinigame,
  TugOfWarMinigame,
  ReflexMinigame,
  MeteorsMinigame,
  StarCatchMinigame,
];

const CLASSIC_IDS = new Set(['carracer', 'meteors', 'starcatch']);

export function getMinigameCategory(mg) {
  if (mg.category) return mg.category;
  return CLASSIC_IDS.has(mg.id) ? 'classic' : 'pvp';
}

export function pickRandomMinigame(excludeId = null) {
  const pool = MINIGAMES.filter((m) => m.id !== excludeId);
  return pool[Math.floor(Math.random() * pool.length)] || MINIGAMES[0];
}

export class MinigameRunner {
  constructor(input) {
    this.input = input;
    this.canvas = document.getElementById('mg-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.timerEl = document.getElementById('mg-timer');
    this.overlayEl = document.getElementById('mg-overlay');
    this.overlayP1 = document.getElementById('mg-overlay-p1');
    this.overlayP2 = document.getElementById('mg-overlay-p2');
    this.scoreP1El = document.getElementById('mg-p1-score');
    this.scoreP2El = document.getElementById('mg-p2-score');

    this.activeInstance = null;
    this.rafId = null;
    this.running = false;
    this.finished = false;
    this.currentRunId = 0;
    this.w = 300;
    this.h = 300;

    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);
  }

  _configureButtons(mg) {
    const btns = document.querySelectorAll('#screen-minigame .mg-touch-btn');
    btns.forEach((el) => {
      const idx = Number(el.dataset.btn);
      const spec = mg.buttons[idx] || { icon: '●', label: 'BTN' };
      el.classList.remove('alt-gold', 'alt-purple', 'alt-green', 'pressed');
      if (spec.styleClass) el.classList.add(spec.styleClass);
      el.querySelector('.mg-btn-icon').textContent = spec.icon;
      el.querySelector('.mg-btn-label').textContent = spec.label;
    });
  }

  _setOverlay(htmlP1, htmlP2 = null) {
    this.overlayP1.innerHTML = htmlP1;
    this.overlayP2.innerHTML = htmlP2 ?? htmlP1;
    this.overlayEl.classList.remove('hidden');
  }

  _hideOverlay() {
    this.overlayEl.classList.add('hidden');
  }

  _resize() {
    const wrap = this.canvas.parentElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.w = rect.width;
    this.h = rect.height;
    if (this.activeInstance && this.activeInstance.resize) {
      this.activeInstance.resize(this.w, this.h);
    }
  }

  async launch({ minigame, players, isFreeplay = false, onDone, onReplay, onAbort }) {
    this.stop();
    const runId = ++this.currentRunId;
    this.finished = false;
    this.onAbort = onAbort;

    // Update player bars
    document.getElementById('mg-p1-avatar').textContent = players[1].avatar;
    document.getElementById('mg-p1-name').textContent = players[1].name;
    document.getElementById('mg-p2-avatar').textContent = players[2].avatar;
    document.getElementById('mg-p2-name').textContent = players[2].name;
    this.scoreP1El.textContent = '0';
    this.scoreP2El.textContent = '0';
    this.timerEl.classList.add('hidden');

    this._configureButtons(minigame);
    this.input.setEnabled(false);
    this.input.clearListeners();

    window.addEventListener('resize', this._resize);
    this._resize();

    // Create instance early so arena renders behind countdown
    const api = {
      w: this.w,
      h: this.h,
      players,
      input: this.input,
      setScores: (s1, s2) => {
        this.scoreP1El.textContent = String(s1);
        this.scoreP2El.textContent = String(s2);
      },
      setTimer: (sec) => {
        this.timerEl.textContent = String(sec);
        this.timerEl.classList.remove('hidden');
      },
      finish: (winner, detail = '') => {
        if (this.finished || runId !== this.currentRunId) return;
        this.finished = true;
        this.running = false;
        this.input.setEnabled(false);
        Storage.recordMinigame(minigame.id, winner);
        Audio.play('win');
        this._showResultOverlay({
          winner,
          detail,
          players,
          isFreeplay,
          onDone: () => {
            this.stop();
            onDone && onDone({ minigameId: minigame.id, winner });
          },
          onReplay: () => {
            this.stop();
            onReplay && onReplay(minigame);
          },
        });
      },
    };

    this.activeInstance = minigame.create(api);
    this.activeInstance.draw(this.ctx);

    // Intro + 3-2-1 countdown shown right-side-up on BOTH halves
    const introHtml = `
      <div style="font-size:2.1rem;margin-bottom:2px;">${minigame.icon}</div>
      <h3>${minigame.name}</h3>
      <p>${minigame.controlsText}</p>
    `;
    this._setOverlay(introHtml);
    await this._wait(1400);
    if (runId !== this.currentRunId) return;

    for (const step of ['3', '2', '1']) {
      Audio.play('countdown');
      this._setOverlay(`<div class="mg-countdown-num">${step}</div>`);
      await this._wait(620);
      if (runId !== this.currentRunId) return;
    }

    Audio.play('go');
    this._setOverlay(`<div class="mg-countdown-num" style="color:#4ade80">¡YA!</div>`);
    await this._wait(340);
    if (runId !== this.currentRunId) return;

    this._hideOverlay();
    this.input.setEnabled(true);
    this.running = true;
    this._lastNow = performance.now();
    this.rafId = requestAnimationFrame(this._loop);
  }

  _showResultOverlay({ winner, detail, players, isFreeplay, onDone, onReplay }) {
    const buildHalf = (forPlayer) => {
      let title = '🤝 ¡EMPATE!';
      let color = '#ffd43b';
      if (winner === forPlayer) {
        title = '🏆 ¡GANASTE!';
        color = '#4ade80';
      } else if (winner !== 0) {
        title = `😅 Ganó ${players[winner].avatar} ${players[winner].name}`;
        color = '#ff8fa3';
      }

      const btns = isFreeplay
        ? `<div style="display:flex;gap:8px;margin-top:6px;">
             <button class="btn btn-gold" data-act="replay" style="padding:10px 14px;font-size:0.9rem;">🔄 Revancha</button>
             <button class="btn btn-glass" data-act="done" style="padding:10px 14px;font-size:0.9rem;">Salir</button>
           </div>`
        : `<button class="btn btn-gold" data-act="done" style="padding:10px 20px;font-size:0.95rem;">▶ Volver al Tablero</button>`;

      return `
        <h3 style="color:${color}">${title}</h3>
        <p>${detail}</p>
        ${btns}
      `;
    };

    this._setOverlay(buildHalf(1), buildHalf(2));

    this.overlayEl.querySelectorAll('button[data-act]').forEach((btn) => {
      btn.addEventListener('click', () => {
        Audio.play('click');
        if (btn.dataset.act === 'replay') onReplay();
        else onDone();
      });
    });
  }

  _loop(now) {
    if (!this.running || !this.activeInstance) return;
    const dt = Math.min(0.05, (now - this._lastNow) / 1000);
    this._lastNow = now;

    this.activeInstance.update(dt);
    if (this.activeInstance) {
      this.activeInstance.draw(this.ctx);
    }

    if (this.running) {
      this.rafId = requestAnimationFrame(this._loop);
    }
  }

  stop() {
    this.currentRunId += 1;
    this.running = false;
    this.input.setEnabled(false);
    this.input.clearListeners();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.activeInstance && this.activeInstance.destroy) {
      this.activeInstance.destroy();
    }
    this.activeInstance = null;
    window.removeEventListener('resize', this._resize);
    this._hideOverlay();
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }
}
