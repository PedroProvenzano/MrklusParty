// =====================================================
// Minigame 10: DUELO ESPACIAL (2-Button PvP Dogfight)
// Direct PvP! Ships auto-fly — hold ↺ to turn, tap 💥 to shoot!
// Shots bounce once off walls. First to 3 kills wins!
// =====================================================

import { Audio } from '../audio.js';

export const SpaceDuelMinigame = {
  id: 'spaceduel',
  name: 'Duelo Espacial',
  icon: '🚀',
  tag: 'PvP Directo',
  category: 'pvp',
  description: 'Combate de naves 1v1 en la misma arena. ¡Tus disparos rebotan 1 vez en las paredes! A 3 bajas.',
  controlsText: 'Mantené ↺ GIRAR para doblar • Tocá 💥 DISPARO para atacar',
  buttons: [
    { icon: '↺', label: 'GIRAR', styleClass: 'alt-purple' },
    { icon: '💥', label: 'DISPARO', styleClass: 'alt-gold' },
  ],
  targetScore: 3,

  create(api) {
    let w = api.w;
    let h = api.h;
    const scores = { 1: 0, 2: 0 };
    let roundPause = 0;
    let shake = 0;

    const bullets = [];
    const sparks = [];
    const stars = Array.from({ length: 34 }, () => ({
      x: Math.random(),
      y: Math.random(),
      s: 1 + Math.random() * 1.8,
    }));

    // Two central asteroid cover pillars
    const obstacles = [
      { nx: 0.30, ny: 0.50, r: 22 },
      { nx: 0.70, ny: 0.50, r: 22 },
    ];

    const ships = {
      1: { x: 0, y: 0, angle: -Math.PI / 2, ammo: 3, reload: 0, fireCd: 0, color: '#00e5ff' },
      2: { x: 0, y: 0, angle: Math.PI / 2, ammo: 3, reload: 0, fireCd: 0, color: '#ff4d8d' },
    };

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 200;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    function resetRound() {
      bullets.length = 0;
      ships[1] = {
        x: w * 0.5,
        y: h * 0.84,
        angle: -Math.PI / 2,
        ammo: 3,
        reload: 0,
        fireCd: 0,
        color: '#00e5ff',
      };
      ships[2] = {
        x: w * 0.5,
        y: h * 0.16,
        angle: Math.PI / 2,
        ammo: 3,
        reload: 0,
        fireCd: 0,
        color: '#ff4d8d',
      };
      roundPause = 0.55;
    }

    const unsub = api.input.onPress((player, btn) => {
      if (roundPause > 0 || btn !== 1) return;
      const s = ships[player];
      if (s.ammo > 0 && s.fireCd <= 0) {
        s.ammo -= 1;
        s.fireCd = 0.18;
        const bSpd = Math.max(330, Math.min(w, h) * 0.98);
        bullets.push({
          owner: player,
          x: s.x + Math.cos(s.angle) * 20,
          y: s.y + Math.sin(s.angle) * 20,
          vx: Math.cos(s.angle) * bSpd,
          vy: Math.sin(s.angle) * bSpd,
          bounces: 1,
          life: 2.2,
          color: s.color,
        });
        Audio.play('dash');
      }
    });

    resetRound();
    api.setScores(0, 0);

    return {
      resize(nw, nh) {
        const rx = w ? nw / w : 1;
        const ry = h ? nh / h : 1;
        w = nw;
        h = nh;
        for (const id of [1, 2]) {
          ships[id].x *= rx;
          ships[id].y *= ry;
        }
        bullets.forEach((b) => {
          b.x *= rx;
          b.y *= ry;
        });
      },

      update(dt) {
        shake = Math.max(0, shake - dt * 28);
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
          sp.life -= dt * 2.1;
          if (sp.life <= 0) sparks.splice(i, 1);
        }

        if (roundPause > 0) {
          roundPause -= dt;
          return;
        }

        const shipSpd = Math.max(135, Math.min(w, h) * 0.36);
        const shipR = 14;

        for (const id of [1, 2]) {
          const s = ships[id];
          if (api.input.isDown(id, 0)) {
            s.angle += 4.3 * dt;
          }
          s.fireCd = Math.max(0, s.fireCd - dt);
          if (s.ammo < 3) {
            s.reload += dt;
            if (s.reload >= 0.85) {
              s.reload = 0;
              s.ammo += 1;
            }
          }

          s.x += Math.cos(s.angle) * shipSpd * dt;
          s.y += Math.sin(s.angle) * shipSpd * dt;

          // Wall bounce steering
          if (s.x < shipR + 6) {
            s.x = shipR + 6;
            s.angle = Math.atan2(Math.sin(s.angle), Math.abs(Math.cos(s.angle)));
          } else if (s.x > w - shipR - 6) {
            s.x = w - shipR - 6;
            s.angle = Math.atan2(Math.sin(s.angle), -Math.abs(Math.cos(s.angle)));
          }
          if (s.y < shipR + 6) {
            s.y = shipR + 6;
            s.angle = Math.atan2(Math.abs(Math.sin(s.angle)), Math.cos(s.angle));
          } else if (s.y > h - shipR - 6) {
            s.y = h - shipR - 6;
            s.angle = Math.atan2(-Math.abs(Math.sin(s.angle)), Math.cos(s.angle));
          }

          // Slide around asteroid cover pillars
          for (const ob of obstacles) {
            const ox = ob.nx * w;
            const oy = ob.ny * h;
            const dx = s.x - ox;
            const dy = s.y - oy;
            const dist = Math.hypot(dx, dy) || 0.001;
            const minD = shipR + ob.r;
            if (dist < minD) {
              const nx = dx / dist;
              const ny = dy / dist;
              s.x = ox + nx * minD;
              s.y = oy + ny * minD;
            }
          }
        }

        // Bullets update & collisions
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.life -= dt;
          if (b.life <= 0) {
            bullets.splice(i, 1);
            continue;
          }

          // Wall bounce (once!)
          let bounced = false;
          if (b.x < 6 || b.x > w - 6) {
            if (b.bounces > 0) {
              b.vx = -b.vx;
              b.x = Math.max(6, Math.min(w - 6, b.x));
              b.bounces -= 1;
              bounced = true;
            } else {
              bullets.splice(i, 1);
              continue;
            }
          }
          if (b.y < 6 || b.y > h - 6) {
            if (b.bounces > 0) {
              b.vy = -b.vy;
              b.y = Math.max(6, Math.min(h - 6, b.y));
              b.bounces -= 1;
              bounced = true;
            } else {
              bullets.splice(i, 1);
              continue;
            }
          }
          if (bounced) {
            Audio.play('wall');
            spawnSparks(b.x, b.y, b.color, 5);
          }

          // Asteroid collision
          let hitOb = false;
          for (const ob of obstacles) {
            if (Math.hypot(b.x - ob.nx * w, b.y - ob.ny * h) < ob.r + 4) {
              hitOb = true;
              spawnSparks(b.x, b.y, '#94a3b8', 7);
              Audio.play('wall');
              break;
            }
          }
          if (hitOb) {
            bullets.splice(i, 1);
            continue;
          }

          // Hit rival ship!
          const targetId = b.owner === 1 ? 2 : 1;
          const target = ships[targetId];
          if (Math.hypot(b.x - target.x, b.y - target.y) < shipR + 6) {
            scores[b.owner] += 1;
            api.setScores(scores[1], scores[2]);
            Audio.play('score');
            shake = 12;
            spawnSparks(target.x, target.y, target.color, 30);
            spawnSparks(target.x, target.y, '#ffd43b', 16);

            if (scores[b.owner] >= SpaceDuelMinigame.targetScore) {
              api.finish(b.owner, `${scores[1]} - ${scores[2]}`);
              return;
            }
            resetRound();
            return;
          }
        }
      },

      draw(ctx) {
        ctx.save();
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        ctx.fillStyle = '#060816';
        ctx.fillRect(0, 0, w, h);

        // Starfield
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        stars.forEach((st) => ctx.fillRect(st.x * w, st.y * h, st.s, st.s));

        // Arena neon border
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.lineWidth = 4;
        ctx.strokeRect(3, 3, w - 6, h - 6);

        // Asteroid pillars
        obstacles.forEach((ob) => {
          const ox = ob.nx * w;
          const oy = ob.ny * h;
          ctx.save();
          ctx.fillStyle = '#252c4a';
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(ox, oy, ob.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          // Craters
          ctx.fillStyle = 'rgba(0,0,0,0.35)';
          ctx.beginPath();
          ctx.arc(ox - 6, oy - 5, 5, 0, Math.PI * 2);
          ctx.arc(ox + 7, oy + 6, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Plasma bullets
        bullets.forEach((b) => {
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 12;
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(b.x, b.y, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 2.5;
          ctx.stroke();
          ctx.restore();
        });

        // Ships
        for (const id of [1, 2]) {
          const s = ships[id];
          ctx.save();
          ctx.translate(s.x, s.y);

          // Ammo pip dots floating around ship
          for (let a = 0; a < 3; a++) {
            const pipAng = s.angle + Math.PI + (a - 1) * 0.55;
            ctx.fillStyle = a < s.ammo ? '#ffd43b' : 'rgba(255,255,255,0.16)';
            ctx.beginPath();
            ctx.arc(Math.cos(pipAng) * 23, Math.sin(pipAng) * 23, 3, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.rotate(s.angle);
          ctx.shadowColor = s.color;
          ctx.shadowBlur = 14;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.moveTo(17, 0);
          ctx.lineTo(-13, -12);
          ctx.lineTo(-7, 0);
          ctx.lineTo(-13, 12);
          ctx.closePath();
          ctx.fill();

          // Cockpit highlight
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(3, 0, 3.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // Sparks
        sparks.forEach((sp) => {
          ctx.globalAlpha = Math.max(0, sp.life);
          ctx.fillStyle = sp.color;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, 3.5, 0, Math.PI * 2);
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
