// =====================================================
// Minigame 5: LLUVIA CÓSMICA (Mirrored Meteor Dodge)
// Identical waves shoot from the center to both halves!
// =====================================================

import { Audio } from '../audio.js';

export const MeteorsMinigame = {
  id: 'meteors',
  name: 'Lluvia Cósmica',
  icon: '☄️',
  tag: 'Supervivencia',
  description: 'Esquivá los meteoros durante 30s. Tenés 3 vidas. ¡Las oleadas son iguales para ambos!',
  controlsText: '◀ IZQ y ▶ DER para esquivar los meteoros',
  buttons: [
    { icon: '◀', label: 'IZQ' },
    { icon: '▶', label: 'DER' },
  ],
  duration: 30,

  create(api) {
    let w = api.w;
    let h = api.h;
    let timeLeft = MeteorsMinigame.duration;
    let elapsed = 0;
    let spawnAcc = 0;

    const ships = {
      1: { x: w * 0.5, lives: 3, invuln: 0, color: '#00e5ff' },
      2: { x: w * 0.5, lives: 3, invuln: 0, color: '#ff4d8d' },
    };

    const meteors = [];
    const stars = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1 + Math.random() * 2,
    }));

    api.setScores('❤️❤️❤️', '❤️❤️❤️');
    api.setTimer(Math.ceil(timeLeft));

    function heartsStr(n) {
      return '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, 3 - n));
    }

    function spawnMirroredPair() {
      const nx = 0.08 + Math.random() * 0.84;
      const r = 11 + Math.random() * 7;
      const speed = (h * 0.34) + elapsed * (h * 0.015);
      // For P1 (bottom): shoots downward at nx
      meteors.push({ target: 1, x: nx * w, y: h * 0.5, vy: speed, r, rot: Math.random() * 6 });
      // For P2 (top, rotated): shoots upward at mirrored (1 - nx) so left/right matches!
      meteors.push({ target: 2, x: (1 - nx) * w, y: h * 0.5, vy: -speed, r, rot: Math.random() * 6 });
    }

    return {
      resize(nw, nh) {
        const rx = w ? nw / w : 1;
        const ry = h ? nh / h : 1;
        w = nw;
        h = nh;
        ships[1].x *= rx;
        ships[2].x *= rx;
        meteors.forEach((m) => {
          m.x *= rx;
          m.y *= ry;
        });
      },

      update(dt) {
        elapsed += dt;
        timeLeft = Math.max(0, timeLeft - dt);
        api.setTimer(Math.ceil(timeLeft));

        const moveSpd = Math.max(250, w * 0.86);
        const d1 = (api.input.isDown(1, 1) ? 1 : 0) - (api.input.isDown(1, 0) ? 1 : 0);
        const d2 = (api.input.isDown(2, 0) ? 1 : 0) - (api.input.isDown(2, 1) ? 1 : 0);

        ships[1].x = Math.max(22, Math.min(w - 22, ships[1].x + d1 * moveSpd * dt));
        ships[2].x = Math.max(22, Math.min(w - 22, ships[2].x + d2 * moveSpd * dt));
        ships[1].invuln = Math.max(0, ships[1].invuln - dt);
        ships[2].invuln = Math.max(0, ships[2].invuln - dt);

        // Spawn frequency ramps up
        const interval = Math.max(0.24, 0.72 - elapsed * 0.016);
        spawnAcc += dt;
        if (spawnAcc >= interval) {
          spawnAcc -= interval;
          spawnMirroredPair();
        }

        const p1Y = h - 34;
        const p2Y = 34;
        const shipR = 16;

        for (let i = meteors.length - 1; i >= 0; i--) {
          const m = meteors[i];
          m.y += m.vy * dt;
          m.rot += dt * 4;

          const s = ships[m.target];
          const sy = m.target === 1 ? p1Y : p2Y;
          if (s.invuln <= 0 && Math.hypot(m.x - s.x, m.y - sy) < m.r + shipR) {
            s.lives -= 1;
            s.invuln = 1.0;
            meteors.splice(i, 1);
            Audio.play('bump');
            api.setScores(heartsStr(ships[1].lives), heartsStr(ships[2].lives));
            if (s.lives <= 0) {
              const winner = m.target === 1 ? 2 : 1;
              api.finish(winner, '¡Sobrevivió a la lluvia!');
              return;
            }
            continue;
          }

          if (m.y < -30 || m.y > h + 30) {
            meteors.splice(i, 1);
          }
        }

        if (timeLeft <= 0) {
          const winner =
            ships[1].lives > ships[2].lives ? 1 : ships[2].lives > ships[1].lives ? 2 : 0;
          api.finish(winner, `${ships[1].lives}❤️ vs ${ships[2].lives}❤️`);
        }
      },

      draw(ctx) {
        ctx.fillStyle = '#070a1c';
        ctx.fillRect(0, 0, w, h);

        // Background stars
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        stars.forEach((st) => {
          ctx.fillRect(st.x * w, st.y * h, st.s, st.s);
        });

        // Center cosmic rift
        const grad = ctx.createLinearGradient(0, h / 2 - 14, 0, h / 2 + 14);
        grad.addColorStop(0, 'rgba(157, 80, 255, 0)');
        grad.addColorStop(0.5, 'rgba(157, 80, 255, 0.55)');
        grad.addColorStop(1, 'rgba(157, 80, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, h / 2 - 14, w, 28);

        // Meteors
        meteors.forEach((m) => {
          ctx.save();
          ctx.translate(m.x, m.y);
          // Flame tail
          ctx.fillStyle = 'rgba(255, 115, 0, 0.45)';
          ctx.beginPath();
          ctx.arc(0, m.vy > 0 ? -m.r * 0.9 : m.r * 0.9, m.r * 0.72, 0, Math.PI * 2);
          ctx.fill();

          ctx.rotate(m.rot);
          ctx.fillStyle = '#ff6b35';
          ctx.strokeStyle = '#ffd166';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, m.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Ships
        const drawShip = (id, y, rot) => {
          const s = ships[id];
          if (s.invuln > 0 && Math.floor(s.invuln * 14) % 2 === 0) return;
          ctx.save();
          ctx.translate(s.x, y);
          if (rot) ctx.rotate(Math.PI);

          ctx.shadowColor = s.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = '#141a3d';
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(0, 0, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          ctx.font = '22px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(api.players[id].avatar, 0, 1);
          ctx.restore();
        };

        drawShip(1, h - 34, false);
        drawShip(2, 34, true);
      },

      destroy() {},
    };
  },
};
