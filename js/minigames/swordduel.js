// =====================================================
// Minigame 11: DUELO DE ESCUDOS (Face-to-Face Bridge Combat)
// Direct PvP mind-games! ⚔️ ATACAR vs 🛡️ ESCUDO (Parry & Stun!)
// First to 5 hits wins!
// =====================================================

import { Audio } from '../audio.js';

export const SwordDuelMinigame = {
  id: 'swordduel',
  name: 'Duelo de Escudos',
  icon: '⚔️',
  tag: 'PvP Directo',
  category: 'pvp',
  description: 'Combate cara a cara: atacá para golpear o bloqueá justo a tiempo para hacer PARRY y aturdir al rival.',
  controlsText: '⚔️ ATACAR para golpear • 🛡️ ESCUDO para bloquear y contraatacar',
  buttons: [
    { icon: '⚔️', label: 'ATACAR', styleClass: 'alt-gold' },
    { icon: '🛡️', label: 'ESCUDO', styleClass: 'alt-purple' },
  ],
  maxHp: 5,

  create(api) {
    let w = api.w;
    let h = api.h;
    let shake = 0;
    let clashOffset = 0; // shifts bridge duel position [-1..1] visually!
    let banner = { text: '', color: '#ffd43b', timer: 0 };
    const sparks = [];

    // Fighter states: 'idle' | 'windup' | 'strike' | 'recover' | 'shield' | 'stun'
    const fighters = {
      1: { hp: 5, state: 'idle', timer: 0, shieldCd: 0, hitDone: false, color: '#00e5ff' },
      2: { hp: 5, state: 'idle', timer: 0, shieldCd: 0, hitDone: false, color: '#ff4d8d' },
    };

    function hpBar(n) {
      return '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, 5 - n));
    }

    function spawnSparks(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 210;
        sparks.push({ x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, color, life: 1 });
      }
    }

    function showBanner(text, color = '#ffd43b') {
      banner = { text, color, timer: 0.75 };
    }

    const unsub = api.input.onPress((player, btn) => {
      const f = fighters[player];
      if (f.state !== 'idle') return;

      if (btn === 0) {
        // Attack!
        f.state = 'windup';
        f.timer = 0.09;
        f.hitDone = false;
        Audio.play('dash');
      } else if (btn === 1 && f.shieldCd <= 0) {
        // Raise Parry Shield!
        f.state = 'shield';
        f.timer = 0.36;
        f.shieldCd = 0.78;
        Audio.play('click');
      }
    });

    api.setScores(hpBar(5), hpBar(5));

    return {
      resize(nw, nh) {
        w = nw;
        h = nh;
      },

      update(dt) {
        shake = Math.max(0, shake - dt * 30);
        banner.timer = Math.max(0, banner.timer - dt);
        clashOffset *= Math.pow(0.15, dt);

        for (let i = sparks.length - 1; i >= 0; i--) {
          const s = sparks[i];
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.life -= dt * 2.2;
          if (s.life <= 0) sparks.splice(i, 1);
        }

        for (const id of [1, 2]) {
          const f = fighters[id];
          f.shieldCd = Math.max(0, f.shieldCd - dt);

          if (f.state !== 'idle') {
            f.timer -= dt;
            if (f.timer <= 0) {
              if (f.state === 'windup') {
                f.state = 'strike';
                f.timer = 0.14;
              } else if (f.state === 'strike') {
                f.state = 'recover';
                f.timer = 0.32;
              } else {
                f.state = 'idle';
                f.timer = 0;
              }
            }
          }
        }

        // Resolve active strikes!
        const f1 = fighters[1];
        const f2 = fighters[2];

        // Simultaneous clash!
        if (f1.state === 'strike' && !f1.hitDone && f2.state === 'strike' && !f2.hitDone) {
          f1.hitDone = true;
          f2.hitDone = true;
          f1.state = 'recover';
          f1.timer = 0.25;
          f2.state = 'recover';
          f2.timer = 0.25;
          shake = 9;
          Audio.play('hit');
          spawnSparks(w * 0.5, h * 0.5, '#ffd43b', 22);
          showBanner('⚔️ ¡CHOQUE!', '#ffd43b');
          return;
        }

        for (const attackerId of [1, 2]) {
          const defenderId = attackerId === 1 ? 2 : 1;
          const atk = fighters[attackerId];
          const def = fighters[defenderId];

          if (atk.state === 'strike' && !atk.hitDone) {
            atk.hitDone = true;

            if (def.state === 'shield') {
              // PARRY! Attacker gets stunned!
              atk.state = 'stun';
              atk.timer = 0.9;
              def.state = 'idle';
              def.shieldCd = 0.2;
              shake = 10;
              clashOffset = attackerId === 1 ? 0.35 : -0.35;
              Audio.play('star');
              spawnSparks(w * 0.5, h * 0.5, '#c084fc', 26);
              showBanner(`🛡️ ¡PARRY ${api.players[defenderId].avatar}!`, '#c084fc');
            } else {
              // Direct Hit!
              def.hp -= 1;
              def.state = 'recover';
              def.timer = 0.26;
              shake = 11;
              clashOffset = attackerId === 1 ? -0.4 : 0.4;
              Audio.play('bump');
              spawnSparks(w * 0.5, defenderId === 1 ? h * 0.62 : h * 0.38, atk.color, 26);
              showBanner(`💥 ¡GOLPE ${api.players[attackerId].avatar}!`, atk.color);
              api.setScores(hpBar(fighters[1].hp), hpBar(fighters[2].hp));

              if (def.hp <= 0) {
                api.finish(attackerId, `¡Victoria con ${atk.hp}❤️!`);
                return;
              }
            }
          }
        }
      },

      draw(ctx) {
        ctx.save();
        if (shake > 0.2) {
          ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        }

        // Dramatic lava/cyber chasm background
        const bg = ctx.createLinearGradient(0, 0, 0, h);
        bg.addColorStop(0, '#2a0826');
        bg.addColorStop(0.5, '#0c1026');
        bg.addColorStop(1, '#082032');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, w, h);

        // Glowing central bridge
        const bridgeW = Math.min(w * 0.68, 260);
        const bx = (w - bridgeW) * 0.5;
        ctx.fillStyle = '#1b2247';
        ctx.fillRect(bx, 18, bridgeW, h - 36);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx, 18, bridgeW, h - 36);

        // Bridge planks
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
        ctx.lineWidth = 2;
        for (let y = 40; y < h - 30; y += 28) {
          ctx.beginPath();
          ctx.moveTo(bx, y);
          ctx.lineTo(bx + bridgeW, y);
          ctx.stroke();
        }

        // Center clash line
        const midY = h * 0.5 + clashOffset * 42;
        ctx.strokeStyle = 'rgba(255, 212, 59, 0.32)';
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(bx, midY);
        ctx.lineTo(bx + bridgeW, midY);
        ctx.stroke();
        ctx.setLineDash([]);

        // Draw each duelist
        const drawFighter = (id) => {
          const f = fighters[id];
          const isP1 = id === 1;
          let lunge = 0;
          if (f.state === 'windup') lunge = -12;
          else if (f.state === 'strike') lunge = 46;
          else if (f.state === 'stun') lunge = -24;

          const baseDist = h * 0.16;
          const fy = isP1 ? midY + baseDist - lunge : midY - baseDist + lunge;
          const fx = w * 0.5 + (f.state === 'stun' ? Math.sin(performance.now() * 0.04) * 6 : 0);

          ctx.save();
          ctx.translate(fx, fy);
          if (!isP1) ctx.rotate(Math.PI);

          // Energy Shield Arc
          if (f.state === 'shield') {
            ctx.save();
            ctx.shadowColor = '#c084fc';
            ctx.shadowBlur = 18;
            ctx.strokeStyle = '#e9d5ff';
            ctx.lineWidth = 8;
            ctx.beginPath();
            ctx.arc(0, -10, 44, Math.PI * 1.15, Math.PI * 1.85);
            ctx.stroke();
            ctx.restore();
          }

          // Laser Sword Slash
          if (f.state === 'windup' || f.state === 'strike') {
            ctx.save();
            ctx.shadowColor = '#ffd43b';
            ctx.shadowBlur = 16;
            ctx.strokeStyle = f.state === 'strike' ? '#fff3bf' : '#ffd43b';
            ctx.lineWidth = f.state === 'strike' ? 10 : 6;
            ctx.lineCap = 'round';
            ctx.beginPath();
            if (f.state === 'windup') {
              ctx.moveTo(22, 10);
              ctx.lineTo(44, 24);
            } else {
              ctx.moveTo(-24, -44);
              ctx.quadraticCurveTo(0, -76, 30, -38);
            }
            ctx.stroke();
            ctx.restore();
          }

          // Fighter Body
          ctx.shadowColor = f.color;
          ctx.shadowBlur = 16;
          ctx.fillStyle = f.state === 'stun' ? '#3b1d36' : '#14193a';
          ctx.strokeStyle = f.state === 'stun' ? '#f87171' : f.color;
          ctx.lineWidth = 5;
          ctx.beginPath();
          ctx.arc(0, 0, 30, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.shadowBlur = 0;

          // Avatar
          ctx.font = '32px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(api.players[id].avatar, 0, 2);

          // Stun stars or Shield Cooldown indicator
          if (f.state === 'stun') {
            ctx.font = '20px sans-serif';
            ctx.fillText('💫', 0, -40);
          } else if (f.shieldCd > 0) {
            ctx.fillStyle = 'rgba(255,255,255,0.22)';
            ctx.fillRect(-24, 38, 48, 5);
            const pct = 1 - f.shieldCd / 0.78;
            ctx.fillStyle = '#c084fc';
            ctx.fillRect(-24, 38, 48 * pct, 5);
          }

          ctx.restore();
        };

        drawFighter(1);
        drawFighter(2);

        // Sparks
        sparks.forEach((s) => {
          ctx.globalAlpha = Math.max(0, s.life);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 4, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.globalAlpha = 1;

        // Mirrored combat callout banner (PARRY / CHOQUE / GOLPE)
        if (banner.timer > 0) {
          const drawCallout = (y, rot) => {
            ctx.save();
            ctx.translate(w * 0.5, y);
            if (rot) ctx.rotate(Math.PI);
            ctx.font = '700 22px Fredoka, sans-serif';
            ctx.textAlign = 'center';
            ctx.strokeStyle = '#090b1a';
            ctx.lineWidth = 5;
            ctx.strokeText(banner.text, 0, 0);
            ctx.fillStyle = banner.color;
            ctx.fillText(banner.text, 0, 0);
            ctx.restore();
          };
          drawCallout(h * 0.14, true);
          drawCallout(h * 0.86, false);
        }

        ctx.restore();
      },

      destroy() {
        unsub();
      },
    };
  },
};
