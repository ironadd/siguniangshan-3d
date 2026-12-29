import * as T from 'three';
import { tracks } from './paths.js';
import { sides } from './geometry.js';
import { levelAt } from './terrain.js';
import { seedRandom } from './height.js';

export function boardwalk(g, m, height, obstacles) {
  const { box, at, panel, pillar, tube, quad, flush } = g;
  const random = seedRandom(29374);
  const plank = [m.timber, m.frame, m.timber.clone(), m.timber.clone()];
  plank[2].color.setHex(0xa8754a);
  plank[3].color.setHex(0xcc9661);
  const stone = m.paving;
  const pick = () => plank[[0, 2, 0, 3, 2, 1, 0, 2, 0][Math.floor(random() * 9)]];
  const ground = (x, z) => levelAt(x, z, height);
  function edge(p, s, dy = 0, inset = 0) {
    const r = (p.w - inset) * s;
    return [p.x + r * p.dz, p.y + dy, p.z - r * p.dx];
  }
  function foot(x, z, top, wide = false) {
    const y = ground(x, z) - 0.54;
    if (y > top - 0.12) return;
    const a = wide ? 0.24 : 0.132;
    box(m.frame, x, (top + y) * 0.5, z, a, top - y, a);
    box(m.weathered, x, y + 0.18, z, a * 1.94, 1.16, a * 1.94);
    box(m.steel, x, y + 0.763, z, a * 1.31, 0.084, a * 1.31);
  }
  for (const [id, t] of tracks.entries()) {
    const { stations } = t;
    const name = [
      '猫鼻梁 · 山脊石径',
      '红杉林 · 林下栈桥',
      '双桥沟 · 白塔石径',
      '四姑娜措 · 湖畔木栈道',
      '长坪沟 · 山门至枯树滩',
      '海子沟 · 林缘栈道',
      '木骡子 · 草甸牧道',
    ][id];
    let wood;
    for (let j = 0; j < stations.length - 1; j++) {
      const p = stations[j],
        q = stations[j + 1];
      const a = edge(p, -1),
        b = edge(p, 1),
        c = edge(q, -1, p.y - q.y),
        d = edge(q, 1, p.y - q.y);
      wood = p.hanging;
      const th = wood ? 0.139 : 0.71;
      const low = ([x, y, z]) => [x, y - th, z];
      for (const v of [c, d]) {
        v[0] -= 0.004 * q.dx;
        v[2] -= 0.004 * q.dz;
      }
      const mat = wood ? pick() : stone[Math.floor(random() * 4)];
      quad(mat, a, c, d, b, 1.29, 0.62);
      quad(mat, low(a), a, b, low(b));
      quad(mat, low(a), low(c), c, a);
      quad(mat, b, d, low(d), low(b));
      if (wood) {
        quad(m.frame, low(b), low(d), low(c), low(a));
        quad(m.frame, low(c), low(d), d, c);
      }
    }
    for (const s of sides) {
      let last = null,
        braced = null,
        number = 0;
      for (let i = 0; i < stations.length; i++) {
        const p = stations[i];
        const a = edge(p, s, 0, 0.083);
        const [x, y, z] = a;
        wood = p.hanging;
        const preserve = wood || (id === 0 && s === -1 && p.z < 12885) || (id === 4 && p.z > 7970 && s === 1);
        if (
          last &&
          i < stations.length - 1 &&
          Math.hypot(x - last[0], z - last[2]) < (id === 4 ? 2.54 : 2.117)
        )
          continue;
        number++;
        if (wood && number % 2) {
          const b = edge(p, s, -0.094, 0.25);
          foot(b[0], b[2], b[1], id === 3);
          if (braced) {
            const lo = (v) => [
              v[0],
              Math.max(ground(v[0], v[2]) + 0.18, v[1] - (id === 3 ? 3.56 : 2.17)),
              v[2],
            ];
            tube(m.frame, [braced, b], 0.139, 5);
            if (
              id === 2 ||
              Math.min(b[1] - ground(b[0], b[2]), braced[1] - ground(braced[0], braced[2])) > 1.4
            ) {
              if (id === 3 || id === 2) {
                tube(m.frame, [lo(braced), lo(b)], 0.117, 6);
                tube(m.frame, [lo(b), b], 0.11, 5);
              }
              tube(m.frame, [lo(braced), b], 0.078, 4);
              tube(m.frame, [braced, lo(b)], 0.078, 4);
            }
          }
          const far = edge(p, -s, -0.16, 0.16);
          if (s === 1) tube(m.frame, [b, far], 0.116, 5);
          braced = b;
        }
        if (!preserve) {
          last = null;
          continue;
        }
        const post = id === 0 ? m.iron : wood ? m.frame : m.pine;

        if (wood) {
          box(post, x, y + 0.418, z, 0.115, 1.43, 0.122);
          box(m.steel, x, y + 0.073, z, 0.139, 0.097, 0.145);
          box(number % 14 === 3 ? m.lamp : m.timber, x, y + 1.152, z, 0.14, 0.05, 0.156);
        } else pillar(post, x, y + 0.38, z, 0.103, 0.09, 1.36, 7);
        obstacles.push([x - 0.11, z - 0.11, x + 0.11, z + 0.11, y + 1.18]);
        if (last) {
          const mid = (t, dy) => [x + (last[0] - x) * t, y + (last[1] - y) * t + dy, z + (last[2] - z) * t];
          for (const h of id === 4 ? [1.066, 0.521] : [1.066, 0.546, 0.214]) {
            tube(
              h > 1 ? m.timber : post,
              [mid(0, h), mid(1, h)],
              h > 1 ? 0.074 : h < 0.3 ? 0.034 : 0.039,
              h > 1 ? 7 : 4,
            );
          }
          if (wood) {
            const n = id === 4 ? 1 : 4;
            for (let u = 1; u < n; u++)
              tube(id === 0 ? m.iron : m.timber, [mid(u / n, 0.211), mid(u / n, 1.061)], 0.024, 4);
          }
        }
        last = a;
      }
    }
    flush(name);
  }
}
