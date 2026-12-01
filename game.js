// Fox & Falling Apples — a tiny canvas game built from one prompt.
// One prompt: "Make a tiny browser game where a hungry fox catches falling
// apples and dodges rotten ones — score points, 3 lives, it gets faster."
// How it plays: move the fox with ← → (or drag), catch red apples (+10),
// dodge rotten green ones (−1 life), 60 seconds, and the fall gets faster.

(function (root) {
  'use strict';

  var W = 640, H = 400, GROUND = 352;
  var FOX_W = 64, FOX_H = 44, FOX_SPEED = 340;
  var GAME_SECONDS = 60;

  // Small deterministic RNG so headless runs can replay the same game.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function freshState(rng) {
    return {
      foxX: W / 2, input: 0, items: [], score: 0, lives: 3,
      timeLeft: GAME_SECONDS, elapsed: 0, spawnIn: 0.4,
      level: 1, message: 'Catch the apples!', over: false, started: false,
      caught: 0, missed: 0, rng: rng || Math.random
    };
  }

  // One fixed step of the real game. Used by the browser loop AND by
  // headless runs (tests and the video's gameplay frames), so what the
  // video shows is the actual game playing, not a mock-up.
  function step(s, dt) {
    if (!s.started || s.over) return s;
    s.elapsed += dt;
    s.timeLeft = Math.max(0, GAME_SECONDS - s.elapsed);
    s.level = 1 + Math.floor(s.elapsed / 15); // faster every 15s

    // Move the fox.
    s.foxX += s.input * FOX_SPEED * dt;
    s.foxX = Math.max(FOX_W / 2, Math.min(W - FOX_W / 2, s.foxX));

    // Spawn falling fruit: mostly good apples, some rotten ones.
    s.spawnIn -= dt;
    if (s.spawnIn <= 0) {
      var rotten = s.rng() < 0.22;
      s.items.push({
        x: 30 + s.rng() * (W - 60),
        y: -20,
        vy: (95 + s.level * 38) * (0.85 + s.rng() * 0.4),
        kind: rotten ? 'rotten' : 'apple',
        wobble: s.rng() * Math.PI * 2
      });
      s.spawnIn = Math.max(0.32, 0.95 - s.level * 0.12) * (0.7 + s.rng() * 0.6);
    }

    // Fall, wobble, catch or hit the ground.
    var foxTop = GROUND - FOX_H + 8, foxBottom = GROUND + 6;
    for (var i = s.items.length - 1; i >= 0; i--) {
      var it = s.items[i];
      it.y += it.vy * dt;
      it.wobble += dt * 3;
      it.x += Math.sin(it.wobble) * 14 * dt;
      var caught = it.y > foxTop - 6 && it.y < foxBottom &&
        Math.abs(it.x - s.foxX) < FOX_W / 2 + 8;
      if (caught) {
        if (it.kind === 'apple') {
          s.score += 10; s.caught++;
          s.message = 'Yum! +10';
        } else {
          s.lives--; s.message = 'Rotten! −1 ❤️';
        }
        s.items.splice(i, 1);
      } else if (it.y > GROUND + 14) {
        if (it.kind === 'apple') { s.missed++; }
        s.items.splice(i, 1);
      }
    }

    if (s.lives <= 0) {
      s.lives = 0; s.over = true;
      s.message = 'Game over! Final score: ' + s.score;
    } else if (s.timeLeft <= 0) {
      s.over = true;
      s.message = 'Time! Final score: ' + s.score +
        ' — ' + s.caught + ' apples caught';
    }
    return s;
  }

  // Draw one frame of the game onto a 2d canvas context.
  function render(s, ctx) {
    // Sky.
    var sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#8fd0ff'); sky.addColorStop(1, '#dff6c8');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // Sun and clouds.
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath(); ctx.arc(560, 52, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    [[90, 60], [300, 42], [470, 90]].forEach(function (c) {
      ctx.beginPath();
      ctx.arc(c[0], c[1], 18, 0, Math.PI * 2);
      ctx.arc(c[0] + 22, c[1] + 4, 14, 0, Math.PI * 2);
      ctx.arc(c[0] - 22, c[1] + 5, 13, 0, Math.PI * 2);
      ctx.fill();
    });
    // Hills and ground.
    ctx.fillStyle = '#6fbf4a';
    ctx.beginPath(); ctx.moveTo(0, 300);
    ctx.quadraticCurveTo(180, 250, 360, 300);
    ctx.quadraticCurveTo(520, 340, W, 295);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = '#5da83c'; ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = '#4c8f31'; ctx.fillRect(0, GROUND, W, 6);

    // Falling fruit.
    s.items.forEach(function (it) {
      var good = it.kind === 'apple';
      ctx.fillStyle = good ? '#e63946' : '#7a9e3f';
      ctx.beginPath(); ctx.arc(it.x, it.y, 13, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#7a4a21'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(it.x, it.y - 13); ctx.lineTo(it.x + 3, it.y - 20); ctx.stroke();
      ctx.fillStyle = '#3f7d2c';
      ctx.beginPath(); ctx.ellipse(it.x + 8, it.y - 16, 7, 4, -0.5, 0, Math.PI * 2); ctx.fill();
      if (!good) { // rotten: dark spots + a frown
        ctx.fillStyle = '#4a3419';
        ctx.beginPath(); ctx.arc(it.x - 4, it.y - 2, 2.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(it.x + 5, it.y + 4, 2, 0, Math.PI * 2); ctx.fill();
      }
    });

    // The fox: body, ears, tail, face.
    var fx = s.foxX, fy = GROUND - FOX_H / 2 + 4;
    ctx.fillStyle = '#e86a2c'; // tail
    ctx.beginPath(); ctx.ellipse(fx - FOX_W / 2 + 2, fy + 8, 18, 9, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(fx - FOX_W / 2 - 8, fy + 10, 8, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e86a2c'; // ears
    ctx.beginPath(); ctx.moveTo(fx - 16, fy - 16); ctx.lineTo(fx - 10, fy - 34); ctx.lineTo(fx - 2, fy - 18); ctx.fill();
    ctx.beginPath(); ctx.moveTo(fx + 2, fy - 18); ctx.lineTo(fx + 10, fy - 34); ctx.lineTo(fx + 16, fy - 16); ctx.fill();
    ctx.fillStyle = '#f4762f'; // body + head
    ctx.beginPath(); ctx.ellipse(fx, fy, FOX_W / 2, FOX_H / 2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; // muzzle
    ctx.beginPath(); ctx.ellipse(fx + 14, fy + 8, 14, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222'; // eyes + nose
    ctx.beginPath(); ctx.arc(fx + 8, fy - 6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx + 22, fy - 6, 3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(fx + 26, fy + 6, 3.5, 0, Math.PI * 2); ctx.fill();

    if (!s.started) {
      ctx.fillStyle = 'rgba(20,40,20,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Catch the apples! 🍎', W / 2, H / 2 - 8);
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillText('← → or drag to move — rotten ones cost a life', W / 2, H / 2 + 26);
    }
    if (s.over) {
      ctx.fillStyle = 'rgba(20,40,20,.55)'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ffd75e'; ctx.font = 'bold 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(s.message, W / 2, H / 2);
    }
  }

  // Headless run of the REAL game: a simple auto-player chases the
  // lowest good apple, so the trace is genuine gameplay from step().
  // Returns one snapshot per frame: {t, foxX, items, score, lives, timeLeft, message, over}.
  function runHeadless(seed, seconds, fps) {
    var s = freshState(mulberry32(seed));
    s.started = true;
    var frames = [], dt = 1 / fps, n = Math.round(seconds * fps);
    for (var f = 0; f < n; f++) {
      var target = null;
      for (var i = 0; i < s.items.length; i++) {
        if (s.items[i].kind === 'apple' && (!target || s.items[i].y > target.y)) target = s.items[i];
      }
      if (target) {
        var dx = target.x - s.foxX;
        s.input = Math.abs(dx) < 6 ? 0 : (dx > 0 ? 1 : -1);
      } else { s.input = 0; }
      step(s, dt);
      frames.push({
        t: +(f * dt).toFixed(3), foxX: +s.foxX.toFixed(1),
        items: s.items.map(function (it) {
          return { x: +it.x.toFixed(1), y: +it.y.toFixed(1), kind: it.kind };
        }),
        score: s.score, lives: s.lives,
        timeLeft: +s.timeLeft.toFixed(1), message: s.message, over: s.over
      });
      if (s.over) break;
    }
    return frames;
  }

  // Browser wiring: rAF loop, HUD callback.
  function create(canvas, opts) {
    opts = opts || {};
    var ctx = canvas.getContext('2d');
    var s = freshState();
    var last = 0, raf = 0;
    function loop(ts) {
      var dt = Math.min(0.05, (ts - last) / 1000 || 0.016);
      last = ts;
      step(s, dt);
      render(s, ctx);
      if (opts.onHud) opts.onHud(s);
      if (!s.over) raf = requestAnimationFrame(loop);
    }
    return {
      state: s,
      start: function () {
        cancelAnimationFrame(raf);
        s = freshState();
        s.started = true;
        last = 0;
        raf = requestAnimationFrame(loop);
        if (opts.onHud) opts.onHud(s);
      },
      setInput: function (v) { s.input = v; },
      setFoxX: function (frac) {
        s.foxX = Math.max(FOX_W / 2, Math.min(W - FOX_W / 2, frac * W));
      },
      draw: function () { render(s, ctx); if (opts.onHud) opts.onHud(s); }
    };
  }

  var api = {
    W: W, H: H, GROUND: GROUND, GAME_SECONDS: GAME_SECONDS,
    freshState: freshState, step: step, render: render,
    create: create, runHeadless: runHeadless, mulberry32: mulberry32
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FoxGame = api;
})(typeof window !== 'undefined' ? window : globalThis);
