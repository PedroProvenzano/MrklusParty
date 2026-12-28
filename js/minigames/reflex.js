// =====================================================
// Minigame 4: REFLEJO COLOR (Quick Draw Duel)
// Match the flashed symbol first! Early or wrong tap gives rival a point!
// =====================================================

import { Audio } from '../audio.js';

const SYMBOLS = [
  { btn: 0, icon: '☀️', label: 'SOL', bg: '#f59e0b', glow: '#fde047' },
  { btn: 1, icon: '🔮', label: 'RAYO', bg: '#7c3aed', glow: '#c4b5fd' },
];

export const ReflexMinigame = {
  id: 'reflex',
  name: 'Reflejo Color',
  icon: '⚡',
  tag: 'Reflejos',
  description: 'Esperá la señal y tocá el símbolo correcto antes que tu rival. ¡No te adelantes!',
  controlsText: 'Tocá ☀️ SOL o 🔮 RAYO según lo que aparezca',
  buttons: [
    { icon: '☀️', label: 'SOL', styleClass: 'alt-gold' },
    { icon: '🔮', label: 'RAYO', styleClass: 'alt-purple' },
  ],
  targetScore: 5,

  create(api) {
    let w = api.w;
    let h = api.h;
    const scores = { 1: 0, 2: 0 };

    // phase: 'wait' | 'signal' | 'result'
    let phase = 'wait';
    let timer = 1.0 + Math.random() * 1.8;
    let targetSymbol = 0;
    let reactionStart = 0;
    let feedback = { winner: 0, text: '', color: '#fff' };

    function startNextRound() {
      phase = 'wait';
      timer = 1.1 + Math.random() * 1.9;
      targetSymbol = Math.random() < 0.5 ? 0 : 1;
    }

    const unsub = api.input.onPress((player, btn) => {
      if (phase === 'result') return;
      const rival = player === 1 ? 2 : 1;

      if (phase === 'wait') {
        // False start!
        scores[rival] += 1;
        Audio.play('wrong');
        feedback = {
          winner: rival,
          text: `${api.players[player].avatar} ¡SE ADELANTÓ!`,
          color: '#ff5252',
        };
      } else if (phase === 'signal') {
        if (btn === targetSymbol) {
          const ms = Math.round(performance.now() - reactionStart);
          scores[player] += 1;
          Audio.play('score');
          feedback = {
            winner: player,
            text: `${api.players[player].avatar} ¡${ms}ms!`,
            color: '#4ade80',
          };
        } else {
          scores[rival] += 1;
          Audio.play('wrong');
          feedback = {
            winner: rival,
            text: `${api.players[player].avatar} ¡ERROR!`,
            color: '#ff5252',
          };
        }
      }

      api.setScores(scores[1], scores[2]);
      phase = 'result';
      timer = 1.1;

      if (scores[1] >= ReflexMinigame.targetScore) {
        api.finish(1, `${scores[1]} - ${scores[2]}`);
      } else if (scores[2] >= ReflexMinigame.targetScore) {
        api.finish(2, `${scores[1]} - ${scores[2]}`);
      }
    });

    api.setScores(0, 0);

    return {
      resize(nw, nh) {
        w = nw;
        h = nh;
      },

      update(dt) {
        timer -= dt;
        if (phase === 'wait' && timer <= 0) {
          phase = 'signal';
          reactionStart = performance.now();
          Audio.play('go');
        } else if (phase === 'result' && timer <= 0) {
          startNextRound();
        }
      },

      draw(ctx) {
        // Background reacts to phase
        if (phase === 'signal') {
          const sym = SYMBOLS[targetSymbol];
          ctx.fillStyle = sym.bg;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.fillStyle = '#0d1026';
          ctx.fillRect(0, 0, w, h);
        }

        // Center split divider
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();

        const drawHalf = (cy, rotated) => {
          ctx.save();
          ctx.translate(w / 2, cy);
          if (rotated) ctx.rotate(Math.PI);

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';

          if (phase === 'wait') {
            ctx.fillStyle = 'rgba(255,255,255,0.55)';
            ctx.font = '700 22px Fredoka, sans-serif';
            ctx.fillText('PREPARATE...', 0, -10);
            ctx.font = '700 13px Nunito, sans-serif';
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillText('Esperá el destello', 0, 18);
          } else if (phase === 'signal') {
            const sym = SYMBOLS[targetSymbol];
            ctx.beginPath();
            ctx.arc(0, 0, Math.min(w, h) * 0.16, 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(0,0,0,0.28)';
            ctx.fill();
            ctx.lineWidth = 4;
            ctx.strokeStyle = sym.glow;
            ctx.stroke();

            ctx.font = '50px sans-serif';
            ctx.fillText(sym.icon, 0, -4);
            ctx.fillStyle = '#ffffff';
            ctx.font = '700 20px Fredoka, sans-serif';
            ctx.fillText(sym.label, 0, 44);
          } else if (phase === 'result') {
            ctx.fillStyle = feedback.color;
            ctx.font = '700 24px Fredoka, sans-serif';
            ctx.fillText(feedback.text, 0, 0);
          }

          ctx.restore();
        };

        drawHalf(h * 0.25, true);  // P2 top half
        drawHalf(h * 0.75, false); // P1 bottom half
      },

      destroy() {
        unsub();
      },
    };
  },
};
