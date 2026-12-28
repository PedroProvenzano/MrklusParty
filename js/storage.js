// =====================================================
// Local Storage Persistence (Matches, Stats, Settings)
// =====================================================

const KEYS = {
  MATCH: 'mrklus_party_v1_match',
  STATS: 'mrklus_party_v1_stats',
  SETTINGS: 'mrklus_party_v1_settings',
};

const DEFAULT_SETTINGS = {
  sound: true,
  haptics: true,
  p1Name: 'Jugador 1',
  p2Name: 'Jugador 2',
  p1Avatar: '🐸',
  p2Avatar: '🦊',
  rounds: 10,
  starCost: 10,
};

const DEFAULT_STATS = {
  matchesPlayed: 0,
  minigamesPlayed: 0,
  p1BoardWins: 0,
  p2BoardWins: 0,
  boardTies: 0,
  perMinigame: {}, // { [id]: { plays, p1Wins, p2Wins, ties } }
  history: [], // recent matches
};

function safeRead(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return structuredClone(fallback);
    return { ...structuredClone(fallback), ...JSON.parse(raw) };
  } catch {
    return structuredClone(fallback);
  }
}

function safeWrite(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn('localStorage write failed:', err);
  }
}

export const Storage = {
  // ---- Active Match ----
  saveMatch(matchState) {
    if (!matchState) return;
    safeWrite(KEYS.MATCH, { ...matchState, savedAt: Date.now() });
  },

  loadMatch() {
    try {
      const raw = localStorage.getItem(KEYS.MATCH);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  clearMatch() {
    try {
      localStorage.removeItem(KEYS.MATCH);
    } catch {}
  },

  // ---- Settings & Setup Presets ----
  getSettings() {
    return safeRead(KEYS.SETTINGS, DEFAULT_SETTINGS);
  },

  saveSettings(patch) {
    const current = this.getSettings();
    const next = { ...current, ...patch };
    safeWrite(KEYS.SETTINGS, next);
    return next;
  },

  // ---- Stats & History ----
  getStats() {
    return safeRead(KEYS.STATS, DEFAULT_STATS);
  },

  recordMinigame(id, winner) {
    const stats = this.getStats();
    stats.minigamesPlayed += 1;
    if (!stats.perMinigame[id]) {
      stats.perMinigame[id] = { plays: 0, p1Wins: 0, p2Wins: 0, ties: 0 };
    }
    const entry = stats.perMinigame[id];
    entry.plays += 1;
    if (winner === 1) entry.p1Wins += 1;
    else if (winner === 2) entry.p2Wins += 1;
    else entry.ties += 1;
    safeWrite(KEYS.STATS, stats);
  },

  recordMatch(summary) {
    const stats = this.getStats();
    stats.matchesPlayed += 1;
    if (summary.winner === 1) stats.p1BoardWins += 1;
    else if (summary.winner === 2) stats.p2BoardWins += 1;
    else stats.boardTies += 1;

    stats.history.unshift({
      date: new Date().toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }),
      p1Name: summary.p1Name,
      p2Name: summary.p2Name,
      p1Stars: summary.p1Stars,
      p2Stars: summary.p2Stars,
      p1Coins: summary.p1Coins,
      p2Coins: summary.p2Coins,
      winnerName: summary.winnerName,
      rounds: summary.rounds,
    });
    if (stats.history.length > 20) stats.history.length = 20;
    safeWrite(KEYS.STATS, stats);
  },

  clearStats() {
    safeWrite(KEYS.STATS, DEFAULT_STATS);
  },
};
