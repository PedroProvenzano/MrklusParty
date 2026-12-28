// =====================================================
// Minigame 9: TRON NEÓN (Shared-Arena Light Cycles)
// Direct PvP! Turn left/right 90° and trap your rival with your trail!
// =====================================================

import { Audio } from '../audio.js';

export const TronMinigame = {
  id: 'tron',
  name: 'Tron Neón',
  icon: '🐍',
  tag: 'PvP Directo',
  category: 'pvp',
  description: 'Encerrá a tu rival con tu estela neón sin chocar paredes ni líneas. ¡Primero a 3 rondas!',
  controlsText: '↺ GIRAR IZQ y ↻ GIRAR DER (relativo a tu moto)',
  buttons: [
    { icon: '↺', label: 'GIRAR IZQ', styleClass: 'alt-purple' },
    { icon: '↻', label: 'GIRAR DER', styleClass: 'alt-gold' },
  ],
  targetScore: 3,

  create(api) {
    let w = api.w;
    let h = api.h;
    const scores = { 1: 0, 2: 0 };

    const COLS = 30;
    let ROWS = 42;
    let grid = [];
    let stepAcc = 0;
    let roundElapsed = 0;
    let roundPause = 0;
    let roundMsg = '';
    const sparks = [];

    const bikes = {
      1: { x: 0, y: 0, dx: 0, dy: -1, queue: [], color: '#00e5ff', trail: [] },
      2: { x: 0, y: 0, dx: 0, dy: 1, queue: [], color: '#ff4d8d', trail: [] },
    };

    function computeRows() {
      const cell = w / COLS;
      ROWS = Math.max(26, Math.min(54, Math.floor(h / cell)));
    }

    function resetRound(msg = '') {
      computeRows();
      grid = Array.from({ length: ROWS }, () => new Uint8Array(COLS));
      roundElapsed = 0;
      stepAcc = 0;
      roundPause = msg ? 0.95 : 0.45;
      roundMsg = msg;

      const cx = Math.floor(COLS / 2);
      bikes[1] = {
        x: cx,
        y: ROWS - 6,
        dx: 0,
        dy: -1,
        queue: [],
        color: '#00e5ff',
        trail: [{ x: cx, y: ROWS - 6 }],
      };
      bikes[2] = {
        x: cx,
        y: 5,
        dx: 0,
        dy: 1,
        queue: [],
        color: '#ff4d8d',
        trail: [{ x: cx, y: 5 }],
      };
      grid[bikes[1].y][bikes[1].x] = 1;
      grid[bikes[2].y][bikes[2].x] = 2;
    }

    function spawnExplosion(gx, gy, color) {
      const cell = Math.min(w / COLS, h / ROWS);
      const ox = (w - COLS * cell) * 0.5;
      const oy = (h - ROWS * cell) * 0.5;
      const px = ox + (gx + 0.5) * cell;
      const py = oy + (gy + 0.5) * cell;
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 180;
        sparks.push({ x: px, y: py, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    // Relative left/right turning is 100% symmetric under 180° rotation!
    const unsub = api.input.onPress((player, btn) => {
      const b = bikes[player];
      if (b.queue.length < 2) {
        b.queue.push(btn === 0 ? 'L' : 'R');
        Audio.play('click');
      }
    });

    resetRound('');
    api.setScores(0, 0);

    return {
      resize(nw, nh) {
        w = nw;
        h = nh;
      },

      update(dt) {
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.1;
          if (s.life <= 0) sparks.splice(i, 1);
        }

        if (roundPause > 0) {
          roundPause -= dt;
          return;
        }
        roundMsg = '';
        roundElapsed += dt;

        // Smooth speed ramp from ~11 cells/sec to ~18 cells/sec
        const stepInterval = Math.max(0.056, 0.092 - roundElapsed * 0.0022);
        stepAcc += dt;

        while (stepAcc >= stepInterval) {
          stepAcc -= stepInterval;

          // Apply queued turns
          for (const id of [1, 2]) {
            const b = bikes[id];
            if (b.queue.length > 0) {
              const turn = b.queue.shift();
              if (turn === 'L') {
                // 90° counter-clockwise in screen coords = driver's left
                const ndx = b.dy;
                const ndy = -b.dx;
                b.dx = ndx;
                b.dy = ndy;
              } else {
                // 90° clockwise = driver's right
                const ndx = -b.dy;
                const ndy = b.dx;
                b.dx = ndx;
                b.dy = ndy;
              }
            }
          }

          const n1 = { x: bikes[1].x + bikes[1].dx, y: bikes[1].y + bikes[1].dy };
          const n2 = { x: bikes[2].x + bikes[2].dx, y: bikes[2].y + bikes[2].dy };

          const outOrHit = (p) =>
            p.x < 0 || p.x >= COLS || p.y < 0 || p.y >= ROWS || grid[p.y][p.x] !== 0;

          const headOn = n1.x === n2.x && n1.y === n2.y;
          const dead1 = headOn || outOrHit(n1);
          const dead2 = headOn || outOrHit(n2);

          if (dead1 || dead2) {
            if (dead1) spawnExplosion(bikes[1].x, bikes[1].y, '#00e5ff');
            if (dead2) spawnExplosion(bikes[2].x, bikes[2].y, '#ff4d8d');
            Audio.play('bump');

            if (dead1 && !dead2) {
              scores[2] += 1;
              api.setScores(scores[1], scores[2]);
              if (scores[2] >= TronMinigame.targetScore) {
                api.finish(2, `${scores[1]} - ${scores[2]}`);
                return;
              }
              resetRound(`¡Punto ${api.players[2].avatar}!`);
            } else if (dead2 && !dead1) {
              scores[1] += 1;
              api.setScores(scores[1], scores[2]);
              if (scores[1] >= TronMinigame.targetScore) {
                api.finish(1, `${scores[1]} - ${scores[2]}`);
                return;
              }
              resetRound(`¡Punto ${api.players[1].avatar}!`);
            } else {
              resetRound('💥 ¡Choque doble!');
            }
            return;
          }

          bikes[1].x = n1.x;
          bikes[1].y = n1.y;
          bikes[2].x = n2.x;
          bikes[2].y = n2.y;
          grid[n1.y][n1.x] = 1;
          grid[n2.y][n2.x] = 2;
          bikes[1].trail.push(n1);
          bikes[2].trail.push(n2);
        }
      },

      draw(ctx) {
        ctx.fillStyle = '#050814';
        ctx.fillRect(0, 0, w, h);

        const cell = Math.min(w / COLS, h / ROWS);
        const bw = COLS * cell;
        const bh = ROWS * cell;
        const ox = (w - bw) * 0.5;
        const oy = (h - bh) * 0.5;

        // Subtle Tron grid
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.lineWidth = 1;
        for (let c = 0; c <= COLS; c += 2) {
          ctx.beginPath();
          ctx.moveTo(ox + c * cell, oy);
          ctx.lineTo(ox + c * cell, oy + bh);
          ctx.stroke();
        }
        for (let r = 0; r <= ROWS; r += 2) {
          ctx.beginPath();
          ctx.moveTo(ox, oy + r * cell);
          ctx.lineTo(ox + bw, oy + r * cell);
          ctx.stroke();
        }

        // Neon arena border
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(ox, oy, bw, bh);

        // Draw trails
        for (const id of [1, 2]) {
          const b = bikes[id];
          if (b.trail.length < 1) continue;
          ctx.save();
          ctx.strokeStyle = b.color;
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 10;
          ctx.lineWidth = Math.max(4, cell * 0.72);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.beginPath();
          b.trail.forEach((pt, idx) => {
            const px = ox + (pt.x + 0.5) * cell;
            const py = oy + (pt.y + 0.5) * cell;
            if (idx === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          });
          ctx.stroke();

          // Bright bike head
          const hx = ox + (b.x + 0.5) * cell;
          const hy = oy + (b.y + 0.5) * cell;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(hx, hy, cell * 0.52, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Sparks
        sparks.forEach((s) => {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        // Round message (mirrored for both halves)
        if (roundMsg) {
          const drawMsg = (y, rot) => {
            ctx.save();
            ctx.translate(w / 2, y);
            if (rot) ctx.rotate(Math.PI);
            ctx.fillStyle = '#ffd43b';
            ctx.font = '700 22px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(roundMsg, 0, 0);
            ctx.restore();
          };
          drawMsg(h * 0.28, true);
          drawMsg(h * 0.72, false);
        }
      },

      destroy() {
        unsub();
      },
    };
  },
};
