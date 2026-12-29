import * as T from 'three';
import { nearest } from './paths.js';
import { noise, clamp, smooth, seedRandom, highway, edge, ponds, channel, flowZone } from './height.js';
import { levelAt } from './terrain.js';
function surface(scene, name, mat, n, k, emit) {
  const p = [],
    uv = [],
    color = [],
    indices = [];
  for (let j = 0; j <= k; j++)
    for (let i = 0; i <= n; i++) {
      const [x, y, z, c] = emit(i / n, j / k);
      p.push(x, y, z);
      color.push(clamp(c.r), clamp(c.g), clamp(c.b));
      uv.push(x * 0.044 + 0.047 * y, z * 0.063 - 0.028 * y);
      const b = i + j * (n + 1);
      if (j && i) indices.push(b - n - 2, b - 1, b, b - n - 2, b, b - n - 1);
    }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mat.name = name;
  mat.vertexColors = true;
  mat.side = T.DoubleSide;
  const mesh = new T.Mesh(geometry, mat);
  mesh.name = name;
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
export function pastures(scene, g, m, height, obstacles) {
  const { at, box, oval, tube, flush } = g;
  const ground = (x, z) => levelAt(x, z, height);
  const rand = seedRandom(912039);
  const hide = m.frame.clone(),
    udder = m.pine.clone(),
    buff = m.edge.clone();
  hide.name = '牦牛 · 深褐长毛';
  hide.color.setHex(0x48312b);
  udder.name = '牦牛 · 褐毛';
  udder.color.setHex(0x664936);
  buff.name = '牦牛 · 角';
  buff.color.setHex(0xd0b796);
  function yak(x, z, yaw, s, red = false) {
    if (nearest(x, z, s * 2.116 + 2.98)) return;
    const y = ground(x, z);
    const hair = red ? udder : hide;
    const atY = (u, v) =>
      (ground(
        x + s * u * Math.cos(yaw) + s * v * Math.sin(yaw),
        z - s * u * Math.sin(yaw) + s * v * Math.cos(yaw),
      ) -
        y) /
      s;
    const dy = atY(0.922, 0);
    if (Math.abs(dy) > 0.384) return;
    obstacles.push([x - 1.623 * s, z - 1.623 * s, x + 1.623 * s, z + 1.623 * s, y + s * 1.72]);
    at(
      x,
      y,
      z,
      yaw,
      () => {
        oval(hair, -0.097, 0.982, 0, 1.093, 0.578, 0.462);
        oval(hair, 0.468, 1.147, 0, 0.492, 0.537, 0.477);
        oval(hair, 0.896, 1.006, 0, 0.597, 0.451, 0.387, -0.663);
        oval(hair, 1.201, 0.721, 0, 0.485, 0.314, 0.274, -0.851);
        oval(m.charcoal, 1.437, 0.414, 0, 0.177, 0.149, 0.202);
        for (const side of [-1, 1]) {
          for (const front of [-1, 1]) {
            const X = front * 0.652 + 0.053 * side,
              Z = side * 0.241,
              h = atY(X, Z),
              k = X - 0.092 * front;
            tube(
              hair,
              [
                [X, 0.947, Z],
                [k, 0.473 + h * 0.45, Z],
                [X, h + 0.12, Z],
              ],
              [0.173, 0.081, 0.072],
              7,
            );
            oval(m.charcoal, X, h + 0.038, Z, 0.118, 0.119, 0.073);
          }
          oval(m.dark, 1.329, 0.771, 0.264 * side, 0.047, 0.04, 0.032);
          oval(m.light, 1.333, 0.781, 0.292 * side, 0.009, 0.009, 0.009);
          oval(m.dark, 1.549, 0.426, 0.137 * side, 0.031, 0.021, 0.024);
          oval(hair, 0.998, 0.881, 0.347 * side, 0.126, 0.067, 0.137);
          tube(
            buff,
            [
              [1.081, 0.938, 0.211 * side],
              [1.112, 1.037, 0.425 * side],
              [1.241, 1.139, 0.529 * side],
              [1.441, 1.359, 0.413 * side],
              [1.472, 1.452, 0.338 * side],
            ],
            [0.078, 0.075, 0.061, 0.041, 0.006],
            8,
            2,
          );
          for (let j = 0; j < 21; j++) {
            const u = 0.899 - j * 0.092,
              r = 0.471 * Math.sqrt(1 - u * u);
            tube(
              hair,
              [
                [u - 0.119, 1.084, side * r * 0.854],
                [u - 0.199, 0.619, side * r],
                [u - 0.257, 0.291 + 0.221 * rand(), side * r * 1.017],
              ],
              [0.114, 0.089, 0.005],
              4,
            );
          }
        }
        tube(
          hair,
          [
            [-0.973, 1.207, 0],
            [-1.203, 0.891, 0.013],
            [-1.224, 0.311, 0.057],
          ],
          [0.129, 0.114, 0.065],
          7,
          2,
        );
      },
      s,
    );
  }
  for (const [cx, cz, n, R] of [
    [-8070, -11428, 7, 66],
    [-5899, 4777, 15, 96],
    [889, 11476, 9, 44],
    [1702, -1231, 12, 58],
  ]) {
    for (let i = 0; i < n; i++) {
      const x = cx + R * (rand() - 0.5),
        z = cz + R * (rand() - 0.5);
      if (x < -7800 && Math.abs(x - highway(z).x) < 6.3) continue;
      yak(x, z, 0.79 + rand() * 4.92, 0.79 + rand() * 0.358, rand() > 0.681);
    }
  }
  yak(-5888, 4776, 1.24, 1.13);
  flush('草甸 · 牦牛群');
  const ochre = m.timber.clone();
  ochre.color.setHex(0x926544);
  const grasses = [m.moss, m.shrub, ochre, m.paint, m.pineLight];
  for (const [cx, cz, w, d, n] of [
    [-5888, 4776, 16, 17, 822],
    [-8095, -11346, 58, 44, 1201],
  ]) {
    for (let j = 0; j < n; j++) {
      const x = cx + (rand() - 0.5) * w,
        z = cz + (rand() - 0.5) * d;
      if (nearest(x, z, 2.73) || Math.hypot(x + 8096, z + 11349) < 5.22) continue;
      const y = ground(x, z),
        lens = 0.064 + 0.16 * rand(),
        mat = grasses[j % 5];
      for (let k = 0; k < 4; k++) {
        const a = k * 2.392 + rand(),
          dx = Math.cos(a),
          dz = Math.sin(a),
          size = lens * (0.74 + 0.53 * rand());
        g.quad(
          mat,
          [x - 0.02 * dx, y - 0.022, z - 0.02 * dz],
          [x + 0.02 * dx, y - 0.022, z + 0.02 * dz],
          [x + 0.012 * dx - 0.41 * dz * size, y + size, z + 0.012 * dz + 0.41 * dx * size],
          [x - 0.01 * dx - 0.37 * dz * size, y + size * 0.89, z - 0.01 * dz + 0.37 * dx * size],
        );
      }
    }
  }
  for (const [cx, cz, w, d, n] of [
    [-8095, -11338, 123, 127, 1560],
    [-5888, 4776, 102, 102, 2390],
    [911, 11443, 180, 124, 1790],
    [1704, -1231, 144, 187, 1345],
    [-8788, -8724, 232, 292, 3342],
    [2804, 4984, 166, 143, 1612],
    [8354, 5865, 341, 548, 1669],
  ]) {
    for (let i = 0; i < n; i++) {
      const x = cx + w * (rand() - 0.5),
        z = cz + d * (rand() - 0.5);
      if (nearest(x, z, 2.76)) continue;
      if (cx === -8095 && (Math.abs(x - highway(z).x) < 5 || Math.hypot(x + 8096, z + 11349) < 7)) continue;
      if (ponds.some((q) => Math.abs(q.z - z) < 400 && edge(x, z, q) < 0.3)) continue;
      const river = flowZone(x, z);
      if (river) {
        const q = channel(z, river);
        if (Math.abs(x - q.x) < q.w) continue;
      }
      const y = ground(x, z);
      const r = 0.063 + 0.263 * rand();
      const mat = grasses[Math.floor(rand() * grasses.length)];
      for (let j = 0; j < 3; j++) {
        const a = j * 2.048 + rand(),
          X = Math.cos(a) * r,
          Z = Math.sin(a) * r;
        g.quad(
          mat,
          [x - X * 0.51, y - 0.114, z - Z * 0.51],
          [x + X * 0.51, y - 0.114, z + Z * 0.51],
          [x + X * 0.13 - Z * 0.425, y + r * 0.96, z + Z * 0.111 + X * 0.425],
          [x - X * 0.09 - Z * 0.388, y + r * 1.267, z - Z * 0.079 + X * 0.388],
        );
      }
      if (rand() < 0.14)
        oval(rand() > 0.413 ? m.light : m.gold, x, y + 0.94 * r, z, 0.067, 0.051, 0.061, 0, 5, 3);
    }
  }
  flush('高山草甸 · 草本与花序');
  const blue = new T.Color(0x4f748e),
    snow = new T.Color(0xdbebf3),
    debris = new T.Color(0x585455),
    color = new T.Color();
  for (const [cx, cz, dx, dz, w] of [
    [4741, -1324, -1741, 399, 243],
    [4631, -514, -1564, -436, 146],
    [5114, 502, -941, 726, 267],
  ]) {
    const mat = m.ice.clone();
    mat.color.setHex(0xffffff);
    mat.map = null;
    mat.bumpScale = 0.044;
    surface(scene, '幺妹峰冰川 · 角峰下的悬冰', mat, 224, 54, (u, v) => {
      const d = v * 2 - 1;
      const x = cx + dx * u + 38 * d * d;
      const z =
        cz + dz * u + w * d * (1 - 0.536 * u) + 89 * Math.sin(4.81 * u) + 23 * noise(x * 0.014, d * 1.63);
      const split =
        Math.abs(noise(0.041 * (x + 34 * d * d), z * 0.019)) + 0.119 * noise(x * 0.056, z * 0.073);
      const fracture = 1 - smooth(0.01, 0.346, split);
      const rim = Math.abs(d) + 0.083 * noise(x * 0.024, z * 0.017) + 0.114 * noise(x * 0.013, z * 0.008);
      const mask = smooth(0, 0.13, u) * (1 - smooth(0.728, 1, u)) * (1 - smooth(0.589, 0.972, rim));
      const y = ground(x, z) - 12 + mask * (26 - 11 * fracture + 3 * noise(x * 0.043, z * 0.057));
      color
        .copy(snow)
        .lerp(blue, clamp(fracture * 0.611))
        .lerp(debris, clamp(smooth(0.411, 0.962, u) * 0.627 + smooth(0.612, 0.944, rim) * 0.438));
      color.multiplyScalar(0.74 + 0.216 * noise(x * 0.033, z * 0.071));
      return [x, y, z, color];
    });
  }
}
