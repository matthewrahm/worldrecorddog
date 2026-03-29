// ===== WORLD RECORD DOG — Script =====

// ============ CONFIG ============
const CONFIG = {
  LAUNCH_DATE: new Date('2026-03-19T23:08:00Z'),
  CONTRACT_ADDRESS: 'YOUR_CONTRACT_ADDRESS_HERE',
  PUMP_FUN_URL: 'https://pump.fun/coin/',
  JUPITER_URL: 'https://jup.ag/swap/SOL-',
  DEXSCREENER_URL: 'https://dexscreener.com/solana/',
  TWITTER_URL: 'https://x.com/DogWifRecord',
  DEXSCREENER_API: 'https://api.dexscreener.com/latest/dex/tokens/',
  REFRESH_INTERVAL: 30000,
  TARGET_MCAP: 10000000,
  WIF_RECORD_SECONDS: (5 * 86400) + (14 * 3600) + (32 * 60) + 45,
};

// ============ STATE ============
let currentMarketCap = 0;
let animatingTo = 0;
let animationFrame = null;
const milestonesHit = new Set();

// ============ COUNTDOWN ============
function updateCountdown() {
  const now = new Date();
  const elapsed = now - CONFIG.LAUNCH_DATE;
  const isNeg = elapsed < 0;
  const abs = Math.abs(elapsed);

  const totalSec = Math.floor(abs / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;

  const pad = (n) => String(n).padStart(2, '0');
  const prefix = isNeg ? '-' : '';

  const el = (id) => document.getElementById(id);
  const daysEl = el('cd-days');
  const hoursEl = el('cd-hours');
  const minsEl = el('cd-mins');
  const secsEl = el('cd-secs');

  if (daysEl) daysEl.textContent = prefix + pad(d);
  if (hoursEl) hoursEl.textContent = pad(h);
  if (minsEl) minsEl.textContent = pad(m);
  if (secsEl) secsEl.textContent = pad(s);

  // Race timer display
  const raceTime = el('race-time-ours');
  if (raceTime) raceTime.textContent = `${pad(d)}:${pad(h)}:${pad(m)}:${pad(s)}`;

  // Race progress (time-based vs WIF)
  const timePct = Math.min((totalSec / CONFIG.WIF_RECORD_SECONDS) * 100, 100);
  const raceFill = el('race-fill-ours');
  if (raceFill) raceFill.style.width = timePct + '%';

  // Race status
  const raceStatus = el('race-status');
  if (raceStatus) {
    if (totalSec < CONFIG.WIF_RECORD_SECONDS) {
      const remaining = CONFIG.WIF_RECORD_SECONDS - totalSec;
      const rd = Math.floor(remaining / 86400);
      const rh = Math.floor((remaining % 86400) / 3600);
      raceStatus.textContent = rd > 0 ? `${rd}d ${rh}h AHEAD` : `${rh}h ${Math.floor((remaining % 3600) / 60)}m AHEAD`;
      raceStatus.style.color = '';
    } else {
      raceStatus.textContent = 'TIME EXCEEDED';
      raceStatus.style.color = 'var(--red)';
    }
  }

  // Stats elapsed
  const statsElapsed = el('stats-elapsed');
  if (statsElapsed) statsElapsed.textContent = `${d}d ${h}h ${m}m`;

  // Stats status
  const statsStatus = el('stats-status');
  if (statsStatus) {
    statsStatus.textContent = totalSec < CONFIG.WIF_RECORD_SECONDS ? 'RACING' : 'BEHIND';
  }
}

// ============ MARKET CAP ============
async function fetchMarketCap() {
  if (!CONFIG.CONTRACT_ADDRESS || CONFIG.CONTRACT_ADDRESS === 'YOUR_CONTRACT_ADDRESS_HERE') return;

  try {
    const res = await fetch(CONFIG.DEXSCREENER_API + CONFIG.CONTRACT_ADDRESS);
    if (!res.ok) throw new Error('API error');

    const data = await res.json();
    if (data.pairs && data.pairs.length > 0) {
      const sorted = data.pairs.sort((a, b) =>
        (b.liquidity?.usd || 0) - (a.liquidity?.usd || 0)
      );
      const mcap = sorted[0].marketCap || sorted[0].fdv || 0;
      animateMarketCap(mcap);
      updateProgress(mcap);
      updateMarqueeData(mcap);
      checkMilestoneConfetti(mcap);
    }
  } catch (err) {
    console.warn('Market cap fetch failed:', err);
  }
}

// ============ NUMBER ANIMATION ============
function animateMarketCap(target) {
  animatingTo = target;
  const mcapEl = document.getElementById('mcap-value');
  if (!mcapEl) return;

  const start = currentMarketCap;
  const diff = target - start;
  const duration = 1500;
  const startTime = performance.now();

  function tick(now) {
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    const current = start + diff * eased;

    const formatted = formatCurrency(current);
    mcapEl.textContent = formatted;
    currentMarketCap = current;

    if (progress < 1) {
      animationFrame = requestAnimationFrame(tick);
    } else {
      currentMarketCap = target;
      mcapEl.textContent = formatCurrency(target);
      flashElement(mcapEl);
    }
  }

  if (animationFrame) cancelAnimationFrame(animationFrame);
  animationFrame = requestAnimationFrame(tick);
}

function formatCurrency(n) {
  if (n >= 1000000) return '$' + (n / 1000000).toFixed(2) + 'M';
  if (n >= 1000) return '$' + (n / 1000).toFixed(1) + 'K';
  return '$' + Math.floor(n).toLocaleString();
}

function flashElement(el) {
  el.classList.remove('flash');
  void el.offsetWidth; // force reflow
  el.classList.add('flash');
}

// ============ PROGRESS ============
function updateProgress(mcap) {
  const pct = Math.min((mcap / CONFIG.TARGET_MCAP) * 100, 100);

  const fill = document.getElementById('progress-fill');
  const pctEl = document.getElementById('progress-pct');
  if (fill) fill.style.width = pct + '%';
  if (pctEl) pctEl.textContent = pct.toFixed(2) + '%';

  // Milestone markers
  document.querySelectorAll('.milestone').forEach(el => {
    const threshold = Number(el.dataset.threshold);
    if (mcap >= threshold) {
      el.classList.add('reached');
    } else {
      el.classList.remove('reached');
    }
  });
}

// ============ MARQUEE UPDATER ============
function updateMarqueeData(mcap) {
  const formatted = formatCurrency(mcap);
  document.querySelectorAll('[data-mq-mcap]').forEach(el => {
    el.textContent = formatted;
  });
}

// ============ COPY CA ============
function copyCA() {
  if (!CONFIG.CONTRACT_ADDRESS) return;
  navigator.clipboard.writeText(CONFIG.CONTRACT_ADDRESS).then(() => {
    const toast = document.getElementById('ca-toast');
    if (toast) {
      toast.classList.add('show');
      setTimeout(() => toast.classList.remove('show'), 2000);
    }
  });
}

// ============ BUY LINKS ============
function updateBuyLinks() {
  const ca = CONFIG.CONTRACT_ADDRESS;
  if (!ca || ca === 'YOUR_CONTRACT_ADDRESS_HERE') return;

  const pump = document.getElementById('buy-pump');
  const jup = document.getElementById('buy-jup');
  const dex = document.getElementById('buy-dex');

  if (pump) pump.href = CONFIG.PUMP_FUN_URL + ca;
  if (jup) jup.href = CONFIG.JUPITER_URL + ca;
  if (dex) dex.href = CONFIG.DEXSCREENER_URL + ca;
}

// ============ PARTICLE SYSTEM ============
const canvas = document.getElementById('particles');
const ctx = canvas ? canvas.getContext('2d') : null;
let particles = [];
let confettiParts = [];
const PARTICLE_COUNT = 45;

function initParticles() {
  if (!canvas || !ctx) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  particles = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: Math.random() * 1.8 + 0.4,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      opacity: Math.random() * 0.25 + 0.08,
      color: Math.random() > 0.5 ? '#c8a951' : '#e0c872',
    });
  }
}

function animateCanvas() {
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Particles
  particles.forEach(p => {
    p.x += p.vx;
    p.y += p.vy;
    if (p.x < 0) p.x = canvas.width;
    if (p.x > canvas.width) p.x = 0;
    if (p.y < 0) p.y = canvas.height;
    if (p.y > canvas.height) p.y = 0;

    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.globalAlpha = p.opacity;
    ctx.fill();
  });

  // Confetti
  const colors = ['#c8a951', '#e0c872', '#ffffff', '#a88a3a'];
  confettiParts = confettiParts.filter(c => {
    c.x += c.vx;
    c.y += c.vy;
    c.vy += 0.06;
    c.rot += c.rotV;
    c.life -= 0.004;
    if (c.life <= 0) return false;

    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate((c.rot * Math.PI) / 180);
    ctx.fillStyle = c.color;
    ctx.globalAlpha = c.life;
    ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
    ctx.restore();
    return true;
  });

  ctx.globalAlpha = 1;
  requestAnimationFrame(animateCanvas);
}

function fireConfetti() {
  if (!canvas) return;
  const colors = ['#c8a951', '#e0c872', '#ffffff', '#a88a3a'];
  for (let i = 0; i < 80; i++) {
    confettiParts.push({
      x: Math.random() * canvas.width,
      y: -10,
      w: Math.random() * 8 + 3,
      h: Math.random() * 5 + 2,
      vx: (Math.random() - 0.5) * 5,
      vy: Math.random() * 3 + 1.5,
      rot: Math.random() * 360,
      rotV: (Math.random() - 0.5) * 12,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1.0,
    });
  }
}

function checkMilestoneConfetti(mcap) {
  const thresholds = [100000, 500000, 1000000, 5000000, 10000000];
  thresholds.forEach(t => {
    if (mcap >= t && !milestonesHit.has(t)) {
      milestonesHit.add(t);
      fireConfetti();
    }
  });
}

// ============ RESIZE ============
function handleResize() {
  if (canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
}

// ============ INIT ============
document.addEventListener('DOMContentLoaded', () => {
  // Countdown — start immediately
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // Market cap
  fetchMarketCap();
  setInterval(fetchMarketCap, CONFIG.REFRESH_INTERVAL);

  // Buy links
  updateBuyLinks();

  // CA copy
  const caBox = document.getElementById('ca-box');
  if (caBox) caBox.addEventListener('click', copyCA);

  // Particles
  initParticles();
  animateCanvas();

  // Resize handler
  window.addEventListener('resize', handleResize);
});
