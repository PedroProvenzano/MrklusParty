// =====================================================
// Mrklus Party — Mario Party-Style Board Engine
// 18-space winding loop with Star shop, Events, Duels,
// animated pawns, particles, and localStorage auto-save
// =====================================================

import { Audio } from './audio.js';
import { Storage } from './storage.js';

export const BOARD_SPACES = [
  { id: 0,  x: 0.21, y: 0.87, type: 'start', label: 'INICIO' },
  { id: 1,  x: 0.40, y: 0.89, type: 'blue' },
  { id: 2,  x: 0.59, y: 0.89, type: 'blue' },
  { id: 3,  x: 0.77, y: 0.85, type: 'event' },
  { id: 4,  x: 0.87, y: 0.73, type: 'red' },
  { id: 5,  x: 0.84, y: 0.59, type: 'blue' },
  { id: 6,  x: 0.69, y: 0.53, type: 'bonus' },
  { id: 7,  x: 0.82, y: 0.42, type: 'duel' },
  { id: 8,  x: 0.87, y: 0.28, type: 'blue' },
  { id: 9,  x: 0.77, y: 0.15, type: 'red' },
  { id: 10, x: 0.59, y: 0.11, type: 'event' },
  { id: 11, x: 0.40, y: 0.11, type: 'blue' },
  { id: 12, x: 0.22, y: 0.15, type: 'blue' },
  { id: 13, x: 0.13, y: 0.28, type: 'bonus' },
  { id: 14, x: 0.17, y: 0.42, type: 'red' },
  { id: 15, x: 0.31, y: 0.48, type: 'event' },
  { id: 16, x: 0.17, y: 0.59, type: 'blue' },
  { id: 17, x: 0.13, y: 0.73, type: 'duel' },
];

const SPACE_STYLE = {
  start: { fill: '#22c55e', stroke: '#86efac', icon: '🏁' },
  blue:  { fill: '#2563eb', stroke: '#93c5fd', icon: '+3' },
  red:   { fill: '#dc2626', stroke: '#fca5a5', icon: '-3' },
  event: { fill: '#9333ea', stroke: '#e9d5ff', icon: '?' },
  bonus: { fill: '#d97706', stroke: '#fde68a', icon: '+5' },
  duel:  { fill: '#e11d48', stroke: '#fda4af', icon: '⚔️' },
};

const STAR_CANDIDATES = [3, 5, 6, 8, 10, 12, 13, 15, 16];

function pickStarSpace(excludeId = -1) {
  const pool = STAR_CANDIDATES.filter((id) => {
    if (excludeId < 0) return true;
    const dist = Math.min(
      Math.abs(id - excludeId),
      BOARD_SPACES.length - Math.abs(id - excludeId)
    );
    return dist >= 4;
  });
  return pool[Math.floor(Math.random() * pool.length)];
}

export function createInitialMatch({ p1Name, p2Name, p1Avatar, p2Avatar, rounds, starCost }) {
  return {
    round: 1,
    maxRounds: rounds,
    starCost,
    currentTurn: 1, // 1 or 2
    phase: 'roll', // 'roll' | 'minigame_pending' | 'finished'
    starSpace: pickStarSpace(0),
    lastMinigameId: null,
    players: {
      1: {
        id: 1,
        name: p1Name || 'Jugador 1',
        avatar: p1Avatar || '🐸',
        color: '#00e5ff',
        pos: 0,
        coins: 10,
        stars: 0,
        doubleDice: false,
        mgWins: 0,
        totalCoinsEarned: 10,
        eventsTriggered: 0,
      },
      2: {
        id: 2,
        name: p2Name || 'Jugador 2',
        avatar: p2Avatar || '🦊',
        color: '#ff4d8d',
        pos: 0,
        coins: 10,
        stars: 0,
        doubleDice: false,
        mgWins: 0,
        totalCoinsEarned: 10,
        eventsTriggered: 0,
      },
    },
  };
}

export class BoardController {
  constructor({ onLaunchMinigame, onMatchComplete, onExitToHome }) {
    this.onLaunchMinigame = onLaunchMinigame;
    this.onMatchComplete = onMatchComplete;
    this.onExitToHome = onExitToHome;

    this.canvas = document.getElementById('board-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.toastEl = document.getElementById('board-toast');
    this.modalEl = document.getElementById('board-modal');
    this.modalCard = document.getElementById('board-modal-card');
    this.modalIcon = document.getElementById('board-modal-icon');
    this.modalTitle = document.getElementById('board-modal-title');
    this.modalText = document.getElementById('board-modal-text');
    this.modalButtons = document.getElementById('board-modal-buttons');

    this.state = null;
    this.rafId = null;
    this.running = false;
    this.busy = false;
    this.time = 0;

    // Visual pawn positions (interpolated)
    this.pawnVisual = {
      1: { x: 0.21, y: 0.87, bounce: 0 },
      2: { x: 0.21, y: 0.87, bounce: 0 },
    };

    // Animated center die & floating text popups & particles
    this.diceAnim = null; // { value, spinning, playerId, scale }
    this.popups = [];
    this.particles = [];

    this._resize = this._resize.bind(this);
    this._loop = this._loop.bind(this);

    document.getElementById('btn-board-menu').addEventListener('click', () => {
      Audio.play('click');
      this._openPauseMenu();
    });
  }

  start(matchState) {
    this.state = matchState;
    this.busy = false;
    this.diceAnim = null;
    this.popups = [];
    this.particles = [];
    this._syncPawnVisuals();
    this._hideModal();
    this._hideToast();

    window.addEventListener('resize', this._resize);
    this._resize();
    this.running = true;
    this._renderHUD();
    Storage.saveMatch(this.state);

    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = requestAnimationFrame(this._loop);

    // If resumed right when minigame was pending
    if (this.state.phase === 'minigame_pending') {
      this._triggerRoundMinigame();
    }
  }

  stop() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._resize);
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
  }

  _syncPawnVisuals() {
    for (const id of [1, 2]) {
      const sp = BOARD_SPACES[this.state.players[id].pos];
      this.pawnVisual[id] = { x: sp.x, y: sp.y, bounce: 0 };
    }
  }

  _renderHUD() {
    const s = this.state;
    document.getElementById('board-round').textContent = s.round;
    document.getElementById('board-max-rounds').textContent = s.maxRounds;
    document.getElementById('board-star-cost').textContent = s.starCost;

    for (const id of [1, 2]) {
      const p = s.players[id];
      document.getElementById(`hud-p${id}-avatar`).textContent = p.avatar;
      document.getElementById(`hud-p${id}-name`).textContent = p.name;
      document.getElementById(`hud-p${id}-stars`).textContent = p.stars;
      document.getElementById(`hud-p${id}-coins`).textContent = p.coins;

      const hudEl = document.getElementById(`board-p${id}-hud`);
      const actEl = document.getElementById(`hud-p${id}-action`);
      const isTurn = s.phase === 'roll' && s.currentTurn === id && !this.busy;
      hudEl.classList.toggle('active-turn', s.currentTurn === id && s.phase === 'roll');

      if (isTurn) {
        const label = p.doubleDice ? '🎲x2 TIRAR' : '🎲 TIRAR';
        actEl.innerHTML = `<button class="btn-dice" id="btn-roll-p${id}">${label}</button>`;
        document.getElementById(`btn-roll-p${id}`).addEventListener('click', () => {
          this._handleRoll(id);
        });
      } else if (s.currentTurn === id && this.busy) {
        actEl.innerHTML = `<span class="turn-wait">Jugando...</span>`;
      } else {
        actEl.innerHTML = `<span class="turn-wait">${p.doubleDice ? '🎁 Dado x2' : 'Esperando...'}</span>`;
      }
    }
  }

  async _handleRoll(playerId) {
    if (this.busy || this.state.currentTurn !== playerId) return;
    this.busy = true;
    this._renderHUD();

    const player = this.state.players[playerId];
    const isDouble = player.doubleDice;
    player.doubleDice = false;

    const finalRoll = isDouble
      ? (1 + Math.floor(Math.random() * 6)) + (1 + Math.floor(Math.random() * 6))
      : (1 + Math.floor(Math.random() * 6));

    // Spin animation
    this.diceAnim = { value: 1, spinning: true, playerId, isDouble };
    for (let i = 0; i < 12; i++) {
      this.diceAnim.value = isDouble
        ? 2 + Math.floor(Math.random() * 11)
        : 1 + Math.floor(Math.random() * 6);
      Audio.play('diceTick');
      await this._wait(65);
    }

    this.diceAnim.value = finalRoll;
    this.diceAnim.spinning = false;
    Audio.play('diceResult');
    await this._wait(550);
    this.diceAnim = null;

    // Move step by step
    await this._movePlayerSteps(playerId, finalRoll);

    // Resolve landed space
    await this._resolveSpace(playerId);

    // Advance turn if not waiting on duel minigame
    if (this.running && this.state.phase === 'roll') {
      await this._advanceTurn();
    }
  }

  async _movePlayerSteps(playerId, steps) {
    const player = this.state.players[playerId];

    for (let s = 0; s < steps; s++) {
      const fromSpace = BOARD_SPACES[player.pos];
      const nextPos = (player.pos + 1) % BOARD_SPACES.length;
      const toSpace = BOARD_SPACES[nextPos];

      Audio.play('hop');
      await this._animateHop(playerId, fromSpace, toSpace, 210);
      player.pos = nextPos;

      // Passed Start bonus (+3 coins when passing 0 except on landing handled below)
      if (nextPos === 0 && s < steps - 1) {
        this._addCoins(playerId, 3);
        this._spawnPopup(toSpace.x, toSpace.y, '+3🪙 Vuelta!', '#4ade80');
      }

      // Check Star space (can buy when passing OR landing!)
      if (nextPos === this.state.starSpace) {
        await this._handleStarEncounter(playerId);
      }
    }
  }

  _animateHop(playerId, from, to, duration) {
    return new Promise((resolve) => {
      const start = performance.now();
      const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        this.pawnVisual[playerId].x = from.x + (to.x - from.x) * ease;
        this.pawnVisual[playerId].y = from.y + (to.y - from.y) * ease;
        this.pawnVisual[playerId].bounce = Math.sin(t * Math.PI) * 18;
        if (t < 1 && this.running) {
          requestAnimationFrame(step);
        } else {
          this.pawnVisual[playerId].x = to.x;
          this.pawnVisual[playerId].y = to.y;
          this.pawnVisual[playerId].bounce = 0;
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  async _handleStarEncounter(playerId) {
    const player = this.state.players[playerId];
    const cost = this.state.starCost;
    const sp = BOARD_SPACES[this.state.starSpace];

    if (player.coins < cost) {
      Audio.play('loseCoin');
      await this._showToast(
        `${player.avatar} ¡Estrella cerca! Te faltan ${cost - player.coins}🪙`,
        1300
      );
      return;
    }

    const buy = await this._showChoiceModal({
      rotateForP2: playerId === 2,
      icon: '⭐',
      title: `¡Estrella para ${player.name}!`,
      text: `¿Querés cambiar ${cost} monedas por una Estrella ⭐? (Tenés ${player.coins}🪙)`,
      options: [
        { label: `⭐ Comprar (-${cost}🪙)`, value: true, style: 'btn-gold' },
        { label: 'Seguir sin comprar', value: false, style: 'btn-glass' },
      ],
    });

    if (buy) {
      player.coins -= cost;
      player.stars += 1;
      Audio.play('star');
      this._spawnBurst(sp.x, sp.y, '#ffd43b', 28);
      this._spawnPopup(sp.x, sp.y, '+1 ⭐', '#ffd43b');
      this.state.starSpace = pickStarSpace(this.state.starSpace);
      this._renderHUD();
      Storage.saveMatch(this.state);
      await this._showToast(`🎉 ¡${player.name} consiguió una ESTRELLA!`, 1400);
    }
  }

  async _resolveSpace(playerId) {
    const player = this.state.players[playerId];
    const rivalId = playerId === 1 ? 2 : 1;
    const rival = this.state.players[rivalId];
    const sp = BOARD_SPACES[player.pos];

    switch (sp.type) {
      case 'start':
        this._addCoins(playerId, 5);
        this._spawnPopup(sp.x, sp.y, '+5🪙 Inicio!', '#4ade80');
        await this._wait(650);
        break;
      case 'blue':
        this._addCoins(playerId, 3);
        this._spawnPopup(sp.x, sp.y, '+3🪙', '#60a5fa');
        await this._wait(600);
        break;
      case 'bonus':
        this._addCoins(playerId, 5);
        this._spawnBurst(sp.x, sp.y, '#ffd43b', 16);
        this._spawnPopup(sp.x, sp.y, '+5🪙 Bonus!', '#fde047');
        await this._wait(700);
        break;
      case 'red':
        this._addCoins(playerId, -3);
        this._spawnPopup(sp.x, sp.y, '-3🪙', '#f87171');
        await this._wait(600);
        break;
      case 'event':
        player.eventsTriggered += 1;
        await this._triggerEventSpace(playerId);
        break;
      case 'duel':
        await this._triggerDuelSpace(playerId, rivalId);
        break;
      default:
        break;
    }

    this._renderHUD();
    Storage.saveMatch(this.state);
  }

  async _triggerEventSpace(playerId) {
    const player = this.state.players[playerId];
    const rivalId = playerId === 1 ? 2 : 1;
    const rival = this.state.players[rivalId];
    const sp = BOARD_SPACES[player.pos];

    Audio.play('event');
    const events = [
      {
        icon: '🎁',
        title: '¡Dado Dorado!',
        text: `${player.name} obtiene un Dado Doble (2–12) para su próximo turno.`,
        apply: () => {
          player.doubleDice = true;
        },
      },
      {
        icon: '🧲',
        title: '¡Imán de Monedas!',
        text: `${player.name} le roba hasta 4 monedas a ${rival.name}.`,
        apply: () => {
          const stolen = Math.min(4, rival.coins);
          rival.coins -= stolen;
          player.coins += stolen;
          player.totalCoinsEarned += stolen;
          if (stolen > 0) Audio.play('coin');
        },
      },
      {
        icon: '🔄',
        title: '¡Cambio de Lugar!',
        text: `${player.name} y ${rival.name} intercambian sus posiciones en el tablero.`,
        apply: () => {
          const tmp = player.pos;
          player.pos = rival.pos;
          rival.pos = tmp;
          this._syncPawnVisuals();
        },
      },
      {
        icon: '💰',
        title: '¡Cofre Secreto!',
        text: `${player.name} encuentra un tesoro con +6 monedas.`,
        apply: () => {
          this._addCoins(playerId, 6);
          this._spawnBurst(sp.x, sp.y, '#ffd43b', 18);
        },
      },
      {
        icon: '💸',
        title: '¡Impuesto Fiesta!',
        text: `${player.name} paga 3 monedas para los fuegos artificiales.`,
        apply: () => {
          this._addCoins(playerId, -3);
        },
      },
    ];

    const picked = events[Math.floor(Math.random() * events.length)];
    await this._showChoiceModal({
      rotateForP2: playerId === 2,
      icon: picked.icon,
      title: picked.title,
      text: picked.text,
      options: [{ label: '¡Genial!', value: true, style: 'btn-primary' }],
    });
    picked.apply();
    this._renderHUD();
  }

  async _triggerDuelSpace(playerId, rivalId) {
    const p = this.state.players[playerId];
    const r = this.state.players[rivalId];
    const wager = Math.min(5, Math.max(2, Math.min(p.coins, r.coins)));

    Audio.play('event');
    await this._showChoiceModal({
      rotateForP2: playerId === 2,
      icon: '⚔️',
      title: '¡DUELO SORPRESA!',
      text: `¡${p.name} desafía a ${r.name}! El ganador se lleva ${wager} monedas del rival.`,
      options: [{ label: '⚔️ ¡A DUELO!', value: true, style: 'btn-secondary' }],
    });

    this.state.pendingDuel = { wager, challenger: playerId };
    Storage.saveMatch(this.state);
    this.stop();
    this.onLaunchMinigame({
      mode: 'duel',
      wager,
      players: this.state.players,
      excludeId: this.state.lastMinigameId,
    });
  }

  async _advanceTurn() {
    if (this.state.currentTurn === 1) {
      this.state.currentTurn = 2;
      this.busy = false;
      Storage.saveMatch(this.state);
      this._renderHUD();
      await this._showToast(`Turno de ${this.state.players[2].avatar} ${this.state.players[2].name}`, 950);
    } else {
      // End of round -> Minigame!
      this.state.phase = 'minigame_pending';
      Storage.saveMatch(this.state);
      await this._triggerRoundMinigame();
    }
  }

  async _triggerRoundMinigame() {
    this.busy = true;
    this._renderHUD();
    Audio.play('fanfare');

    await this._showChoiceModal({
      rotateForP2: false,
      icon: '🕹️',
      title: `¡Fin del Turno ${this.state.round}!`,
      text: '¡Hora del Minijuego! El ganador suma +10 monedas (empate: +5 cada uno).',
      options: [{ label: '🎰 ¡Girar Ruleta de Minijuego!', value: true, style: 'btn-gold' }],
    });

    this.stop();
    this.onLaunchMinigame({
      mode: 'round',
      wager: 10,
      players: this.state.players,
      excludeId: this.state.lastMinigameId,
    });
  }

  // Called by main.js after a board minigame or duel finishes
  async applyMinigameResult({ minigameId, winner, mode }) {
    this.state.lastMinigameId = minigameId;
    const p1 = this.state.players[1];
    const p2 = this.state.players[2];

    if (mode === 'duel' && this.state.pendingDuel) {
      const wager = this.state.pendingDuel.wager;
      delete this.state.pendingDuel;
      if (winner === 1) {
        const amt = Math.min(wager, p2.coins);
        p2.coins -= amt;
        p1.coins += amt;
        p1.totalCoinsEarned += amt;
        p1.mgWins += 1;
      } else if (winner === 2) {
        const amt = Math.min(wager, p1.coins);
        p1.coins -= amt;
        p2.coins += amt;
        p2.totalCoinsEarned += amt;
        p2.mgWins += 1;
      }
      Storage.saveMatch(this.state);
      this.start(this.state);
      await this._advanceTurn();
      return;
    }

    // Standard end-of-round minigame reward
    if (winner === 1) {
      p1.coins += 10;
      p1.totalCoinsEarned += 10;
      p1.mgWins += 1;
    } else if (winner === 2) {
      p2.coins += 10;
      p2.totalCoinsEarned += 10;
      p2.mgWins += 1;
    } else {
      p1.coins += 5;
      p2.coins += 5;
      p1.totalCoinsEarned += 5;
      p2.totalCoinsEarned += 5;
    }

    if (this.state.round >= this.state.maxRounds) {
      this.state.phase = 'finished';
      Storage.clearMatch();
      this.onMatchComplete(this.state);
      return;
    }

    this.state.round += 1;
    this.state.currentTurn = 1;
    this.state.phase = 'roll';
    Storage.saveMatch(this.state);
    this.start(this.state);
    await this._showToast(
      `Turno ${this.state.round}/${this.state.maxRounds} • ${p1.avatar} ${p1.name}`,
      1100
    );
  }

  _addCoins(playerId, delta) {
    const p = this.state.players[playerId];
    p.coins = Math.max(0, p.coins + delta);
    if (delta > 0) {
      p.totalCoinsEarned += delta;
      Audio.play('coin');
    } else {
      Audio.play('loseCoin');
    }
  }

  _openPauseMenu() {
    this._showChoiceModal({
      rotateForP2: false,
      icon: '🎲',
      title: 'Partida en Pausa',
      text: 'Tu progreso se guarda automáticamente en este dispositivo.',
      options: [
        { label: '▶ Seguir Jugando', value: 'resume', style: 'btn-primary' },
        { label: '🏠 Guardar y Salir al Menú', value: 'home', style: 'btn-glass' },
      ],
    }).then((choice) => {
      if (choice === 'home') {
        Storage.saveMatch(this.state);
        this.stop();
        this.onExitToHome();
      }
    });
  }

  _showChoiceModal({ rotateForP2, icon, title, text, options }) {
    return new Promise((resolve) => {
      this.modalCard.classList.toggle('rotated', !!rotateForP2);
      this.modalIcon.textContent = icon;
      this.modalTitle.textContent = title;
      this.modalText.textContent = text;
      this.modalButtons.innerHTML = '';

      options.forEach((opt) => {
        const btn = document.createElement('button');
        btn.className = `btn ${opt.style || 'btn-primary'} full-width`;
        btn.textContent = opt.label;
        btn.addEventListener('click', () => {
          Audio.play('click');
          this._hideModal();
          resolve(opt.value);
        });
        this.modalButtons.appendChild(btn);
      });

      this.modalEl.classList.remove('hidden');
    });
  }

  _hideModal() {
    this.modalEl.classList.add('hidden');
  }

  async _showToast(msg, ms = 1100) {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    await this._wait(ms);
    this._hideToast();
  }

  _hideToast() {
    this.toastEl.classList.add('hidden');
  }

  _wait(ms) {
    return new Promise((r) => setTimeout(r, ms));
  }

  _spawnPopup(nx, ny, text, color) {
    this.popups.push({ x: nx, y: ny, text, color, life: 1.0 });
  }

  _spawnBurst(nx, ny, color, count = 18) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const spd = 60 + Math.random() * 130;
      this.particles.push({
        x: nx * this.w,
        y: ny * this.h,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        r: 3 + Math.random() * 4,
        color,
        life: 1.0,
      });
    }
  }

  // ===== RENDER LOOP =====
  _loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - (this._lastNow || now)) / 1000);
    this._lastNow = now;
    this.time += dt;

    this._updateEffects(dt);
    this._draw();
    this.rafId = requestAnimationFrame(this._loop);
  }

  _updateEffects(dt) {
    this.popups = this.popups.filter((p) => {
      p.life -= dt * 0.9;
      p.y -= dt * 0.06;
      return p.life > 0;
    });
    this.particles = this.particles.filter((pt) => {
      pt.life -= dt * 1.4;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.95;
      pt.vy *= 0.95;
      return pt.life > 0;
    });
  }

  _draw() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    if (!w || !h) return;

    ctx.clearRect(0, 0, w, h);

    // Subtle decorative center island
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.24, h * 0.22, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Board emblem in center
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.font = '700 13px Fredoka, sans-serif';
    ctx.fillText('MRKLUS', w * 0.5, h * 0.48);
    ctx.fillText('ISLAND', w * 0.5, h * 0.53);
    ctx.restore();

    // Draw connecting track path
    ctx.save();
    ctx.beginPath();
    BOARD_SPACES.forEach((sp, i) => {
      const px = sp.x * w;
      const py = sp.y * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(130, 150, 255, 0.28)';
    ctx.lineWidth = 10;
    ctx.lineJoin = 'round';
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.stroke();
    ctx.restore();

    // Draw directional chevron hints between a few spaces
    for (let i = 0; i < BOARD_SPACES.length; i += 3) {
      const a = BOARD_SPACES[i];
      const b = BOARD_SPACES[(i + 1) % BOARD_SPACES.length];
      const mx = ((a.x + b.x) / 2) * w;
      const my = ((a.y + b.y) / 2) * h;
      const ang = Math.atan2((b.y - a.y) * h, (b.x - a.x) * w);
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-4, -4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Space nodes
    const nodeR = Math.max(13, Math.min(w, h) * 0.048);
    BOARD_SPACES.forEach((sp) => {
      const px = sp.x * w;
      const py = sp.y * h;
      const st = SPACE_STYLE[sp.type];
      const isStar = sp.id === this.state.starSpace;

      ctx.save();
      if (isStar) {
        const pulse = 1 + Math.sin(this.time * 5) * 0.14;
        ctx.beginPath();
        ctx.arc(px, py, nodeR * 1.45 * pulse, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 212, 59, 0.26)';
        ctx.fill();
      }

      // Shadow
      ctx.beginPath();
      ctx.arc(px, py + 3, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fill();

      // Main tile
      ctx.beginPath();
      ctx.arc(px, py, nodeR, 0, Math.PI * 2);
      ctx.fillStyle = isStar ? '#f59e0b' : st.fill;
      ctx.fill();
      ctx.lineWidth = isStar ? 3 : 2.2;
      ctx.strokeStyle = isStar ? '#fef08a' : st.stroke;
      ctx.stroke();

      // Label / Icon
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = isStar
        ? `${Math.round(nodeR * 1.15)}px sans-serif`
        : `800 ${Math.round(nodeR * 0.72)}px Nunito, sans-serif`;
      ctx.fillText(isStar ? '⭐' : st.icon, px, py + 1);
      ctx.restore();
    });

    // Draw player pawns (offset slightly if on same space)
    const sameSpace = this.state.players[1].pos === this.state.players[2].pos;
    for (const id of [1, 2]) {
      const p = this.state.players[id];
      const vis = this.pawnVisual[id];
      const offsetX = sameSpace ? (id === 1 ? -11 : 11) : 0;
      const offsetY = sameSpace ? (id === 1 ? 6 : -6) : 0;
      const px = vis.x * w + offsetX;
      const py = vis.y * h - vis.bounce + offsetY;
      const isActive = this.state.currentTurn === id && this.state.phase === 'roll';
      const r = nodeR * 0.92;

      ctx.save();
      if (isActive) {
        const ringPulse = 1 + Math.sin(this.time * 6) * 0.14;
        ctx.beginPath();
        ctx.arc(px, py, r * 1.32 * ringPulse, 0, Math.PI * 2);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      // Ground shadow
      ctx.beginPath();
      ctx.ellipse(px, vis.y * h + offsetY + r * 0.75, r * 0.75, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fill();

      // Pawn token disc
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fillStyle = '#15193b';
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = p.color;
      ctx.stroke();

      // Avatar emoji
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `${Math.round(r * 1.25)}px sans-serif`;
      ctx.fillText(p.avatar, px, py + 1);
      ctx.restore();
    }

    // Center Dice Animation
    if (this.diceAnim) {
      const d = this.diceAnim;
      const size = Math.min(w, h) * 0.22;
      ctx.save();
      ctx.translate(w * 0.5, h * 0.5);
      if (d.playerId === 2) ctx.rotate(Math.PI);
      if (d.spinning) ctx.rotate(Math.sin(this.time * 30) * 0.16);

      ctx.fillStyle = d.isDouble ? '#ffd43b' : '#ffffff';
      ctx.strokeStyle = d.playerId === 1 ? '#00e5ff' : '#ff4d8d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(-size / 2, -size / 2, size, size, 16);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#11132b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(size * 0.55)}px Fredoka, sans-serif`;
      ctx.fillText(String(d.value), 0, 2);
      ctx.restore();
    }

    // Particles
    this.particles.forEach((pt) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Floating popups
    this.popups.forEach((pop) => {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pop.life);
      ctx.font = '800 16px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#0b0e24';
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, pop.x * w, pop.y * h);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x * w, pop.y * h);
      ctx.restore();
    });
  }
}
