export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function wrap(i, n) {
  return ((i % n) + n) % n;
}

export const WEAPONS = [
  {
    id: 'pistol',
    label: '手枪',
    description: '快、稳、弹匣大',
    color: '#c4a35a',
    mag: 8,
    spread: 0.06,
    recoil: 0.08,
    cooldown: 0.22,
    pellets: 1,
    damageScale: 1.0,
  },
  {
    id: 'rifle',
    label: '步枪',
    description: '精准、后坐大',
    color: '#7a9e72',
    mag: 5,
    spread: 0.028,
    recoil: 0.12,
    cooldown: 0.38,
    pellets: 1,
    damageScale: 1.15,
  },
  {
    id: 'shotgun',
    label: '霰弹',
    description: '散布广、近距猛',
    color: '#c4783a',
    mag: 4,
    spread: 0.18,
    recoil: 0.2,
    cooldown: 0.55,
    pellets: 5,
    damageScale: 0.55,
  },
];

export const RANGES = [
  {
    id: 'near',
    label: '近场',
    description: '无风 · 慢靶',
    distance: 1.0,
    wind: 0,
    targetSpeed: 0.35,
    color: '#8fb87a',
  },
  {
    id: 'mid',
    label: '中场',
    description: '微风 · 中速',
    distance: 1.5,
    wind: 0.1,
    targetSpeed: 0.55,
    color: '#c4a35a',
  },
  {
    id: 'far',
    label: '远场',
    description: '侧风 · 快靶',
    distance: 2.1,
    wind: 0.2,
    targetSpeed: 0.75,
    color: '#d4785a',
  },
];

export const SCORING = {
  rings: [
    { radius: 0.1, points: 10, label: '红心' },
    { radius: 0.22, points: 7, label: '内环' },
    { radius: 0.38, points: 4, label: '中环' },
    { radius: 0.55, points: 1, label: '外环' },
  ],
  miss: 0,
};

export const ROUND = {
  seconds: 45,
  targetCount: 8,
  spawnGap: 1.4,
};

/**
 * @param {number} dist distance from target center in normalized space
 * @param {number} [scale=1]
 */
export function scoreHit(dist, scale = 1) {
  for (const ring of SCORING.rings) {
    if (dist <= ring.radius) {
      return {
        points: Math.round(ring.points * scale),
        label: ring.label,
        radius: ring.radius,
        hit: true,
      };
    }
  }
  return { points: SCORING.miss, label: '脱靶', radius: null, hit: false };
}
