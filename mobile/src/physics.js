import { ROUND, SCORING, clamp, scoreHit } from './weapons.js';

/**
 * Shooting-range aim / fire / moving-target physics.
 * Aim and hit positions are in normalized target space (−1…1).
 */
export class ShootingPhysics {
  /**
   * @param {object} weapon
   * @param {object} range
   */
  constructor(weapon, range) {
    this.applyWeapon(weapon);
    this.applyRange(range);
    this.resetRound();
  }

  applyWeapon(weapon) {
    this.weapon = weapon;
  }

  applyRange(range) {
    this.range = range;
  }

  resetRound() {
    this.aimX = 0;
    this.aimY = 0;
    this.ammo = this.weapon.mag;
    this.reloading = false;
    this.reloadT = 0;
    this.cooldown = 0;
    this.recoilX = 0;
    this.recoilY = 0;
    this.score = 0;
    this.shots = 0;
    this.hits = 0;
    this.timeLeft = ROUND.seconds;
    this.running = true;
    this.roundOver = false;
    this.targets = [];
    this.spawned = 0;
    this.spawnTimer = 0.4;
    this.tracers = [];
    this.lastResult = null;
    this.hitMarks = [];
    this.windPhase = Math.random() * Math.PI * 2;
    this.windDir = Math.random() > 0.5 ? 1 : -1;
  }

  setAim(x, y) {
    this.aimX = clamp(x, -1, 1);
    this.aimY = clamp(y, -1, 1);
  }

  nudgeAim(dx, dy) {
    this.setAim(this.aimX + dx, this.aimY + dy);
  }

  currentWind() {
    const base = this.range.wind * this.windDir;
    const gust = Math.sin(this.windPhase) * this.range.wind * 0.4;
    return base + gust;
  }

  startReload() {
    if (this.roundOver || this.reloading) return false;
    if (this.ammo >= this.weapon.mag) return false;
    this.reloading = true;
    this.reloadT = 0;
    return true;
  }

  /**
   * Fire current weapon. Returns shot result or null if blocked.
   * @param {number} [velocity]
   */
  fire(velocity = 1) {
    if (this.roundOver || this.reloading || this.cooldown > 0) return null;
    if (this.ammo <= 0) return { dry: true };

    const v = clamp(velocity, 0.55, 1.25);
    this.ammo -= 1;
    this.shots += 1;
    this.cooldown = this.weapon.cooldown;

    const wind = this.currentWind();
    const spreadScale = this.weapon.spread * (1.15 - v * 0.25) * (0.85 + this.range.distance * 0.12);
    const pellets = this.weapon.pellets || 1;
    const pelletResults = [];
    let totalPoints = 0;
    let best = null;

    for (let i = 0; i < pellets; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = Math.random() * spreadScale;
      const jitterX = Math.cos(ang) * rad;
      const jitterY = Math.sin(ang) * rad;
      const hitX = clamp(this.aimX + this.recoilX + jitterX + wind * 0.35, -1.5, 1.5);
      const hitY = clamp(this.aimY + this.recoilY + jitterY, -1.5, 1.5);

      const hitTarget = this.findTargetAt(hitX, hitY);
      let scored;
      if (hitTarget) {
        const dist = Math.hypot(hitX - hitTarget.x, hitY - hitTarget.y) / hitTarget.radius;
        scored = scoreHit(dist * 0.55, this.weapon.damageScale);
        if (scored.hit) {
          hitTarget.hp -= scored.points;
          if (hitTarget.hp <= 0) hitTarget.dead = true;
        }
      } else {
        scored = { points: 0, label: '脱靶', hit: false, radius: null };
      }

      totalPoints += scored.points;
      if (!best || scored.points > best.points) best = { ...scored, x: hitX, y: hitY };
      pelletResults.push({ x: hitX, y: hitY, ...scored });
      this.hitMarks.push({ x: hitX, y: hitY, t: 0, hit: scored.hit });
    }

    this.score += totalPoints;
    if (best?.hit) this.hits += 1;
    this.lastResult = {
      ...best,
      points: totalPoints,
      pellets: pelletResults,
    };

    // Recoil kick upward + slight random
    this.recoilY -= this.weapon.recoil * (0.7 + Math.random() * 0.5);
    this.recoilX += (Math.random() - 0.5) * this.weapon.recoil * 0.6;

    this.tracers.push({
      t: 0,
      duration: 0.12 + this.range.distance * 0.04,
      fromX: this.aimX * 0.2,
      fromY: 0.92,
      toX: best?.x ?? this.aimX,
      toY: best?.y ?? this.aimY,
    });

    return this.lastResult;
  }

  findTargetAt(x, y) {
    let best = null;
    let bestDist = Infinity;
    for (const t of this.targets) {
      if (t.dead) continue;
      const d = Math.hypot(x - t.x, y - t.y);
      if (d <= t.radius && d < bestDist) {
        best = t;
        bestDist = d;
      }
    }
    return best;
  }

  spawnTarget() {
    if (this.spawned >= ROUND.targetCount) return;
    const lane = (Math.random() - 0.5) * 1.4;
    const y = -0.15 - Math.random() * 0.55;
    const dir = Math.random() > 0.5 ? 1 : -1;
    const speed = this.range.targetSpeed * (0.75 + Math.random() * 0.5);
    const radius = 0.16 + Math.random() * 0.08;
    this.targets.push({
      id: this.spawned,
      x: dir > 0 ? -1.2 : 1.2,
      y,
      vx: dir * speed,
      radius,
      hp: 10,
      dead: false,
      lane,
    });
    this.spawned += 1;
  }

  /**
   * @param {number} dt seconds
   */
  update(dt) {
    this.windPhase += dt * 1.5;

    // Recoil recovery
    this.recoilX *= Math.pow(0.08, dt);
    this.recoilY *= Math.pow(0.08, dt);
    if (Math.abs(this.recoilX) < 0.001) this.recoilX = 0;
    if (Math.abs(this.recoilY) < 0.001) this.recoilY = 0;

    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.reloading) {
      this.reloadT += dt;
      if (this.reloadT >= 0.85) {
        this.ammo = this.weapon.mag;
        this.reloading = false;
        this.reloadT = 0;
      }
    }

    for (const tr of this.tracers) tr.t += dt;
    this.tracers = this.tracers.filter((tr) => tr.t < tr.duration);

    for (const m of this.hitMarks) m.t += dt;
    this.hitMarks = this.hitMarks.filter((m) => m.t < 1.2);

    if (this.running && !this.roundOver) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnTarget();
        this.spawnTimer = ROUND.spawnGap * (0.7 + Math.random() * 0.6);
      }

      for (const t of this.targets) {
        if (t.dead) continue;
        t.x += t.vx * dt;
        t.y += Math.sin(this.windPhase * 2 + t.id) * 0.012 * dt * 60;
        if (t.x > 1.35 || t.x < -1.35) t.dead = true;
      }
      this.targets = this.targets.filter((t) => !t.dead);

      const alive = this.targets.some((t) => !t.dead);
      if (this.timeLeft <= 0 || (this.spawned >= ROUND.targetCount && !alive)) {
        this.roundOver = true;
        this.running = false;
      }
    }

    return this.snapshot();
  }

  snapshot() {
    const live = this.targets.filter((t) => !t.dead);
    return {
      aimX: this.aimX + this.recoilX,
      aimY: this.aimY + this.recoilY,
      rawAimX: this.aimX,
      rawAimY: this.aimY,
      ammo: this.ammo,
      mag: this.weapon.mag,
      reloading: this.reloading,
      reloadProgress: this.reloading ? clamp(this.reloadT / 0.85, 0, 1) : 0,
      cooldown: this.cooldown,
      score: this.score,
      shots: this.shots,
      hits: this.hits,
      timeLeft: this.timeLeft,
      roundOver: this.roundOver,
      wind: this.currentWind(),
      targets: live,
      tracers: this.tracers,
      hitMarks: this.hitMarks,
      lastResult: this.lastResult,
      accuracy: this.shots > 0 ? this.hits / this.shots : 0,
    };
  }
}

export { ROUND, SCORING, clamp, scoreHit };
