import { WEAPONS, RANGES, wrap } from './weapons.js';
import { ShootingPhysics } from './physics.js';
import { AudioEngine } from './audio-engine.js';
import { WearableInput } from './wearable-input.js';

const $ = (id) => document.getElementById(id);

const audio = new AudioEngine();
const state = {
  weaponIndex: 0,
  rangeIndex: 1,
  muted: false,
  bestScore: Number(localStorage.getItem('air-shooting-best') || 0),
};

const physics = new ShootingPhysics(WEAPONS[0], RANGES[1]);
let lastTs = 0;
let announcedOver = false;

function currentWeapon() {
  return WEAPONS[state.weaponIndex];
}

function currentRange() {
  return RANGES[state.rangeIndex];
}

function showToast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.remove('show'), 1200);
}

function haptic(ms = 14) {
  try {
    if (navigator.vibrate) navigator.vibrate(ms);
  } catch {
    /* ignore */
  }
}

function applyTheme() {
  const w = currentWeapon();
  document.documentElement.style.setProperty('--accent', w.color);
  document.body.dataset.weapon = w.id;
}

function renderChrome() {
  const w = currentWeapon();
  const r = currentRange();
  applyTheme();
  $('weapon-name').textContent = w.label;
  $('weapon-hint').textContent = w.description;
  $('range-label').textContent = r.label;

  const tabs = $('weapon-tabs');
  tabs.innerHTML = WEAPONS.map(
    (t, i) => `
    <button type="button" class="tab ${i === state.weaponIndex ? 'active' : ''}" data-i="${i}">
      ${t.label}
    </button>`
  ).join('');

  const rangeTabs = $('range-tabs');
  rangeTabs.innerHTML = RANGES.map(
    (t, i) => `
    <button type="button" class="tab range ${i === state.rangeIndex ? 'active' : ''}" data-i="${i}">
      ${t.label}
    </button>`
  ).join('');

  $('mute-btn').classList.toggle('on', state.muted);
  $('mute-btn').textContent = state.muted ? '已静音' : '静音';
  $('best-score').textContent = String(Math.max(state.bestScore, physics.score));
}

function selectWeapon(i) {
  state.weaponIndex = wrap(i, WEAPONS.length);
  physics.applyWeapon(currentWeapon());
  physics.ammo = Math.min(physics.ammo, currentWeapon().mag);
  if (physics.ammo <= 0) physics.ammo = currentWeapon().mag;
  renderChrome();
  showToast(`武器 · ${currentWeapon().label}`);
  haptic(8);
}

function selectRange(i) {
  state.rangeIndex = wrap(i, RANGES.length);
  physics.applyRange(currentRange());
  renderChrome();
  showToast(`靶场 · ${currentRange().label}`);
  haptic(8);
}

function setMuted(muted) {
  state.muted = muted;
  audio.setMuted(muted);
  renderChrome();
  showToast(muted ? '已静音' : '取消静音');
}

function newRound() {
  physics.applyWeapon(currentWeapon());
  physics.applyRange(currentRange());
  physics.resetRound();
  announcedOver = false;
  renderChrome();
  showToast('新一轮');
  haptic(10);
}

async function doFire(detail = {}) {
  await audio.ensure();
  const v = detail.velocity ?? 1;
  const result = physics.fire(v);
  if (!result) return;
  if (result.dry) {
    await audio.dryFire();
    showToast('空仓 · 换弹');
    haptic(6);
    return;
  }
  await audio.fire(currentWeapon().id, v);
  haptic(result.hit ? 22 : 12);
  if (result.hit) {
    await audio.hit(result.points);
    showToast(`${result.label} +${result.points}`);
  } else {
    await audio.miss();
    showToast('脱靶');
  }
}

async function doReload() {
  await audio.ensure();
  if (!physics.startReload()) {
    if (physics.ammo >= physics.weapon.mag) showToast('弹匣已满');
    return;
  }
  await audio.reload();
  haptic(16);
  showToast('换弹…');
}

function handleGesture(gesture, detail) {
  switch (gesture) {
    case 'aim':
      if (detail) physics.setAim(detail.x, detail.y);
      break;
    case 'fire':
      doFire(detail || { velocity: 0.9 });
      break;
    case 'reload':
      doReload();
      break;
    case 'toggle_mute':
      setMuted(!state.muted);
      break;
    default:
      break;
  }
}

const wearable = new WearableInput({
  onGesture: handleGesture,
  onBadge: (kind, text, active) => {
    const el = $(`${kind}-badge`);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('active', active);
  },
});

function drawRange(snap) {
  const canvas = $('range');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Sky / field
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#1a2a22');
  g.addColorStop(0.55, '#121a14');
  g.addColorStop(1, '#0a100c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Distant hills
  ctx.fillStyle = 'rgba(40, 70, 50, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, h * 0.62);
  ctx.quadraticCurveTo(w * 0.3, h * 0.48, w * 0.55, h * 0.58);
  ctx.quadraticCurveTo(w * 0.8, h * 0.68, w, h * 0.55);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();

  // Ground lane
  ctx.fillStyle = 'rgba(60, 90, 55, 0.25)';
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  const cx = w / 2;
  const cy = h * 0.42;
  const scale = Math.min(w, h) * 0.28 * (1.15 / currentRange().distance);

  function toScreen(nx, ny) {
    return { x: cx + nx * scale * 1.35, y: cy + ny * scale * 1.1 };
  }

  // Wind indicator
  const wind = snap.wind;
  ctx.fillStyle = 'rgba(196, 163, 90, 0.7)';
  ctx.font = '600 11px "Noto Sans SC", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`风 ${wind >= 0 ? '→' : '←'} ${Math.abs(wind).toFixed(2)}`, 12, 18);

  // Targets
  for (const t of snap.targets) {
    const p = toScreen(t.x, t.y);
    const r = t.radius * scale;
    const rings = [
      ['#e8e0d0', 1],
      ['#c44', 0.72],
      ['#e8e0d0', 0.45],
      ['#c44', 0.22],
    ];
    for (const [color, f] of rings) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * f, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit marks
  for (const m of snap.hitMarks) {
    const p = toScreen(m.x, m.y);
    const a = 1 - m.t / 1.2;
    ctx.fillStyle = m.hit ? `rgba(255, 210, 80, ${a})` : `rgba(160, 160, 160, ${a * 0.6})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Tracers
  for (const tr of snap.tracers) {
    const u = Math.min(1, tr.t / tr.duration);
    const a = 1 - u;
    const from = toScreen(tr.fromX, tr.fromY);
    const to = toScreen(tr.toX, tr.toY);
    ctx.strokeStyle = `rgba(255, 220, 140, ${a * 0.7})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(from.x + (to.x - from.x) * u, from.y + (to.y - from.y) * u);
    ctx.stroke();
  }

  // Crosshair
  const aim = toScreen(snap.aimX, snap.aimY);
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#c4a35a';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  const arm = 14;
  const gap = 5;
  ctx.beginPath();
  ctx.moveTo(aim.x - arm, aim.y);
  ctx.lineTo(aim.x - gap, aim.y);
  ctx.moveTo(aim.x + gap, aim.y);
  ctx.lineTo(aim.x + arm, aim.y);
  ctx.moveTo(aim.x, aim.y - arm);
  ctx.lineTo(aim.x, aim.y - gap);
  ctx.moveTo(aim.x, aim.y + gap);
  ctx.lineTo(aim.x, aim.y + arm);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 3, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  if (snap.reloading) {
    ctx.fillStyle = 'rgba(10, 16, 12, 0.55)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.font = '800 22px Syne, "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('换弹中', w / 2, h / 2 - 8);
    const bw = 120;
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(w / 2 - bw / 2, h / 2 + 10, bw, 6);
    ctx.fillStyle = accent;
    ctx.fillRect(w / 2 - bw / 2, h / 2 + 10, bw * snap.reloadProgress, 6);
  }

  if (snap.roundOver) {
    ctx.fillStyle = 'rgba(8, 12, 10, 0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#e8f1e8';
    ctx.font = '800 26px Syne, "Noto Sans SC", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('本轮结束', w / 2, h / 2 - 12);
    ctx.font = '600 14px "Noto Sans SC", sans-serif';
    ctx.fillStyle = accent;
    ctx.fillText(`得分 ${snap.score} · 命中率 ${Math.round(snap.accuracy * 100)}%`, w / 2, h / 2 + 16);
  }
}

function renderHud(snap) {
  $('score').textContent = String(snap.score);
  $('ammo').textContent = snap.reloading ? '…' : `${snap.ammo}/${snap.mag}`;
  $('time').textContent = `${Math.ceil(snap.timeLeft)}s`;
  $('acc').textContent = `${Math.round(snap.accuracy * 100)}%`;
  $('best-score').textContent = String(Math.max(state.bestScore, snap.score));

  const fireBtn = $('fire-btn');
  if (fireBtn) {
    fireBtn.disabled = snap.roundOver || snap.reloading;
    fireBtn.textContent = snap.ammo <= 0 ? '空仓' : '开火';
  }

  drawRange(snap);

  if (snap.roundOver && !announcedOver) {
    announcedOver = true;
    if (snap.score > state.bestScore) {
      state.bestScore = snap.score;
      localStorage.setItem('air-shooting-best', String(state.bestScore));
      showToast(`新纪录 ${snap.score}`);
    } else {
      showToast(`得分 ${snap.score}`);
    }
    renderChrome();
  }
}

function pointerToAim(e, canvas) {
  const rect = canvas.getBoundingClientRect();
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
  // Map canvas coords into aim space roughly matching drawRange
  physics.setAim(nx * 0.95, (ny - 0.05) * 0.9);
}

function bindUi() {
  $('weapon-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (!btn || btn.classList.contains('range')) return;
    selectWeapon(Number(btn.dataset.i));
  });

  $('range-tabs').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab');
    if (!btn) return;
    selectRange(Number(btn.dataset.i));
  });

  $('fire-btn').addEventListener('click', () => doFire({ velocity: 1 }));
  $('reload-btn').addEventListener('click', () => doReload());
  $('round-btn').addEventListener('click', newRound);
  $('mute-btn').addEventListener('click', () => setMuted(!state.muted));

  const canvas = $('range');
  let aiming = false;
  canvas.addEventListener('pointerdown', (e) => {
    aiming = true;
    canvas.setPointerCapture?.(e.pointerId);
    pointerToAim(e, canvas);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!aiming) return;
    pointerToAim(e, canvas);
  });
  canvas.addEventListener('pointerup', () => {
    aiming = false;
  });
  canvas.addEventListener('pointercancel', () => {
    aiming = false;
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') {
      e.preventDefault();
      doFire({ velocity: 0.95 });
    } else if (e.key === 'r' || e.key === 'R') doReload();
    else if (e.key === 'n' || e.key === 'N') newRound();
    else if (e.key === '1') selectWeapon(0);
    else if (e.key === '2') selectWeapon(1);
    else if (e.key === '3') selectWeapon(2);
    else if (e.key === 'q' || e.key === 'Q') selectRange(state.rangeIndex - 1);
    else if (e.key === 'e' || e.key === 'E') selectRange(state.rangeIndex + 1);
    else if (e.key === 'm' || e.key === 'M') setMuted(!state.muted);
    else if (e.key === 'ArrowLeft') physics.nudgeAim(-0.04, 0);
    else if (e.key === 'ArrowRight') physics.nudgeAim(0.04, 0);
    else if (e.key === 'ArrowUp') physics.nudgeAim(0, -0.04);
    else if (e.key === 'ArrowDown') physics.nudgeAim(0, 0.04);
  });
}

function loop(ts) {
  if (!lastTs) lastTs = ts;
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  const snap = physics.update(dt);
  renderHud(snap);
  requestAnimationFrame(loop);
}

renderChrome();
bindUi();
wearable.setupRing();
wearable.setupCane();
requestAnimationFrame(loop);

document.body.addEventListener(
  'pointerdown',
  () => {
    audio.ensure();
  },
  { once: true }
);
