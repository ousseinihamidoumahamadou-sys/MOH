// Seeded generative texture: watercolor washes + glitter (same algorithm as the poster).
import {RING} from './palette';

type Pt = [number, number, number];

const makeRng = (seed: number) => {
  let s = seed;
  const R = () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const G = () => {
    let u = 0;
    let v = 0;
    while (!u) u = R();
    while (!v) v = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return {R, G};
};

const rng = makeRng(20261203);

const deform = (pts: Pt[], depth: number, vari: number): Pt[] => {
  if (!depth) return pts;
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    out.push(a);
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const v = (a[2] + b[2]) / 2;
    out.push([(a[0] + b[0]) / 2 + rng.G() * len * v * 0.5, (a[1] + b[1]) / 2 + rng.G() * len * v * 0.5, v * vari]);
  }
  return deform(out, depth - 1, vari);
};

export type Wash = {id: string; cx: number; cy: number; color: string; layers: string[]; delay: number};

const wash = (id: string, x: number, y: number, r: number, n: number, color: string, layers: number, delay: number): Wash => {
  let base: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    base.push([x + Math.cos(a) * r, y + Math.sin(a) * r, 0.18 + rng.R() * 0.25]);
  }
  base = deform(base, 3, 1);
  const paths: string[] = [];
  for (let l = 0; l < layers; l++) {
    const p = deform(base, 3, 0.9);
    paths.push('M' + p.map((q) => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L') + 'Z');
  }
  return {id, cx: x, cy: y, color, layers: paths, delay};
};

export const WASHES: Wash[] = [
  wash('w1', 1010, 330, 170, 10, '#EFA3B0', 40, 0),
  wash('w2', 890, 290, 115, 9, '#F5C2CA', 34, 6),
  wash('w3', 440, 850, 130, 9, '#F2BCC5', 36, 14),
  wash('w4', 800, 1000, 150, 10, '#F4C9CF', 28, 20),
];

export type Grain = {x: number; y: number; r: number; color: string; alpha: number; order: number; twinkle: number};

const GLIT = ['#B5384F', '#B5384F', '#D97A8A', '#C49A6C', '#E5B98C', '#4A2C22'];

const buildGlitter = (): Grain[] => {
  const out: Grain[] = [];
  const {cx, cy, r: RAD} = RING;
  for (let i = 0; i < 2600; i++) {
    const ang = -Math.PI * 1.08 + Math.pow(rng.R(), 1.15) * Math.PI * 1.18;
    const w = Math.exp(-Math.pow((ang + Math.PI * 0.55) / 0.55, 2));
    if (rng.R() > w * 1.05 + 0.06) continue;
    const d = RAD + (Math.abs(rng.G()) * 55 + 8) * (rng.R() < 0.75 ? 1 : -0.4);
    out.push({
      x: cx + Math.cos(ang) * d,
      y: cy + Math.sin(ang) * d,
      r: Math.pow(rng.R(), 3) * 4.2 + 0.6,
      alpha: 0.35 + rng.R() * 0.6,
      color: GLIT[Math.floor(rng.R() * GLIT.length)],
      order: (ang + Math.PI * 1.08) / (Math.PI * 1.18), // 0..1 along the arc → sweep reveal
      twinkle: rng.R() * Math.PI * 2,
    });
  }
  for (let i = 0; i < 260; i++) {
    const ang = Math.PI * (0.05 + rng.R() * 0.22);
    const d = RAD + Math.abs(rng.G()) * 40 + 6;
    out.push({
      x: cx + Math.cos(ang) * d,
      y: cy + Math.sin(ang) * d,
      r: Math.pow(rng.R(), 3) * 3 + 0.5,
      alpha: 0.3 + rng.R() * 0.5,
      color: GLIT[Math.floor(rng.R() * 4)],
      order: 0.6 + rng.R() * 0.4,
      twinkle: rng.R() * Math.PI * 2,
    });
  }
  return out;
};

export const GLITTER = buildGlitter();

// raspberry seed dots, precomputed so they don't change per frame
export const RASP_SEEDS = Array.from({length: 5}, () => [rng.R(), rng.R()] as const);
