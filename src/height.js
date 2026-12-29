import { nearest, nearWalk } from './paths.js';

export const extent = 18432;
export const clamp = (x, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, x));
export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export function seedRandom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
const random = seedRandom(17177),
  table = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
export function noise(x, z) {
  const i = Math.floor(x),
    j = Math.floor(z),
    i1 = (i + 1) & 255,
    i0 = i & 255,
    j0 = (j & 255) << 8,
    j1 = ((j + 1) & 255) << 8;
  let a = x - i,
    b = z - j;
  a = a * a * (3 - 2 * a);
  b = b * b * (3 - 2 * b);
  return (
    ((1 - a) * table[j0 + i0] + a * table[j0 + i1]) * (1 - b) +
    ((1 - a) * table[j1 + i0] + a * table[j1 + i1]) * b
  );
}
export function createHeight(buffer) {
  const data = new Int16Array(buffer),
    size = 1537;
  if (data.length !== size * size) throw Error('高程文件不完整');
  function raw(x, z) {
    const a = clamp(x / 24 + 768, 0, 1535.99999),
      b = clamp(z / 24 + 768, 0, 1535.99999);
    const i = a | 0,
      j = b | 0,
      p = j * size + i,
      u = a - i,
      v = b - j;
    return (
      0.25 *
      ((data[p] * (1 - u) + data[p + 1] * u) * (1 - v) +
        (data[p + size] * (1 - u) + data[p + size + 1] * u) * v)
    );
  }

  function height(x, z) {
    let h = raw(x, z);
    const visible = 1 - smooth(18280, 18432, Math.max(Math.abs(x), Math.abs(z)));
    const alpine = smooth(471, 1250, h);
    const ridge = noise(x * 0.0043, z * 0.0041),
      grains = noise(x * 0.056, z * 0.062);
    h +=
      visible *
      ((1 - alpine) *
        (3.92 * noise(x * 0.012, z * 0.019) + 1.373 * grains + 0.317 * noise(x * 0.184, z * 0.211)));
    if (h > 415) {
      // Granite spurs and long joints run down the ridge, following the
      // elevation gradient. Broad valleys remain from the source DEM.
      const p = x + 0.299 * z - 0.16 * h + 16 * ridge;
      const r = z - 0.22 * x + 0.069 * h + 19 * noise(x * 0.0028, z * 0.0027);
      const blade = (v, k) => {
        const f = v - Math.floor(v);
        return Math.min(f / k, (1 - f) / (1 - k)) - 0.498;
      };
      const folds =
        13.4 * ridge +
        7.5 * noise(p * 0.0098, r * 0.0043) +
        2.3 * noise(r * 0.018, p * 0.008) +
        0.68 * grains;
      const spine =
        37 * blade(p * 0.0021 + 0.043 * noise(x * 0.004, z * 0.007), 0.35) +
        17 * blade((r + 0.58 * p) * 0.0031, 0.59) +
        5 * blade(p * 0.0123, 0.29);
      h += visible * alpine * (folds + spine);
      if (x > 3550 && x < 7120 && z > -1730 && z < 6100) {
        // Seen from Maobiliang the south-west wall has a broken shoulder
        // to the left and a longer diagonal ridge descending to the right.
        const dx = x - 5146,
          dz = z + 151;
        const u = 0.917 * dx + 0.399 * dz,
          v = 0.917 * dz - 0.399 * dx;
        const d = Math.hypot(dx, dz);
        if (d < 1360) {
          const rib = (slope, offset, w) => Math.max(0, 1 - Math.abs(u - v * slope - offset - 7 * ridge) / w);
          const ribs =
            127 * rib(0.19, -23, 96) +
            76 * rib(-0.44, 0, 69) +
            66 * rib(0.723, 14, 87) +
            59 * rib(-1.271, -11, 109);
          const ravines = 34 * rib(-0.18, 0, 53) + 65 * rib(0.438, 4, 73);
          const buttress =
            (ribs - ravines + spine * 0.52 + folds * 0.71) * smooth(11, 373, d) * (1 - smooth(706, 1360, d));
          const left = -u - 0.14 * v;
          const ledge = left * 0.736 + 128 * smooth(211, 247, left) + 82 * smooth(344, 465, left);
          const right = 1.13 * u - 0.29 * v;
          const cap = 2747.8 - Math.max(ledge, right, 1.526 * v + 0.109 * u, -1.41 * v - 0.197 * u);
          h += (cap - h) * (1 - smooth(151, 704, d));
          h += buttress;
        }
        for (const [cx, cz, tip, radius, steep] of peaks) {
          if (tip > 2400) continue;
          const dx = x - cx,
            dz = z - cz;
          const dist = Math.max(
            0.97 * dx + 0.213 * dz,
            -0.59 * dx + 1.24 * dz,
            -1.03 * dx - 0.43 * dz,
            0.32 * dx - 1.09 * dz,
          );
          if (dist >= radius) continue;
          const relief = smooth(0, radius * 0.38, dist) * (0.33 * spine + 0.72 * folds);
          h += (tip - dist * steep + relief - h) * (1 - smooth(radius * 0.137, radius, dist));
        }
      }
      if (x > 4820 && x < 6400 && z > 5010 && z < 6120) {
        const dx = x - 5512,
          dz = z - 5471;
        const k = Math.hypot(dx, dz);
        h = Math.min(h, 1525 - 0.382 * k + 0.31 * folds * smooth(0, 39, k) + Math.max(0, k - 175) * 0.68);
      }
      h = Math.min(2747.8, h);
    }
    if (x < -9900 || x > 9900 || z > 13810 || z < -16070) return h;
    for (const lake of ponds) {
      const dx = x - lake.x,
        dz = z - lake.z;
      if (Math.abs(dx) > lake.w + Math.abs(lake.skew * lake.d) + 81 || Math.abs(dz) > lake.d + 76) continue;
      const d = edge(x, z, lake);
      const bed = lake.y + clamp(0.351 * d, -18, 16) + 0.12 * grains;
      h += (bed - h) * (1 - smooth(1, 47, d));
    }
    const branch = flowZone(x, z);
    if (branch) {
      const c = channel(z, branch);
      const d = Math.abs(x - c.x) - c.w;
      const bed = c.y + clamp(0.32 * d, -3, 8) + 0.263 * noise(x * 0.34, z * 0.26);
      const pad =
        smooth(branch[0][0] - 18, branch[0][0], z) * (1 - smooth(branch.at(-1)[0], branch.at(-1)[0] + 18, z));
      h += (bed - h) * (1 - smooth(0, 49, d)) * pad;
    }
    const flat = (cx, cz, w, d, y, delta = 21) => {
      const dis = Math.max(Math.abs(x - cx) - w, Math.abs(z - cz) - d);
      h += (y - h) * (1 - smooth(0, delta, dis));
    };
    if (z > 10900) {
      flat(-538, 12890, 49, 19, -29.48, 30);
      flat(907, 11437, 29, 19, 108.58, 34);
    }
    if (z < -10000) {
      flat(-8095, -11349, 21, 20, 203.47, 32);
      flat(-6255, -15474, 20, 24, 341.59, 31);
      if (x > -8370 && x < -7640 && z > -11800 && z < -10900) {
        const q = highway(z),
          d = Math.abs(x - q.x);
        h +=
          (q.y - 0.39 - h) *
          (1 - smooth(4.38, 23.7, d)) *
          smooth(-11770, -11710, z) *
          (1 - smooth(-10980, -10930, z));
      }
    }
    if (x > 2200 && x < 2640 && z > 7550) flat(2340, 7920, 32, 30, -38.354, 38);
    if (x > 1320 && x < 2150 && z < 0) flat(1747, -1210, 46, 54, 161.46, 29);
    if (nearWalk(x, z)) {
      const q = nearest(x, z, 9);
      if (q) {
        const { d, p } = q;
        const bed = p.y - (p.hanging ? 1.27 : 0.47);
        const floor = p.hanging ? clamp(h, p.y - 6.47, bed) : bed;
        h += (floor - h) * (1 - smooth(p.w + 1.78, 9, d));
      }
    }
    return h;
  }
  return { height, raw };
}
// The main summit follows the more recent scenic-area figure of 6247.8 m.
export const peaks = [
  [5146, -151, 2747.8, 547, 1.429],
  [5630, 2677, 1855, 194, 1.043],
  [5777, 4012, 1776, 179, 1.026],
  [5512, 5471, 1525, 146, 0.673],
];
export const ponds = [
  { x: -8784, z: -8814, y: 72.54, w: 99, d: 220, skew: 0.11 },
  { x: 2804, z: 4986, y: -4.5, w: 68, d: 82, skew: 0.039 },
  { x: 7830, z: 7449, y: 318.61, w: 142, d: 298, skew: -0.458 },
  { x: 8361, z: 5889, y: 338.02, w: 119, d: 355, skew: -0.536 },
];
export function edge(x, z, q) {
  const u = (x - q.x - (z - q.z) * q.skew) / q.w,
    v = (z - q.z) / q.d;
  return (
    (Math.hypot(u, v) - 1) * q.w +
    (q.w > 105 ? 16.37 : 5.66) * noise(x * 0.012, z * 0.013) +
    2.47 * noise(x * 0.068, z * 0.091)
  );
}
const changping = [
  [5023, 2792, -4.51, 17],
  [5125, 2710, -5, 14],
  [5230, 2647, -7, 17],
  [5364, 2566, -11, 8],
  [5457, 2575, -12, 9],
  [5546, 2548, -17, 8],
  [5657, 2566, -24, 11],
  [5804, 2633, -25, 12],
  [5897, 2651, -26, 9],
  [6021, 2598, -28, 9],
  [6176, 2554, -31, 12],
  [6398, 2558, -51, 9],
  [6566, 2581, -62, 11],
  [6793, 2577, -78, 13],
  [7048, 2587, -90, 14],
  [7228, 2602, -99, 15],
  [7443, 2628, -106, 12],
  [7612, 2578, -108, 13],
  [7790, 2555, -116, 12],
  [8050, 2453, -132, 13],
  [8283, 2349, -138, 13],
];
const muluo = [
  [-2120, 1655, 164, 14],
  [-1877, 1626, 162, 16],
  [-1640, 1645, 159, 17],
  [-1497, 1622, 158.3, 12],
  [-1365, 1663, 157.92, 15],
  [-1264, 1648, 157.64, 14],
  [-1130, 1658, 157.36, 19],
  [-1000, 1745, 156.84, 16],
  [-862, 1740, 156.55, 11],
  [-662, 1789, 156, 8],
];
const nianyu = [
  [-5362, -7588, 5, 17],
  [-5089, -7496, 3, 14],
  [-4940, -7506, 2, 14],
  [-4848, -7425, 1.8, 18],
  [-4790, -7400, 1.5, 19],
  [-4703, -7407, 1, 16],
  [-4520, -7322, -1, 19],
  [-4349, -7300, -3, 12],
];
export const rivers = [changping, muluo, nianyu];
export function flowZone(x, z) {
  if (z > 5004 && z < 8302 && x > 2230 && x < 2950) return changping;
  if (z > -2140 && z < -642 && x > 1380 && x < 2040) return muluo;
  if (z > -5381 && z < -4330 && x < -7150 && x > -7790) return nianyu;
  return null;
}
function along(z, points) {
  let i = 1;
  while (i < points.length - 1 && points[i][0] < z) i++;
  const a = points[i - 1],
    b = points[i],
    k = clamp((z - a[0]) / (b[0] - a[0])),
    f = 0.41 * k + 0.59 * smooth(0, 1, k);
  return { x: a[1] + (b[1] - a[1]) * f, y: a[2] + (b[2] - a[2]) * k, w: a[3] + (b[3] - a[3]) * f };
}
export function channel(z, river) {
  const r = along(z, river);
  r.x += 3.68 * noise(z * 0.013, 81) + 0.96 * noise(z * 0.068, 38);
  r.w += 1.24 * noise(z * 0.028, 7);
  return r;
}
const bends = [
  [-11780, -7899, 222, 3.6],
  [-11652, -7950, 218, 3.6],
  [-11522, -7998, 208, 3.6],
  [-11428, -8054, 205, 3.6],
  [-11348, -8066, 203, 3.6],
  [-11245, -8030, 191, 3.6],
  [-11151, -7977, 183, 3.6],
  [-11031, -7947, 180, 3.6],
  [-10936, -7952, 178, 3.6],
];
export function highway(z) {
  return along(z, bends);
}
