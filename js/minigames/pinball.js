// =====================================================
// Minigame 8: PINBALL GOL (2-Flipper PvP Pinball Soccer)
// Direct PvP! Control your left & right flippers to score 5 goals!
// =====================================================

import { Audio } from '../audio.js';

function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  return { x: ax + abx * t, y: ay + aby * t, t };
}

export const PinballMinigame = {
  id: 'pinball',
  name: 'Pinball Gol',
  icon: '⚽',
  tag: 'PvP Directo',
  category: 'pvp',
  description: '¡Fútbol Pinball 1v1! Usá tus 2 flippers para meter 5 goles en el arco rival.',
  controlsText: '◀ FLIP IZQ y ▶ FLIP DER para patear la pelota',
  buttons: [
    { icon: '◀', label: 'FLIP IZQ' },
    { icon: '▶', label: 'FLIP DER' },
  ],
  targetScore: 5,

  create(api) {
    let w = api.w;
    let h = api.h;
    const scores = { 1: 0, 2: 0 };
    let shake = 0;
    const sparks = [];

    const ball = {
      x: w * 0.5,
      y: h * 0.5,
      vx: 0,
      vy: 0,
      r: 10,
      trail: [],
      serveTimer: 0.65,
      serveDir: Math.random() < 0.5 ? 1 : -1,
    };

    // Flipper angle states (0 = rest, 1 = fully swung up/forward)
    const flippers = [
      // P1 bottom-left (btn 0)
      { player: 1, btn: 0, side: -1, val: 0, prevVal: 0, color: '#00e5ff' },
      // P1 bottom-right (btn 1)
      { player: 1, btn: 1, side: 1, val: 0, prevVal: 0, color: '#00e5ff' },
      // P2 top-right (P2's visual LEFT -> btn 0!)
      { player: 2, btn: 0, side: 1, val: 0, prevVal: 0, color: '#ff4d8d' },
      // P2 top-left (P2's visual RIGHT -> btn 1!)
      { player: 2, btn: 1, side: -1, val: 0, prevVal: 0, color: '#ff4d8d' },
    ];

    const bumpers = [
      { nx: 0.5, ny: 0.5, r: 20, flash: 0, color: '#ffd43b' },
      { nx: 0.25, ny: 0.38, r: 15, flash: 0, color: '#a855f7' },
      { nx: 0.75, ny: 0.62, r: 15, flash: 0, color: '#a855f7' },
      { nx: 0.75, ny: 0.38, r: 15, flash: 0, color: '#a855f7' },
      { nx: 0.25, ny: 0.62, r: 15, flash: 0, color: '#a855f7' },
    ];

    function spawnSparks(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 190;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    function resetBall(dir) {
      ball.x = w * 0.5;
      ball.y = h * 0.5 + dir * 28;
      ball.vx = 0;
      ball.vy = 0;
      ball.trail = [];
      ball.serveTimer = 0.65;
      ball.serveDir = dir;
    }

    function getFlipperGeom(f) {
      const marginX = w * 0.14;
      const len = w * 0.30;
      const py = f.player === 1 ? h - 38 : 38;
      const px = f.side === -1 ? marginX : w - marginX;

      // Rest tilts slightly toward goal; active swings sharply inward/forward!
      let angle;
      if (f.player === 1) {
        const rest = f.side === -1 ? 0.32 : Math.PI - 0.32;
        const active = f.side === -1 ? -0.58 : Math.PI + 0.58;
        angle = rest + (active - rest) * f.val;
      } else {
        const rest = f.side === -1 ? -0.32 : Math.PI + 0.32;
        const active = f.side === -1 ? 0.58 : Math.PI - 0.58;
        angle = rest + (active - rest) * f.val;
      }
      return {
        ax: px,
        ay: py,
        bx: px + Math.cos(angle) * len,
        by: py + Math.sin(angle) * len,
        len,
      };
    }

    // Angled corner funnel walls so the ball smoothly rolls onto flippers
    function getCornerWalls() {
      const m = w * 0.14;
      return [
        // Bottom-left funnel
        [8, h - 78, m, h - 38],
        // Bottom-right funnel
        [w - 8, h - 78, w - m, h - 38],
        // Top-left funnel
        [8, 78, m, 38],
        // Top-right funnel
        [w - 8, 78, w - m, 38],
      ];
    }

    const unsub = api.input.onPress(() => {
      Audio.play('click');
    });

    resetBall(Math.random() < 0.5 ? 1 : -1);
    api.setScores(0, 0);

    return {
      resize(nw, nh) {
        const rx = w ? nw / w : 1;
        const ry = h ? nh / h : 1;
        w = nw;
        h = nh;
        ball.x *= rx;
        ball.y *= ry;
      },

      update(dt) {
        shake = Math.max(0, shake - dt * 28);

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.4;
          if (s.life <= 0) sparks.splice(i, 1);
        }

        bumpers.forEach((b) => {
          b.flash = Math.max(0, b.flash - dt * 4);
        });

        // Update flippers snappy spring
        flippers.forEach((f) => {
          f.prevVal = f.val;
          const target = api.input.isDown(f.player, f.btn) ? 1 : 0;
          const rate = target > f.val ? 24 : 13;
          f.val += (target - f.val) * Math.min(1, dt * rate);
        });

        if (ball.serveTimer > 0) {
          ball.serveTimer -= dt;
          if (ball.serveTimer <= 0) {
            const ang = (Math.random() * 0.9 - 0.45);
            const spd = Math.max(250, h * 0.52);
            ball.vx = Math.sin(ang) * spd;
            ball.vy = Math.cos(ang) * spd * ball.serveDir;
          }
          return;
        }

        // Sub-step physics for crisp flipper collisions
        const steps = 3;
        const subDt = dt / steps;
        const maxSpd = Math.max(580, h * 1.15);

        for (let st = 0; st < steps; st++) {
          ball.x += ball.vx * subDt;
          ball.y += ball.vy * subDt;

          // Gentle center-away pull so ball keeps moving toward one of the goals
          const pull = ball.y >= h * 0.5 ? 95 : -95;
          ball.vy += pull * subDt;

          // Side walls
          if (ball.x - ball.r < 8) {
            ball.x = 8 + ball.r;
            ball.vx = Math.abs(ball.vx) * 0.96;
            Audio.play('wall');
          } else if (ball.x + ball.r > w - 8) {
            ball.x = w - 8 - ball.r;
            ball.vx = -Math.abs(ball.vx) * 0.96;
            Audio.play('wall');
          }

          // Corner funnel walls
          const walls = getCornerWalls();
          for (const [ax, ay, bx, by] of walls) {
            const cp = closestPointOnSegment(ball.x, ball.y, ax, ay, bx, by);
            const dx = ball.x - cp.x;
            const dy = ball.y - cp.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const minD = ball.r + 4;
            if (d < minD) {
              const nx = dx / d;
              const ny = dy / d;
              ball.x = cp.x + nx * minD;
              ball.y = cp.y + ny * minD;
              const dot = ball.vx * nx + ball.vy * ny;
              if (dot < 0) {
                ball.vx -= 1.85 * dot * nx;
                ball.vy -= 1.85 * dot * ny;
              }
            }
          }

          // Bumpers
          for (const b of bumpers) {
            const bx = b.nx * w;
            const by = b.ny * h;
            const dx = ball.x - bx;
            const dy = ball.y - by;
            const d = Math.hypot(dx, dy) || 0.001;
            const minD = ball.r + b.r;
            if (d < minD) {
              const nx = dx / d;
              const ny = dy / d;
              ball.x = bx + nx * (minD + 1);
              ball.y = by + ny * (minD + 1);
              const kick = Math.max(Math.hypot(ball.vx, ball.vy) * 1.08, 320);
              ball.vx = nx * kick;
              ball.vy = ny * kick;
              b.flash = 1;
              shake = 4;
              Audio.play('hit');
              spawnSparks(bx + nx * b.r, by + ny * b.r, b.color, 10);
            }
          }

          // Flippers
          for (const f of flippers) {
            const g = getFlipperGeom(f);
            const cp = closestPointOnSegment(ball.x, ball.y, g.ax, g.ay, g.bx, g.by);
            const dx = ball.x - cp.x;
            const dy = ball.y - cp.y;
            const d = Math.hypot(dx, dy) || 0.001;
            const minD = ball.r + 7;
            if (d < minD) {
              const nx = dx / d;
              const ny = dy / d;
              ball.x = cp.x + nx * (minD + 1);
              ball.y = cp.y + ny * (minD + 1);

              const swingVel = Math.max(0, (f.val - f.prevVal) / Math.max(0.005, dt));
              const dot = ball.vx * nx + ball.vy * ny;
              if (dot < 0) {
                ball.vx -= 1.85 * dot * nx;
                ball.vy -= 1.85 * dot * ny;
              }

              // Extra explosive shot when actively flipping!
              if (swingVel > 1.5 || api.input.isDown(f.player, f.btn)) {
                const power = (260 + cp.t * 260) * Math.min(1.4, 0.7 + swingVel * 0.12);
                const forwardY = f.player === 1 ? -1 : 1;
                ball.vx += nx * power * 0.85 + (Math.random() - 0.5) * 40;
                ball.vy = forwardY * Math.max(Math.abs(ball.vy), power);
                shake = 6;
                Audio.play('dash');
                spawnSparks(cp.x, cp.y, f.color, 14);
              } else {
                Audio.play('wall');
              }
            }
          }

          // Clamp max speed & prevent stalls
          const spd = Math.hypot(ball.vx, ball.vy);
          if (spd > maxSpd) {
            ball.vx = (ball.vx / spd) * maxSpd;
            ball.vy = (ball.vy / spd) * maxSpd;
          } else if (spd < 120) {
            const dir = ball.y > h * 0.5 ? -1 : 1;
            ball.vy += dir * 90 * subDt;
          }
        }

        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 12) ball.trail.shift();

        // Goal Detection
        if (ball.y < -ball.r) {
          scores[1] += 1;
          api.setScores(scores[1], scores[2]);
          Audio.play('score');
          spawnSparks(ball.x, 12, '#00e5ff', 28);
          shake = 10;
          if (scores[1] >= PinballMinigame.targetScore) {
            api.finish(1, `${scores[1]} - ${scores[2]}`);
          } else {
            resetBall(-1);
          }
        } else if (ball.y > h + ball.r) {
          scores[2] += 1;
          api.setScores(scores[1], scores[2]);
          Audio.play('score');
          spawnSparks(ball.x, h - 12, '#ff4d8d', 28);
          shake = 10;
          if (scores[2] >= PinballMinigame.targetScore) {
            api.finish(2, `${scores[1]} - ${scores[2]}`);
          } else {
            resetBall(1);
          }
        }
      },

      draw(ctx) {
        ctx.save();
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        // Table surface
        ctx.fillStyle = '#0a0f28';
        ctx.fillRect(0, 0, w, h);

        // Goal net glows
        ctx.fillStyle = 'rgba(255, 77, 141, 0.16)';
        ctx.fillRect(w * 0.14, 0, w * 0.72, 24);
        ctx.fillStyle = 'rgba(0, 229, 255, 0.16)';
        ctx.fillRect(w * 0.14, h - 24, w * 0.72, 24);

        // Center pitch markings
        ctx.strokeStyle = 'rgba(255,255,255,0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, h / 2);
        ctx.lineTo(w - 8, h / 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, w * 0.18, 0, Math.PI * 2);
        ctx.stroke();

        // Side rails & corner funnel walls
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(4, 78);
        ctx.lineTo(4, h - 78);
        ctx.moveTo(w - 4, 78);
        ctx.lineTo(w - 4, h - 78);
        ctx.stroke();

        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 7;
        getCornerWalls().forEach(([ax, ay, bx, by]) => {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        });

        // Bumpers
        bumpers.forEach((b) => {
          const bx = b.nx * w;
          const by = b.ny * h;
          const r = b.r + b.flash * 4;
          ctx.save();
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 10 + b.flash * 16;
          ctx.fillStyle = b.flash > 0.2 ? '#ffffff' : '#1b204a';
          ctx.strokeStyle = b.color;
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(bx, by, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        });

        // Flippers
        flippers.forEach((f) => {
          const g = getFlipperGeom(f);
          ctx.save();
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 12;
          ctx.strokeStyle = f.color;
          ctx.lineWidth = 13;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(g.ax, g.ay);
          ctx.lineTo(g.bx, g.by);
          ctx.stroke();

          // Pivot cap
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(g.ax, g.ay, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        });

        // Ball trail
        ball.trail.forEach((pt, idx) => {
          const a = (idx / ball.trail.length) * 0.45;
          ctx.fillStyle = `rgba(255, 255, 255, ${a})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, ball.r * (0.4 + (idx / ball.trail.length) * 0.6), 0, Math.PI * 2);
          ctx.fill();
        });

        // Ball
        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Sparks
        sparks.forEach((s) => {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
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
