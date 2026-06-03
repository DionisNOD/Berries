const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

const GRAVITY = 980;
const FRICTION = 0.995;
const BOUNCE = 0.55;
const CANDY_RADIUS = 22;
const POP_DURATION = 0.35;

const PALETTE = [
  ['#ff4d6d', '#ff8fa3', '#c9184a'],
  ['#ff6b35', '#ffb347', '#e85d04'],
  ['#9b5de5', '#c77dff', '#7209b7'],
  ['#00bbf9', '#90e0ef', '#0077b6'],
  ['#06d6a0', '#b7e4c7', '#1b9e77'],
  ['#ffd60a', '#ffe66d', '#fca311'],
];

let width = 0;
let height = 0;
let dpr = 1;
let gravityX = 0;
let gravityY = GRAVITY;
let motionReady = false;

const candies = [];
const pops = [];

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function randomPalette() {
  return PALETTE[Math.floor(Math.random() * PALETTE.length)];
}

class Candy {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.vx = (Math.random() - 0.5) * 80;
    this.vy = (Math.random() - 0.5) * 40;
    this.radius = CANDY_RADIUS * (0.85 + Math.random() * 0.3);
    this.rotation = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 4;
    this.colors = randomPalette();
    this.wobble = Math.random() * Math.PI * 2;
  }

  contains(px, py) {
    const dx = px - this.x;
    const dy = py - this.y;
    return dx * dx + dy * dy <= this.radius * this.radius * 1.15;
  }

  update(dt) {
    this.vx += gravityX * dt;
    this.vy += gravityY * dt;
    this.vx *= FRICTION;
    this.vy *= FRICTION;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.rotation += this.spin * dt;
    this.wobble += dt * 5;

    const r = this.radius;
    if (this.x < r) {
      this.x = r;
      this.vx *= -BOUNCE;
    } else if (this.x > width - r) {
      this.x = width - r;
      this.vx *= -BOUNCE;
    }
    if (this.y < r) {
      this.y = r;
      this.vy *= -BOUNCE;
    } else if (this.y > height - r) {
      this.y = height - r;
      this.vy *= -BOUNCE;
    }
  }

  draw() {
    const { x, y, radius: r, rotation, colors, wobble } = this;
    const squash = 1 + Math.sin(wobble) * 0.04;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(1, squash);

    const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.35, r * 0.1, 0, 0, r);
    grad.addColorStop(0, colors[1]);
    grad.addColorStop(0.55, colors[0]);
    grad.addColorStop(1, colors[2]);

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.15, -r);
    ctx.lineTo(-r * 0.15, r);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r);
    ctx.lineTo(r * 0.15, r);
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

class Pop {
  constructor(x, y, colors) {
    this.x = x;
    this.y = y;
    this.colors = colors;
    this.t = 0;
    this.particles = Array.from({ length: 14 }, () => ({
      angle: Math.random() * Math.PI * 2,
      speed: 120 + Math.random() * 220,
      size: 3 + Math.random() * 6,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));
  }

  update(dt) {
    this.t += dt;
    return this.t < POP_DURATION;
  }

  draw() {
    const progress = this.t / POP_DURATION;
    const alpha = 1 - progress;
    const ringR = CANDY_RADIUS * (0.5 + progress * 2.2);

    ctx.save();
    ctx.globalAlpha = alpha * 0.5;
    ctx.strokeStyle = this.colors[0];
    ctx.lineWidth = 3 * (1 - progress);
    ctx.beginPath();
    ctx.arc(this.x, this.y, ringR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (const p of this.particles) {
      const dist = p.speed * progress;
      const px = this.x + Math.cos(p.angle) * dist;
      const py = this.y + Math.sin(p.angle) * dist;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(px, py, p.size * (1 - progress * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

function updateGravityFromMotion(e) {
  const acc = e.accelerationIncludingGravity;
  if (!acc) return;

  let ax = acc.x ?? 0;
  let ay = acc.y ?? 0;

  const orient = screen.orientation?.type ?? '';
  if (orient.startsWith('landscape-primary')) {
    gravityX = -ay * GRAVITY / 9.81;
    gravityY = ax * GRAVITY / 9.81;
  } else if (orient.startsWith('landscape-secondary')) {
    gravityX = ay * GRAVITY / 9.81;
    gravityY = -ax * GRAVITY / 9.81;
  } else {
    gravityX = -ax * GRAVITY / 9.81;
    gravityY = -ay * GRAVITY / 9.81;
  }

  const len = Math.hypot(gravityX, gravityY);
  if (len > 0.01) {
    const scale = GRAVITY / len;
    gravityX *= scale;
    gravityY *= scale;
  }
}

function updateGravityFromOrientation(e) {
  const gamma = e.gamma ?? 0;
  const beta = e.beta ?? 0;
  const rad = Math.PI / 180;

  gravityX = Math.sin(gamma * rad) * GRAVITY;
  gravityY = Math.sin(beta * rad) * GRAVITY;

  const len = Math.hypot(gravityX, gravityY);
  if (len > 0.01) {
    const scale = GRAVITY / len;
    gravityX *= scale;
    gravityY *= scale;
  }
}

async function enableMotion() {
  if (motionReady) return true;

  if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
    try {
      const state = await DeviceMotionEvent.requestPermission();
      if (state !== 'granted') return false;
    } catch {
      return false;
    }
  }

  window.addEventListener('devicemotion', updateGravityFromMotion, { passive: true });
  window.addEventListener('deviceorientation', updateGravityFromOrientation, { passive: true });
  motionReady = true;
  return true;
}

function getPoint(e) {
  const t = e.changedTouches?.[0] ?? e.touches?.[0] ?? e;
  const rect = canvas.getBoundingClientRect();
  return {
    x: t.clientX - rect.left,
    y: t.clientY - rect.top,
  };
}

function findCandyAt(x, y) {
  for (let i = candies.length - 1; i >= 0; i--) {
    if (candies[i].contains(x, y)) return i;
  }
  return -1;
}

function popCandy(index) {
  const candy = candies[index];
  pops.push(new Pop(candy.x, candy.y, candy.colors));
  candies.splice(index, 1);
}

async function onPointerDown(e) {
  e.preventDefault();
  await enableMotion();

  const { x, y } = getPoint(e);
  const hit = findCandyAt(x, y);

  if (hit >= 0) {
    popCandy(hit);
  } else {
    candies.push(new Candy(x, y));
  }
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;

  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, width, height);

  for (const candy of candies) {
    candy.update(dt);
    candy.draw();
  }

  for (let i = pops.length - 1; i >= 0; i--) {
    if (pops[i].update(dt)) {
      pops[i].draw();
    } else {
      pops.splice(i, 1);
    }
  }

  requestAnimationFrame(frame);
}

resize();
window.addEventListener('resize', resize);
canvas.addEventListener('touchstart', onPointerDown, { passive: false });
canvas.addEventListener('mousedown', onPointerDown);

requestAnimationFrame(frame);
