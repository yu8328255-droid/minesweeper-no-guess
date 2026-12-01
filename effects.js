/**
 * Tactile Web Audio SFX & Lightweight Canvas Confetti for No-Guess Minesweeper
 * Zero external assets; safe no-op if Web Audio is unavailable.
 */
(function (root) {
  'use strict';

  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (muted) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, duration, type = 'sine', gainPeak = 0.08, delay = 0, freqEnd = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function playReveal() {
    tone(520, 0.055, 'triangle', 0.06, 0, 680);
  }

  function playCascade() {
    tone(440, 0.07, 'sine', 0.055, 0, 520);
    tone(587, 0.08, 'sine', 0.055, 0.035, 660);
    tone(784, 0.09, 'sine', 0.05, 0.07, 880);
  }

  function playFlag() {
    tone(660, 0.06, 'sine', 0.07, 0, 880);
  }

  function playUnflag() {
    tone(540, 0.055, 'sine', 0.055, 0, 390);
  }

  function playHint() {
    tone(740, 0.09, 'sine', 0.06, 0);
    tone(988, 0.14, 'sine', 0.06, 0.08);
  }

  function playWin() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      tone(n, 0.22, 'triangle', 0.08, i * 0.085);
    });
  }

  function playLose() {
    const ctx = ensureAudio();
    if (!ctx) return;
    // Low punchy boom + short filtered noise burst
    tone(140, 0.32, 'sawtooth', 0.11, 0, 36);
    tone(90, 0.36, 'sine', 0.14, 0.02, 28);

    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + 0.22);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  // --- Lightweight Victory Confetti ---
  function launchConfetti() {
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;';
    document.body.appendChild(canvas);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    const colors = ['#2563eb', '#16a34a', '#f59e0b', '#ef4444', '#a855f7', '#06b6d4'];
    const particles = [];
    const count = 85;
    for (let i = 0; i < count; i++) {
      const angle = (Math.random() * Math.PI * 0.8) + Math.PI * 0.1;
      const speed = 5 + Math.random() * 9;
      particles.push({
        x: w * (0.2 + Math.random() * 0.6),
        y: h * 0.22,
        vx: Math.cos(angle) * speed * (Math.random() < 0.5 ? -1 : 1) * 0.7,
        vy: -Math.abs(Math.sin(angle) * speed) - 2,
        size: 5 + Math.random() * 5,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.25,
        alpha: 1
      });
    }

    const start = performance.now();
    const duration = 2200;

    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.24;
        p.vx *= 0.99;
        p.rot += p.vrot;
        if (elapsed > duration * 0.6) {
          p.alpha = Math.max(0, 1 - (elapsed - duration * 0.6) / (duration * 0.4));
        }

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.restore();
      }

      if (elapsed < duration) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
      }
    }

    requestAnimationFrame(frame);
  }

  root.MinesweeperFX = {
    setMuted(v) { muted = Boolean(v); },
    isMuted() { return muted; },
    playReveal,
    playCascade,
    playFlag,
    playUnflag,
    playHint,
    playWin,
    playLose,
    launchConfetti
  };
}(typeof self !== 'undefined' ? self : this));
