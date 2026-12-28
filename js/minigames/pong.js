// =====================================================
// Minigame 1: PONG PARTY
// Classic split-screen arcade Pong — 2 buttons per player
// =====================================================

import { Audio } from '../audio.js';

export const PongMinigame = {
  id: 'pong',
  name: 'Pong Party',
  icon: '🏓',
  tag: 'Arcade',
  description: 'Rebotá la bola neón y hacé 5 goles antes que tu rival.',
  controlsText: '◀ IZQ y ▶ DER para mover tu paleta',
  buttons: [
    { icon: '◀', label: 'IZQ' },
    { icon: '▶', label: 'DER' },
  ],
  targetScore: 5,

  create(api) {
    let w = api.w;
    let h = api.h;
    const paddleW = () => Math.max(66, w * 0.24);
    const paddleH = 14;
    const marginY = 26;

    const p1 = { x: w * 0.5, score: 0 };
    const p2 = { x: w * 0.5, score: 0 };

    const ball = {
      x: w * 0.5,
      y: h * 0.5,
      vx: 0,
      vy: 0,
      r: 9,
      speed: 280,
      trail: [],
      serveTimer: 0.7,
      serveDir: Math.random() < 0.5 ? 1 : -1,
    };

    let rally = 0;
    let shake = 0;
    const sparks = [];

    function resetBall(dir) {
      ball.x = w * 0.5;
      ball.y = h * 0.5;
      ball.vx = 0;
      ball.vy = 0;
      ball.speed = Math.max(250, h * 0.56);
      ball.trail = [];
      ball.serveTimer = 0.65;
      ball.serveDir = dir;
      rally = 0;
    }

    function spawnSparks(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 170;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          color,
          life: 1,
        });
      }
    }

    resetBall(Math.random() < 0.5 ? 1 : -1);

    return {
      resize(nw, nh) {
        const rx = w ? nw / w : 1;
        const ry = h ? nh / h : 1;
        w = nw;
        h = nh;
        p1.x *= rx;
        p2.x *= rx;
        ball.x *= rx;
        ball.y *= ry;
      },

      update(dt) {
        const pw = paddleW();
        const moveSpd = Math.max(270, w * 0.92);

        // P1 normal left/right
        const d1 = (api.input.isDown(1, 1) ? 1 : 0) - (api.input.isDown(1, 0) ? 1 : 0);
        // P2 rotated 180°: visual left (btn 0) is +x on screen
        const d2 = (api.input.isDown(2, 0) ? 1 : 0) - (api.input.isDown(2, 1) ? 1 : 0);

        p1.x = Math.max(pw / 2 + 8, Math.min(w - pw / 2 - 8, p1.x + d1 * moveSpd * dt));
        p2.x = Math.max(pw / 2 + 8, Math.min(w - pw / 2 - 8, p2.x + d2 * moveSpd * dt));

        // Update sparks & shake
        shake = Math.max(0, shake - dt * 28);
        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.4;
          if (s.life <= 0) sparks.splice(i, 1);
        }

        if (ball.serveTimer > 0) {
          ball.serveTimer -= dt;
          if (ball.serveTimer <= 0) {
            const angle = (Math.random() * 0.7 - 0.35);
            ball.vx = Math.sin(angle) * ball.speed;
            ball.vy = Math.cos(angle) * ball.speed * ball.serveDir;
          }
          return;
        }

        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;

        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 12) ball.trail.shift();

        // Side wall bounce
        if (ball.x - ball.r < 6) {
          ball.x = 6 + ball.r;
          ball.vx = Math.abs(ball.vx);
          Audio.play('wall');
          spawnSparks(ball.x, ball.y, '#94a3b8', 6);
        } else if (ball.x + ball.r > w - 6) {
          ball.x = w - 6 - ball.r;
          ball.vx = -Math.abs(ball.vx);
          Audio.play('wall');
          spawnSparks(ball.x, ball.y, '#94a3b8', 6);
        }

        // Paddle 1 (Bottom) collision
        const p1Y = h - marginY;
        if (
          ball.vy > 0 &&
          ball.y + ball.r >= p1Y - paddleH / 2 &&
          ball.y - ball.r <= p1Y + paddleH / 2 &&
          Math.abs(ball.x - p1.x) <= pw / 2 + ball.r
        ) {
          const rel = Math.max(-1, Math.min(1, (ball.x - p1.x) / (pw / 2)));
          rally += 1;
          ball.speed = Math.min(h * 1.28, ball.speed * 1.06 + 10);
          const ang = rel * 1.05;
          ball.vx = Math.sin(ang) * ball.speed;
          ball.vy = -Math.cos(ang) * ball.speed;
          ball.y = p1Y - paddleH / 2 - ball.r - 1;
          shake = 5;
          Audio.play('hit');
          spawnSparks(ball.x, ball.y, '#00e5ff', 14);
        }

        // Paddle 2 (Top) collision
        const p2Y = marginY;
        if (
          ball.vy < 0 &&
          ball.y - ball.r <= p2Y + paddleH / 2 &&
          ball.y + ball.r >= p2Y - paddleH / 2 &&
          Math.abs(ball.x - p2.x) <= pw / 2 + ball.r
        ) {
          const rel = Math.max(-1, Math.min(1, (ball.x - p2.x) / (pw / 2)));
          rally += 1;
          ball.speed = Math.min(h * 1.28, ball.speed * 1.06 + 10);
          const ang = rel * 1.05;
          ball.vx = Math.sin(ang) * ball.speed;
          ball.vy = Math.cos(ang) * ball.speed;
          ball.y = p2Y + paddleH / 2 + ball.r + 1;
          shake = 5;
          Audio.play('hit');
          spawnSparks(ball.x, ball.y, '#ff4d8d', 14);
        }

        // Goal checks
        if (ball.y < -ball.r) {
          p1.score += 1;
          api.setScores(p1.score, p2.score);
          Audio.play('score');
          spawnSparks(ball.x, 12, '#00e5ff', 24);
          shake = 9;
          if (p1.score >= PongMinigame.targetScore) {
            api.finish(1, `${p1.score} - ${p2.score}`);
          } else {
            resetBall(-1);
          }
        } else if (ball.y > h + ball.r) {
          p2.score += 1;
          api.setScores(p1.score, p2.score);
          Audio.play('score');
          spawnSparks(ball.x, h - 12, '#ff4d8d', 24);
          shake = 9;
          if (p2.score >= PongMinigame.targetScore) {
            api.finish(2, `${p1.score} - ${p2.score}`);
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

        // Arena background
        ctx.fillStyle = '#090d22';
        ctx.fillRect(0, 0, w, h);

        // Side rails
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(0, 0, 5, h);
        ctx.fillRect(w - 5, 0, 5, h);

        // Center court line & circle
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ctx.moveTo(8, h / 2);
        ctx.lineTo(w - 8, h / 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(w / 2, h / 2, Math.min(w, h) * 0.14, 0, Math.PI * 2);
        ctx.stroke();

        // Goal danger zones
        const g1 = ctx.createLinearGradient(0, h - 30, 0, h);
        g1.addColorStop(0, 'rgba(0,229,255,0)');
        g1.addColorStop(1, 'rgba(0,229,255,0.16)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, h - 30, w, 30);

        const g2 = ctx.createLinearGradient(0, 0, 0, 30);
        g2.addColorStop(0, 'rgba(255,77,141,0.16)');
        g2.addColorStop(1, 'rgba(255,77,141,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, w, 30);

        // Ball trail
        ball.trail.forEach((pt, idx) => {
          const alpha = (idx / ball.trail.length) * 0.45;
          const r = ball.r * (0.4 + (idx / ball.trail.length) * 0.6);
          ctx.fillStyle = `rgba(255, 224, 102, ${alpha})`;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        });

        // Paddles
        const pw = paddleW();
        // P1 paddle (bottom)
        ctx.shadowColor = '#00e5ff';
        ctx.shadowBlur = 14;
        ctx.fillStyle = '#00e5ff';
        ctx.beginPath();
        ctx.roundRect(p1.x - pw / 2, h - marginY - paddleH / 2, pw, paddleH, 8);
        ctx.fill();

        // P2 paddle (top)
        ctx.shadowColor = '#ff4d8d';
        ctx.fillStyle = '#ff4d8d';
        ctx.beginPath();
        ctx.roundRect(p2.x - pw / 2, marginY - paddleH / 2, pw, paddleH, 8);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Ball
        ctx.shadowColor = '#ffd43b';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#fff59d';
        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        // Rally counter if hot!
        if (rally >= 4) {
          ctx.fillStyle = 'rgba(255, 212, 59, 0.7)';
          ctx.font = '700 13px Fredoka, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`🔥 x${rally}`, w / 2, h / 2 - 4);
        }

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

      destroy() {},
    };
  },
};
