// Procedural 3D sculpted flowers with custom GLSL vein/rim/bloom shader.
// Draws thousands of curved 3D lily flowers and golden fiber threads in single InstancedMesh draw calls.
// Adapted from open-source creative coding techniques (Three.js + GLSL).
import * as THREE from "three";

const TAU = Math.PI * 2;

// Deterministic PRNG for consistent organic layouts
export function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const R = rand(7);
const vary = (k) => 1 + (R() - 0.5) * 2 * k;
const ring = (n, shift = 0) => [...Array(n)].map((_, i) => ((i + shift) / n) * TAU);

// Strand format: [angle, start radius, start height, length, half width, tilt, curl, 1 = thread]
export const LILY = [
  ...ring(6).map((a) => [a, 0.04, 0, 1.05 * vary(0.08), 0.17, 0.75, -1.5, 0]),
  ...ring(6, 0.5).map((a) => [a, 0.03, 0.03, 0.72 * vary(0.08), 0.12, 1.05, -1.1, 0])
];

export const LILY_THREADS = ring(7, 0.2).map((a) => [
  a,
  0.03,
  0.05,
  1.05 * vary(0.12),
  0.014,
  1.2,
  -0.45,
  1
]);

// Iconic glowing centerpiece flower: three rows of petals + tall golden crown threads
export const PETALS = [
  ...ring(22).map((a) => [a, 0.22, 0, 0.78 * vary(0.06), 0.095, 0.05, 0.55, 0]),
  ...ring(20, 0.5).map((a) => [a, 0.22, 0.04, 0.66 * vary(0.06), 0.085, 0.42, 0.5, 0]),
  ...ring(18, 0.2).map((a) => [a, 0.21, 0.07, 0.46 * vary(0.06), 0.065, 0.85, 0.4, 0])
];

export const CROWN = [
  ...ring(46).map((a) => [a, 0.27, 0.06, 1.05 * vary(0.13), 0.0052, 1.02, 0.3, 1]),
  ...ring(40, 0.5).map((a) => [a, 0.23, 0.06, 1.22 * vary(0.13), 0.0052, 1.24, 0.18, 1])
];

function build(list, steps) {
  const pos = [];
  const info = [];
  const index = [];

  list.forEach(([angle, r0, z0, length, width, tilt, curl, thread], id) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const first = pos.length / 3;
    let r = r0;
    let z = z0;

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const a = tilt + curl * t;
      if (i) {
        r += (Math.cos(a) * length) / steps;
        z += (Math.sin(a) * length) / steps;
      }
      const w = thread
        ? width * (1 - 0.5 * t)
        : width * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.885)), 0.75);

      for (const u of [-1, 0, 1]) {
        const side = u * w;
        pos.push(r * ca - side * sa, r * sa + side * ca, z + Math.abs(u) * w * 0.38);
        info.push(t, u, (id * 0.61803) % 1);
      }
    }

    for (let i = 0; i < steps; i++) {
      for (let j = 0; j < 2; j++) {
        const q = first + i * 3 + j;
        index.push(q, q + 1, q + 3, q + 1, q + 4, q + 3);
      }
    }
  });

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("info", new THREE.Float32BufferAttribute(info, 3));
  g.setIndex(index);
  return g;
}

const vertexShader = /* glsl */ `
  attribute vec3 info;
  attribute vec3 tint;
  attribute float order;
  uniform float time;
  uniform float sway;
  uniform float light;
  varying vec3 v;
  varying vec3 c;
  varying vec3 q;
  varying float lit;

  void main() {
    v = info;
    c = tint;
    vec3 p = position;
    float a = time * 0.9 + order * 30.0 + fract(tint.x * 13.0) * 6.28;
    p.xy += vec2(sin(a), cos(a)) * sway * info.x * info.x;
    lit = smoothstep(0.0, 0.2, light * 1.2 - order);
    vec4 e = viewMatrix * modelMatrix * instanceMatrix * vec4(p, 1.0);
    q = e.xyz;
    gl_Position = projectionMatrix * e;
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 s0;
  uniform vec3 s1;
  uniform vec3 s2;
  uniform float edge;
  uniform float gain;
  varying vec3 v;
  varying vec3 c;
  varying vec3 q;
  varying float lit;

  void main() {
    vec3 n = cross(dFdx(q), dFdy(q));
    n /= max(length(n), 1e-12);
    float facing = abs(dot(n, normalize(-q)));
    vec3 s = mix(mix(s0, s1, smoothstep(0.0, 0.5, v.x)), s2, smoothstep(0.5, 1.0, v.x));
    vec3 o = s * c * (0.42 + 0.58 * facing) * (0.78 + 0.44 * v.z);
    o *= 1.0 - 0.16 * (0.5 + 0.5 * sin(v.y * 26.0 + v.x * 3.0));
    o += edge * s * c * smoothstep(0.78, 1.0, abs(v.y));
    o *= mix(0.02, 1.0, lit) + 1.1 * lit * (1.0 - lit);
    gl_FragColor = vec4(clamp(o * gain, 0.0, 12.0), 1.0);
  }
`;

// items: [{ p: [x,y,z], n: [nx,ny,nz], s: scale, k: brightness, d: lightWaveOrder }]
export function cluster(list, steps, colours, items, { edge = 0.5, sway = 0.04 } = {}) {
  const colour = (c) => new THREE.Vector3(...c);
  const u = (value) => ({ value });

  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader,
    uniforms: {
      time: u(0),
      light: u(9),
      gain: u(1),
      sway: u(sway),
      edge: u(edge),
      s0: u(colour(colours[0])),
      s1: u(colour(colours[1])),
      s2: u(colour(colours[2]))
    }
  });

  const geometry = build(list, steps);
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));

  const M = new THREE.Matrix4();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const tint = [];
  const order = [];

  items.forEach((it, i) => {
    Z.set(...it.n).normalize();
    X.set(Math.cos(i * 2.39996), Math.sin(i * 2.39996), 0.3);
    X.addScaledVector(Z, -X.dot(Z)).normalize();
    Y.crossVectors(Z, X);
    M.makeBasis(
      X.multiplyScalar(it.s),
      Y.multiplyScalar(it.s),
      Z.multiplyScalar(it.s)
    ).setPosition(...it.p);
    mesh.setMatrixAt(i, M);
    tint.push(it.k, it.k, it.k);
    order.push(it.d ?? 0);
  });

  geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
  geometry.setAttribute("order", new THREE.InstancedBufferAttribute(new Float32Array(order), 1));
  mesh.frustumCulled = false;
  return mesh;
}

// Per-flower true RGB InstancedMesh builder for photorealistic 3D flower portraits
// items: [{ p: [x,y,z], n: [nx,ny,nz], s: scale, rgb: [r,g,b], d: lightWaveOrder }]
export function portraitCluster(list, steps, items, { edge = 0.28, sway = 0.015 } = {}) {
  const u = (value) => ({ value });
  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader,
    fragmentShader: /* glsl */ `
      uniform float edge;
      uniform float gain;
      varying vec3 v;
      varying vec3 c;
      varying vec3 q;
      varying float lit;

      void main() {
        vec3 n = cross(dFdx(q), dFdy(q));
        n /= max(length(n), 1e-12);
        float facing = abs(dot(n, normalize(-q)));
        // Preserve real portrait RGB faithfully while giving petals subtle base-to-tip depth
        float tip = mix(0.68, 1.24, smoothstep(0.0, 0.95, v.x));
        vec3 o = c * tip * (0.62 + 0.38 * facing) * (0.9 + 0.2 * v.z);
        o *= 1.0 - 0.12 * (0.5 + 0.5 * sin(v.y * 22.0 + v.x * 3.0));
        o += edge * c * smoothstep(0.8, 1.0, abs(v.y));
        o *= mix(0.04, 1.0, lit) + 0.65 * lit * (1.0 - lit);
        gl_FragColor = vec4(clamp(o * gain, 0.0, 8.0), 1.0);
      }
    `,
    uniforms: {
      time: u(0),
      light: u(9),
      gain: u(1.08),
      sway: u(sway),
      edge: u(edge)
    }
  });

  const geometry = build(list, steps);
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, items.length));

  const M = new THREE.Matrix4();
  const X = new THREE.Vector3();
  const Y = new THREE.Vector3();
  const Z = new THREE.Vector3();
  const tint = [];
  const order = [];

  items.forEach((it, i) => {
    Z.set(...it.n).normalize();
    X.set(Math.cos(i * 2.39996), Math.sin(i * 2.39996), 0.3);
    X.addScaledVector(Z, -X.dot(Z)).normalize();
    Y.crossVectors(Z, X);
    M.makeBasis(
      X.multiplyScalar(it.s),
      Y.multiplyScalar(it.s),
      Z.multiplyScalar(it.s)
    ).setPosition(...it.p);
    mesh.setMatrixAt(i, M);
    tint.push(it.rgb[0], it.rgb[1], it.rgb[2]);
    order.push(it.d ?? 0);
  });

  geometry.setAttribute("tint", new THREE.InstancedBufferAttribute(new Float32Array(tint), 3));
  geometry.setAttribute("order", new THREE.InstancedBufferAttribute(new Float32Array(order), 1));
  mesh.frustumCulled = false;
  return mesh;
}
