// =====================================================
// Minigame 7: AUTOPISTA TURBO (Classic 4-Lane Car Dodger)
// Dodge traffic across 4 lanes + grab ⚡ to send 🚧 hazards to rival!
// =====================================================

import { Audio } from '../audio.js';

const LANES = 4;
const ENEMY_COLORS = ['#ef4444', '#f59e0b', '#a855f7', '#22c55e', '#f97316'];

export const CarRacerMinigame = {
  id: 'carracer',
  name: 'Autopista Turbo',
  icon: '🏎️',
  tag: 'Clásico',
  category: 'classic',
  description: 'Esquivá autos por 4 carriles durante 35s. ¡Agarrá ⚡ para mandarle un obstáculo al rival!',
  controlsText: 'Tocá ◀ IZQ o ▶ DER para cambiar de carril',
  buttons: [
    { icon: '◀', label: 'CARRIL IZQ' },
    { icon: '▶', label: 'CARRIL DER' },
  ],
  duration: 35,

  create(api) {
    let w = api.w;
    let h = api.h;
    let timeLeft = CarRacerMinigame.duration;
    let elapsed = 0;
    let roadScroll = 0;
    let spawnAcc = 0;
    let shake = { 1: 0, 2: 0 };

    // Player lane 0..3 from each player's OWN left-to-right perspective
    const cars = {
      1: { lane: 1, visualLane: 1, lives: 3, score: 0, invuln: 0, color: '#00e5ff' },
      2: { lane: 1, visualLane: 1, lives: 3, score: 0, invuln: 0, color: '#ff4d8d' },
    };

    // Traffic & pickups: { target: 1|2, lane: 0..3, progress: 0..1 (0 = center rift, 1 = player edge), kind: 'car'|'truck'|'bolt'|'hazard', color }
    const objects = [];
    const popups = [];

    function scoreText(id) {
      return `${'❤️'.repeat(Math.max(0, cars[id].lives))} ${Math.floor(cars[id].score)}`;
    }

    api.setScores(scoreText(1), scoreText(2));
    api.setTimer(Math.ceil(timeLeft));

    // Discrete lane tap switching (classic arcade car game feel!)
    const unsub = api.input.onPress((player, btn) => {
      const c = cars[player];
      if (btn === 0 && c.lane > 0) {
        c.lane -= 1;
        Audio.play('click');
      } else if (btn === 1 && c.lane < LANES - 1) {
        c.lane += 1;
        Audio.play('click');
      }
    });

    function laneCenterX(target, laneFloat) {
      const roadPad = Math.max(20, w * 0.1);
      const roadW = w - roadPad * 2;
      const laneW = roadW / LANES;
      // P1: lane 0 is left; P2 (rotated 180°): lane 0 is screen right (P2's left!)
      if (target === 1) {
        return roadPad + (laneFloat + 0.5) * laneW;
      }
      return w - roadPad - (laneFloat + 0.5) * laneW;
    }

    function spawnWave() {
      // Pick 1 or 2 blocked lanes (always leaving at least 2 safe lanes)
      const count = elapsed > 10 && Math.random() < 0.45 ? 2 : 1;
      const used = new Set();
      while (used.size < count) {
        used.add(Math.floor(Math.random() * LANES));
      }

      const color = ENEMY_COLORS[Math.floor(Math.random() * ENEMY_COLORS.length)];
      const isTruck = Math.random() < 0.25;

      used.forEach((lane) => {
        for (const target of [1, 2]) {
          objects.push({
            target,
            lane,
            progress: 0,
            kind: isTruck ? 'truck' : 'car',
            color,
          });
        }
      });

      // Occasional interactive turbo bolt in a free lane
      if (Math.random() < 0.32) {
        const free = [0, 1, 2, 3].filter((l) => !used.has(l));
        const boltLane = free[Math.floor(Math.random() * free.length)];
        for (const target of [1, 2]) {
          objects.push({
            target,
            lane: boltLane,
            progress: -0.05,
            kind: 'bolt',
            color: '#ffd43b',
          });
        }
      }
    }

    function sendHazardTo(rivalId) {
      const targetLane = cars[rivalId].lane;
      objects.push({
        target: rivalId,
        lane: targetLane,
        progress: 0,
        kind: 'hazard',
        color: '#ff2e63',
      });
      popups.push({
        target: rivalId,
        x: laneCenterX(rivalId, targetLane),
        y: rivalId === 1 ? h * 0.56 : h * 0.44,
        text: '🚧 ¡ATAQUE!',
        color: '#ff6b6b',
        life: 1,
      });
    }

    return {
      resize(nw, nh) {
        w = nw;
        h = nh;
      },

      update(dt) {
        elapsed += dt;
        timeLeft = Math.max(0, timeLeft - dt);
        api.setTimer(Math.ceil(timeLeft));

        const speedFactor = 0.52 + elapsed * 0.017; // progress per second
        roadScroll = (roadScroll + dt * (210 + elapsed * 7)) % 40;

        for (const id of [1, 2]) {
          const c = cars[id];
          c.visualLane += (c.lane - c.visualLane) * Math.min(1, dt * 18);
          c.invuln = Math.max(0, c.invuln - dt);
          c.score += dt * 4;
          shake[id] = Math.max(0, shake[id] - dt * 28);
        }

        const interval = Math.max(0.46, 0.92 - elapsed * 0.015);
        spawnAcc += dt;
        if (spawnAcc >= interval) {
          spawnAcc -= interval;
          spawnWave();
        }

        const playerProg = 0.82;

        for (let i = objects.length - 1; i >= 0; i--) {
          const o = objects[i];
          const spd = o.kind === 'hazard' ? speedFactor * 1.28 : speedFactor;
          o.progress += spd * dt;

          const c = cars[o.target];
          const hitWindow = o.kind === 'truck' ? 0.14 : 0.105;

          if (
            Math.abs(o.progress - playerProg) < hitWindow &&
            Math.abs(c.visualLane - o.lane) < 0.55
          ) {
            if (o.kind === 'bolt') {
              c.score += 15;
              Audio.play('coin');
              const rivalId = o.target === 1 ? 2 : 1;
              sendHazardTo(rivalId);
              popups.push({
                target: o.target,
                x: laneCenterX(o.target, c.lane),
                y: o.target === 1 ? h * 0.85 : h * 0.15,
                text: '⚡ +15 & 🚧!',
                color: '#ffd43b',
                life: 1,
              });
              objects.splice(i, 1);
              continue;
            } else if (c.invuln <= 0) {
              c.lives -= 1;
              c.invuln = 1.1;
              shake[o.target] = 8;
              Audio.play('bump');
              objects.splice(i, 1);
              api.setScores(scoreText(1), scoreText(2));

              if (c.lives <= 0) {
                const winner = o.target === 1 ? 2 : 1;
                api.finish(winner, '¡Llegó más lejos en la autopista!');
                return;
              }
              continue;
            }
          }

          if (o.progress > 1.18) {
            objects.splice(i, 1);
          }
        }

        for (let i = popups.length - 1; i >= 0; i--) {
          popups[i].life -= dt * 1.4;
          if (popups[i].life <= 0) popups.splice(i, 1);
        }

        api.setScores(scoreText(1), scoreText(2));

        if (timeLeft <= 0) {
          const s1 = cars[1].lives * 1000 + cars[1].score;
          const s2 = cars[2].lives * 1000 + cars[2].score;
          const winner = s1 > s2 ? 1 : s2 > s1 ? 2 : 0;
          api.finish(winner, `${Math.floor(cars[1].score)} pts vs ${Math.floor(cars[2].score)} pts`);
        }
      },

      draw(ctx) {
        const roadPad = Math.max(20, w * 0.1);
        const roadW = w - roadPad * 2;
        const laneW = roadW / LANES;
        const halfH = h * 0.5;

        // Grass/side shoulders
        ctx.fillStyle = '#0e172a';
        ctx.fillRect(0, 0, w, h);

        // Asphalt highway
        ctx.fillStyle = '#1e2438';
        ctx.fillRect(roadPad, 0, roadW, h);

        // Guard rails
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(roadPad - 4, 0, 4, h);
        ctx.fillRect(w - roadPad, 0, 4, h);

        // Scrolling lane dashes for each half (moving outward from center!)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 2;
        ctx.setLineDash([18, 22]);

        // Bottom half (P1: scrolls downward)
        ctx.save();
        ctx.beginPath();
        ctx.rect(roadPad, halfH, roadW, halfH);
        ctx.clip();
        ctx.lineDashOffset = -roadScroll;
        for (let l = 1; l < LANES; l++) {
          const lx = roadPad + l * laneW;
          ctx.beginPath();
          ctx.moveTo(lx, halfH);
          ctx.lineTo(lx, h);
          ctx.stroke();
        }
        ctx.restore();

        // Top half (P2: scrolls upward)
        ctx.save();
        ctx.beginPath();
        ctx.rect(roadPad, 0, roadW, halfH);
        ctx.clip();
        ctx.lineDashOffset = roadScroll;
        for (let l = 1; l < LANES; l++) {
          const lx = roadPad + l * laneW;
          ctx.beginPath();
          ctx.moveTo(lx, 0);
          ctx.lineTo(lx, halfH);
          ctx.stroke();
        }
        ctx.restore();
        ctx.setLineDash([]);

        // Helper to draw sleek top-down arcade car
        const drawCar = (x, y, cw, ch, color, facingDown, isPlayer = false) => {
          ctx.save();
          ctx.translate(x, y);
          if (facingDown) ctx.rotate(Math.PI);

          // Tires
          ctx.fillStyle = '#090b12';
          ctx.fillRect(-cw / 2 - 2, -ch * 0.34, 4, ch * 0.22);
          ctx.fillRect(cw / 2 - 2, -ch * 0.34, 4, ch * 0.22);
          ctx.fillRect(-cw / 2 - 2, ch * 0.12, 4, ch * 0.22);
          ctx.fillRect(cw / 2 - 2, ch * 0.12, 4, ch * 0.22);

          // Chassis
          if (isPlayer) {
            ctx.shadowColor = color;
            ctx.shadowBlur = 12;
          }
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.roundRect(-cw / 2, -ch / 2, cw, ch, 8);
          ctx.fill();
          ctx.shadowBlur = 0;

          // Windshield & roof
          ctx.fillStyle = 'rgba(10, 16, 36, 0.72)';
          ctx.beginPath();
          ctx.roundRect(-cw * 0.34, -ch * 0.22, cw * 0.68, ch * 0.38, 4);
          ctx.fill();

          // Headlights
          ctx.fillStyle = '#fef08a';
          ctx.fillRect(-cw * 0.35, -ch / 2 + 1, cw * 0.2, 4);
          ctx.fillRect(cw * 0.15, -ch / 2 + 1, cw * 0.2, 4);
          ctx.restore();
        };

        const carW = Math.min(laneW * 0.66, 36);
        const carH = Math.min(halfH * 0.2, 46);

        // Draw incoming traffic & pickups
        objects.forEach((o) => {
          if (o.progress < 0) return;
          const x = laneCenterX(o.target, o.lane);
          const y = o.target === 1 ? halfH + o.progress * halfH : halfH - o.progress * halfH;

          if (o.kind === 'bolt') {
            ctx.save();
            ctx.translate(x, y);
            if (o.target === 2) ctx.rotate(Math.PI);
            ctx.fillStyle = 'rgba(255, 212, 59, 0.25)';
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.font = '22px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡', 0, 1);
            ctx.restore();
          } else if (o.kind === 'hazard') {
            ctx.save();
            ctx.translate(x, y);
            if (o.target === 2) ctx.rotate(Math.PI);
            ctx.fillStyle = 'rgba(255, 46, 99, 0.35)';
            ctx.beginPath();
            ctx.roundRect(-carW * 0.52, -14, carW * 1.04, 28, 6);
            ctx.fill();
            ctx.font = '22px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🚧', 0, 1);
            ctx.restore();
          } else {
            const oh = o.kind === 'truck' ? carH * 1.38 : carH;
            // Enemy cars face the player (same direction as oncoming)
            drawCar(x, y, carW, oh, o.color, o.target === 1, false);
          }
        });

        // Draw Player Cars
        for (const id of [1, 2]) {
          const c = cars[id];
          if (c.invuln > 0 && Math.floor(c.invuln * 14) % 2 === 0) continue;
          const sx = (Math.random() - 0.5) * shake[id];
          const x = laneCenterX(id, c.visualLane) + sx;
          const y = id === 1 ? halfH + 0.82 * halfH : halfH - 0.82 * halfH;
          drawCar(x, y, carW, carH, c.color, id === 2, true);
        }

        // Center Highway Overpass Divider
        ctx.fillStyle = '#0b0f22';
        ctx.fillRect(0, halfH - 6, w, 12);
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(roadPad, halfH);
        ctx.lineTo(w - roadPad, halfH);
        ctx.stroke();

        // Floating popups
        popups.forEach((p) => {
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          if (p.target === 2) ctx.rotate(Math.PI);
          ctx.fillStyle = p.color;
          ctx.font = '800 15px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.text, 0, 0);
          ctx.restore();
        });
      },

      destroy() {
        unsub();
      },
    };
  },
};
