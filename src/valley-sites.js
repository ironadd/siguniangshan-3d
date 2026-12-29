import * as T from 'three';
import { levelAt } from './terrain.js';
import { nearest } from './paths.js';
import { seedRandom, highway, noise } from './height.js';

export function valleySites(g, m, height, obstacles) {
  const { at, box, oval, sheet, pillar, tube, turn, flush, panel } = g;
  const ground = (x, z) => levelAt(x, z, height);
  const rand = seedRandom(58314);
  const pi = Math.PI;
  const white = m.plaster.clone();
  white.name = '塔身 · 石灰抹面';
  white.color.setHex(0xfffdf6);
  white.roughness = 0.82;
  const gold = m.brass.clone();
  gold.name = '塔刹 · 鎏金';
  gold.color.setHex(0xffbd52);
  gold.roughness = 0.36;
  gold.metalness = 0.49;
  const maroon = m.lacquer.clone();
  maroon.name = '绛红色木雕';
  maroon.color.setHex(0x873323);
  const silk = [0x1843ab, 0xfaefe2, 0xd03424, 0x31824e, 0xffb727].map(
    (color, i) =>
      new T.MeshStandardMaterial({ name: '织物 ' + i, color, side: T.DoubleSide, roughness: 0.92 }),
  );
  // Sagging cords connect actual anchors. Each cloth catches a slightly
  // different amount of wind, maintaining a common edge along its cord.
  function string(p, q, n, sag = 0.44, w = 0.46) {
    const atK = (k) => p.map((v, i) => v + (q[i] - v) * k - (i === 1 ? sag * 4 * k * (1 - k) : 0));
    tube(
      m.cord,
      Array.from({ length: 22 }, (_, i) => atK(i / 21)),
      0.019,
      4,
    );
    for (let i = 0; i < n; i++) {
      const a = rand() * 1.5 + 0.5;
      sheet(silk[i % 5], 3, 2, (u, v) => {
        const [x, y, z] = atK((i + 0.07 + u * 0.88) / n);
        return [
          x + v * w * (0.28 + 0.17 * Math.sin(a * 3.3 + u * 4)),
          y - v * w * (0.86 + a * 0.12),
          z + 0.145 * Math.sin(a * 1.94 + 0.7 * v + 2 * u) * v,
        ];
      });
    }
  }
  function mast(x, z, n = 7.6) {
    const y = ground(x, z);
    pillar(m.pine, x, y + n / 2 - 0.31, z, 0.131, 0.071, n + 0.68, 8);
    oval(gold, x, y + n + 0.069, z, 0.128, 0.198, 0.128);
    obstacles.push([x - 0.2, z - 0.2, x + 0.2, z + 0.2, y + n]);
    return [x, y + n, z];
  }
  function label(x, y, z, title, yaw, w) {
    at(x, y, z, yaw, () => {
      for (const side of [-1, 1]) box(m.frame, side * w * 0.398, 0.76, 0, 0.141, 2.46, 0.152);
      box(m.frame, 0, 1.416, 0, w, 0.858, 0.161);
      box(m.timber, 0, 1.922, 0, w + 0.27, 0.125, 0.331);
      panel(m.lettering(title, 'plaque'), 0, 1.41, 0.091, w - 0.15, 0.683);
    });
    const a = Math.abs(Math.cos(yaw)) * w * 0.52 + 0.12,
      b = Math.abs(Math.sin(yaw)) * w * 0.52 + 0.12;
    obstacles.push([x - a, z - b, x + a, z + b, y + 2.1]);
  }
  const dark = m.edge.clone();
  dark.name = '深色花岗岩';
  dark.color.setHex(0x6f7472);
  const russet = m.rock.clone();
  russet.name = '日晒石片';
  russet.color.setHex(0xb7926f);
  function cairn(x, z, h = 2.35, w = 1.45) {
    const y = ground(x, z);
    obstacles.push([x - w, z - w, x + w, z + w, y + h + 0.31]);
    at(x, y, z, 0, () => {
      for (let j = 0; j < 19; j++) {
        const t = j / 19,
          r = (1 - 0.82 * t) * w;
        const count = Math.ceil(16 - 8 * t);
        pillar(m.base, 0, h * t, 0, r * 0.93, r * 0.83, h / 12, 9);
        for (let k = 0; k < count; k++) {
          const a = 2 * pi * (k / count + 0.037 * j);
          const choice = [m.base, dark, m.edge, russet, m.weathered][Math.floor(rand() * 5)];
          at(r * 0.858 * Math.sin(a), t * h + 0.011 * rand(), r * 0.858 * Math.cos(a), a, () => {
            box(
              choice,
              0,
              0,
              0,
              r * (0.43 + rand() * 0.23),
              0.101 + h * 0.013,
              r * 0.314 + 0.121,
              0.12 * (rand() - 0.5),
            );
          });
        }
      }
      oval(m.weathered, 0, h - 0.047, 0, w * 0.253, 0.136, w * 0.21);
      box(dark, 0, h + 0.186, 0, 0.126, 0.612, 0.175);
      box(dark, 0, h + 0.22, 0, 0.53, 0.135, 0.161);
    });
    return [x, y + h + 0.066, z];
  }
  // Cat's Nose ridge. A dry stone cairn carries low cords at the edge
  // of the terrace. Rounded stone tablets face the viewing area.
  for (let i = 0; i < 53; i++) {
    const x = -586 + i * 1.82;
    if (x > -574) box(m.paving[i % 4], x, -29.41, 12889, 1.817, 0.657, 29);
    box(m.base, x, -32.74, 12874.49, 1.81, 7.36, 1.18);
    box(m.stoneRail, x, -28.915, 12874.44, 1.82, 0.304, 1.36);
    if (i % 2 === 0) {
      box(m.base, x, -28.283, 12874.37, 0.22, 1.26, 0.22);
      box(m.weathered, x, -27.635, 12874.37, 0.308, 0.132, 0.307);
      if (i > 0) for (const h of [-28.33, -27.828]) box(m.frame, x - 1.82, h, 12874.37, 3.64, 0.114, 0.123);
    }
  }
  const main = cairn(-548, 12887, 4.174, 1.946);
  for (const [x, z, h] of [
    [-551, 12889, 1.66],
    [-545, 12886, 1.09],
    [-559, 12886, 1.04],
    [-528, 12885, 0.813],
    [-557, 12886, 0.521],
  ])
    cairn(x, z, h, 0.93);
  for (let k = 0; k < 6; k++) {
    const p = mast(-569 + 7.21 * k, 12874.473, 3.853 + rand() * 0.665);
    string(main, p, 24 + (k % 2) * 5, 0.517, 0.348);
  }
  string(main, mast(-562, 12887, 1.612), 26, 0.38, 0.43);
  at(-537, -29, 12886, -0.524, () => {
    box(m.base, 0, 0.296, 0, 6.81, 0.831, 1.93);
    box(m.edge, 0, 0.781, 0, 6.228, 0.244, 1.71);
    box(dark, 0, 1.779, 0, 5.86, 1.99, 1.294);
    sheet(dark, 38, 6, (u, v) => {
      const x = 6.242 * (u - 0.5),
        y = 2.85 - 0.258 * Math.abs(x) + noise(x * 1.955, 11.71) * 0.349;
      return [x, y - 0.23 * Math.abs(2 * v - 1), 1.361 * (v - 0.5)];
    });
    for (let i = 0; i < 11; i++) {
      const x = (i - 5) * 0.544;
      oval(
        dark,
        x,
        2.652 - 0.195 * Math.abs(x),
        0,
        0.551,
        0.51 + 0.418 * rand(),
        0.65,
        0.215 * (rand() - 0.5),
        8,
        5,
      );
    }
    panel(m.lettering('四姑娘山', 'gold'), 0, 1.884, 0.677, 4.649, 1.237);
  });
  obstacles.push([-540.7, 12883, -533.3, 12889, -25.27]);
  label(-501, -29.12, 12887, '猫鼻梁观景台', -0.511, 3.7);
  flush('猫鼻梁 · 石垒与观景台');

  // White stupa in the meadow on the west side of the bend.
  const X = -8096,
    Z = -11349,
    Y = 203.47;
  obstacles.push([X - 5.32, Z - 5.32, X + 5.32, Z + 5.32, Y + 13.5]);
  at(X, Y, Z, pi / 2, () => {
    box(m.base, 0, 0.123, 0, 10.56, 0.99, 10.56);
    box(white, 0, 0.911, 0, 10.2, 0.773, 10.2);
    box(maroon, 0, 1.34, 0, 10.278, 0.181, 10.278);
    box(white, 0, 2.323, 0, 9.456, 1.938, 9.456);
    box(gold, 0, 3.248, 0, 9.63, 0.123, 9.63);
    for (let i = 0; i < 4; i++) {
      const k = i * 0.5 * pi;
      at(0, 0, 0, k, () => {
        box(maroon, 0, 2.146, 4.751, 1.494, 1.739, 0.242);
        box(m.dark, 0, 2.131, 4.903, 1.026, 1.465, 0.164);
        for (const s of [-1, 1]) box(gold, s * 0.587, 2.14, 4.991, 0.081, 1.58, 0.097);
        box(m.paint, 0, 2.968, 4.962, 1.633, 0.136, 0.345);
        for (let j = 0; j < 4; j++)
          box(m.paving[j], 0, 0.605 + 0.18 * j, 5.992 - 0.342 * j, 1.877, 0.18, 0.422);
      });
      const w = 9.751 - 0.838 * i;
      box(white, 0, 3.47 + i * 0.397, 0, w, 0.421, w);
    }
    turn(
      white,
      [
        [3.531, 4.846],
        [3.757, 4.978],
        [3.662, 5.28],
        [3.14, 5.511],
        [2.972, 5.812],
        [2.69, 6.73],
        [2.41, 8.828],
        [2.105, 9.41],
        [1.491, 10.175],
      ],
      45,
    );
    for (let i = 0; i < 4; i++)
      at(0, 0, 0, (i * pi) / 2, () => {
        box(maroon, 0, 8.192, 2.584, 1.041, 1.72, 0.297);
        box(m.dark, 0, 8.127, 2.764, 0.778, 1.41, 0.147);
        box(gold, 0, 9.142, 2.642, 1.241, 0.171, 0.318);
        oval(m.paint, 0, 8.063, 2.839, 0.202, 0.259, 0.12);
      });
    turn(
      gold,
      [
        [1.565, 10.074],
        [1.626, 10.288],
        [1.27, 10.465],
        [1.26, 10.764],
        [0.819, 10.846],
      ],
      28,
    );
    for (let i = 0; i < 13; i++)
      pillar(gold, 0, 10.9 + i * 0.141, 0, 0.797 - i * 0.043, 0.721 - i * 0.04, 0.154, 18);
    turn(
      gold,
      [
        [0.241, 12.596],
        [0.617, 12.72],
        [0.664, 12.816],
        [0.149, 13.084],
        [0.019, 13.826],
      ],
      21,
    );
  });
  for (let k = 0; k < 48; k++) {
    const a = (k * pi) / 24,
      r = 31 + 5 * rand(),
      x = X + r * Math.sin(a),
      z = Z + r * Math.cos(a);
    if (nearest(x, z, 9.33) || Math.abs(x - highway(z).x) < 5.64) continue;
    const p = mast(x, z, 4.27 + 1.21 * rand());
    string([X, Y + 11.174, Z], p, 61, 0.764, 0.476);
    if (k % 3 === 1) string([X, Y + 10.956, Z], [x, p[1] - 1.17, z], 55, 1.05, 0.49);
  }
  const road = m.tile.clone();
  road.color.setHex(0x635d57);
  road.name = '双桥沟公路';
  for (let j = 0; j < 418; j++) {
    const z = -11717 + j * 1.75,
      a = highway(z),
      b = highway(z + 1.75);
    const dist = Math.hypot(a.x - b.x, 1.75);
    at((a.x + b.x) / 2, (a.y + b.y) / 2 - 0.19, z + 0.875, Math.atan2(b.x - a.x, 1.75), () => {
      box(road, 0, 0, 0, 7.61, 0.363, dist + 0.154);
      if (j % 4 === 1) box(m.paint, 0, 0.193, 0, 0.126, 0.029, dist);
      for (const s of [-1, 1]) box(white, s * 3.51, 0.181, 0, 0.085, 0.038, dist + 0.013);
    });
  }
  at(-8073, 204, -11324, pi / 2, () => {
    for (let j = 0; j < 6; j++)
      oval(dark, (rand() - 0.5) * 1.73, 0.251, rand() - 0.5, 0.9, 0.8, 1.09, 0.374 * j);
    box(m.weathered, 0, 2.112, 0, 1.47, 3.538, 0.924, 0.092);
    panel(m.lettering('布达拉峰', 'gold', true), 0, 2.172, 0.498, 0.787, 2.906);
  });
  flush('双桥沟 · 白塔与风马旗');
  label(-6244, 341.61, -15478, '红杉林', 0, 2.86);
  label(-8708, ground(-8708, -8633), -8633, '四姑娜措', 0.63, 3.6);
  label(878, ground(878, 11427), 11427, '锅庄坪', 0, 2.745);
  label(1735, ground(1735, -1181), -1181, '木骡子', -0.47, 2.783);
  label(2854, ground(2854, 4987), 4987, '枯树滩', 1.48, 3.337);
  flush('三沟 · 木牌与路标');
  // A small stepped Tibetan hall faces the valley. Retaining walls
  // follow its terrace. The path bends along the outer prayer corridor.
  at(2340, -38.3, 7920, 0, () => {
    box(m.base, 0, 0.081, 0, 35, 1.25, 25);
    box(white, 0, 4.266, 0, 29.56, 7.012, 20.63);
    box(maroon, 0, 7.796, 0, 29.904, 0.931, 20.956);
    box(m.frame, 0, 8.354, 0, 31.02, 0.453, 22.08);
    box(m.tile, 0, 8.697, 0, 31.63, 0.272, 22.65);
    for (const s of [-1, 1]) {
      at(s * 10, 1.07, 0, 0, () => {
        for (let j = -1; j <= 1; j++)
          for (let k = 0; k < 2; k++) {
            box(maroon, j * 2.981, 1.686 + k * 3.186, 10.357, 2.268, 2.59, 0.248);
            box(m.blackGlass, j * 2.981, 1.66 + k * 3.186, 10.5, 1.853, 2.158, 0.176);
            box(gold, j * 2.981, 2.886 + k * 3.186, 10.552, 2.594, 0.183, 0.532);
            for (const dx of [-1, 0, 1])
              box(m.paint, j * 2.981 + dx * 0.56, 1.65 + k * 3.186, 10.63, 0.047, 2.116, 0.073);
          }
      });
    }
    box(maroon, 0, 4.286, 10.66, 11.65, 6.99, 1.281);
    box(m.dark, 0, 3.27, 11.415, 7.46, 5.36, 0.164);
    for (let j = -2; j <= 2; j++) {
      const x = j * 2.535;
      pillar(m.lacquer, x, 3.84, 12.358, 0.247, 0.194, 6.326);
      pillar(m.base, x, 1.182, 12.358, 0.367, 0.368, 0.93);
      for (let k = 0; k < 5; k++)
        box(
          [gold, maroon, m.verdigris, m.ochre, gold][k],
          x,
          6.162 + k * 0.248,
          12.366,
          0.768 + 0.295 * k,
          0.266,
          0.857 + k * 0.162,
        );
    }
    panel(m.lettering('斯古拉寺', 'plaque'), 0, 6.786, 13.224, 3.305, 1.204);
    for (let i = 0; i < 5; i++)
      box(m.paving[i % 4], 0, 0.59 - i * 0.147, 13.342 + 0.403 * i, 10.27, 0.193, 0.51);
    box(maroon, 0, 10.113, 0, 16.67, 2.732, 11.89);
    for (let i = -4; i <= 4; i++) {
      box(m.verdigris, i * 1.752, 10.142, 6, 1.541, 2.127, 0.228);
      box(m.dark, i * 1.752, 10.14, 6.151, 1.339, 1.889, 0.146);
      box(m.gold, i * 1.752, 10.117, 6.245, 0.053, 1.859, 0.115);
    }
    for (const side of [-1, 1]) {
      const roof = (u, v) => [
        (u - 0.5) * (16.7 + 3.73 * v),
        11.446 + 2.82 * (1 - v) ** 1.29 + 1.315 * v * (2 * u - 1) ** 6,
        side * 7.9 * v,
      ];
      sheet(m.tile, 35, 8, roof, 7, 3);
      for (let j = 0; j < 60; j++)
        tube(
          m.cap,
          Array.from({ length: 9 }, (_, k) => roof(j / 59, k / 8)),
          0.055,
          5,
        );
      tube(
        gold,
        Array.from({ length: 35 }, (_, k) => roof(k / 34, 1)),
        0.181,
        7,
      );
    }
    box(m.brass, 0, 14.36, 0, 17.1, 0.228, 0.24);
    for (const s of [-1, 0, 1])
      at(s * 7.917, 14.36, 0, 0, () =>
        turn(
          gold,
          [
            [0.317, 0],
            [0.28, 0.392],
            [0.341, 0.55],
            [0.085, 0.94],
            [0.031, 1.458],
          ],
          16,
        ),
      );
  });
  obstacles.push([2323, 7906, 2357, 7935, -22.5]);
  for (const s of [-1, 1]) {
    const p = mast(2340 + 18.276 * s, 7937, 8.347);
    string([2340 + s * 8, -23.67, 7920], p, 51, 0.76);
    at(2340 + s * 10.28, -38.3, 7938, 0, () => {
      box(m.frame, 0, 0.244, 0, 9.27, 0.686, 1.12);
      box(maroon, 0, 2.151, 0, 9.463, 0.246, 1.337);
      for (let j = -10; j <= 10; j++) {
        const x = j * 0.423;
        pillar(m.frame, x, 1.28, 0, 0.052, 0.048, 1.735, 6);
        pillar(gold, x, 1.295, 0, 0.186, 0.186, 1.027, 12);
        for (const y of [0.788, 1.014, 1.573, 1.805]) pillar(m.brass, x, y, 0, 0.198, 0.198, 0.054, 10);
      }
    });
  }
  flush('长坪沟 · 斯古拉寺');
}
