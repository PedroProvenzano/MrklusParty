// =====================================================
// Minigame 3: CHOQUE SUMO (Bumper Ring Arena)
// Hold button 1 to spin, press button 2 to dash! Best of 3!
// =====================================================

import { Audio } from '../audio.js';

export const SumoMinigame = {
  id: 'sumo',
  name: 'Choque Sumo',
  icon: '🥊',
  tag: 'Física',
  description: 'Empujá a tu rival fuera del ring neón. ¡Al mejor de 3 rondas!',
  controlsText: '↺ GIRAR para apuntar • 🚀 IMPULSO para embestir',
  buttons: [
    { icon: '↺', label: 'GIRAR', styleClass: 'alt-purple' },
    { icon: '🚀', label: 'IMPULSO', styleClass: 'alt-gold' },
  ],

  create(api) {
    let w = api.w;
    let h = api.h;
    const scores = { 1: 0, 2: 0 };
    let roundPause = 0;
    let shake = 0;
    const rings = [];
    const sparks = [];

    const ringRadius = () => Math.min(w, h) * 0.43;
    const botRadius = () => Math.max(18, Math.min(w, h) * 0.068);

    const bots = {
      1: { x: 0, y: 0, vx: 0, vy: 0, angle: -Math.PI / 2, dashCd: 0, dashing: 0, color: '#00e5ff' },
      2: { x: 0, y: 0, vx: 0, vy: 0, angle: Math.PI / 2, dashCd: 0, dashing: 0, color: '#ff4d8d' },
    };

    function resetRound() {
      const r = ringRadius();
      bots[1] = {
        x: w * 0.5,
        y: h * 0.5 + r * 0.48,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        dashCd: 0,
        dashing: 0,
        color: '#00e5ff',
      };
      bots[2] = {
        x: w * 0.5,
        y: h * 0.5 - r * 0.48,
        vx: 0,
        vy: 0,
        angle: Math.PI / 2,
        dashCd: 0,
        dashing: 0,
        color: '#ff4d8d',
      };
      roundPause = 0.45;
    }

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 190;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    const unsub = api.input.onPress((player, btn) => {
      if (roundPause > 0) return;
      if (btn === 1) {
        const b = bots[player];
        if (b.dashCd <= 0) {
          const power = Math.max(320, Math.min(w, h) * 1.15);
          b.vx += Math.cos(b.angle) * power;
          b.vy += Math.sin(b.angle) * power;
          b.dashCd = 0.55;
          b.dashing = 0.24;
          Audio.play('dash');
          spawnSparks(
            b.x - Math.cos(b.angle) * botRadius(),
            b.y - Math.sin(b.angle) * botRadius(),
            b.color,
            10
          );
        }
      }
    });

    resetRound();
    api.setScores(0, 0);

    return {
      resize(nw, nh) {
        const cxOld = w * 0.5;
        const cyOld = h * 0.5;
        w = nw;
        h = nh;
        for (const id of [1, 2]) {
          bots[id].x = w * 0.5 + (bots[id].x - cxOld);
          bots[id].y = h * 0.5 + (bots[id].y - cyOld);
        }
      },

      update(dt) {
        shake = Math.max(0, shake - dt * 30);

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.2;
          if (s.life <= 0) sparks.splice(i, 1);
        }
        for (let i = rings.length - 1; i >= 0; i--) {
          rings[i].r += dt * 260;
          rings[i].life -= dt * 2.5;
          if (rings[i].life <= 0) rings.splice(i, 1);
        }

        if (roundPause > 0) {
          roundPause -= dt;
          return;
        }

        const br = botRadius();
        const rr = ringRadius();

        for (const id of [1, 2]) {
          const b = bots[id];
          const rotSpeed = api.input.isDown(id, 0) ? 5.6 : 1.5;
          b.angle += rotSpeed * dt;
          b.dashCd = Math.max(0, b.dashCd - dt);
          b.dashing = Math.max(0, b.dashing - dt);

          // Gentle forward drift when holding dash button after cooldown
          if (api.input.isDown(id, 1) && b.dashCd <= 0) {
            const power = Math.max(320, Math.min(w, h) * 1.15);
            b.vx += Math.cos(b.angle) * power;
            b.vy += Math.sin(b.angle) * power;
            b.dashCd = 0.55;
            b.dashing = 0.24;
            Audio.play('dash');
          }

          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Friction
          const drag = Math.pow(0.06, dt);
          b.vx *= drag;
          b.vy *= drag;
        }

        // Bot vs Bot elastic collision with dash bonus!
        const b1 = bots[1];
        const b2 = bots[2];
        const dx = b2.x - b1.x;
        const dy = b2.y - b1.y;
        const dist = Math.hypot(dx, dy) || 0.001;
        const minDist = br * 2;

        if (dist < minDist) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = minDist - dist;
          b1.x -= nx * (overlap * 0.5);
          b1.y -= ny * (overlap * 0.5);
          b2.x += nx * (overlap * 0.5);
          b2.y += ny * (overlap * 0.5);

          const rvx = b2.vx - b1.vx;
          const rvy = b2.vy - b1.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const impulse = -1.65 * velAlongNormal;
            const bonus1 = b1.dashing > 0 ? 1.65 : 1.0;
            const bonus2 = b2.dashing > 0 ? 1.65 : 1.0;

            b1.vx -= impulse * nx * bonus2;
            b1.vy -= impulse * ny * bonus2;
            b2.vx += impulse * nx * bonus1;
            b2.vy += impulse * ny * bonus1;

            const mx = (b1.x + b2.x) * 0.5;
            const my = (b1.y + b2.y) * 0.5;
            rings.push({ x: mx, y: my, r: 10, life: 1 });
            spawnSparks(mx, my, '#ffd43b', 16);
            shake = 10;
            Audio.play('bump');
          }
        }

        // Check Ring-Out
        const cx = w * 0.5;
        const cy = h * 0.5;
        const d1Out = Math.hypot(b1.x - cx, b1.y - cy) > rr + br * 0.25;
        const d2Out = Math.hypot(b2.x - cx, b2.y - cy) > rr + br * 0.25;

        if (d1Out || d2Out) {
          if (d1Out && !d2Out) {
            scores[2] += 1;
            spawnSparks(b1.x, b1.y, '#ff4d8d', 26);
          } else if (d2Out && !d1Out) {
            scores[1] += 1;
            spawnSparks(b2.x, b2.y, '#00e5ff', 26);
          }
          Audio.play('score');
          shake = 12;
          api.setScores(scores[1], scores[2]);

          if (scores[1] >= 2) {
            api.finish(1, `${scores[1]} - ${scores[2]}`);
          } else if (scores[2] >= 2) {
            api.finish(2, `${scores[1]} - ${scores[2]}`);
          } else {
            resetRound();
          }
        }
      },

      draw(ctx) {
        ctx.save();
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        // Abyss background
        ctx.fillStyle = '#070917';
        ctx.fillRect(0, 0, w, h);

        const cx = w * 0.5;
        const cy = h * 0.5;
        const rr = ringRadius();
        const br = botRadius();

        // Arena platform
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        const grad = ctx.createRadialGradient(cx, cy, rr * 0.1, cx, cy, rr);
        grad.addColorStop(0, '#222a5e');
        grad.addColorStop(0.82, '#161b40');
        grad.addColorStop(1, '#3b1847');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#ff5252';
        ctx.stroke();

        // Inner dojo markings
        ctx.beginPath();
        ctx.arc(cx, cy, rr * 0.78, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(cx - rr * 0.78, cy);
        ctx.lineTo(cx + rr * 0.78, cy);
        ctx.stroke();
        ctx.restore();

        // Shockwaves
        rings.forEach((rg) => {
          ctx.strokeStyle = `rgba(255, 212, 59, ${rg.life})`;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
          ctx.stroke();
        });

        // Draw Sumo Bots
        for (const id of [1, 2]) {
          const b = bots[id];
          ctx.save();
          ctx.translate(b.x, b.y);

          // Aiming arrow
          ctx.save();
          ctx.rotate(b.angle);
          ctx.fillStyle = b.dashCd <= 0 ? '#ffd43b' : 'rgba(255,255,255,0.35)';
          ctx.beginPath();
          ctx.moveTo(br + 14, 0);
          ctx.lineTo(br + 2, -8);
          ctx.lineTo(br + 2, 8);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Glow when dashing
          if (b.dashing > 0) {
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 20;
          }

          // Body disc
          ctx.beginPath();
          ctx.arc(0, 0, br, 0, Math.PI * 2);
          ctx.fillStyle = '#121633';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = b.color;
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Avatar
          if (id === 2) ctx.rotate(Math.PI);
          ctx.font = `${Math.round(br * 1.15)}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(api.players[id].avatar, 0, 2);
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
        ctx.restore();
      },

      destroy() {
        unsub();
      },
    };
  },
};
