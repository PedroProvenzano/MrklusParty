// =====================================================
// Mrklus Party — Main Application Controller
// Wires screens, local saves, board mode, freeplay,
// podium bonus stars, and 4-button multitouch input
// =====================================================

import { Storage } from './storage.js';
import { Audio } from './audio.js';
import { MultiTouchInput } from './input.js';
import { BoardController, createInitialMatch } from './board.js';
import { MINIGAMES, MinigameRunner, pickRandomMinigame, getMinigameCategory } from './minigames/index.js';

const AVATARS = ['🐸', '🦊', '🐱', '🐼', '👾', '🦄', '🐙', '🦖', '🤖', '🐧', '🦁', '🐵'];

const screens = {
  home: document.getElementById('screen-home'),
  setup: document.getElementById('screen-setup'),
  freeplay: document.getElementById('screen-freeplay'),
  stats: document.getElementById('screen-stats'),
  board: document.getElementById('screen-board'),
  minigame: document.getElementById('screen-minigame'),
  podium: document.getElementById('screen-podium'),
};

let currentScreen = 'home';
let currentMinigameContext = null; // { isFreeplay, mode }
let lastMatchConfig = null;

// Init Input & Runners
const input = new MultiTouchInput();
input.attach(document.querySelectorAll('#screen-minigame .mg-touch-btn'));

const minigameRunner = new MinigameRunner(input);

const boardController = new BoardController({
  onLaunchMinigame: ({ mode, players, excludeId }) => {
    const picked = pickRandomMinigame(excludeId);
    launchMinigame(picked, players, false, mode);
  },
  onMatchComplete: (finalState) => {
    showPodium(finalState);
  },
  onExitToHome: () => {
    showScreen('home');
  },
});

function showScreen(name) {
  currentScreen = name;
  Object.entries(screens).forEach(([key, el]) => {
    el.classList.toggle('active', key === name);
  });

  if (name === 'home') refreshHome();
  if (name === 'freeplay') renderFreeplay();
  if (name === 'stats') renderStats();
}

// =====================================================
// HOME SCREEN
// =====================================================
function refreshHome() {
  const saved = Storage.loadMatch();
  const btnContinue = document.getElementById('btn-continue');
  const summaryEl = document.getElementById('continue-summary');

  if (saved && saved.phase !== 'finished') {
    const p1 = saved.players[1];
    const p2 = saved.players[2];
    summaryEl.textContent = `Turno ${saved.round}/${saved.maxRounds} • ${p1.avatar} ${p1.stars}⭐ vs ${p2.avatar} ${p2.stars}⭐`;
    btnContinue.classList.remove('hidden');
  } else {
    btnContinue.classList.add('hidden');
  }

  updateSoundUI();
}

function updateSoundUI() {
  document.getElementById('sound-icon').textContent = Audio.enabled ? '🔊' : '🔇';
  document.getElementById('sound-label').textContent = Audio.enabled ? 'Sonido' : 'Mudo';
}

document.getElementById('btn-continue').addEventListener('click', () => {
  Audio.play('click');
  const saved = Storage.loadMatch();
  if (!saved) return;
  showScreen('board');
  boardController.start(saved);
});

document.getElementById('btn-new-party').addEventListener('click', () => {
  Audio.play('click');
  initSetupFromSettings();
  showScreen('setup');
});

document.getElementById('btn-freeplay').addEventListener('click', () => {
  Audio.play('click');
  showScreen('freeplay');
});

document.getElementById('btn-stats').addEventListener('click', () => {
  Audio.play('click');
  showScreen('stats');
});

document.getElementById('btn-sound-toggle').addEventListener('click', () => {
  Audio.toggle();
  updateSoundUI();
});

document.getElementById('btn-fullscreen').addEventListener('click', () => {
  Audio.play('click');
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
  } else {
    document.exitFullscreen?.().catch(() => {});
  }
});

// Generic back buttons
document.querySelectorAll('[data-go]').forEach((btn) => {
  btn.addEventListener('click', () => {
    Audio.play('click');
    showScreen(btn.dataset.go);
  });
});

// =====================================================
// SETUP SCREEN
// =====================================================
let setupState = {
  p1Avatar: '🐸',
  p2Avatar: '🦊',
  rounds: 10,
  starCost: 10,
};

function renderAvatarPickers() {
  const renderOne = (containerId, key) => {
    const el = document.getElementById(containerId);
    el.innerHTML = '';
    AVATARS.forEach((emo) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `avatar-opt ${setupState[key] === emo ? 'selected' : ''}`;
      b.textContent = emo;
      b.addEventListener('click', () => {
        Audio.play('click');
        setupState[key] = emo;
        renderAvatarPickers();
      });
      el.appendChild(b);
    });
  };
  renderOne('p1-avatars', 'p1Avatar');
  renderOne('p2-avatars', 'p2Avatar');
}

function initSetupFromSettings() {
  const s = Storage.getSettings();
  document.getElementById('input-p1-name').value = s.p1Name;
  document.getElementById('input-p2-name').value = s.p2Name;
  setupState = {
    p1Avatar: s.p1Avatar,
    p2Avatar: s.p2Avatar,
    rounds: s.rounds,
    starCost: s.starCost,
  };
  renderAvatarPickers();

  document.querySelectorAll('#rounds-picker .chip').forEach((c) => {
    c.classList.toggle('active', Number(c.dataset.rounds) === setupState.rounds);
  });
  document.querySelectorAll('#star-cost-picker .chip').forEach((c) => {
    c.classList.toggle('active', Number(c.dataset.cost) === setupState.starCost);
  });
}

document.querySelectorAll('#rounds-picker .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    Audio.play('click');
    setupState.rounds = Number(chip.dataset.rounds);
    document.querySelectorAll('#rounds-picker .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
  });
});

document.querySelectorAll('#star-cost-picker .chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    Audio.play('click');
    setupState.starCost = Number(chip.dataset.cost);
    document.querySelectorAll('#star-cost-picker .chip').forEach((c) => c.classList.remove('active'));
    chip.classList.add('active');
  });
});

document.getElementById('btn-start-match').addEventListener('click', () => {
  Audio.play('fanfare');
  const p1Name = document.getElementById('input-p1-name').value.trim() || 'Jugador 1';
  const p2Name = document.getElementById('input-p2-name').value.trim() || 'Jugador 2';

  lastMatchConfig = {
    p1Name,
    p2Name,
    p1Avatar: setupState.p1Avatar,
    p2Avatar: setupState.p2Avatar,
    rounds: setupState.rounds,
    starCost: setupState.starCost,
  };
  Storage.saveSettings(lastMatchConfig);

  const match = createInitialMatch(lastMatchConfig);
  Storage.saveMatch(match);
  showScreen('board');
  boardController.start(match);
});

// =====================================================
// FREEPLAY MINIGAMES SCREEN
// =====================================================
let freeplayFilter = 'all';

document.querySelectorAll('#freeplay-filters .filter-pill').forEach((btn) => {
  btn.addEventListener('click', () => {
    Audio.play('click');
    freeplayFilter = btn.dataset.filter;
    document.querySelectorAll('#freeplay-filters .filter-pill').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderFreeplay();
  });
});

function renderFreeplay() {
  const grid = document.getElementById('freeplay-grid');
  const stats = Storage.getStats();
  const s = Storage.getSettings();
  const players = {
    1: { name: s.p1Name, avatar: s.p1Avatar },
    2: { name: s.p2Name, avatar: s.p2Avatar },
  };

  const list = MINIGAMES.filter((mg) => {
    if (freeplayFilter === 'all') return true;
    return getMinigameCategory(mg) === freeplayFilter;
  });

  grid.innerHTML = '';
  list.forEach((mg) => {
    const rec = stats.perMinigame[mg.id];
    const playsText = rec ? `${rec.plays} ${rec.plays === 1 ? 'partida' : 'partidas'}` : 'Nuevo';
    const isPvp = getMinigameCategory(mg) === 'pvp';
    const card = document.createElement('div');
    card.className = 'mg-card';
    card.innerHTML = `
      <div class="mg-card-icon">${mg.icon}</div>
      <div class="mg-card-info">
        <h3>${mg.name}</h3>
        <p>${mg.description}</p>
        <div class="mg-card-tags">
          <span class="tag ${isPvp ? 'tag-pvp' : ''}">${isPvp ? '⚔️ PvP Directo' : mg.tag}</span>
          <span class="tag">2+2 botones</span>
          <span class="tag">${playsText}</span>
        </div>
      </div>
    `;
    card.addEventListener('click', () => {
      Audio.play('click');
      launchMinigame(mg, players, true, 'freeplay');
    });
    grid.appendChild(card);
  });
}

function launchMinigame(mg, players, isFreeplay, mode) {
  currentMinigameContext = { isFreeplay, mode, players };
  showScreen('minigame');

  minigameRunner.launch({
    minigame: mg,
    players,
    isFreeplay,
    onDone: (result) => {
      if (isFreeplay) {
        showScreen('freeplay');
      } else {
        showScreen('board');
        boardController.applyMinigameResult({ ...result, mode });
      }
    },
    onReplay: (sameMg) => {
      launchMinigame(sameMg, players, true, 'freeplay');
    },
  });
}

document.getElementById('btn-mg-exit').addEventListener('click', () => {
  Audio.play('click');
  minigameRunner.stop();
  if (currentMinigameContext?.isFreeplay) {
    showScreen('freeplay');
  } else {
    // Return safely to board without losing saved state
    const saved = Storage.loadMatch();
    if (saved) {
      showScreen('board');
      boardController.start(saved);
    } else {
      showScreen('home');
    }
  }
});

// =====================================================
// STATS SCREEN
// =====================================================
function renderStats() {
  const st = Storage.getStats();
  const s = Storage.getSettings();
  const container = document.getElementById('stats-content');

  const mgRows = MINIGAMES.map((mg) => {
    const r = st.perMinigame[mg.id] || { plays: 0, p1Wins: 0, p2Wins: 0, ties: 0 };
    return `
      <div class="history-item">
        <span>${mg.icon} <strong>${mg.name}</strong></span>
        <span style="color:var(--text-muted)">
          ${s.p1Avatar} ${r.p1Wins} · ${s.p2Avatar} ${r.p2Wins} <small>(${r.plays})</small>
        </span>
      </div>
    `;
  }).join('');

  const histRows =
    st.history.length > 0
      ? st.history
          .map(
            (h) => `
        <div class="history-item">
          <div>
            <strong>${h.winnerName}</strong>
            <div style="font-size:0.75rem;color:var(--text-muted)">${h.date} • ${h.rounds} turnos</div>
          </div>
          <div style="text-align:right;font-size:0.82rem;">
            ${h.p1Name}: ${h.p1Stars}⭐ ${h.p1Coins}🪙<br/>
            ${h.p2Name}: ${h.p2Stars}⭐ ${h.p2Coins}🪙
          </div>
        </div>`
          )
          .join('')
      : `<p style="color:var(--text-muted);font-size:0.86rem;text-align:center;">Todavía no terminaste ninguna partida de tablero.</p>`;

  container.innerHTML = `
    <div class="stat-grid">
      <div class="stat-box">
        <div class="big-num">${st.matchesPlayed}</div>
        <div class="label">Partidas Tablero</div>
      </div>
      <div class="stat-box">
        <div class="big-num">${st.minigamesPlayed}</div>
        <div class="label">Minijuegos Jugados</div>
      </div>
      <div class="stat-box">
        <div class="big-num" style="color:var(--p1)">${st.p1BoardWins}</div>
        <div class="label">Victorias J1</div>
      </div>
      <div class="stat-box">
        <div class="big-num" style="color:var(--p2)">${st.p2BoardWins}</div>
        <div class="label">Victorias J2</div>
      </div>
    </div>

    <div class="card">
      <h3 style="margin:0 0 6px;font-family:var(--font-display)">Récords por Minijuego</h3>
      ${mgRows}
    </div>

    <div class="card">
      <h3 style="margin:0 0 6px;font-family:var(--font-display)">Historial Reciente</h3>
      ${histRows}
    </div>
  `;
}

document.getElementById('btn-clear-stats').addEventListener('click', () => {
  Audio.play('click');
  if (confirm('¿Borrar todos los récords e historial guardado en este dispositivo?')) {
    Storage.clearStats();
    renderStats();
  }
});

// =====================================================
// PODIUM & BONUS STARS
// =====================================================
function showPodium(state) {
  const p1 = state.players[1];
  const p2 = state.players[2];
  const bonuses = [];

  // Bonus Star 1: Minigame Champion
  if (p1.mgWins > p2.mgWins) {
    p1.stars += 1;
    bonuses.push(`🕹️ <strong>Estrella Minijuegos:</strong> ${p1.avatar} ${p1.name} (+1⭐ por ganar ${p1.mgWins} minijuegos)`);
  } else if (p2.mgWins > p1.mgWins) {
    p2.stars += 1;
    bonuses.push(`🕹️ <strong>Estrella Minijuegos:</strong> ${p2.avatar} ${p2.name} (+1⭐ por ganar ${p2.mgWins} minijuegos)`);
  } else {
    bonuses.push(`🕹️ <strong>Estrella Minijuegos:</strong> Empate (${p1.mgWins} cada uno), sin bonus.`);
  }

  // Bonus Star 2: Coin Tycoon
  if (p1.totalCoinsEarned > p2.totalCoinsEarned) {
    p1.stars += 1;
    bonuses.push(`💰 <strong>Estrella Fortuna:</strong> ${p1.avatar} ${p1.name} (+1⭐ por juntar ${p1.totalCoinsEarned}🪙 en total)`);
  } else if (p2.totalCoinsEarned > p1.totalCoinsEarned) {
    p2.stars += 1;
    bonuses.push(`💰 <strong>Estrella Fortuna:</strong> ${p2.avatar} ${p2.name} (+1⭐ por juntar ${p2.totalCoinsEarned}🪙 en total)`);
  } else {
    bonuses.push(`💰 <strong>Estrella Fortuna:</strong> Empate en monedas totales.`);
  }

  // Determine overall winner (Stars first, Coins tiebreaker)
  let winner = 0;
  if (p1.stars > p2.stars || (p1.stars === p2.stars && p1.coins > p2.coins)) winner = 1;
  else if (p2.stars > p1.stars || (p2.stars === p1.stars && p2.coins > p1.coins)) winner = 2;

  const winnerName =
    winner === 1 ? `${p1.avatar} ${p1.name}` : winner === 2 ? `${p2.avatar} ${p2.name}` : '🤝 ¡Empate!';

  Storage.recordMatch({
    winner,
    winnerName,
    p1Name: p1.name,
    p2Name: p2.name,
    p1Stars: p1.stars,
    p2Stars: p2.stars,
    p1Coins: p1.coins,
    p2Coins: p2.coins,
    rounds: state.maxRounds,
  });

  document.getElementById('podium-winner-title').textContent =
    winner === 0 ? '¡EMPATE ÉPICO!' : `¡Ganó ${winnerName}!`;
  document.getElementById('podium-subtitle').textContent =
    `Partida de ${state.maxRounds} turnos finalizada`;

  document.getElementById('podium-bonus-list').innerHTML = bonuses
    .map((b) => `<div class="bonus-card">${b}</div>`)
    .join('');

  const ordered = winner === 2 ? [p2, p1] : [p1, p2];
  document.getElementById('podium-standings').innerHTML = ordered
    .map(
      (p, idx) => `
      <div class="standing-row ${idx === 0 && winner !== 0 ? 'winner' : ''}">
        <div style="display:flex;align-items:center;gap:10px;">
          <span style="font-size:1.7rem;">${idx === 0 ? '🥇' : '🥈'}</span>
          <span style="font-size:1.7rem;">${p.avatar}</span>
          <strong style="font-family:var(--font-display);font-size:1.1rem;">${p.name}</strong>
        </div>
        <div style="font-weight:800;font-size:1rem;">
          ⭐ ${p.stars} &nbsp; 🪙 ${p.coins}
        </div>
      </div>`
    )
    .join('');

  lastMatchConfig = {
    p1Name: p1.name,
    p2Name: p2.name,
    p1Avatar: p1.avatar,
    p2Avatar: p2.avatar,
    rounds: state.maxRounds,
    starCost: state.starCost,
  };

  Audio.play('fanfare');
  showScreen('podium');
}

document.getElementById('btn-rematch').addEventListener('click', () => {
  Audio.play('fanfare');
  const cfg = lastMatchConfig || Storage.getSettings();
  const match = createInitialMatch(cfg);
  Storage.saveMatch(match);
  showScreen('board');
  boardController.start(match);
});

document.getElementById('btn-podium-home').addEventListener('click', () => {
  Audio.play('click');
  showScreen('home');
});

// Boot
refreshHome();
