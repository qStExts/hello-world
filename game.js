(() => {
  'use strict';

  // ─── Constants ────────────────────────────────────────────────────────────
  const GRID = 20;        // cells per row/col
  const CELL = 20;        // px per cell (canvas = 400×400)
  const POINTS_PER_FOOD = 10;
  const LEVEL_THRESHOLD = 5; // foods per level-up

  const SPEEDS = [150, 130, 110, 90, 75, 62, 50]; // ms per tick per level

  const DIR = {
    up:    { x: 0,  y: -1 },
    down:  { x: 0,  y:  1 },
    left:  { x: -1, y:  0 },
    right: { x: 1,  y:  0 },
  };

  const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };

  // ─── DOM refs ─────────────────────────────────────────────────────────────
  const canvas       = document.getElementById('game-canvas');
  const ctx          = canvas.getContext('2d');
  const scoreEl      = document.getElementById('score');
  const bestEl       = document.getElementById('best-score');
  const levelEl      = document.getElementById('level');
  const finalScoreEl = document.getElementById('final-score');
  const newRecordEl  = document.getElementById('new-record-label');

  const startScreen   = document.getElementById('start-screen');
  const pauseScreen   = document.getElementById('pause-screen');
  const gameoverScreen = document.getElementById('gameover-screen');

  document.getElementById('start-btn').addEventListener('click', startGame);
  document.getElementById('resume-btn').addEventListener('click', resume);
  document.getElementById('restart-btn').addEventListener('click', startGame);
  document.getElementById('pause-btn').addEventListener('click', togglePause);

  // Mobile D-pad
  document.querySelectorAll('.ctrl-btn').forEach(btn => {
    btn.addEventListener('click', () => changeDirection(btn.dataset.dir));
  });

  // ─── State ────────────────────────────────────────────────────────────────
  let snake, direction, nextDirection, food, score, level, foodCount;
  let running = false, paused = false;
  let tickTimer = null;
  let bestScore = Number(localStorage.getItem('snakeBest') || 0);
  bestEl.textContent = bestScore;

  // ─── Game lifecycle ───────────────────────────────────────────────────────
  function startGame() {
    hideAll();
    snake = [
      { x: 10, y: 10 },
      { x: 9,  y: 10 },
      { x: 8,  y: 10 },
    ];
    direction     = 'right';
    nextDirection = 'right';
    score     = 0;
    level     = 1;
    foodCount = 0;
    running   = true;
    paused    = false;

    updateHUD();
    placeFood();
    clearInterval(tickTimer);
    scheduleTick();
    draw();
  }

  function scheduleTick() {
    const speed = SPEEDS[Math.min(level - 1, SPEEDS.length - 1)];
    clearInterval(tickTimer);
    tickTimer = setInterval(tick, speed);
  }

  function tick() {
    if (!running || paused) return;
    direction = nextDirection;

    const head = { x: snake[0].x + DIR[direction].x, y: snake[0].y + DIR[direction].y };

    // Wall collision
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) {
      return endGame();
    }

    // Self collision
    if (snake.some(s => s.x === head.x && s.y === head.y)) {
      return endGame();
    }

    snake.unshift(head);

    // Eat food
    if (head.x === food.x && head.y === food.y) {
      score += POINTS_PER_FOOD * level;
      foodCount++;

      // Level up
      if (foodCount % LEVEL_THRESHOLD === 0) {
        level = Math.min(level + 1, SPEEDS.length);
        scheduleTick();
      }

      updateHUD();
      placeFood();
    } else {
      snake.pop();
    }

    draw();
  }

  function endGame() {
    running = false;
    clearInterval(tickTimer);

    const isRecord = score > bestScore;
    if (isRecord) {
      bestScore = score;
      localStorage.setItem('snakeBest', bestScore);
      bestEl.textContent = bestScore;
    }

    finalScoreEl.textContent = score;
    newRecordEl.classList.toggle('hidden', !isRecord);
    gameoverScreen.classList.remove('hidden');

    drawDead();
  }

  function togglePause() {
    if (!running) return;
    paused ? resume() : pause();
  }

  function pause() {
    paused = true;
    pauseScreen.classList.remove('hidden');
  }

  function resume() {
    paused = false;
    pauseScreen.classList.add('hidden');
  }

  function hideAll() {
    startScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    gameoverScreen.classList.add('hidden');
  }

  // ─── Input ────────────────────────────────────────────────────────────────
  function changeDirection(dir) {
    if (!running || paused) return;
    if (OPPOSITE[dir] === direction) return;
    nextDirection = dir;
  }

  document.addEventListener('keydown', e => {
    const map = {
      ArrowUp: 'up', w: 'up', W: 'up',
      ArrowDown: 'down', s: 'down', S: 'down',
      ArrowLeft: 'left', a: 'left', A: 'left',
      ArrowRight: 'right', d: 'right', D: 'right',
    };
    if (map[e.key]) {
      e.preventDefault();
      changeDirection(map[e.key]);
    }
    if (e.key === 'p' || e.key === 'P' || e.key === ' ') {
      e.preventDefault();
      togglePause();
    }
  });

  // Touch swipe
  let touchStart = null;
  canvas.addEventListener('touchstart', e => {
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  }, { passive: true });
  canvas.addEventListener('touchend', e => {
    if (!touchStart) return;
    const dx = e.changedTouches[0].clientX - touchStart.x;
    const dy = e.changedTouches[0].clientY - touchStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 15) return;
    if (Math.abs(dx) > Math.abs(dy)) {
      changeDirection(dx > 0 ? 'right' : 'left');
    } else {
      changeDirection(dy > 0 ? 'down' : 'up');
    }
    touchStart = null;
  }, { passive: true });

  // ─── Food placement ───────────────────────────────────────────────────────
  function placeFood() {
    let pos;
    do {
      pos = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
    } while (snake.some(s => s.x === pos.x && s.y === pos.y));
    food = pos;
  }

  // ─── HUD ─────────────────────────────────────────────────────────────────
  function updateHUD() {
    scoreEl.textContent = score;
    levelEl.textContent = level;
    bestEl.textContent  = Math.max(score, bestScore);
  }

  // ─── Drawing ──────────────────────────────────────────────────────────────
  const COLORS = {
    grid:      '#1e2235',
    snakeHead: '#4ade80',
    snakeBody: '#22c55e',
    snakeTail: '#16a34a',
    foodOuter: '#f87171',
    foodInner: '#fca5a5',
    dead:      '#374151',
  };

  function draw() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    drawGrid(w, h);
    drawFood();
    drawSnake(false);
  }

  function drawDead() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    drawGrid(w, h);
    drawFood();
    drawSnake(true);
  }

  function drawGrid(w, h) {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, h);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(w, i * CELL);
      ctx.stroke();
    }
  }

  function drawFood() {
    const cx = food.x * CELL + CELL / 2;
    const cy = food.y * CELL + CELL / 2;
    const r  = CELL / 2 - 2;

    // Glow
    const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, r + 4);
    grd.addColorStop(0, 'rgba(248,113,113,0.5)');
    grd.addColorStop(1, 'rgba(248,113,113,0)');
    ctx.fillStyle = grd;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 4, 0, Math.PI * 2);
    ctx.fill();

    // Body
    ctx.fillStyle = COLORS.foodOuter;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // Shine
    ctx.fillStyle = COLORS.foodInner;
    ctx.beginPath();
    ctx.arc(cx - r * 0.25, cy - r * 0.25, r * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSnake(dead) {
    snake.forEach((seg, i) => {
      const x = seg.x * CELL;
      const y = seg.y * CELL;
      const pad = 1;
      const size = CELL - pad * 2;
      const radius = i === 0 ? 6 : 4;

      if (dead) {
        ctx.fillStyle = COLORS.dead;
      } else if (i === 0) {
        ctx.fillStyle = COLORS.snakeHead;
      } else {
        const t = i / (snake.length - 1 || 1);
        ctx.fillStyle = lerpColor(COLORS.snakeBody, COLORS.snakeTail, t);
      }

      // Rounded rect segment
      roundRect(ctx, x + pad, y + pad, size, size, radius);
      ctx.fill();

      // Eyes on head
      if (i === 0 && !dead) {
        drawEyes(seg);
      }
    });
  }

  function drawEyes(head) {
    const cx = head.x * CELL + CELL / 2;
    const cy = head.y * CELL + CELL / 2;
    const eyeR = 2.5;
    const pupilR = 1.2;

    const offsets = {
      right: [{ x: 4, y: -3 }, { x: 4, y: 3 }],
      left:  [{ x: -4, y: -3 }, { x: -4, y: 3 }],
      up:    [{ x: -3, y: -4 }, { x: 3, y: -4 }],
      down:  [{ x: -3, y: 4 },  { x: 3, y: 4 }],
    };

    (offsets[direction] || offsets.right).forEach(off => {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + off.x, cy + off.y, eyeR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#1a1d27';
      ctx.beginPath();
      ctx.arc(cx + off.x, cy + off.y, pupilR, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  // ─── Helpers ──────────────────────────────────────────────────────────────
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function lerpColor(a, b, t) {
    const parse = c => [
      parseInt(c.slice(1, 3), 16),
      parseInt(c.slice(3, 5), 16),
      parseInt(c.slice(5, 7), 16),
    ];
    const [ar, ag, ab] = parse(a);
    const [br, bg, bb] = parse(b);
    const r = Math.round(ar + (br - ar) * t);
    const g = Math.round(ag + (bg - ag) * t);
    const bl = Math.round(ab + (bb - ab) * t);
    return `rgb(${r},${g},${bl})`;
  }

  // ─── Initial render ───────────────────────────────────────────────────────
  // Draw empty grid on load
  (function init() {
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    drawGrid(w, h);
  })();
})();
