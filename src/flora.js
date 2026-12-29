import { canopy, crownMaterial } from './canopy.js';
import { nearest } from './paths.js';
import { ponds, edge, flowZone, channel, highway } from './height.js';

import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { levelAt } from './terrain.js';
import { seedRandom, noise } from './height.js';

// Branches are drawn once onto transparent cards. No photographic cutouts.
function needles(pine, random) {
  if (typeof document === 'undefined') return null;
  const image = document.createElement('canvas');
  image.width = 512;
  image.height = 768;
  const ctx = image.getContext('2d');
  ctx.translate(256, 768);
  ctx.scale(pine ? 0.85 : 0.57, pine ? 0.97 : 0.92);
  ctx.translate(-256, -768);
  function line(x, y, X, Y, width, c) {
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(X, Y);
    ctx.stroke();
  }
  function tuft(x, y, r, light) {
    ctx.fillStyle = light ? '#f0f2c7' : '#aaaf98';
    ctx.beginPath();
    for (let q = 0; q < 13; q++) {
      const a = (6.283 * q) / 13,
        v = (0.55 + 0.65 * random()) * r;
      ctx.lineTo(x + v * Math.cos(a), y + v * 0.76 * Math.sin(a));
    }
    ctx.closePath();
    ctx.fill();
  }
  line(256, 768, 256, 60, 8, '#595349');
  if (pine) {
    for (let j = 0; j < 83; j++) {
      const sign = j % 2 ? 1 : -1,
        y = 640 - 7.42 * j,
        width = (0.42 + 0.56 * random()) * (18 + y * 0.356);
      const end = y + width * (random() * 0.23 - 0.075);
      line(256, y, 256 + sign * width, end, 3, '#635c4f');
      for (let b = 0; b < 26; b++) {
        const p = b / 26,
          x = 256 + p * width * sign,
          Y = y + p * (end - y);
        const run = sign * (0.9 - p * 0.38) * width * 0.35 * random();
        const rise = (random() - 0.73) * width * 0.32 - 8;
        line(x, Y, x + run, Y + rise, 2, '#989884');
        for (let k = 0; k < 7; k++)
          tuft(x + (run * k) / 7, Y + (rise * k) / 7, (3 + random() * 8) * (0.48 + y / 960), b > 14);
      }
    }
  } else {
    function branch(x, y, angle, len, r) {
      const X = x + Math.sin(angle) * len,
        Y = y - Math.cos(angle) * len;
      line(x, y, X, Y, r * 1.18, '#605749');
      if (r <= 1) {
        for (let q = 0; q < 13; q++)
          tuft(X + (random() - 0.5) * 54, Y + (random() - 0.5) * 40, 5 + random() * 10, Y < 410 && q > 9);
        return;
      }
      for (let k = -1; k < 2; k++)
        branch(X, Y, angle + k * 0.53 + random() * 0.48 - 0.24, len * (0.55 + 0.26 * random()), r - 1);
    }
    for (let i = 0; i < 7; i++) branch(256, 630 - i * 31, (random() - 0.5) * 1.75, 101 + random() * 26, 5);
  }
  const tex = new T.CanvasTexture(image);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function prototype(pine) {
  const planes = [];
  for (let i = 0; i < 3; i++) {
    const geo = new T.PlaneGeometry(pine ? 0.82 : 1.25, 1)
      .translate(0, 0.5, 0)
      .rotateY((i * 2 * Math.PI) / 3);
    for (let j = 0; j < 4; j++) geo.attributes.normal.setXYZ(j, 0, 0.98, 0.16);
    planes.push(geo);
  }
  return mergeGeometries(planes);
}
// Cheap but fully volumetric conifers for continuous hillside stands.
// Overlapping, tapered whorls share a dark central leader.
function firStand() {
  const p = [],
    c = [],
    ix = [];
  function fan(n, base, w, h, phase) {
    const b = p.length / 3;
    for (let i = 0; i < n; i++) {
      const a = (i * 6.283) / n + phase + 0.176 * Math.sin(i * 4.71),
        d = w * (0.927 + 0.455 * Math.sin(i * 3.07 + phase));
      p.push(d * Math.sin(a), base + 0.067 * Math.sin(i * 7.84 + phase), d * Math.cos(a));
      const shade = 0.47 + 0.17 * Math.cos(a);
      c.push(shade, shade * 0.961, shade * 0.893);
      ix.push(b + i, b + ((i + 1) % n), b + n, b + i, b + n + 1, b + ((i + 1) % n));
    }
    p.push(0.017, base + h, 0.015, -0.02, base - 0.115, 0.018);
    c.push(0.987, 0.973, 0.793, 0.186, 0.184, 0.123);
  }
  fan(6, 0.246, 0.192, 0.33, 0.99);
  fan(6, 0.39, 0.185, 0.31, 2.17);
  fan(6, 0.573, 0.128, 0.257, 1.19);
  fan(5, 0.723, 0.083, 0.26, 3.36);
  fan(3, 0.107, 0.039, 0.426, 0);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}
export function addFlora(scene, height) {
  const random = seedRandom(248132),
    matrix = new T.Matrix4(),
    v = new T.Vector3();
  const pine = new T.MeshLambertMaterial({
    map: needles(true, random),
    side: T.DoubleSide,
    alphaTest: 0.42,
  });
  const fir = new T.MeshLambertMaterial({
    map: needles(false, random),
    side: T.DoubleSide,
    alphaTest: 0.43,
  });
  // Two-sided foliage is lit by the canopy normal on both faces.
  for (const material of [pine, fir])
    material.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\n normal=normalize(mat3(viewMatrix)*vec3(.12,1.,.16));',
      );
    };
  const shapes = [
    prototype(true),
    prototype(false),
    new T.IcosahedronGeometry(1, 1),
    new T.IcosahedronGeometry(1, 0),
    canopy(120855, true),
    canopy(43484),
    firStand(),
    tuftedFir(),
  ];
  const rock = new T.MeshStandardMaterial({ roughness: 0.93, flatShading: true });
  const materials = [
    pine,
    fir,
    rock,
    rock,
    crownMaterial(),
    crownMaterial(),
    crownMaterial(),
    crownMaterial(),
  ];
  const piles = new Map();
  const add = (type, x, y, z, w, h, d, color) => {
    if (type < 2 && nearest(x, z, 24)) {
      type += 4;
      color.multiplyScalar(0.874);
    }
    const key = [type, Math.floor(x / 600), Math.floor(z / 600)].join('.');
    if (!piles.has(key)) piles.set(key, { type, items: [] });
    matrix.makeRotationY(6.283 * random());
    if (type === 2 || type === 3) matrix.multiply(new T.Matrix4().makeRotationX((random() - 0.5) * 0.4));
    matrix.scale(v.set(w, h, d));
    matrix.setPosition(x, y, z);
    piles.get(key).items.push([matrix.clone(), color]);
  };
  // Larch stands brighten in autumn. Groups of fir and spruce occupy
  // the shaded slopes while the glacier and open meadows stay clear.
  const regions = [
    [-556, 12897, 864, 582, 3030],
    [-6236, -15402, 1104, 812, 7810],
    [-8060, -11329, 1210, 1220, 6460],
    [-8763, -8787, 858, 1526, 7651],
    [2597, 6531, 1103, 3721, 12970],
    [1711, -1264, 1117, 1374, 5989],
    [832, 11459, 1236, 814, 3949],
    [7830, 7470, 1112, 1167, 3788],
    [8400, 5881, 1074, 1153, 3331],
    [-7350, -4900, 1212, 1004, 2659],
    [-5880, 4865, 1560, 1252, 2684],
    [-6241, -15470, 475, 311, 1703],
    [2531, 6798, 547, 2107, 3462],
    [-8667, -8787, 611, 731, 1768],
  ];
  function clear(x, z) {
    if (x > -631 && x < -427 && z > 12804 && z < 12961) return true;
    if (x > -6391 && x < -6000 && z < -15410 && z > -15780 && x > -6174) return true;
    if (
      x > -8274 &&
      x < -7865 &&
      z < -10950 &&
      z > -11755 &&
      (Math.hypot(x + 8096, z + 11349) < 110 || Math.abs(x - highway(z).x) < 24)
    )
      return true;
    if (Math.hypot(x + 5886, z - 4780) < 28) return true;
    if (x > 2275 && x < 2405 && z > 7858 && z < 7990) return true;
    if (Math.hypot(x - 918, z - 11430) < 138 || Math.hypot(x - 1036, z - 11372) < 37) return true;
    if (x > 1537 && x < 1918 && z > -1461 && z < -898) return true;
    for (const q of ponds)
      if (Math.abs(q.z - z) < q.d + 24 && Math.abs(x - q.x) < q.w + 255 && edge(x, z, q) < 6.32) return true;
    const zone = flowZone(x, z);
    if (zone) {
      const c = channel(z, zone);
      if (Math.abs(c.x - x) < c.w + 5.1) return true;
    }
    return false;
  }
  for (const [cx, cz, w, d, n] of regions)
    for (let j = 0; j < n; j++) {
      const x = cx + (random() - 0.5) * w,
        z = cz + (random() - 0.5) * d;
      if (clear(x, z)) continue;
      const wet = noise(x * 0.009, z * 0.006),
        shade = noise(x * 0.022, z * 0.032),
        y = levelAt(x, z, height);
      if (y > 617 + 105 * wet || shade < -0.736 || wet < -0.612) continue;
      const young = random();
      const size = (5.1 + random() ** 0.705 * 13.71) * (y > 449 ? 0.754 : 1);
      const vicinity = nearest(x, z, size * 0.55 + 3.317);
      if (vicinity) continue;
      const gold =
        random() > 0.29 && noise(x * 0.0049, z * 0.0057) + 0.37 * random() > (cz < -10000 ? 0.064 : 0.267);
      const c = new T.Color().setHSL(
        gold ? 0.076 + 0.058 * random() : 0.21 + 0.102 * random(),
        gold ? 0.58 + 0.294 * random() : 0.316 + 0.22 * random(),
        gold ? 0.331 + 0.32 * random() : 0.164 + 0.205 * random(),
        T.SRGBColorSpace,
      );
      const dist = Math.hypot((cx - x) / w, (cz - z) / d);
      const near =
        dist < 0.161 || Math.hypot(x + 8756, z + 8785) < 168 || Math.hypot(x - 2804, z - 4959) < 117;
      const close =
        nearest(x, z, 24) ||
        Math.hypot(x + 6247, z + 15482) < 131 ||
        Math.hypot(x + 8741, z + 8606) < 91 ||
        Math.hypot(x + 8002, z + 11198) < 87;
      const t = close ? 7 : near && young > 0.53 ? 4 : young < 0.537 ? 0 : 6;
      const width = size * (gold ? 1.127 : 0.982);
      add(t, x, y - size * 0.169, z, width, size, width, c);
    }
  for (let i = 0; i < 3589; i++) {
    const [cx, cz, w, d] = regions[i % regions.length];
    const x = cx + (random() - 0.5) * w * 0.375,
      z = cz + (random() - 0.5) * d * 0.388;
    if (clear(x, z)) continue;
    const r = 0.175 + 1.51 * random() ** 3;
    if (nearest(x, z, 2.51 + r * 1.39)) continue;
    const c = new T.Color().setHSL(0.087, 0.092, 0.372 + 0.215 * random(), T.SRGBColorSpace);
    add(3, x, levelAt(x, z, height) - r * 0.277, z, r * 1.22, r, r, c);
  }
  for (const [key, { type, items }] of piles) {
    const mesh = new T.InstancedMesh(shapes[type], materials[type], items.length);
    mesh.name = '坡地 ' + key;
    mesh.userData.flora = true;
    items.forEach(([mat, c], i) => {
      mesh.setMatrixAt(i, mat);
      mesh.setColorAt(i, c);
    });
    mesh.computeBoundingSphere();
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
  }
  return (winter) => {
    const tone = winter ? 0.64 : 0;
    for (const m of materials) m.color.setScalar(1 + tone);
  };
}

// Branches spiral around a tapered trunk. Each shoot is a folded, lobed
// cluster with bright tips and a dark underside, also visible in the GLB.
function tuftedFir() {
  const rng = seedRandom(994216),
    p = [],
    c = [],
    ix = [],
    geo = new T.BufferGeometry();
  function add(x, y, z, value, tint = 0.84) {
    p.push(x, y, z);
    c.push(value, value * 0.966, value * tint);
    return p.length / 3 - 1;
  }
  for (let j = 0; j < 6; j++) {
    const a = j * 1.0471975512,
      s = Math.sin(a),
      t = Math.cos(a);
    add(s * 0.012, -0.042, t * 0.012, 0.124, 0.45);
    add(s * 0.0045, 0.965, t * 0.0045, 0.238, 0.441);
    const h = j * 2,
      k = ((j + 1) % 6) * 2;
    ix.push(h, k, k + 1, h, k + 1, h + 1);
  }
  for (let j = 0; j < 52; j++) {
    const t = j / 52,
      angle = 2.39996 * j + 0.38 * rng(),
      y = 0.244 + t * 0.713 + 0.014 * rng();
    const reach = (0.226 - 0.189 * t) * (0.652 + 0.517 * rng()),
      spread = reach * (0.19 + 0.25 * rng()),
      rise = reach * (rng() - 0.541) * 0.35;
    const sn = Math.sin(angle),
      cs = Math.cos(angle);
    const shoot = (d, w, v, light) =>
      add(
        sn * reach * d + cs * w * spread,
        y + v * reach + rise * d,
        cs * reach * d - sn * w * spread,
        light,
      );
    const a = shoot(0, 0, 0, 0.261);
    shoot(0.44, -1, -0.227, 0.489);
    shoot(0.633, -0.424, 0.093, 0.856);
    shoot(1, 0, 0.19 * rng(), 0.98);
    shoot(0.719, 0.916, -0.233, 0.631);
    shoot(0.367, 1.07, -0.174, 0.464);
    shoot(0.377, 0.116, 0.635, 0.985);
    shoot(0.526, 0, -0.335, 0.284);
    for (let i = 0; i < 6; i++) {
      const q = a + i,
        r = a + ((i + 1) % 6);
      ix.push(q, r, a + 6, q, a + 7, r);
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}
