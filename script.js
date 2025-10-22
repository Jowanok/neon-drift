/* Neon Drift — by AJONG POGI */
/* Includes music, crash sound, lives, leaderboard, and difficulty */

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI elements
const menu = document.getElementById('menu');
const playBtn = document.getElementById('play-btn');
const musicToggle = document.getElementById('music-toggle');
const difficultySelect = document.getElementById('difficulty');

const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const msgEl = document.getElementById('msg');

const gameOverPanel = document.getElementById('game-over-panel');
const retryBtn = document.getElementById('retry-btn');
const menuBtn = document.getElementById('menu-btn');
const gameoverLeader = document.getElementById('gameover-leader');

const mobileControls = document.getElementById('mobile-controls');
const leftBtn = document.getElementById('left-btn');
const rightBtn = document.getElementById('right-btn');

const leaderboardList = document.getElementById('leaderboard');

// ---------- AUDIO ----------
const bgMusic = new Audio('music.mp3');
bgMusic.loop = true;
bgMusic.volume = 0.4;

const crashSound = new Audio('crash.mp3');
crashSound.volume = 0.8;
// ---------- end AUDIO ----------

// Game state
let state = 'menu';
let difficulty = 'normal';
let speedMultiplier = 1;
let car, obstacles, score, lives;
let keys = { left: false, right: false };
let spawnRate = 0.02;
let lastTimestamp = 0;

// Trail effect
let trail = [];
const TRAIL_MAX = 18;

// Responsive canvas
function resizeCanvas() {
  const maxW = Math.min(window.innerWidth * 0.95, 480);
  const maxH = Math.min(window.innerHeight * 0.82, 800);
  canvas.width = Math.round(maxW);
  canvas.height = Math.round(maxH);
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

// Entities
class Car {
  constructor() {
    this.width = canvas.width * 0.14;
    this.height = canvas.height * 0.18;
    this.x = canvas.width / 2 - this.width / 2;
    this.y = canvas.height - this.height - 20;
    this.speed = Math.max(4, canvas.width * 0.018);
  }
  move() {
    if (keys.left) this.x -= this.speed;
    if (keys.right) this.x += this.speed;
    if (this.x < 6) this.x = 6;
    if (this.x + this.width > canvas.width - 6)
      this.x = canvas.width - this.width - 6;
  }
  draw() {
    trail.unshift({
      x: this.x,
      y: this.y + this.height * 0.5,
      w: this.width,
      h: this.height * 0.35,
      alpha: 0.9,
    });
    if (trail.length > TRAIL_MAX) trail.pop();

    for (let i = trail.length - 1; i >= 0; i--) {
      const t = trail[i];
      const scale = 1 - i / (TRAIL_MAX + 2);
      ctx.save();
      ctx.globalAlpha = t.alpha * scale * 0.85;
      ctx.fillStyle = '#00fff7';
      const w = t.w * scale;
      const h = t.h * scale;
      const x = t.x + (t.w - w) / 2;
      const y = t.y + (t.h - h) / 2 + i * 0.6;
      roundRect(ctx, x, y, w, h, 6, true, false);
      ctx.restore();
    }

    ctx.save();
    ctx.shadowColor = '#00fff7';
    ctx.shadowBlur = 20;
    ctx.fillStyle = '#00fff7';
    roundRect(ctx, this.x, this.y, this.width, this.height, 8, true, false);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    roundRect(
      ctx,
      this.x + this.width * 0.18,
      this.y + this.height * 0.12,
      this.width * 0.64,
      this.height * 0.28,
      4,
      true,
      false
    );
    ctx.restore();
  }
}

class Obstacle {
  constructor() {
    this.width = canvas.width * 0.12;
    this.height = canvas.height * 0.16;
    this.x = Math.random() * (canvas.width - this.width - 12) + 6;
    this.y = -this.height - Math.random() * 200;
    this.speed = (2 + Math.random() * 2.2) * speedMultiplier;
    this.color = '#ff007c';
  }
  update() {
    this.y += this.speed;
  }
  draw() {
    ctx.save();
    ctx.shadowColor = this.color;
    ctx.shadowBlur = 16;
    ctx.fillStyle = this.color;
    roundRect(ctx, this.x, this.y, this.width, this.height, 8, true, false);
    ctx.restore();
  }
}

// Utility rounded rect
function roundRect(ctx, x, y, w, h, r, fill, stroke) {
  if (typeof stroke === 'undefined') stroke = true;
  if (typeof r === 'undefined') r = 5;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  if (fill) ctx.fill();
  if (stroke) ctx.stroke();
}

// Leaderboard
const STORAGE_KEY = 'neon_drift_scores';
function loadScores() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}
function saveScore(score) {
  const arr = loadScores();
  arr.push({ score: Number(score), date: new Date().toISOString() });
  arr.sort((a, b) => b.score - a.score);
  const top = arr.slice(0, 5);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(top));
  return top;
}
function renderLeaderboard() {
  const top = loadScores();
  leaderboardList.innerHTML = '';
  if (top.length === 0) {
    leaderboardList.innerHTML = '<li>- none yet -</li>';
    return;
  }
  top.forEach((r) => {
    const li = document.createElement('li');
    li.textContent = `${r.score}`;
    leaderboardList.appendChild(li);
  });
}

// UI helpers
function showMenu() {
  state = 'menu';
  menu.classList.remove('hidden');
  hud.classList.add('hidden');
  gameOverPanel.classList.add('hidden');
  mobileControls.classList.add('hidden');
  bgMusic.pause();
  renderLeaderboard();
}

function startGame() {
  difficulty = difficultySelect.value;
  setDifficulty(difficulty);
  menu.classList.add('hidden');
  hud.classList.remove('hidden');
  gameOverPanel.classList.add('hidden');
  mobileControls.classList.remove('hidden');
  state = 'playing';
  initGame();

  // Start background music
  bgMusic.currentTime = 0;
  bgMusic.play().catch(() => {
    console.log('Autoplay blocked until user interacts.');
  });
}

function setDifficulty(level) {
  difficulty = level;
  switch (level) {
    case 'easy':
      speedMultiplier = 0.85;
      spawnRate = 0.014;
      break;
    case 'hard':
      speedMultiplier = 1.4;
      spawnRate = 0.03;
      break;
    default:
      speedMultiplier = 1.0;
      spawnRate = 0.02;
  }
}

function initGame() {
  resizeCanvas();
  car = new Car();
  obstacles = [];
  score = 0;
  lives = 3;
  trail = [];
  updateHUD();
  msgEl.classList.add('hidden');
  lastTimestamp = performance.now();
  requestAnimationFrame(gameLoop);
}

function updateHUD() {
  scoreEl.textContent = `Score: ${score}`;
  const hearts = '❤'.repeat(Math.max(0, lives));
  livesEl.innerHTML = `Lives: <span style="color:#ff6b87">${hearts}</span>`;
}

// collision detection
function intersects(a, b) {
  return !(
    b.x > a.x + a.width ||
    b.x + b.width < a.x ||
    b.y > a.y + a.height ||
    b.y + b.height < a.y
  );
}

// show "try again" message
function showTryAgain() {
  msgEl.textContent = "It's okay, try again";
  msgEl.classList.remove('hidden');
  setTimeout(() => {
    msgEl.classList.add('hidden');
  }, 1500);
}

function endGame() {
  state = 'gameover';
  bgMusic.pause();
  const top = saveScore(score);
  gameoverLeader.innerHTML = `<strong>Top:</strong> ${top
    .map((t) => t.score)
    .join(' • ')}`;
  gameOverPanel.classList.remove('hidden');
  hud.classList.add('hidden');
  mobileControls.classList.add('hidden');
}

function gameLoop(ts) {
  if (state !== 'playing') return;
  const dt = ts - lastTimestamp;
  lastTimestamp = ts;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const gap = Math.max(28, Math.round(canvas.height * 0.06));
  for (let y = -(ts / 6) % gap; y < canvas.height; y += gap) {
    ctx.fillStyle = 'rgba(0,255,255,0.06)';
    ctx.fillRect(0, y, canvas.width, 2);
  }

  const roadPad = canvas.width * 0.06;
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  ctx.fillRect(roadPad, 0, canvas.width - roadPad * 2, canvas.height);

  car.move();
  car.draw();

  if (Math.random() < spawnRate) obstacles.push(new Obstacle());

  for (let i = obstacles.length - 1; i >= 0; i--) {
    const o = obstacles[i];
    o.update();
    o.draw();

    if (intersects(car, o)) {
      crashSound.currentTime = 0;
      crashSound.play().catch(() => {});
      obstacles.splice(i, 1);
      lives--;
      updateHUD();
      if (lives > 0) {
        showTryAgain();
      } else {
        endGame();
        return;
      }
    } else if (o.y > canvas.height + 50) {
      obstacles.splice(i, 1);
      score++;
      updateHUD();
    }
  }

  requestAnimationFrame(gameLoop);
}

// Controls
window.addEventListener('keydown', (e) => {
  if (state === 'menu' && e.code === 'Space') startGame();
  if (state === 'gameover' && e.code === 'Space') startGame();
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

leftBtn.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    keys.left = true;
  },
  { passive: false }
);
leftBtn.addEventListener(
  'touchend',
  (e) => {
    e.preventDefault();
    keys.left = false;
  },
  { passive: false }
);
rightBtn.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    keys.right = true;
  },
  { passive: false }
);
rightBtn.addEventListener(
  'touchend',
  (e) => {
    e.preventDefault();
    keys.right = false;
  },
  { passive: false }
);

canvas.addEventListener(
  'touchstart',
  () => {
    if (state === 'gameover') startGame();
  },
  { passive: true }
);

playBtn.addEventListener('click', () => startGame());
retryBtn.addEventListener('click', () => startGame());
menuBtn.addEventListener('click', () => showMenu());

// Music toggle
let musicOn = true;
musicToggle.addEventListener('click', () => {
  musicOn = !musicOn;
  if (musicOn) {
    bgMusic.play().catch(() => {});
    musicToggle.textContent = 'Music: ON';
  } else {
    bgMusic.pause();
    musicToggle.textContent = 'Music: OFF';
  }
});

showMenu();
