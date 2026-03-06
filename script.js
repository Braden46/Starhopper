const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const livesEl = document.getElementById('lives');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayText = document.getElementById('overlay-text');
const startBtn = document.getElementById('start-btn');

const W = canvas.width;
const H = canvas.height;
const GRAVITY = 0.52;
const keys = { left: false, right: false };

let bestScore = Number(localStorage.getItem('star-hopper-best') || 0);
bestEl.textContent = bestScore;

const state = {
  running: false,
  score: 0,
  lives: 3,
  frame: 0,
  cameraY: 0,
  stars: [],
  platforms: [],
  meteors: [],
  particles: [],
  touchX: null,
  player: null,
};

function rand(min, max) {
  return Math.random() * (max - min) + min;
}

function resetGame() {
  state.running = true;
  state.score = 0;
  state.lives = 3;
  state.frame = 0;
  state.cameraY = 0;
  state.stars = [];
  state.platforms = [];
  state.meteors = [];
  state.particles = [];
  state.player = {
    x: W / 2,
    y: H - 120,
    w: 28,
    h: 34,
    vx: 0,
    vy: -8,
    glow: 0,
    invulnerable: 0,
  };

  let y = H - 70;
  for (let i = 0; i < 14; i++) {
    spawnPlatform(y, i === 0 ? W / 2 - 80 : rand(80, W - 180));
    y -= rand(70, 105);
  }

  updateHud();
  hideOverlay();
}

function spawnPlatform(y, x = rand(60, W - 180)) {
  const moving = Math.random() < 0.22;
  const platform = {
    x,
    y,
    w: rand(92, 156),
    h: 16,
    moving,
    dx: moving ? rand(1.1, 1.8) * (Math.random() < 0.5 ? -1 : 1) : 0,
    star: Math.random() < 0.58,
  };
  state.platforms.push(platform);

  if (platform.star) {
    state.stars.push({
      x: platform.x + platform.w / 2,
      y: platform.y - 18,
      r: 10,
      taken: false,
      pulse: rand(0, Math.PI * 2),
    });
  }
}

function spawnMeteor() {
  state.meteors.push({
    x: rand(30, W - 30),
    y: state.cameraY - 80,
    r: rand(16, 28),
    vy: rand(2.4, 3.6) + state.score * 0.01,
    vx: rand(-1.2, 1.2),
    spin: rand(-0.08, 0.08),
    angle: 0,
  });
}

function updateHud() {
  scoreEl.textContent = Math.floor(state.score);
  livesEl.textContent = state.lives;
  bestEl.textContent = bestScore;
}

function showOverlay(title, text, buttonLabel = 'Play Again') {
  overlayTitle.textContent = title;
  overlayText.textContent = text;
  startBtn.textContent = buttonLabel;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function addBurst(x, y, color = '#8ef6ff', count = 12) {
  for (let i = 0; i < count; i++) {
    state.particles.push({
      x,
      y,
      vx: rand(-2.4, 2.4),
      vy: rand(-2.4, 2.4),
      life: rand(20, 40),
      color,
    });
  }
}

function gameOver() {
  state.running = false;
  if (state.score > bestScore) {
    bestScore = Math.floor(state.score);
    localStorage.setItem('star-hopper-best', bestScore);
  }
  updateHud();
  showOverlay(
    'Game Over',
    `You scored ${Math.floor(state.score)}. Press Start Game or tap R to jump back in.`,
    'Restart'
  );
}

function handleInput() {
  const p = state.player;
  const target = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
  p.vx += target * 0.75;
  p.vx *= 0.9;
  p.vx = Math.max(-6, Math.min(6, p.vx));
}

function update() {
  if (!state.running) return;

  state.frame++;
  const p = state.player;
  handleInput();

  p.vy += GRAVITY;
  p.x += p.vx;
  p.y += p.vy;
  p.glow += 0.08;
  if (p.invulnerable > 0) p.invulnerable--;

  if (p.x < -p.w) p.x = W;
  if (p.x > W) p.x = -p.w;

  for (const platform of state.platforms) {
    if (platform.moving) {
      platform.x += platform.dx;
      if (platform.x < 20 || platform.x + platform.w > W - 20) platform.dx *= -1;
    }

    const landing =
      p.vy > 0 &&
      p.x + p.w > platform.x &&
      p.x < platform.x + platform.w &&
      p.y + p.h >= platform.y &&
      p.y + p.h <= platform.y + 18;

    if (landing) {
      p.y = platform.y - p.h;
      p.vy = -12.5;
      state.score += 2;
      addBurst(p.x + p.w / 2, platform.y, '#ffd166', 5);
    }
  }

  for (const star of state.stars) {
    if (star.taken) continue;
    star.pulse += 0.12;
    const dx = p.x + p.w / 2 - star.x;
    const dy = p.y + p.h / 2 - star.y;
    if (Math.hypot(dx, dy) < p.w) {
      star.taken = true;
      state.score += 25;
      addBurst(star.x, star.y, '#8ef6ff', 18);
    }
  }

  if (p.y - state.cameraY < H * 0.35) {
    state.cameraY = p.y - H * 0.35;
  }

  while (state.platforms.length && state.platforms[0].y > state.cameraY + H + 60) {
    state.platforms.shift();
  }
  while (state.stars.length && state.stars[0].y > state.cameraY + H + 80) {
    state.stars.shift();
  }

  const highestY = Math.min(...state.platforms.map(pl => pl.y));
  while (highestY > state.cameraY - 220 && state.platforms.length < 20) {
    spawnPlatform(highestY - rand(70, 110));
  }

  if (state.frame % Math.max(70, 150 - Math.floor(state.score / 8)) === 0) {
    spawnMeteor();
  }

  for (const meteor of state.meteors) {
    meteor.x += meteor.vx;
    meteor.y += meteor.vy;
    meteor.angle += meteor.spin;

    const nearestX = Math.max(p.x, Math.min(meteor.x, p.x + p.w));
    const nearestY = Math.max(p.y, Math.min(meteor.y, p.y + p.h));
    const dist = Math.hypot(meteor.x - nearestX, meteor.y - nearestY);

    if (dist < meteor.r && p.invulnerable === 0) {
      state.lives -= 1;
      p.invulnerable = 90;
      p.vy = -9;
      addBurst(meteor.x, meteor.y, '#ff7a7a', 20);
      if (state.lives <= 0) {
        gameOver();
        return;
      }
    }
  }

  state.meteors = state.meteors.filter(m => m.y < state.cameraY + H + 100);

  for (const particle of state.particles) {
    particle.x += particle.vx;
    particle.y += particle.vy;
    particle.life -= 1;
  }
  state.particles = state.particles.filter(particle => particle.life > 0);

  if (p.y > state.cameraY + H + 60) {
    state.lives -= 1;
    if (state.lives <= 0) {
      gameOver();
      return;
    }
    p.x = W / 2;
    p.y = state.cameraY + H * 0.45;
    p.vx = 0;
    p.vy = -10;
    p.invulnerable = 90;
  }

  if (state.score > bestScore) {
    bestScore = Math.floor(state.score);
    localStorage.setItem('star-hopper-best', bestScore);
  }

  updateHud();
}

function drawBackground() {
  ctx.save();
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, '#091126');
  gradient.addColorStop(1, '#231f45');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  for (let i = 0; i < 80; i++) {
    const x = (i * 113) % W;
    const y = ((i * 97) % H + state.cameraY * 0.15) % H;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + (i % 4) * 0.1})`;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();
}

function drawPlatforms() {
  for (const platform of state.platforms) {
    const y = platform.y - state.cameraY;
    ctx.fillStyle = '#6f7cff';
    ctx.fillRect(platform.x, y, platform.w, platform.h);
    ctx.fillStyle = '#a9b0ff';
    ctx.fillRect(platform.x + 4, y + 3, platform.w - 8, 4);
  }
}

function drawStars() {
  for (const star of state.stars) {
    if (star.taken) continue;
    const y = star.y - state.cameraY;
    const pulse = 1 + Math.sin(star.pulse) * 0.16;
    ctx.save();
    ctx.translate(star.x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (Math.PI * 2 * i) / 5 - Math.PI / 2;
      const ax = Math.cos(a) * star.r;
      const ay = Math.sin(a) * star.r;
      ctx.lineTo(ax, ay);
      const b = a + Math.PI / 5;
      ctx.lineTo(Math.cos(b) * (star.r * 0.45), Math.sin(b) * (star.r * 0.45));
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawMeteors() {
  for (const meteor of state.meteors) {
    const y = meteor.y - state.cameraY;
    ctx.save();
    ctx.translate(meteor.x, y);
    ctx.rotate(meteor.angle);
    ctx.fillStyle = '#ff7a7a';
    ctx.beginPath();
    ctx.arc(0, 0, meteor.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb0a8';
    ctx.beginPath();
    ctx.arc(-meteor.r * 0.25, -meteor.r * 0.2, meteor.r * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawPlayer() {
  const p = state.player;
  const y = p.y - state.cameraY;
  ctx.save();
  ctx.translate(p.x + p.w / 2, y + p.h / 2);
  const alpha = p.invulnerable > 0 && Math.floor(p.invulnerable / 5) % 2 === 0 ? 0.45 : 1;
  ctx.globalAlpha = alpha;

  ctx.shadowBlur = 18 + Math.sin(p.glow) * 5;
  ctx.shadowColor = '#8ef6ff';
  ctx.fillStyle = '#8ef6ff';
  ctx.beginPath();
  ctx.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, 12);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#07111f';
  ctx.beginPath();
  ctx.arc(-6, -2, 2.6, 0, Math.PI * 2);
  ctx.arc(6, -2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#07111f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 6, 6, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();
}

function drawParticles() {
  for (const particle of state.particles) {
    ctx.globalAlpha = particle.life / 40;
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y - state.cameraY, 3, 3);
  }
  ctx.globalAlpha = 1;
}

function draw() {
  drawBackground();
  drawPlatforms();
  drawStars();
  drawMeteors();
  drawParticles();
  drawPlayer();
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = true;
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = true;

  if (e.code === 'Space' && !state.running) resetGame();
  if (e.key.toLowerCase() === 'r') resetGame();
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') keys.left = false;
  if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') keys.right = false;
});

canvas.addEventListener('pointerdown', (e) => {
  const rect = canvas.getBoundingClientRect();
  const x = e.clientX - rect.left;
  state.touchX = x;
  if (!state.running) resetGame();
  if (x < rect.width / 2) keys.left = true;
  else keys.right = true;
});

canvas.addEventListener('pointerup', () => {
  keys.left = false;
  keys.right = false;
});

canvas.addEventListener('pointerleave', () => {
  keys.left = false;
  keys.right = false;
});

startBtn.addEventListener('click', resetGame);
showOverlay(
  'Star Hopper',
  'Use A/D or ←/→ to move. Land on platforms, collect glowing stars, and dodge meteors. Press Space or Start Game.',
  'Start Game'
);
loop();
