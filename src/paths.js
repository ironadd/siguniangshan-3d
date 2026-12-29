import * as T from 'three';

function route(points, id) {
  const path = new T.CatmullRomCurve3(
    points.map(([x, y, z]) => new T.Vector3(x, 0, z)),
    false,
    'catmullrom',
    0.32,
  );
  const stations = [],
    anchors = [];
  const end = points.length - 1;
  for (let i = 0; i < end; i++) {
    anchors.push(stations.length);
    const a = points[i],
      b = points[i + 1];
    const span = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const segments = Math.max(
      Math.ceil(span / (id === 4 ? 0.712 : 0.395)),
      Math.ceil(Math.abs(b[1] - a[1]) / 0.184),
    );
    const rises = Math.round(Math.abs(b[1] - a[1]) / 0.169);
    const count = Math.max(segments, rises);
    // Space risers uniformly along each flight even where the curve slows.
    const lut = [0];
    let prev = path.getPoint(i / end);
    for (let j = 1; j <= 100; j++) {
      const q = path.getPoint((i + j / 100) / end);
      lut.push(lut[j - 1] + q.distanceTo(prev));
      prev = q;
    }
    let k = 0;
    for (let j = 0; j < count; j++) {
      const d = (lut[100] * j) / count;
      while (lut[k + 1] < d) k++;
      const s = (k + (d - lut[k]) / (lut[k + 1] - lut[k])) / 100;
      const p = path.getPoint((i + s) / end);
      const y = a[1] + (rises ? Math.round((rises * j) / count) / rises : 0) * (b[1] - a[1]);
      stations.push({ x: p.x, z: p.z, y, part: i });
    }
  }
  anchors.push(stations.length);
  const [x, y, z] = points[end];
  stations.push({ x, y, z, part: end });
  for (let i = 0; i < stations.length; i++) {
    const p = stations[i],
      a = stations[Math.max(i - 1, 0)],
      b = stations[Math.min(i + 1, stations.length - 1)];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    p.dx = (b.x - a.x) / len;
    p.dz = (b.z - a.z) / len;
    p.w = [1.88, 1.66, 1.792, 1.75, 1.6, 1.76, 1.734][id];
    p.hanging = id === 1 || id === 2 || id === 3 || (id === 4 && p.z < 7788) || (id === 5 && p.part < 7);
    p.id = id;
  }
  const walk = stations.map((p) => [p.x, p.y, p.z]);
  return { stations, walk, anchors, point: (i) => walk[anchors[i]] };
}
// Independent visitor sections in the three valleys. No summit tracks.
export const tracks = [
  [
    [-613, -43, 12904],
    [-601, -36, 12899],
    [-576, -29, 12896],
    [-554, -29, 12896],
    [-531, -29, 12896],
    [-510, -29, 12897],
    [-497, -29, 12893],
    [-497, -29, 12883],
    [-507, -29, 12878],
    [-522, -29, 12878],
    [-540, -29, 12880],
    [-562, -29, 12881],
    [-574, -29, 12886],
  ],
  [
    [-6170, 337, -15387],
    [-6180, 340, -15411],
    [-6215, 341, -15433],
    [-6247, 342, -15465],
    [-6277, 344, -15482],
    [-6298, 346, -15513],
    [-6287, 351, -15540],
    [-6256, 354, -15548],
    [-6221, 354, -15545],
    [-6200, 355, -15569],
    [-6194, 359, -15615],
    [-6171, 364, -15652],
    [-6144, 365, -15656],
    [-6121, 363, -15627],
    [-6129, 353, -15585],
    [-6158, 348, -15537],
    [-6168, 346, -15511],
  ],
  [
    [-7981, 184, -11134],
    [-8007, 185, -11172],
    [-8024, 187, -11202],
    [-8048, 193, -11246],
    [-8064, 195, -11278],
    [-8071, 198, -11308],
    [-8081, 204, -11334],
    [-8083, 204, -11347],
    [-8084, 204, -11357],
    [-8096, 204, -11365],
    [-8111, 204, -11357],
    [-8110, 204, -11341],
    [-8098, 204, -11334],
    [-8083, 201, -11312],
  ],
  [
    [-8836, 79, -8616],
    [-8804, 77, -8601],
    [-8776, 75, -8597],
    [-8749, 74, -8605],
    [-8728, 74, -8628],
    [-8702, 74, -8653],
    [-8682, 75, -8693],
    [-8677, 75, -8733],
    [-8672, 75, -8778],
    [-8679, 75, -8814],
    [-8670, 75, -8868],
    [-8658, 75, -8910],
    [-8662, 75, -8942],
    [-8690, 75, -8959],
    [-8718, 75, -8956],
  ],
  [
    [2202, -64, 8108],
    [2235, -63, 8069],
    [2265, -55, 8042],
    [2293, -47, 7996],
    [2318, -38, 7958],
    [2340, -38, 7947],
    [2358, -38, 7949],
    [2387, -49, 7920],
    [2416, -61, 7866],
    [2449, -70, 7806],
    [2471, -63, 7705],
    [2488, -63, 7594],
    [2518, -79, 7501],
    [2530, -86, 7404],
    [2541, -91, 7263],
    [2547, -92, 7106],
    [2542, -76, 6937],
    [2558, -71, 6778],
    [2548, -57, 6633],
    [2528, -42, 6516],
    [2524, -33, 6343],
    [2517, -23, 6195],
    [2560, -27, 6086],
    [2605, -22, 5963],
    [2628, -19, 5874],
    [2604, -18, 5745],
    [2566, -22, 5674],
    [2545, -15, 5534],
    [2578, -7, 5424],
    [2621, -6, 5367],
    [2670, -5, 5287],
    [2721, -3, 5169],
    [2761, -1, 5103],
    [2780, -1, 5066],
    [2825, -1, 5027],
    [2856, -1, 4999],
    [2869, -1, 4964],
    [2851, -1, 4929],
    [2816, -1, 4912],
    [2780, -1, 4918],
  ],
  [
    [590, 52, 11668],
    [590, 67, 11633],
    [627, 84, 11588],
    [651, 99, 11556],
    [704, 106, 11516],
    [739, 109, 11473],
    [782, 110, 11445],
    [827, 109, 11434],
    [863, 109, 11436],
    [900, 109, 11444],
    [931, 109, 11443],
    [970, 113, 11422],
    [1024, 123, 11410],
    [1054, 130, 11374],
  ],
  [
    [1688, 162, -958],
    [1695, 162, -1002],
    [1682, 162, -1058],
    [1685, 162, -1094],
    [1708, 162, -1158],
    [1743, 162, -1206],
    [1745, 162, -1253],
    [1731, 162, -1311],
    [1709, 162, -1357],
    [1676, 162, -1410],
    [1668, 162, -1474],
    [1691, 162, -1521],
  ],
].map(route);
const occupied = new Set();
const sector = (x, z) => Math.floor(x / 64) * 1024 + Math.floor(z / 64);
for (const t of tracks)
  for (const p of t.stations)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) occupied.add(sector(p.x, p.z) + a * 1024 + b);
export const nearWalk = (x, z) => occupied.has(sector(x, z));
const grid = new Map();
const key = (x, z) => Math.floor(x / 8) * 8192 + Math.floor(z / 8);
for (const { stations } of tracks)
  for (const p of stations) {
    const id = key(p.x, p.z);
    if (!grid.has(id)) grid.set(id, []);
    grid.get(id).push(p);
  }
export function nearest(x, z, r = 8) {
  if (!nearWalk(x, z)) return null;
  let q = null,
    d2 = r * r;
  const id = key(x, z);
  const range = Math.ceil(r / 8);
  for (let i = -range; i <= range; i++)
    for (let j = -range; j <= range; j++) {
      const items = grid.get(id + i * 8192 + j);
      if (!items) continue;
      for (const p of items) {
        const dd = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (dd < d2) {
          q = p;
          d2 = dd;
        }
      }
    }
  return q ? { p: q, d: Math.sqrt(d2) } : null;
}
export function walkwayHeight(x, z) {
  const hit = nearest(x, z, 2.01);
  return hit && hit.d <= hit.p.w ? hit.p.y : null;
}
