// =====================================================
// Minigame 2: CUERDA LOCA (Tug of War)
// Alternate tapping both buttons for maximum pulling power!
// =====================================================

import { Audio } from '../audio.js';

export const TugOfWarMinigame = {
  id: 'tugofwar',
  name: 'Cuerda Loca',
  icon: '🪢',
  tag: 'Velocidad',
  description: '¡Tirá la cuerda hacia tu lado! Alterná tus 2 botones para máxima fuerza.',
  controlsText: 'Alterná ⚡ IZQ y 🔥 DER lo más rápido posible',
  buttons: [
    { icon: '⚡', label: 'TIRAR 1', styleClass: 'alt-gold' },
    { icon: '🔥', label: 'TIRAR 2', styleClass: 'alt-purple' },
  ],

  create(api) {
    let w = api.w;
    let h = api.h;

    // ropePos in [-1, 1]: +1 = P1 wins (bottom), -1 = P2 wins (top)
    let ropePos = 0;
    let ropeVel = 0;
    const lastBtn = { 1: -1, 2: -1 };
    const combo = { 1: 0, 2: 0 };
    const pulse = { 1: 0, 2: 0 };
    const sparks = [];

    function spawnSparks(x, y, color, count = 8) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 140;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    const unsub = api.input.onPress((player, btn) => {
      const alternated = lastBtn[player] !== btn;
      lastBtn[player] = btn;
      const strength = alternated ? 0.058 : 0.018;
      if (alternated) {
        combo[player] = Math.min(20, combo[player] + 1);
      } else {
        combo[player] = 0;
      }
      const bonus = 1 + combo[player] * 0.018;
      const delta = strength * bonus;

      if (player === 1) {
        ropePos += delta;
        ropeVel += 0.35;
        pulse[1] = 1;
        spawnSparks(w * 0.5, h * 0.5 + ropePos * (h * 0.34), '#00e5ff', alternated ? 8 : 3);
      } else {
        ropePos -= delta;
        ropeVel -= 0.35;
        pulse[2] = 1;
        spawnSparks(w * 0.5, h * 0.5 + ropePos * (h * 0.34), '#ff4d8d', alternated ? 8 : 3);
      }

      Audio.play(alternated ? 'hit' : 'wall');
      api.setScores(
        Math.max(0, Math.round((ropePos + 1) * 50)),
        Math.max(0, Math.round((1 - ropePos) * 50))
      );

      if (ropePos >= 1) {
        ropePos = 1;
        api.finish(1, '¡Arrastró la cuerda!');
      } else if (ropePos <= -1) {
        ropePos = -1;
        api.finish(2, '¡Arrastró la cuerda!');
      }
    });

    api.setScores(50, 50);

    return {
      resize(nw, nh) {
        w = nw;
        h = nh;
      },

      update(dt) {
        ropeVel *= Math.pow(0.05, dt);
        pulse[1] = Math.max(0, pulse[1] - dt * 5);
        pulse[2] = Math.max(0, pulse[2] - dt * 5);

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.5;
          if (s.life <= 0) sparks.splice(i, 1);
        }
      },

      draw(ctx) {
        ctx.fillStyle = '#0c1026';
        ctx.fillRect(0, 0, w, h);

        const goalOffset = h * 0.35;
        const p2GoalY = h * 0.5 - goalOffset;
        const p1GoalY = h * 0.5 + goalOffset;
        const knotY = h * 0.5 + ropePos * goalOffset;

        // Goal zones
        ctx.fillStyle = 'rgba(255, 77, 141, 0.16)';
        ctx.fillRect(0, 0, w, p2GoalY);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.16)';
        ctx.fillRect(0, p1GoalY, w, h - p1GoalY);

        // Goal lines
        ctx.strokeStyle = '#ff4d8d';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(0, p2GoalY);
        ctx.lineTo(w, p2GoalY);
        ctx.stroke();

        ctx.strokeStyle = '#00e5ff';
        ctx.beginPath();
        ctx.moveTo(0, p1GoalY);
        ctx.lineTo(w, p1GoalY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Center neutral line
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(w * 0.15, h * 0.5);
        ctx.lineTo(w * 0.85, h * 0.5);
        ctx.stroke();

        // Tension meter on the side
        const barX = w - 22;
        ctx.fillStyle = 'rgba(255,255,255,0.1)';
        ctx.beginPath();
        ctx.roundRect(barX, p2GoalY, 10, goalOffset * 2, 5);
        ctx.fill();

        ctx.fillStyle = ropePos >= 0 ? '#00e5ff' : '#ff4d8d';
        const fillTop = Math.min(h * 0.5, knotY);
        const fillH = Math.abs(knotY - h * 0.5);
        ctx.beginPath();
        ctx.roundRect(barX, fillTop, 10, fillH, 5);
        ctx.fill();

        // Rope braided segments
        const cx = w * 0.5;
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(cx, 24);
        ctx.lineTo(cx, h - 24);
        ctx.stroke();

        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 6;
        ctx.setLineDash([10, 10]);
        ctx.lineDashOffset = -ropePos * 90;
        ctx.beginPath();
        ctx.moveTo(cx, 24);
        ctx.lineTo(cx, h - 24);
        ctx.stroke();
        ctx.setLineDash([]);

        // Player avatars at ends
        const drawAnchor = (y, avatar, color, pScale, rot) => {
          ctx.save();
          ctx.translate(cx, y);
          if (rot) ctx.rotate(Math.PI);
          const r = 24 + pScale * 6;
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fillStyle = '#181e44';
          ctx.fill();
          ctx.lineWidth = 4;
          ctx.strokeStyle = color;
          ctx.stroke();
          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(avatar, 0, 2);
          ctx.restore();
        };

        drawAnchor(36, api.players[2].avatar, '#ff4d8d', pulse[2], true);
        drawAnchor(h - 36, api.players[1].avatar, '#00e5ff', pulse[1], false);

        // Glowing central knot
        ctx.save();
        ctx.shadowColor = '#ffd43b';
        ctx.shadowBlur = 18;
        ctx.fillStyle = '#ffd43b';
        ctx.beginPath();
        ctx.arc(cx, knotY, 17, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
        ctx.restore();

        // Sparks
        sparks.forEach((s) => {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;
      },

      destroy() {
        unsub();
      },
    };
  },
};
