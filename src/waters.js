import * as T from 'three';
import { ponds, rivers, edge, channel, noise, smooth, clamp, seedRandom } from './height.js';
import { levelAt } from './terrain.js';
import { nearest } from './paths.js';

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
export function waters(scene, g, m, height) {
  const rng = seedRandom(41709),
    { tube, flush, oval } = g;
  const yAt = (x, z) => levelAt(x, z, height);
  const color = new T.Color(),
    jade = new T.Color(0x21675c),
    turquoise = new T.Color(0x538685),
    thin = new T.Color(0x82956b),
    white = new T.Color(0xc8dbe2);
  const lakes = [];
  const mirror = { value: null },
    wave = { value: 0 },
    focus = { value: new T.Vector3() },
    weight = { value: 0 };
  const names = ['四姑娜措', '枯树滩', '大海子', '花海子'];
  const bark = m.pine.clone();
  bark.color.setHex(0x8d7d67);
  bark.name = '枯木 · 灰褐树皮';
  for (const [i, q] of ponds.entries()) {
    const mat = new T.MeshStandardMaterial({ roughness: 0.237, metalness: 0.094 });
    const mesh = surface(scene, names[i] + ' · 湖水', mat, i === 1 ? 84 : 128, i < 2 ? 186 : 208, (u, v) => {
      const z = q.z + (v - 0.5) * (q.d + 23) * 2,
        x = q.x + (u - 0.5) * (q.w + 42) * 2 + (z - q.z) * q.skew;
      const d = edge(x, z, q);
      color.copy(i < 2 ? jade : turquoise).lerp(thin, 0.82 * smooth(-27, 2, d));
      color.multiplyScalar(0.739 + 0.176 * noise(x * 0.035, z * 0.051) + 0.109 * noise(x * 0.181, z * 0.243));
      const y = q.y + 0.027 * noise(x * 0.651, z * 0.489) - Math.max(0, d - 2.45) * 0.834;
      return [x, y, z, color];
    });
    mesh.castShadow = false;
    lakes.push(mesh);
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uWave: wave, uMirror: mirror, uMirrorWeight: weight, uFocus: focus });
      s.vertexShader =
        'varying vec3 lakePoint;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n lakePoint=position;');
      s.fragmentShader =
        'varying vec3 lakePoint;uniform float uWave; uniform float uMirrorWeight; uniform vec3 uFocus; uniform samplerCube uMirror;\n' +
        s.fragmentShader
          .replace(
            '#include <normal_fragment_maps>',
            `
     #include <normal_fragment_maps>
     vec2 xy=lakePoint.xz;
     float a=sin(dot(xy,vec2(3.91,7.11))+1.38*uWave+sin(dot(xy,vec2(.48,.079))-uWave*.512)*1.7);
     float b=cos(dot(xy,vec2(-.72,12.48))-1.54*uWave+1.72*sin(xy.x*.958+xy.y*.319));
     vec3 up=normalize(vec3(.011*a,1.,.0126*b));
     normal=mat3(viewMatrix)*up;
     `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
     vec3 dir=normalize(lakePoint-cameraPosition);
     vec3 bounced=reflect(dir,up);
     float fade=1.-smoothstep(370.,1350.,length(lakePoint-uFocus));
     float fresnel=pow(clamp(1.-abs(dot(up,dir)),.0,1.),2.);
     vec3 ref=textureCube(uMirror,bounced).rgb;
     outgoingLight=mix(outgoingLight,ref*.841,uMirrorWeight*fade*(.181+.642*fresnel));
     #include <opaque_fragment>
     `,
          );
    };
    // The drowned forest in the two valleys is rooted below the pool.
    // Broken limbs and exposed roots emerge above the waterline.
    for (let n = 0; n < (i === 1 ? 76 : i === 0 ? 94 : 0); n++) {
      const v = (rng() - 0.5) * 1.79,
        u = (n % 2 === 0 ? 1 : -1) * (0.58 + rng() * 0.48);
      const z = q.z + v * q.d,
        x = q.x + u * q.w * Math.sqrt(1 - v * v) + q.skew * (z - q.z);
      const y = yAt(x, z) - 0.62;
      if (nearest(x, z, 8.85) || edge(x, z, q) > 6) continue;
      const h = 1.62 + rng() ** 1.55 * 10.1;
      const lean = 0.113 * h * (rng() - 0.48);
      const at = (t) => [x + t * lean + 0.115 * Math.sin(t * 5.4), q.y + t * h, z + 0.079 * h * t];
      const points = [[x, y, z], at(0.0), at(0.27), at(0.52), at(0.82), at(1)];
      const r = 0.114 + h * 0.011;
      tube(bark, points, [1.73 * r, r, 0.76 * r, 0.51 * r, 0.38 * r, 0.134 * r], 7);
      for (let k = 0; k < Math.floor(h * 1.13); k++) {
        const t = rng() * 0.793 + 0.15,
          [X, Y, Z] = at(t),
          a = k * 2.41;
        const d = 0.25 + rng() * 0.142 * h,
          dx = d * Math.sin(a),
          dz = d * Math.cos(a);
        tube(
          n % 4 ? bark : m.sap,
          [
            [X, Y, Z],
            [X + dx * 0.58, Y + d * 0.19, Z + dz * 0.58],
            [X + dx, Y + d * (0.19 + rng() * 0.76), Z + dz],
          ],
          [0.064, 0.047, 0.009],
          4,
        );
      }
    }
    for (let n = 0; n < 296; n++) {
      const a = rng() * 6.283,
        r = 0.926 + rng() * 0.21,
        z = q.z + Math.sin(a) * q.d * r;
      const x = q.x + Math.cos(a) * q.w * r + q.skew * (z - q.z),
        sz = 0.131 + rng() ** 3 * 1.74;
      if (nearest(x, z, 3 + sz * 1.54)) continue;
      const y = yAt(x, z);
      oval(
        n % 3 ? m.base : m.edge,
        x,
        y - 0.31 * sz,
        z,
        sz * 1.145,
        sz * 0.863,
        sz,
        0.6 * (rng() - 0.5),
        6,
        4,
      );
    }
    flush(names[i] + ' · 湖岸');
  }
  for (const [j, river] of rivers.entries()) {
    const length = river.at(-1)[0] - river[0][0];
    const mat = new T.MeshStandardMaterial({ roughness: 0.262 });
    const stream = surface(
      scene,
      ['长坪沟', '木骡子', '撵鱼坝'][j] + ' · 流水',
      mat,
      18,
      Math.ceil(length / 2.84),
      (u, v) => {
        const z = river[0][0] + v * length,
          b = channel(z, river);
        const d = 2 * u - 1,
          x = b.x + b.w * 1.22 * d;
        const r = noise(x * 0.18, z * 0.212) * 0.55 + noise(x * 0.092, z * 0.05) * 0.4;
        const foam = smooth(0.31, 0.87, r + 0.23 * Math.abs(d)) * 0.64;
        color.copy(j === 1 ? jade : turquoise).lerp(white, foam);
        const y =
          b.y +
          0.251 * r -
          0.34 * Math.max(0, Math.abs(d) - 0.76) * 16 -
          Math.max(0, 0.016 - Math.min(v, 1 - v)) * 452;
        return [x, y, z, color];
      },
    );
    stream.castShadow = false;
    for (let i = 0; i < 366; i++) {
      const z = river[0][0] + length * rng(),
        b = channel(z, river),
        x = b.x + (rng() - 0.5) * b.w * 2.43;
      if (nearest(x, z, 5.34)) continue;
      const size = 0.241 + 1.14 * rng();
      oval(
        m.base,
        x,
        Math.min(b.y - 0.337 * size, yAt(x, z) + 0.72 * size),
        z,
        1.252 * size,
        Math.max(0.57 * size, b.y - yAt(x, z) + 0.18),
        size,
        0.38 * rng(),
        6,
        4,
      );
    }
    flush('山溪 · 河床砾石 ' + j);
  }
  // A single static reflection probe is shared by the lakes. Re-render
  // it on a change of lake or lighting, never during continuous ripples.
  let active = null,
    last = '',
    probe,
    target;
  return (t, camera, mode, renderer, quality) => {
    wave.value = t;
    if (!renderer) return;
    const q = ponds.find((a) => Math.hypot(camera.position.x - a.x, camera.position.z - a.z) < a.d + 379);
    weight.value = q && quality ? 1 : 0;
    if (!q || !quality || (q === active && mode === last)) return;
    active = q;
    last = mode;
    if (!probe) {
      target = new T.WebGLCubeRenderTarget(192, {
        type: renderer.extensions.has('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType,
      });
      probe = new T.CubeCamera(0.45, 42000, target);
    }
    const hidden = lakes.concat(scene.children.filter((o) => o.name === 'Clouds' && o.visible));
    const shadow = renderer.shadowMap.needsUpdate;
    hidden.forEach((o) => (o.visible = false));
    try {
      focus.value.set(q.x, q.y + 1.1, q.z);
      probe.position.copy(focus.value);
      probe.update(renderer, scene);
      mirror.value = target.texture;
    } finally {
      hidden.forEach((o) => (o.visible = true));
      renderer.shadowMap.needsUpdate = shadow;
    }
  };
}
