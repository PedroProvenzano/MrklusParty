// =====================================================
// Minigame 6: CAZA ESTRELLAS (Star & Bomb Frenzy)
// Catch stars (+1) and gems (+3), dodge bombs (-2) for 25s!
// =====================================================

import { Audio } from '../audio.js';

export const StarCatchMinigame = {
  id: 'starcatch',
  name: 'Caza Estrellas',
  icon: '🌠',
  tag: 'Puntos',
  description: 'Atrapá ⭐ (+1) y 💎 (+3) pero esquivá las 💣 (-2). ¡25 segundos a pura velocidad!',
  controlsText: '◀ IZQ y ▶ DER para atrapar estrellas',
  buttons: [
    { icon: '◀', label: 'IZQ' },
    { icon: '▶', label: 'DER' },
  ],
  duration: 25,

  create(api) {
    let w = api.w;
    let h = api.h;
    let timeLeft = StarCatchMinigame.duration;
    let spawnAcc = 0;

    const players = {
      1: { x: w * 0.5, score: 0, color: '#00e5ff' },
      2: { x: w * 0.5, score: 0, color: '#ff4d8d' },
    };

    const items = [];
    const popups = [];

    api.setScores(0, 0);
    api.setTimer(Math.ceil(timeLeft));

    function spawnMirroredItem() {
      const nx = 0.1 + Math.random() * 0.8;
      const roll = Math.random();
      let kind = { icon: '⭐', pts: 1, r: 15, color: '#ffd43b' };
      if (roll > 0.82) kind = { icon: '💎', pts: 3, r: 15, color: '#38bdf8' };
      else if (roll < 0.25) kind = { icon: '💣', pts: -2, r: 15, color: '#ef4444' };

      const speed = h * (0.36 + Math.random() * 0.16);
      items.push({ target: 1, x: nx * w, y: h * 0.5, vy: speed, ...kind });
      items.push({ target: 2, x: (1 - nx) * w, y: h * 0.5, vy: -speed, ...kind });
    }

    return {
      resize(nw, nh) {
        const rx = w ? nw / w : 1;
        const ry = h ? nh / h : 1;
        w = nw;
        h = nh;
        players[1].x *= rx;
        players[2].x *= rx;
        items.forEach((it) => {
          it.x *= rx;
          it.y *= ry;
        });
      },

      update(dt) {
        timeLeft = Math.max(0, timeLeft - dt);
        api.setTimer(Math.ceil(timeLeft));

        const moveSpd = Math.max(280, w * 0.94);
        const d1 = (api.input.isDown(1, 1) ? 1 : 0) - (api.input.isDown(1, 0) ? 1 : 0);
        const d2 = (api.input.isDown(2, 0) ? 1 : 0) - (api.input.isDown(2, 1) ? 1 : 0);

        players[1].x = Math.max(26, Math.min(w - 26, players[1].x + d1 * moveSpd * dt));
        players[2].x = Math.max(26, Math.min(w - 26, players[2].x + d2 * moveSpd * dt));

        spawnAcc += dt;
        if (spawnAcc >= 0.42) {
          spawnAcc -= 0.42;
          spawnMirroredItem();
        }

        const p1Y = h - 34;
        const p2Y = 34;

        for (let i = items.length - 1; i >= 0; i--) {
          const it = items[i];
          it.y += it.vy * dt;

          const p = players[it.target];
          const py = it.target === 1 ? p1Y : p2Y;
          if (Math.abs(it.x - p.x) < 30 && Math.abs(it.y - py) < 26) {
            p.score = Math.max(0, p.score + it.pts);
            Audio.play(it.pts > 0 ? (it.pts >= 3 ? 'score' : 'coin') : 'wrong');
            popups.push({
              x: p.x,
              y: py + (it.target === 1 ? -20 : 20),
              text: it.pts > 0 ? `+${it.pts}` : `${it.pts}`,
              color: it.color,
              rot: it.target === 2,
              life: 1,
            });
            api.setScores(players[1].score, players[2].score);
            items.splice(i, 1);
            continue;
          }

          if (it.y < -30 || it.y > h + 30) {
            items.splice(i, 1);
          }
        }

        for (let i = popups.length - 1; i >= 0; i--) {
          popups[i].life -= dt * 1.8;
          popups[i].y += (popups[i].rot ? 24 : -24) * dt;
          if (popups[i].life <= 0) popups.splice(i, 1);
        }

        if (timeLeft <= 0) {
          const winner =
            players[1].score > players[2].score
              ? 1
              : players[2].score > players[1].score
              ? 2
              : 0;
          api.finish(winner, `${players[1].score} pts vs ${players[2].score} pts`);
        }
      },

      draw(ctx) {
        ctx.fillStyle = '#0b1029';
        ctx.fillRect(0, 0, w, h);

        // Center rift
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.35)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        // Falling items
        items.forEach((it) => {
          ctx.save();
          ctx.translate(it.x, it.y);
          if (it.target === 2) ctx.rotate(Math.PI);
          ctx.font = '26px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(it.icon, 0, 0);
          ctx.restore();
        });

        // Player catchers
        const drawCatcher = (id, y, rot) => {
          const p = players[id];
          ctx.save();
          ctx.translate(p.x, y);
          if (rot) ctx.rotate(Math.PI);

          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          ctx.roundRect(-28, -8, 56, 20, 10);
          ctx.fill();
          ctx.shadowBlur = 0;

          ctx.font = '22px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(api.players[id].avatar, 0, 1);
          ctx.restore();
        };

        drawCatcher(1, h - 34, false);
        drawCatcher(2, 34, true);

        // Floating score popups
        popups.forEach((pop) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, pop.life);
          ctx.translate(pop.x, pop.y);
          if (pop.rot) ctx.rotate(Math.PI);
          ctx.fillStyle = pop.color;
          ctx.font = '800 18px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(pop.text, 0, 0);
          ctx.restore();
        });
      },

      destroy() {},
    };
  },
};
