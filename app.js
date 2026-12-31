import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { LILY, LILY_THREADS, PETALS, CROWN, cluster, portraitCluster, rand } from "./flowers.js";

(() => {
  "use strict";

  const STORAGE_KEY = "nithyashree_flowers_3d_v6";
  const LOOP_SECONDS = 12;
  const FLOWER_SIZE = 0.095;
  const GLOW = 0.3;
  const DEEP = -16;

  // HDR RGB triples [base, middle, tip] for UnrealBloomPass
  const COLOURS = {
    red:   [[0.10, 0.004, 0.018], [0.62, 0.022, 0.055], [1.28, 0.16, 0.15]],
    pink:  [[0.16, 0.02, 0.05],   [0.82, 0.10, 0.18],   [1.42, 0.52, 0.44]],
    pearl: [[0.30, 0.12, 0.09],   [1.08, 0.68, 0.52],   [1.82, 1.38, 1.08]],
    wine:  [[0.02, 0.002, 0.007], [0.12, 0.008, 0.02],  [0.32, 0.04, 0.05]],
    glow:  [[0.70, 0.07, 0.07],   [1.48, 0.64, 0.48],   [2.35, 1.72, 1.38]],
    gold:  [[0.90, 0.25, 0.18],   [1.72, 1.08, 0.76],   [2.45, 1.92, 1.42]]
  };

  // Cinematic camera curve: front view -> rise & tilt 90° -> dive into glowing flower -> emerge at next 3D sculpture
  const CAMERA = [
    { t: 0.00, y: -1.45, far: 11.2, tilt: 4 },
    { t: 0.16, y: -1.45, far: 10.6, tilt: 5 },
    { t: 0.28, y: -0.35, far: 6.8,  tilt: 38 },
    { t: 0.36, y: 0.12,  far: 3.1,  tilt: 84 },
    { t: 0.42, y: 0.00,  far: 0.1,  tilt: 90 },
    { t: 0.49, y: -3.20, far: 0.0,  tilt: 90 },  // plunging inside the flower shaft
    { t: 0.56, y: -16.0, far: 12.8, tilt: 80 },  // next sculpture blooms below
    { t: 0.66, y: -16.6, far: 11.2, tilt: 34 },
    { t: 0.76, y: -17.45, far: 10.8, tilt: 6 },
    { t: 1.00, y: -17.45, far: 10.8, tilt: 4 }
  ];

  const DEFAULT_QUOTES = [
    "Happy New Year, Nithyashree — may every morning this year greet you with warmth, calm, and a great day ahead.",
    "Thank you for being one of the brightest parts of how last year ended — quietly grateful our paths crossed.",
    "Some people turn ordinary moments into the best part of the day — you do that effortlessly.",
    "Every simple conversation with you feels like a little pause from the noise of the world.",
    "Even the sky feels a little calmer around good energy — keep shining quietly, just the way you do.",
    "Flowers look right at home around you — gentle, vibrant, and genuinely unforgettable.",
    "Here's to more easy laughs, sweet detours, and little moments that stay warm in memory.",
    "No big speech or promise — just wanted to honestly tell you I genuinely like you and value having you around.",
    "Carry every good memory forward and leave anything heavy behind — may this new year feel like sunshine after rain."
  ];

  const CHAPTER_TAGS = [
    "I · HAPPY NEW YEAR · 2027",
    "II · GRATEFUL FOR LAST YEAR",
    "III · MY FAVORITE SMILE",
    "IV · SIMPLE & REAL",
    "V · CALM & BRIGHT",
    "VI · BLOOMING GRACE",
    "VII · THE LITTLE MOMENTS",
    "VIII · NO PRESSURE, JUST HONESTY",
    "IX · HERE'S TO 2027"
  ];

  const PORTRAIT_FILES = [
    "./portrait.json",
    "./portrait-2.json",
    "./portrait-3.json",
    "./portrait-4.json",
    "./portrait-5.json"
  ];

  const DEFAULT_CONFIG = {
    herName: "Nithyashree",
    titleText: "NITHYASHREE",
    closingText: "I LIKE YOU",
    quotes: [...DEFAULT_QUOTES]
  };

  // DOM
  const webglRoot = document.getElementById("webglRoot");
  const sceneDotsEl = document.getElementById("sceneDots");
  const audioBtn = document.getElementById("audioBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const customizeBtn = document.getElementById("customizeBtn");
  const closeDrawerBtn = document.getElementById("closeDrawerBtn");
  const drawerBackdrop = document.getElementById("drawerBackdrop");
  const customizeDrawer = document.getElementById("customizeDrawer");
  const quotePill = document.getElementById("quotePill");
  const quoteTag = document.getElementById("quoteTag");
  const quoteText = document.getElementById("quoteText");
  const sceneLabel = document.getElementById("sceneLabel");
  const brandTag = document.getElementById("brandTag");

  const nameInput = document.getElementById("nameInput");
  const titleInput = document.getElementById("titleInput");
  const closingInput = document.getElementById("closingInput");
  const quotesInput = document.getElementById("quotesInput");
  const photoInput = document.getElementById("photoInput");
  const clearPhotoBtn = document.getElementById("clearPhotoBtn");
  const photoStatus = document.getElementById("photoStatus");
  const applyBtn = document.getElementById("applyBtn");
  const resetBtn = document.getElementById("resetBtn");

  // State
  let config = loadConfig();
  let customPhotoImg = null;
  let bakedPortraits = [];
  let started = true;
  let paused = false;
  let simTime = 0;
  let lastPerf = performance.now();
  let cycleCount = 0;
  let quoteIndex = 0;
  let quoteTimer = 0;
  let codeScrollY = 0;
  let mouseX = 0;
  let mouseY = 0;

  // Ambient Web Audio state
  let audioCtx = null;
  let audioEnabled = false;
  let chimeTimer = null;

  if (new URLSearchParams(window.location.search).get("view") === "1") {
    customizeBtn.style.display = "none";
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
      const parsed = JSON.parse(raw);
      return {
        herName: parsed.herName || DEFAULT_CONFIG.herName,
        titleText: parsed.titleText || DEFAULT_CONFIG.titleText,
        closingText: parsed.closingText || DEFAULT_CONFIG.closingText,
        quotes: Array.isArray(parsed.quotes) && parsed.quotes.length
          ? parsed.quotes
          : [...DEFAULT_QUOTES]
      };
    } catch {
      return { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
    }
  }

  function saveConfig() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // ignore
    }
  }

  // ---------------------------------------------------------------------------
  // THREE.JS RENDERER, HDR HALF-FLOAT COMPOSER & UNREAL BLOOM
  // ---------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;
  webglRoot.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.004, 0.001, 0.002);

  const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.02, 85);

  const renderTarget = new THREE.WebGLRenderTarget(4, 4, {
    type: THREE.HalfFloatType,
    samples: 4
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(4, 4), GLOW, 0.72, 0.68);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  let wide = 1;
  let isMobilePortrait = false;
  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    isMobilePortrait = camera.aspect < 0.85;
    wide = Math.max(1, (isMobilePortrait ? 1.12 : 0.82) / camera.aspect);
    wide = Math.min(wide, 2.55);
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", resize);
  resize();

  // ---------------------------------------------------------------------------
  // BUILDERS: GLOWING CENTERPIECE FLOWER, SHAFT, TEXT, HEART & PORTRAIT
  // ---------------------------------------------------------------------------
  const sun = new THREE.Vector3(-0.45, 0.62, 0.64).normalize();

  function buildGlowingFlower() {
    const g = new THREE.Group();
    const one = [{ p: [0, 0, 0], n: [0, 1, 0], s: 0.82, k: 1 }];
    g.add(
      cluster(PETALS, 12, COLOURS.glow, one, { edge: 0.82, sway: 0.03 }),
      cluster(CROWN, 10, COLOURS.gold, one, { edge: 0, sway: 0.036 })
    );
    return g;
  }

  function buildWayDownShaft() {
    const r = rand(12);
    const items = [];
    for (let i = 0; i < 1500; i++) {
      const f = r();
      const a = r() * Math.PI * 2;
      const far = 0.35 + 1.72 * Math.pow(f, 0.6);
      items.push({
        p: [Math.cos(a) * far, -0.15 - f * 8, Math.sin(a) * far],
        n: [-Math.cos(a), 0.8, -Math.sin(a)],
        s: 0.1 + 0.16 * r(),
        k: 0.52 * (1 - f) + 0.06
      });
    }
    const g = new THREE.Group();
    g.add(
      cluster(LILY, 5, COLOURS.red, items),
      cluster(LILY_THREADS, 4, COLOURS.gold, items, { edge: 0 })
    );
    return g;
  }

  // Turn sampled (position, normal) points into a multi-colour InstancedMesh 3D flower group
  function buildFlowerGroup(pts, norms, seed = 11, sizeScale = 1, highContrastText = false) {
    const r = rand(seed);
    const kinds = { red: [], pink: [], pearl: [], wine: [] };
    const g = new THREE.Group();

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      const n = norms[i];
      const e = r();
      let kind;
      if (highContrastText) {
        // Brighter mix so letterforms read razor-sharp against the black background
        kind = e < 0.16 ? "pearl" : e < 0.48 ? "pink" : e < 0.54 ? "wine" : "red";
      } else {
        kind = e < 0.04 ? "pearl" : e < 0.19 ? "pink" : e < 0.28 ? "wine" : "red";
      }
      const baseLight = highContrastText ? 0.24 : 0.085;
      const light = baseLight + 0.96 * Math.max(0, n[0] * sun.x + n[1] * sun.y + n[2] * sun.z);

      kinds[kind].push({
        p,
        n: [n[0] + (r() - 0.5) * (highContrastText ? 0.28 : 0.5), n[1] + (r() - 0.5) * (highContrastText ? 0.28 : 0.5), n[2] + (r() - 0.5) * 0.4],
        s: FLOWER_SIZE * sizeScale * (0.76 + 0.42 * r()) * (kind === "pearl" ? 1.18 : 1),
        k: light * (highContrastText ? 0.92 + 0.32 * r() : 0.82 + 0.4 * r()),
        d: Math.min(1, Math.max(0, 0.25 - p[1]) / 4.4 + r() * 0.05)
      });
    }

    for (const k in kinds) {
      if (!kinds[k].length) continue;
      g.add(
        cluster(LILY, 5, COLOURS[k], kinds[k]),
        cluster(LILY_THREADS, 4, [COLOURS[k][1], COLOURS[k][2], [2.6, 1.7, 0.6]], kinds[k], { edge: 0 })
      );
    }
    return g;
  }

  // Generate extruded 3D text surface points (with real front & back normals)
  function sampleTextSculpture(rawText, seed = 21) {
    const text = (rawText || "NITHYASHREE").trim().toUpperCase();
    const off = document.createElement("canvas");
    const ow = 1120;
    const oh = 420;
    off.width = ow;
    off.height = oh;
    const g = off.getContext("2d");

    g.fillStyle = "#000";
    g.fillRect(0, 0, ow, oh);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";

    const words = text.split(/\s+/).filter(Boolean);
    let lines = [];
    if (text === "NITHYASHREE") lines = ["NITHYA", "SHREE"];
    else if (words.length >= 3) lines = [words[0], words[1], words.slice(2).join(" ")];
    else if (words.length === 2 && text.length > 8) lines = [words[0], words[1]];
    else lines = [text];

    const baseSize = lines.length === 3 ? 124 : lines.length === 2 ? 170 : 176;
    g.font = `900 ${baseSize}px Inter, Arial Black, sans-serif`;
    const maxW = Math.max(...lines.map((l) => g.measureText(l).width));
    const fontSize = maxW > ow - 90 ? Math.floor(baseSize * ((ow - 90) / maxW)) : baseSize;
    g.font = `900 ${fontSize}px Inter, Arial Black, sans-serif`;

    // Clean gap between stacked lines keeps every letter distinct
    const gap = fontSize * 1.12;
    const startY = oh / 2 - ((lines.length - 1) * gap) / 2;
    lines.forEach((line, i) => {
      g.fillText(line, ow / 2, startY + i * gap);
    });

    const data = g.getImageData(0, 0, ow, oh).data;
    const valid = [];
    const step = lines.length === 2 ? 3 : 2;
    for (let y = 0; y < oh; y += step) {
      for (let x = 0; x < ow; x += step) {
        if (data[(y * ow + x) * 4] > 170) valid.push([x, y]);
      }
    }

    const r = rand(seed);
    const pts = [];
    const norms = [];
    const count = 4800;
    const spanX = 5.4;
    const spanY = lines.length === 2 ? 3.25 : 2.65;
    const centerY = lines.length === 2 ? -1.85 : -1.55;

    for (let i = 0; i < count; i++) {
      if (!valid.length) break;
      const pick = valid[Math.floor(r() * valid.length)];
      const px = ((pick[0] - ow / 2) / ow) * spanX + (r() - 0.5) * 0.015;
      const py = -((pick[1] - oh / 2) / oh) * spanY + centerY + (r() - 0.5) * 0.015;
      const back = i % 6 === 0;
      const pz = back ? -0.14 - r() * 0.08 : 0.1 + r() * 0.1;

      pts.push([px, py, pz]);
      norms.push([
        (r() - 0.5) * 0.18,
        0.16 + (r() - 0.5) * 0.18,
        back ? -0.7 : 0.99
      ]);
    }
    return buildFlowerGroup(pts, norms, seed, 0.64, true);
  }

  // True 3D volumetric parametric heart with outward-pointing normals
  function buildHeartSculpture(seed = 33) {
    const r = rand(seed);
    const pts = [];
    const norms = [];
    const count = 3300;
    const s = 0.125;

    for (let i = 0; i < count; i++) {
      const t = r() * Math.PI * 2;
      const f = Math.pow(r(), 0.42);
      const hx = 16 * Math.pow(Math.sin(t), 3) * f;
      const hy = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * f;
      const dome = Math.sqrt(Math.max(0.02, 1 - f * f * 0.85)) * 6.5;
      const front = r() < 0.72;
      const hz = front ? dome : -dome * 0.88;

      pts.push([hx * s, hy * s - 1.85, hz * s * 0.85]);

      const nx = hx * 0.08;
      const ny = hy * 0.08;
      const nz = front ? 0.92 : -0.92;
      const len = Math.hypot(nx, ny, nz) || 1;
      norms.push([nx / len, ny / len, nz / len]);
    }

    return buildFlowerGroup(pts, norms, seed, 1.06);
  }

  // Optional 3D Flower-Mosaic Portrait when user uploads her photo in Settings
  function buildPortraitSculpture(img, seed = 44) {
    const off = document.createElement("canvas");
    const grid = 128;
    off.width = grid;
    off.height = grid;
    const g = off.getContext("2d");
    const side = Math.min(img.width, img.height);
    g.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, grid, grid);
    const data = g.getImageData(0, 0, grid, grid).data;

    const r = rand(seed);
    const kinds = { red: [], pink: [], pearl: [], wine: [] };
    const group = new THREE.Group();

    let placed = 0;
    let tries = 0;
    while (placed < 3200 && tries < 24000) {
      tries++;
      const x = Math.floor(r() * grid);
      const y = Math.floor(r() * grid);
      const dx = (x / grid - 0.5) * 2;
      const dy = (y / grid - 0.5) * 2;
      if (Math.hypot(dx, dy) > 0.96) continue;

      const idx = (y * grid + x) * 4;
      const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
      const kind = lum > 0.72 ? "pearl" : lum > 0.48 ? "pink" : lum > 0.24 ? "red" : "wine";
      const px = dx * 2.15;
      const py = -dy * 2.15 - 1.8;
      const pz = (lum - 0.35) * 0.65;

      kinds[kind].push({
        p: [px, py, pz],
        n: [(r() - 0.5) * 0.3, (r() - 0.5) * 0.3, 0.95],
        s: FLOWER_SIZE * (0.72 + lum * 0.48),
        k: 0.45 + lum * 0.95,
        d: Math.min(1, Math.max(0, 0.25 - py) / 4.4)
      });
      placed++;
    }

    for (const k in kinds) {
      if (!kinds[k].length) continue;
      group.add(
        cluster(LILY, 5, COLOURS[k], kinds[k]),
        cluster(LILY_THREADS, 4, [COLOURS[k][1], COLOURS[k][2], [2.6, 1.7, 0.6]], kinds[k], { edge: 0 })
      );
    }
    return group;
  }

  // Build crystal-clear 3D pixel portrait framed by a glowing 3D lily flower halo
  function buildBakedPortraitSculpture(data, seed = 44) {
    const r = rand(seed);
    const group = new THREE.Group();
    const arr = data && Array.isArray(data.d) ? data.d : [];

    if (data && data.grid) {
      const positions = new Float32Array(arr.length * 3);
      const colors = new Float32Array(arr.length * 3);
      const alphas = new Float32Array(arr.length);
      const orders = new Float32Array(arr.length);

      for (let i = 0; i < arr.length; i++) {
        const [px, py, pz, cr, cg, cb, fade] = arr[i];
        positions[i * 3] = px;
        positions[i * 3 + 1] = py;
        positions[i * 3 + 2] = pz;
        colors[i * 3] = cr;
        colors[i * 3 + 1] = cg;
        colors[i * 3 + 2] = cb;
        alphas[i] = fade;
        orders[i] = Math.min(1, Math.max(0, 0.35 - py) / 4.4);
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
      geo.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
      geo.setAttribute("order", new THREE.BufferAttribute(orders, 1));

      const mat = new THREE.ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          light: { value: 1.12 },
          uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
          uScale: { value: Math.min(window.innerHeight, window.innerWidth) * 0.088 }
        },
        vertexShader: /* glsl */ `
          attribute vec3 aColor;
          attribute float aAlpha;
          attribute float order;
          uniform float light;
          uniform float uPixelRatio;
          uniform float uScale;
          varying vec3 vColor;
          varying float vAlpha;
          varying float vLit;

          void main() {
            vColor = aColor;
            vAlpha = aAlpha;
            vLit = smoothstep(0.0, 0.25, light * 1.2 - order);
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = clamp(uScale * uPixelRatio * (1.0 / max(1.0, -mv.z)) * 11.2, 2.2, 16.0);
          }
        `,
        fragmentShader: /* glsl */ `
          varying vec3 vColor;
          varying float vAlpha;
          varying float vLit;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);
            float d = length(uv);
            if (d > 0.48) discard;
            // Crisp circular dot with subtle soft anti-aliased edge (zero overlapping blur!)
            float disc = smoothstep(0.48, 0.30, d);
            float reveal = mix(0.05, 1.0, vLit);
            gl_FragColor = vec4(vColor * reveal * 1.08, disc * vAlpha * reveal);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending
      });

      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      group.add(points);

      // Delicate circular halo of glowing 3D lily flowers framing the portrait
      const rimKinds = { red: [], pink: [], pearl: [] };
      const rimCount = 260;
      for (let i = 0; i < rimCount; i++) {
        const a = (i / rimCount) * Math.PI * 2 + (r() - 0.5) * 0.08;
        const rad = 2.02 + r() * 0.28;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad - 1.82;
        const pz = (r() - 0.5) * 0.22;
        const e = r();
        const k = e < 0.16 ? "pearl" : e < 0.5 ? "pink" : "red";
        rimKinds[k].push({
          p: [px, py, pz],
          n: [Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.94],
          s: FLOWER_SIZE * (0.68 + 0.36 * r()),
          k: 0.72 + 0.36 * r(),
          d: Math.min(1, Math.max(0, 0.35 - py) / 4.4)
        });
      }
      for (const k in rimKinds) {
        if (!rimKinds[k].length) continue;
        group.add(
          cluster(LILY, 5, COLOURS[k], rimKinds[k]),
          cluster(LILY_THREADS, 4, [COLOURS[k][1], COLOURS[k][2], [2.6, 1.7, 0.6]], rimKinds[k], { edge: 0 })
        );
      }

      return group;
    }

    if (data && data.rgb) {
      const items = arr.map(([px, py, pz, cr, cg, cb]) => ({
        p: [px, py, pz],
        n: [(r() - 0.5) * 0.14, (r() - 0.5) * 0.14, 0.99],
        s: FLOWER_SIZE * (0.64 + 0.16 * r()),
        rgb: [cr, cg, cb],
        d: Math.min(1, Math.max(0, 0.45 - py) / 4.4)
      }));
      group.add(portraitCluster(LILY, 4, items));
      return group;
    }

    const kinds = { wine: [], red: [], pink: [], pearl: [] };
    const mapKind = ["wine", "red", "pink", "pearl"];
    for (let i = 0; i < arr.length; i++) {
      const [px, py, pz, bright, kIdx] = arr[i];
      const kind = mapKind[kIdx] || "pink";
      kinds[kind].push({
        p: [px, py, pz],
        n: [(r() - 0.5) * 0.2, (r() - 0.5) * 0.2, 0.98],
        s: FLOWER_SIZE * (kind === "pearl" ? 0.68 : 0.78) * (0.85 + 0.3 * r()),
        k: bright,
        d: Math.min(1, Math.max(0, 0.35 - py) / 4.4)
      });
    }
    for (const k in kinds) {
      if (!kinds[k].length) continue;
      group.add(
        cluster(LILY, 5, COLOURS[k], kinds[k]),
        cluster(LILY_THREADS, 4, [COLOURS[k][1], COLOURS[k][2], [2.6, 1.7, 0.6]], kinds[k], { edge: 0 })
      );
    }
    return group;
  }

  // ---------------------------------------------------------------------------
  // SCENE ASSEMBLY
  // ---------------------------------------------------------------------------
  const heroTop = buildGlowingFlower();
  const heroBottom = buildGlowingFlower();
  heroBottom.position.y = DEEP;
  const shaft = buildWayDownShaft();
  scene.add(heroTop, heroBottom, shaft);

  let sculptures = [];
  let activeLabels = [];

  function rebuildSculptures() {
    sculptures.forEach((g) => scene.remove(g));
    const portraitNodes = customPhotoImg
      ? [buildPortraitSculpture(customPhotoImg, 44)]
      : bakedPortraits.map((p, i) => buildBakedPortraitSculpture(p, 44 + i * 13));

    sculptures = [
      sampleTextSculpture(config.titleText, 21),
      buildHeartSculpture(33),
      ...portraitNodes,
      sampleTextSculpture(config.closingText, 55),
      sampleTextSculpture("MY FAV PERSON", 66)
    ];
    activeLabels = [
      config.titleText.toUpperCase(),
      "3D FLOWER HEART",
      ...portraitNodes.map((_, i) => `MEMORY ${i + 1}`),
      config.closingText.toUpperCase(),
      "MY FAV PERSON"
    ];
    sculptures.forEach((g) => {
      g.visible = false;
      scene.add(g);
    });
    buildDots();
    buildCodeStream();
    brandTag.textContent = config.herName.trim()
      ? `FOR ${config.herName.trim().toUpperCase()}`
      : "FOR MY FAV PERSON";
  }

  function buildDots() {
    sceneDotsEl.innerHTML = "";
    activeLabels.forEach((label, i) => {
      const btn = document.createElement("button");
      btn.className = "scene-dot" + (i === cycleCount % sculptures.length ? " active" : "");
      btn.setAttribute("aria-label", label);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        cycleCount = i;
        simTime = 0.01;
        updateDots();
        advanceQuote();
      });
      sceneDotsEl.appendChild(btn);
    });
  }

  function updateDots() {
    const idx = cycleCount % sculptures.length;
    sceneDotsEl.querySelectorAll(".scene-dot").forEach((d, i) => d.classList.toggle("active", i === idx));
    sceneLabel.textContent = activeLabels[idx] || "";
  }

  // Smooth monotone cubic Hermite spline interpolation through CAMERA keyframes
  function at(key, t) {
    let i = 0;
    while (i < CAMERA.length - 2 && t > CAMERA[i + 1].t) i++;
    const a = CAMERA[i];
    const b = CAMERA[i + 1];
    const slope = (j) => {
      const l = CAMERA[j - 1];
      const c = CAMERA[j];
      const n = CAMERA[j + 1];
      if (!l || !n) return 0;
      const s = (c[key] - l[key]) / (c.t - l.t);
      const e = (n[key] - c[key]) / (n.t - c.t);
      return s * e <= 0 ? 0 : (2 * s * e) / (s + e);
    };
    const h = b.t - a.t;
    const u = (t - a.t) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * a[key] +
      (u3 - 2 * u2 + u) * h * slope(i) +
      (3 * u2 - 2 * u3) * b[key] +
      (u3 - u2) * h * slope(i + 1)
    );
  }

  const smooth = (a, b, x) => {
    const v = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return v * v * (3 - 2 * v);
  };

  // ---------------------------------------------------------------------------
  // QUOTES, POETIC CODE & AMBIENT CHIMES
  // ---------------------------------------------------------------------------
  function showQuote(idx) {
    const list = config.quotes.length ? config.quotes : DEFAULT_QUOTES;
    const chIdx = idx % list.length;
    const raw = list[chIdx].replaceAll("{{name}}", config.herName.trim() || "you");
    const tag = CHAPTER_TAGS[chIdx % CHAPTER_TAGS.length];
    const words = raw.split(/\s+/).filter(Boolean);

    quotePill.classList.add("fading");
    setTimeout(() => {
      quoteTag.textContent = tag;
      quoteText.innerHTML = words
        .map(
          (w, i) =>
            `<span class="q-word" style="--wd:${i * 48}ms">${escapeHtml(i === 0 ? "“" + w : i === words.length - 1 ? w + "”" : w)}</span>`
        )
        .join("");
      quotePill.classList.remove("fading");
    }, 340);
  }

  function advanceQuote() {
    const idx = cycleCount % Math.max(1, sculptures.length);
    quoteIndex = idx;
    quoteTimer = 0;
    showQuote(idx);
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildCodeStream() {
    // Code panel removed per user preference
  }

  function startAmbientAudio() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      audioCtx = new AC();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    audioEnabled = true;
    audioBtn.classList.add("active");

    const chords = [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 392.0]
    ];
    let cIdx = 0;

    const playChord = () => {
      if (!audioEnabled || !audioCtx) return;
      const now = audioCtx.currentTime;
      const chord = chords[cIdx % chords.length];
      cIdx++;
      chord.forEach((freq, i) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = i % 2 === 0 ? "sine" : "triangle";
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.022 / (i * 0.35 + 1), now + 1.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.9);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + 5.2);
      });
    };

    playChord();
    clearInterval(chimeTimer);
    chimeTimer = setInterval(playChord, 4400);
  }

  function stopAmbientAudio() {
    audioEnabled = false;
    audioBtn.classList.remove("active");
    clearInterval(chimeTimer);
    chimeTimer = null;
  }

  // ---------------------------------------------------------------------------
  // MAIN LOOP
  // ---------------------------------------------------------------------------
  function draw() {
    const now = performance.now();
    const dt = Math.min((now - lastPerf) / 1000, 0.05);
    lastPerf = now;

    if (!paused) {
      if (started) {
        const prevCycle = Math.floor(simTime / LOOP_SECONDS);
        simTime += dt;
        const newCycle = Math.floor(simTime / LOOP_SECONDS);
        if (newCycle > prevCycle) {
          cycleCount = (cycleCount + 1) % sculptures.length;
          updateDots();
          advanceQuote();
        }
      } else {
        // Gentle idle showcase behind the welcome card
        simTime += dt * 0.12;
        if (simTime > 1.2) simTime = 0;
      }
    }

    const t = started ? (simTime % LOOP_SECONDS) / LOOP_SECONDS : 0.04;
    const inside = t > 0.43;

    // Choreograph centered quote: shine during the hero moment, fade cleanly during the flower dive!
    if (started && !paused) {
      const shouldHideQuote = t > 0.24 && t < 0.72;
      if (shouldHideQuote && !quotePill.classList.contains("fading")) {
        quotePill.classList.add("fading");
      } else if (!shouldHideQuote && quotePill.classList.contains("fading") && t >= 0.72) {
        quotePill.classList.remove("fading");
      }
    }

    const curIdx = cycleCount % sculptures.length;
    const nextIdx = (cycleCount + 1) % sculptures.length;

    sculptures.forEach((g, i) => {
      if (i === curIdx && !inside && t < 0.37) {
        g.visible = true;
        g.position.y = 0;
      } else if (i === nextIdx && inside) {
        g.visible = true;
        g.position.y = DEEP;
      } else {
        g.visible = false;
      }
    });

    // Heartbeat breathing when heart sculpture is active
    const heartIdx = 1;
    if (sculptures[heartIdx].visible) {
      const beat = 1 + Math.pow(Math.max(0, Math.sin(now * 0.0032)), 6) * 0.055;
      sculptures[heartIdx].scale.setScalar(beat);
    }

    heroTop.visible = t < 0.39;
    heroBottom.visible = t > 0.34;
    shaft.visible = t > 0.31 && t < 0.48;

    const light = inside ? smooth(0.68, 0.88, t) * 1.12 : 1.12;
    scene.traverse((o) => {
      if (o.material && o.material.uniforms && o.material.uniforms.time) {
        o.material.uniforms.time.value = now / 1000;
      }
    });
    sculptures.forEach((g) => {
      g.children.forEach((m) => {
        if (m.material && m.material.uniforms && m.material.uniforms.light) {
          m.material.uniforms.light.value = light;
        }
      });
    });

    const a = (at("tilt", t) * Math.PI) / 180;
    const far = at("far", t) * (1 + (wide - 1) * Math.cos(a));
    // Shift framing slightly downward on portrait mobile so flowers sit above the quote/code overlay
    const mobileLift = isMobilePortrait ? -1.15 * Math.cos(a) : 0;
    const y = at("y", t) + mobileLift;

    // Subtle gentle pointer sway when viewing front sculpture
    const swayAmt = Math.max(0, 1 - t * 2.5) * 0.85;
    camera.position.set(
      mouseX * swayAmt,
      y + far * Math.sin(a) + mouseY * swayAmt * 0.45,
      far * Math.cos(a)
    );
    camera.up.set(0, Math.cos(a), -Math.sin(a));
    camera.lookAt(
      0,
      camera.position.y - Math.sin(a),
      camera.position.z - Math.cos(a)
    );

    composer.render();
  }

  // ---------------------------------------------------------------------------
  // EVENTS & DRAWER
  // ---------------------------------------------------------------------------
  function openDrawer() {
    nameInput.value = config.herName;
    titleInput.value = config.titleText;
    closingInput.value = config.closingText;
    quotesInput.value = config.quotes.join("\n");
    customizeDrawer.classList.add("open");
    drawerBackdrop.classList.add("open");
    customizeDrawer.setAttribute("aria-hidden", "false");
  }

  function closeDrawer() {
    customizeDrawer.classList.remove("open");
    drawerBackdrop.classList.remove("open");
    customizeDrawer.setAttribute("aria-hidden", "true");
  }

  window.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
  });

  // Tap canvas to smoothly jump ahead to the dive!
  renderer.domElement.addEventListener("click", () => {
    if (!started) return;
    const t = (simTime % LOOP_SECONDS) / LOOP_SECONDS;
    if (t < 0.25) simTime = Math.floor(simTime / LOOP_SECONDS) * LOOP_SECONDS + LOOP_SECONDS * 0.26;
    else if (t > 0.72) {
      cycleCount = (cycleCount + 1) % sculptures.length;
      simTime = 0.26 * LOOP_SECONDS;
      updateDots();
      advanceQuote();
    }
  });

  pauseBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    paused = !paused;
    pauseIcon.textContent = paused ? "▶" : "❚❚";
    pauseBtn.classList.toggle("active", paused);
  });

  audioBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (audioEnabled) stopAmbientAudio();
    else startAmbientAudio();
  });

  customizeBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    openDrawer();
  });

  closeDrawerBtn.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);

  photoInput.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        customPhotoImg = img;
        photoStatus.textContent = `Loaded: ${file.name} (3D Flower Portrait ready!)`;
        rebuildSculptures();
        cycleCount = 2;
        simTime = 0.01;
        updateDots();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  clearPhotoBtn.addEventListener("click", () => {
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using sculpted 3D flowers";
    rebuildSculptures();
    updateDots();
  });

  applyBtn.addEventListener("click", () => {
    config.herName = nameInput.value.trim();
    config.titleText = titleInput.value.trim() || DEFAULT_CONFIG.titleText;
    config.closingText = closingInput.value.trim() || DEFAULT_CONFIG.closingText;
    const cleaned = quotesInput.value.split("\n").map((s) => s.trim()).filter(Boolean);
    config.quotes = cleaned.length ? cleaned : [...DEFAULT_QUOTES];
    saveConfig();
    rebuildSculptures();
    cycleCount = 0;
    simTime = 0.01;
    updateDots();
    showQuote(0);
    closeDrawer();
  });

  resetBtn.addEventListener("click", () => {
    config = { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using sculpted 3D flowers";
    saveConfig();
    nameInput.value = config.herName;
    titleInput.value = config.titleText;
    closingInput.value = config.closingText;
    quotesInput.value = config.quotes.join("\n");
    rebuildSculptures();
    cycleCount = 0;
    simTime = 0.01;
    updateDots();
    showQuote(0);
  });

  window.addEventListener("keydown", (e) => {
    if (customizeDrawer.classList.contains("open")) {
      if (e.key === "Escape") closeDrawer();
      return;
    }
    if (e.key === "ArrowRight") {
      cycleCount = (cycleCount + 1) % sculptures.length;
      simTime = 0.01;
      updateDots();
      advanceQuote();
    } else if (e.key === "ArrowLeft") {
      cycleCount = (cycleCount - 1 + sculptures.length) % sculptures.length;
      simTime = 0.01;
      updateDots();
      advanceQuote();
    } else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      pauseIcon.textContent = paused ? "▶" : "❚❚";
      pauseBtn.classList.toggle("active", paused);
    }
  });

  // Boot (load all 5 baked crisp 3D pixel portraits in parallel)
  rebuildSculptures();
  updateDots();
  showQuote(0);
  renderer.setAnimationLoop(draw);

  Promise.all(
    PORTRAIT_FILES.map((url) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  ).then((results) => {
    const valid = results.filter((d) => d && Array.isArray(d.d) && d.d.length);
    if (valid.length) {
      bakedPortraits = valid;
      photoStatus.textContent = `${valid.length} baked 3D portraits active`;
      rebuildSculptures();
      updateDots();
    }
  });
})();
