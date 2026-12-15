(() => {
  'use strict';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const levelEl = document.getElementById('level');
  const livesEl = document.getElementById('lives');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');
  const titleEl = document.getElementById('overlay-title');
  const copyEl = document.getElementById('overlay-copy');
  const eyebrowEl = document.getElementById('eyebrow');
  const hintEl = document.getElementById('overlay-hint');
  const mainButton = document.getElementById('main-button');
  const soundButton = document.getElementById('sound-toggle');

  const W = canvas.width;
  const H = canvas.height;
  const COLORS = ['#ff668c', '#ff9b67', '#ffc66d', '#b6e56e', '#65e8e0', '#83a9ff'];
  const paddleArt = new Image();
  paddleArt.src = 'paddle.svg';
  const ballArt = new Image();
  ballArt.src = 'ball.svg';
  const brickArts = [new Image(), new Image()];
  brickArts[0].src = 'brick-dog.svg';
  brickArts[1].src = 'brick-cat.svg';
  const PADDLE = { w: 190, h: 15, y: 572, x: W / 2 - 95, targetX: W / 2 - 95, speed: 780 };
  const BALL_R = 15;
  let ball = { x: W / 2, y: PADDLE.y - BALL_R - 2, vx: 0, vy: 0, speed: 430 };
  let bricks = [];
  let particles = [];
  let score = 0;
  let lives = 3;
  let level = 1;
  let best = 0;
  let state = 'title';
  let soundOn = true;
  let audioContext = null;
  let lastTime = 0;
  let ballRotation = 0;
  let pointerActive = false;
  let keys = Object.create(null);

  try { best = Number(localStorage.getItem('neonBreakBest') || 0); } catch (_) {}

  function initAudio() {
    if (!soundOn) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      if (!audioContext) audioContext = new AC();
      if (audioContext.state === 'suspended') audioContext.resume().catch(() => {});
      return audioContext;
    } catch (_) { return null; }
  }

  function beep(freq = 440, duration = 0.07, type = 'square', volume = 0.035) {
    const ac = initAudio();
    if (!ac || ac.state !== 'running') return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      gain.gain.setValueAtTime(0.0001, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(volume, ac.currentTime + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
      osc.connect(gain); gain.connect(ac.destination);
      osc.start(); osc.stop(ac.currentTime + duration + 0.02);
    } catch (_) {}
  }

  function formatScore(value) { return String(value).padStart(6, '0'); }

  function updateHud() {
    scoreEl.textContent = formatScore(score);
    levelEl.textContent = String(level).padStart(2, '0');
    livesEl.textContent = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives));
    livesEl.setAttribute('aria-label', `${lives} vidas`);
    bestEl.textContent = formatScore(best);
  }

  function showOverlay(kind) {
    overlay.classList.remove('hidden');
    if (kind === 'title') {
      eyebrowEl.textContent = 'A DIGITAL BRICK DESTROYER';
      titleEl.innerHTML = 'NEON<span>//</span><br>BREAK';
      copyEl.textContent = 'Rebata. Destrua. Não deixe a bola cair.';
      mainButton.textContent = 'INICIAR JOGO';
      hintEl.textContent = 'SETAS / A-D / MOUSE / TOQUE';
    } else if (kind === 'pause') {
      eyebrowEl.textContent = 'SYSTEM PAUSED';
      titleEl.textContent = 'PAUSA';
      copyEl.textContent = 'A bola espera por você.';
      mainButton.textContent = 'CONTINUAR';
      hintEl.textContent = 'PRESSIONE P OU ESPAÇO';
    } else if (kind === 'gameover') {
      eyebrowEl.textContent = 'SIGNAL LOST';
      titleEl.textContent = 'GAME OVER';
      copyEl.textContent = `Pontuação: ${formatScore(score)} · Fase ${String(level).padStart(2, '0')}`;
      mainButton.textContent = 'JOGAR NOVAMENTE';
      hintEl.textContent = 'TENTE MAIS UMA VEZ';
    }
  }

  function hideOverlay() { overlay.classList.add('hidden'); }

  function makeBricks() {
    bricks = [];
    const cols = 8;
    const rows = Math.min(5 + Math.floor((level - 1) / 2), 8);
    const brickW = 100;
    const brickH = 48;
    const gapX = 9;
    const gapY = 8;
    const totalW = cols * brickW + (cols - 1) * gapX;
    const startX = (W - totalW) / 2;
    const startY = 84;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const tough = level > 1 && row < Math.min(2, Math.floor(level / 2));
        bricks.push({
          x: startX + col * (brickW + gapX),
          y: startY + row * (brickH + gapY),
          w: brickW,
          h: brickH,
          hp: tough ? 2 : 1,
          maxHp: tough ? 2 : 1,
          color: COLORS[row % COLORS.length],
          art: (row + col) % 2,
          alive: true
        });
      }
    }
  }

  function resetBall() {
    PADDLE.x = Math.max(0, Math.min(W - PADDLE.w, PADDLE.targetX));
    ball = { x: PADDLE.x + PADDLE.w / 2, y: PADDLE.y - BALL_R - 2, vx: 0, vy: 0, speed: 430 + (level - 1) * 22 };
    state = 'ready';
  }

  function startGame() {
    initAudio();
    score = 0;
    lives = 3;
    level = 1;
    particles = [];
    PADDLE.w = 190;
    PADDLE.x = W / 2 - PADDLE.w / 2;
    PADDLE.targetX = PADDLE.x;
    makeBricks();
    resetBall();
    hideOverlay();
    updateHud();
    beep(520, 0.12, 'triangle', 0.05);
  }

  function launchBall() {
    if (state !== 'ready') return;
    state = 'play';
    const angle = (Math.random() - 0.5) * 0.42;
    ball.vx = Math.sin(angle) * ball.speed;
    ball.vy = -Math.cos(angle) * ball.speed;
    beep(620, 0.08, 'square', 0.04);
  }

  function nextLevel() {
    level++;
    makeBricks();
    PADDLE.w = Math.max(150, 190 - (level - 1) * 3);
    resetBall();
    updateHud();
    beep(820, 0.16, 'triangle', 0.055);
  }

  function addScore(amount) {
    score += amount;
    if (score > best) {
      best = score;
      try { localStorage.setItem('neonBreakBest', String(best)); } catch (_) {}
    }
    updateHud();
  }

  function burst(x, y, color, count = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 70 + Math.random() * 220;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 0.35 + Math.random() * 0.4, maxLife: 0.75, color, size: 2 + Math.random() * 3 });
    }
  }

  function loseBall() {
    lives--;
    updateHud();
    beep(150, 0.22, 'sawtooth', 0.055);
    if (lives <= 0) {
      state = 'gameover';
      showOverlay('gameover');
    } else {
      resetBall();
    }
  }

  function collideBricks() {
    for (const brick of bricks) {
      if (!brick.alive) continue;
      const closestX = Math.max(brick.x, Math.min(ball.x, brick.x + brick.w));
      const closestY = Math.max(brick.y, Math.min(ball.y, brick.y + brick.h));
      const dx = ball.x - closestX;
      const dy = ball.y - closestY;
      if (dx * dx + dy * dy > BALL_R * BALL_R) continue;

      if (Math.abs(dx) > Math.abs(dy)) ball.vx *= -1;
      else ball.vy *= -1;

      brick.hp--;
      if (brick.hp <= 0) {
        brick.alive = false;
        addScore(10 * brick.maxHp);
        burst(closestX, closestY, brick.color, 7);
        beep(430 + Math.random() * 300, 0.055, 'square', 0.026);
      } else {
        addScore(5);
        beep(260, 0.06, 'triangle', 0.03);
      }
      return;
    }
  }

  function update(dt) {
    if (state !== 'play' && state !== 'ready') return;

    ballRotation = (ballRotation + dt * 5.5) % (Math.PI * 2);

    if (keys.ArrowLeft || keys.a || keys.A) PADDLE.targetX -= PADDLE.speed * dt;
    if (keys.ArrowRight || keys.d || keys.D) PADDLE.targetX += PADDLE.speed * dt;
    PADDLE.targetX = Math.max(0, Math.min(W - PADDLE.w, PADDLE.targetX));
    PADDLE.x += (PADDLE.targetX - PADDLE.x) * Math.min(1, dt * 18);

    if (state === 'ready') {
      ball.x = PADDLE.x + PADDLE.w / 2;
      ball.y = PADDLE.y - BALL_R - 2;
    } else {
      const prevX = ball.x;
      const prevY = ball.y;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;

      if (ball.x - BALL_R <= 0) { ball.x = BALL_R; ball.vx = Math.abs(ball.vx); beep(180, 0.035, 'sine', 0.02); }
      if (ball.x + BALL_R >= W) { ball.x = W - BALL_R; ball.vx = -Math.abs(ball.vx); beep(180, 0.035, 'sine', 0.02); }
      if (ball.y - BALL_R <= 0) { ball.y = BALL_R; ball.vy = Math.abs(ball.vy); beep(180, 0.035, 'sine', 0.02); }

      const paddleTop = PADDLE.y;
      if (ball.vy > 0 && prevY + BALL_R <= paddleTop && ball.y + BALL_R >= paddleTop && ball.x >= PADDLE.x - BALL_R && ball.x <= PADDLE.x + PADDLE.w + BALL_R) {
        const hit = (ball.x - (PADDLE.x + PADDLE.w / 2)) / (PADDLE.w / 2);
        const angle = hit * 1.08;
        const speed = Math.min(760, Math.hypot(ball.vx, ball.vy) * 1.015);
        ball.vx = Math.sin(angle) * speed;
        ball.vy = -Math.cos(angle) * speed;
        ball.y = paddleTop - BALL_R - 1;
        beep(300 + Math.abs(hit) * 240, 0.07, 'triangle', 0.045);
      }

      collideBricks();
      if (ball.y - BALL_R > H) loseBall();
      if (state === 'play' && bricks.every(brick => !brick.alive)) nextLevel();
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= Math.pow(0.08, dt); p.vy *= Math.pow(0.08, dt);
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
  }

  function roundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function drawBackground() {
    ctx.fillStyle = '#080f18';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(101,232,224,.055)';
    ctx.lineWidth = 1;
    for (let x = 30; x < W; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 24; y < H; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    const glow = ctx.createRadialGradient(W / 2, 300, 60, W / 2, 300, 520);
    glow.addColorStop(0, 'rgba(44,104,119,.11)');
    glow.addColorStop(1, 'rgba(8,15,24,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }

  function drawBricks() {
    for (const b of bricks) {
      if (!b.alive) continue;
      ctx.save();
      const art = brickArts[b.art];
      ctx.shadowColor = b.art === 0 ? '#ff653f' : '#00e8bb';
      ctx.shadowBlur = 10;
      if (art.complete && art.naturalWidth) {
        const artH = b.w * art.naturalHeight / art.naturalWidth;
        ctx.drawImage(art, b.x, b.y + (b.h - artH) / 2, b.w, artH);
      } else {
        ctx.fillStyle = b.art === 0 ? '#ff653f' : '#00e8bb';
        roundedRect(b.x, b.y, b.w, b.h, 6);
        ctx.fill();
      }
      ctx.restore();
    }
  }
  function drawPaddle() {
    const artHeight = PADDLE.w * (736 / 1603);
    const artTop = PADDLE.y - artHeight * 0.245;
    ctx.save();
    ctx.shadowColor = '#65e8e0';
    ctx.shadowBlur = 13;
    if (paddleArt.complete && paddleArt.naturalWidth) {
      ctx.drawImage(paddleArt, PADDLE.x, artTop, PADDLE.w, artHeight);
    } else {
      ctx.fillStyle = '#d3fff5';
      roundedRect(PADDLE.x, PADDLE.y, PADDLE.w, PADDLE.h, 8);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBall() {
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ballRotation);
    ctx.shadowColor = '#fff2c0';
    ctx.shadowBlur = 15;
    if (ballArt.complete && ballArt.naturalWidth) {
      const diameter = BALL_R * 2 + 6;
      ctx.drawImage(ballArt, -diameter / 2, -diameter / 2, diameter, diameter);
    } else {
      ctx.fillStyle = '#fff8d9';
      ctx.beginPath(); ctx.arc(0, 0, BALL_R, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles() {
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  function draw() {
    drawBackground();
    drawBricks();
    drawParticles();
    drawPaddle();
    drawBall();
    if (state === 'ready') {
      ctx.fillStyle = 'rgba(210,239,231,.7)';
      ctx.font = '12px ui-monospace, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('TOQUE OU ESPAÇO PARA LANÇAR', W / 2, 530);
      ctx.textAlign = 'left';
    }
  }

  function pointerX(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = W / rect.width;
    return (event.clientX - rect.left) * scaleX;
  }

  canvas.addEventListener('pointerdown', event => {
    pointerActive = true;
    canvas.setPointerCapture?.(event.pointerId);
    PADDLE.targetX = Math.max(0, Math.min(W - PADDLE.w, pointerX(event) - PADDLE.w / 2));
    if (state === 'ready') launchBall();
    event.preventDefault();
  });
  canvas.addEventListener('pointermove', event => {
    if (!pointerActive && event.pointerType !== 'mouse') return;
    PADDLE.targetX = Math.max(0, Math.min(W - PADDLE.w, pointerX(event) - PADDLE.w / 2));
  });
  canvas.addEventListener('pointerup', () => { pointerActive = false; });
  canvas.addEventListener('pointercancel', () => { pointerActive = false; });

  window.addEventListener('keydown', event => {
    if (['ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    keys[event.key] = true;
    if ((event.key === ' ' || event.key === 'Enter') && state === 'ready') launchBall();
    if ((event.key === 'p' || event.key === 'P' || event.key === 'Escape') && state === 'play') { state = 'pause'; showOverlay('pause'); }
    else if ((event.key === 'p' || event.key === 'P' || event.key === 'Escape' || event.key === ' ') && state === 'pause') { state = 'play'; hideOverlay(); }
  });
  window.addEventListener('keyup', event => { keys[event.key] = false; });
  window.addEventListener('blur', () => { keys = Object.create(null); if (state === 'play') { state = 'pause'; showOverlay('pause'); } });

  mainButton.addEventListener('click', () => {
    initAudio();
    if (state === 'title' || state === 'gameover') startGame();
    else if (state === 'pause') { state = 'play'; hideOverlay(); }
  });
  soundButton.addEventListener('click', () => {
    soundOn = !soundOn;
    soundButton.textContent = soundOn ? '♪ SOM: ON' : '♪ SOM: OFF';
    soundButton.setAttribute('aria-pressed', String(soundOn));
    if (soundOn) { initAudio(); beep(660, 0.08, 'sine', 0.04); }
  });

  function frame(timestamp) {
    const dt = Math.min(0.033, (timestamp - lastTime) / 1000 || 0);
    lastTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  updateHud();
  showOverlay('title');
  requestAnimationFrame(frame);
})();
