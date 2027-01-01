import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { LILY, cluster, rand } from "./flowers.js";

(() => {
  "use strict";

  const HOLD_SECONDS = 6.2;

  // Strictly 1-to-1 aligned with the 7 golden-hour garden camera stops
  const QUOTES = [
    "Happy New Year, Nithyashree — may every morning this year greet you with warmth, calm, and a great day ahead.",
    "Some people turn ordinary moments into the best part of the day — you do that effortlessly.",
    "Every simple conversation with you feels like a peaceful little pause from a noisy world.",
    "Even the sky feels calmer around good energy — keep shining quietly, just the way you do.",
    "Flowers look right at home around you — gentle, vibrant, and genuinely unforgettable.",
    "Here's to more easy laughs, sweet detours, and little moments that stay warm in memory.",
    "No big speech or pressure — just grateful our paths crossed, and genuinely wishing you the brightest year ahead."
  ];

  const CHAPTER_TAGS = [
    "I · HAPPY NEW YEAR · 2027",
    "II · MY FAVORITE SMILE",
    "III · SIMPLE & REAL",
    "IV · CALM & BRIGHT",
    "V · BLOOMING GRACE",
    "VI · THE LITTLE MOMENTS",
    "VII · HERE'S TO 2027"
  ];

  const PORTRAIT_FILES = [
    "./portrait.json",
    "./portrait-2.json",
    "./portrait-3.json",
    "./portrait-4.json",
    "./portrait-5.json"
  ];

  // DOM
  const webglRoot = document.getElementById("webglRoot");
  const sceneDotsEl = document.getElementById("sceneDots");
  const audioBtn = document.getElementById("audioBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const pauseIcon = document.getElementById("pauseIcon");
  const quotePill = document.getElementById("quotePill");
  const quoteTag = document.getElementById("quoteTag");
  const quoteText = document.getElementById("quoteText");
  const sceneLabel = document.getElementById("sceneLabel");

  // State
  let paused = false;
  let activeChapter = 0;
  let chapterCount = 7;
  let holdTimer = 0;
  let mouseX = 0;
  let mouseY = 0;
  let audioCtx = null;
  let audioEnabled = false;
  let chimeTimer = null;

  // ---------------------------------------------------------------------------
  // 1. REALISTIC PBR PROCEDURAL TEXTURES (DIFFUSE + BUMP + ROUGHNESS)
  // ---------------------------------------------------------------------------
  function createSoilGrassPBR() {
    const size = 512;
    const dC = document.createElement("canvas");
    const bC = document.createElement("canvas");
    dC.width = bC.width = size;
    dC.height = bC.height = size;
    const dg = dC.getContext("2d");
    const bg = bC.getContext("2d");

    dg.fillStyle = "#3f6930";
    dg.fillRect(0, 0, size, size);
    bg.fillStyle = "#7a7a7a";
    bg.fillRect(0, 0, size, size);

    const rng = rand(512);
    // Rich soil/moss/sunlit patches
    for (let i = 0; i < 120; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 18 + rng() * 68;
      const gr = dg.createRadialGradient(x, y, 2, x, y, r);
      const pick = rng();
      if (pick < 0.35) {
        gr.addColorStop(0, "rgba(108, 146, 62, 0.28)");
      } else if (pick < 0.72) {
        gr.addColorStop(0, "rgba(42, 74, 30, 0.32)");
      } else {
        gr.addColorStop(0, "rgba(92, 76, 48, 0.22)");
      }
      gr.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = gr;
      dg.beginPath();
      dg.arc(x, y, r, 0, Math.PI * 2);
      dg.fill();
    }

    // Fine organic ground clutter & clover specks
    for (let i = 0; i < 8500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 4 + rng() * 12;
      const tilt = (rng() - 0.5) * 5;
      const t = rng();
      dg.strokeStyle = t < 0.35
        ? "rgba(44, 78, 30, 0.65)"
        : t < 0.72
          ? "rgba(86, 130, 52, 0.68)"
          : "rgba(142, 174, 78, 0.55)";
      dg.lineWidth = 0.9 + rng() * 1.1;
      dg.beginPath();
      dg.moveTo(x, y);
      dg.lineTo(x + tilt, y - h);
      dg.stroke();

      const bv = Math.floor(85 + rng() * 145);
      bg.strokeStyle = `rgb(${bv},${bv},${bv})`;
      bg.lineWidth = 1;
      bg.beginPath();
      bg.moveTo(x, y);
      bg.lineTo(x + tilt, y - h);
      bg.stroke();
    }

    const map = new THREE.CanvasTexture(dC);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(16, 18);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(bC);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(16, 18);

    return { map, bumpMap };
  }

  function createStonePBR() {
    const size = 256;
    const dC = document.createElement("canvas");
    const bC = document.createElement("canvas");
    dC.width = bC.width = size;
    dC.height = bC.height = size;
    const dg = dC.getContext("2d");
    const bg = bC.getContext("2d");

    dg.fillStyle = "#dfd2c0";
    dg.fillRect(0, 0, size, size);
    bg.fillStyle = "#888888";
    bg.fillRect(0, 0, size, size);

    const rng = rand(214);
    for (let i = 0; i < 650; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 1.5 + rng() * 14;
      const v = Math.floor(172 + rng() * 68);
      dg.fillStyle = rng() < 0.1
        ? "rgba(88, 118, 66, 0.28)"
        : `rgba(${v},${v - 11},${v - 24},0.22)`;
      dg.beginPath();
      dg.arc(x, y, r, 0, Math.PI * 2);
      dg.fill();

      const bv = Math.floor(70 + rng() * 150);
      bg.fillStyle = `rgba(${bv},${bv},${bv},0.34)`;
      bg.beginPath();
      bg.arc(x, y, r * 0.65, 0, Math.PI * 2);
      bg.fill();
    }

    const map = new THREE.CanvasTexture(dC);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const bumpMap = new THREE.CanvasTexture(bC);
    return { map, bumpMap };
  }

  function createBarkPBR() {
    const dC = document.createElement("canvas");
    const bC = document.createElement("canvas");
    dC.width = bC.width = 256;
    dC.height = bC.height = 512;
    const dg = dC.getContext("2d");
    const bg = bC.getContext("2d");

    dg.fillStyle = "#4d332a";
    dg.fillRect(0, 0, 256, 512);
    bg.fillStyle = "#7a7a7a";
    bg.fillRect(0, 0, 256, 512);

    const rng = rand(309);
    for (let i = 0; i < 360; i++) {
      const x = rng() * 256;
      const y = rng() * 512;
      const w = 1 + rng() * 4.5;
      const h = 24 + rng() * 90;
      const dark = rng() < 0.52;
      dg.fillStyle = dark ? "rgba(30, 17, 13, 0.55)" : "rgba(112, 76, 62, 0.36)";
      dg.fillRect(x, y, w, h);
      bg.fillStyle = dark ? "rgba(45,45,45,0.55)" : "rgba(195,195,195,0.4)";
      bg.fillRect(x, y, w, h);
    }
    // Authentic cherry bark lenticel stripes
    for (let i = 0; i < 120; i++) {
      const x = rng() * 256;
      const y = rng() * 512;
      dg.fillStyle = "rgba(168, 130, 114, 0.34)";
      dg.fillRect(x, y, 14 + rng() * 24, 2);
      bg.fillStyle = "rgba(215,215,215,0.45)";
      bg.fillRect(x, y, 14 + rng() * 24, 2);
    }

    const map = new THREE.CanvasTexture(dC);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bC);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    return { map, bumpMap };
  }

  function createSakuraSprigTexture(seed = 41) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    g.clearRect(0, 0, size, size);

    const rng = rand(seed);
    // Subtle dark twig underneath blossoms
    g.strokeStyle = "rgba(74, 48, 40, 0.72)";
    g.lineWidth = 3.2;
    g.beginPath();
    g.moveTo(size * 0.5, size * 0.92);
    g.quadraticCurveTo(size * 0.45, size * 0.56, size * 0.54, size * 0.18);
    g.stroke();

    for (let i = 0; i < 52; i++) {
      const a = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.62) * 90;
      const cx = size / 2 + Math.cos(a) * dist;
      const cy = size / 2 + Math.sin(a) * dist;
      const r = 15 + rng() * 19;

      g.save();
      g.translate(cx, cy);
      g.rotate(rng() * Math.PI * 2);
      const isWarm = rng() < 0.35;
      for (let p = 0; p < 5; p++) {
        g.save();
        g.rotate((p / 5) * Math.PI * 2);
        const pg = g.createRadialGradient(0, -r * 0.2, 1, 0, -r * 0.48, r * 0.7);
        if (isWarm) {
          pg.addColorStop(0, "rgba(255, 178, 206, 0.98)");
          pg.addColorStop(1, "rgba(238, 122, 162, 0.72)");
        } else {
          pg.addColorStop(0, "rgba(255, 248, 251, 0.98)");
          pg.addColorStop(1, "rgba(255, 208, 224, 0.76)");
        }
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -r * 0.46, r * 0.29, r * 0.47, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.fillStyle = "rgba(244, 192, 92, 0.9)";
      g.beginPath();
      g.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function createPetalSpriteTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const pg = g.createRadialGradient(32, 26, 3, 32, 32, 26);
    pg.addColorStop(0, "rgba(255, 250, 252, 1.0)");
    pg.addColorStop(0.65, "rgba(255, 192, 214, 0.92)");
    pg.addColorStop(1, "rgba(255, 160, 192, 0.0)");
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(32, 32, 13, 24, 0.25, 0, Math.PI * 2);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createGlowOrbTexture() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d");
    const og = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    og.addColorStop(0, "rgba(255, 253, 232, 1.0)");
    og.addColorStop(0.32, "rgba(255, 226, 146, 0.72)");
    og.addColorStop(0.7, "rgba(255, 196, 112, 0.14)");
    og.addColorStop(1, "rgba(255, 196, 112, 0.0)");
    g.fillStyle = og;
    g.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  function createButterflyWingTexture(primaryHex, accentHex) {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 128);

    const ug = g.createLinearGradient(8, 56, 118, 14);
    ug.addColorStop(0, accentHex);
    ug.addColorStop(0.55, primaryHex);
    ug.addColorStop(1, "#fffaf6");
    g.fillStyle = ug;
    g.beginPath();
    g.moveTo(8, 62);
    g.bezierCurveTo(22, 10, 96, 2, 116, 28);
    g.bezierCurveTo(124, 52, 74, 70, 8, 66);
    g.closePath();
    g.fill();

    const lg = g.createLinearGradient(10, 66, 86, 118);
    lg.addColorStop(0, primaryHex);
    lg.addColorStop(1, accentHex);
    g.fillStyle = lg;
    g.beginPath();
    g.moveTo(8, 66);
    g.bezierCurveTo(64, 62, 96, 86, 76, 112);
    g.bezierCurveTo(54, 128, 22, 102, 8, 68);
    g.closePath();
    g.fill();

    g.strokeStyle = "rgba(72, 34, 48, 0.34)";
    g.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.moveTo(10, 64);
      g.quadraticCurveTo(54, 34 + i * 10, 106 - i * 8, 24 + i * 14);
      g.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // ---------------------------------------------------------------------------
  // 2. RENDERER, REAL SOFT SHADOWS, GOLDEN-HOUR BLOOM & ATMOSPHERIC SKY
  // ---------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.03;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  webglRoot.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffe7d6, 0.019);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0, 3.4, 10.5);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.24,
    0.68,
    0.8
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = camera.aspect < 0.85 ? 58 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    composer.setSize(window.innerWidth, window.innerHeight);
    bloomPass.resolution.set(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", resize);
  resize();

  // Atmospheric volumetric sky dome with drifting clouds & sun halo
  const skyGeo = new THREE.SphereGeometry(115, 36, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.34, -0.84).normalize() },
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vDir;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        float h = clamp(vDir.y, -0.15, 1.0);
        vec3 horizon = vec3(1.0, 0.89, 0.79);
        vec3 mid     = vec3(0.99, 0.80, 0.86);
        vec3 zenith  = vec3(0.52, 0.74, 0.96);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.28, h));
        col = mix(col, zenith, smoothstep(0.24, 0.84, h));

        if (h > 0.04) {
          vec2 cuv = vDir.xz / (h + 0.22) * 1.45 + vec2(uTime * 0.008, 0.0);
          float cl = noise(cuv) * 0.55 + noise(cuv * 2.2 + 4.1) * 0.3 + noise(cuv * 4.5 + 1.2) * 0.15;
          float cloudMask = smoothstep(0.54, 0.84, cl) * smoothstep(0.04, 0.24, h);
          col = mix(col, vec3(1.0, 0.96, 0.92), cloudMask * 0.58);
        }

        float sunAmt = max(0.0, dot(normalize(vDir), uSunDir));
        col += vec3(1.0, 0.88, 0.64) * pow(sunAmt, 10.0) * 0.48;
        col += vec3(1.0, 0.98, 0.92) * pow(sunAmt, 200.0) * 1.15;
        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Real golden-hour directional sunlight with soft PCF shadows
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x456e3c, 1.15));
  const sunLight = new THREE.DirectionalLight(0xffe1b5, 1.95);
  sunLight.position.set(18, 22, -16);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 90;
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 28;
  sunLight.shadow.camera.bottom = -28;
  sunLight.shadow.bias = -0.0005;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xffd2df, 0.7);
  rimLight.position.set(-14, 10, 14);
  scene.add(rimLight);

  // Subtle volumetric golden sunbeam shafts slanting through the trees
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffe9be,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  for (let i = 0; i < 4; i++) {
    const beam = new THREE.Mesh(new THREE.ConeGeometry(4.2, 24, 18, 1, true), rayMat);
    beam.position.set(-6 + i * 5.2, 10.5, -6 - i * 6.5);
    beam.rotation.z = -0.42;
    beam.rotation.x = 0.28;
    scene.add(beam);
  }

  // ---------------------------------------------------------------------------
  // 3. MEADOW, 9,000 WIND-BLOWN 3D GRASS BLADES & RECURSIVE SAKURA TREES
  // ---------------------------------------------------------------------------
  function meadowHeight(x, z) {
    return (
      Math.sin(x * 0.14) * 0.82 +
      Math.cos(z * 0.12) * 0.68 +
      Math.sin((x + z) * 0.08) * 0.5 -
      0.6
    );
  }

  const grassPBR = createSoilGrassPBR();
  const groundGeo = new THREE.PlaneGeometry(110, 120, 80, 80);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    gPos.setY(i, meadowHeight(gPos.getX(i), gPos.getZ(i)));
  }
  groundGeo.computeVertexNormals();
  const groundMesh = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({
      map: grassPBR.map,
      bumpMap: grassPBR.bumpMap,
      bumpScale: 0.22,
      roughness: 0.94,
      metalness: 0.02
    })
  );
  groundMesh.receiveShadow = true;
  scene.add(groundMesh);

  // 9,000 Real GPU-animated wind-blown 3D grass blades!
  const GRASS_COUNT = 9000;
  const bladeGeo = new THREE.PlaneGeometry(0.08, 0.58, 1, 3);
  bladeGeo.translate(0, 0.29, 0);
  // Taper blade tip cleanly to a point
  const bp = bladeGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const h = bp.getY(i) / 0.58;
    bp.setX(i, bp.getX(i) * (1.0 - h * 0.88));
    bp.setZ(i, Math.sin(h * 1.4) * 0.06);
  }
  bladeGeo.computeVertexNormals();

  const grassShaderMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      attribute vec3 aGrassCol;
      varying vec3 vCol;
      varying float vH;
      void main() {
        vCol = aGrassCol;
        vH = clamp(position.y / 0.58, 0.0, 1.0);
        vec3 p = position;
        vec4 worldPos = instanceMatrix * vec4(p, 1.0);
        float sway = sin(uTime * 1.85 + worldPos.x * 0.42 + worldPos.z * 0.35) * 0.16 * vH * vH;
        float flutter = cos(uTime * 3.1 + worldPos.x * 1.2) * 0.05 * vH;
        worldPos.x += sway + flutter;
        worldPos.z += sway * 0.5;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vCol;
      varying float vH;
      void main() {
        vec3 root = vCol * 0.45;
        vec3 tip  = vCol * 1.28 + vec3(0.12, 0.14, 0.02);
        vec3 col  = mix(root, tip, vH);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.DoubleSide
  });

  const grassInst = new THREE.InstancedMesh(bladeGeo, grassShaderMat, GRASS_COUNT);
  const gDummy = new THREE.Object3D();
  const gCols = new Float32Array(GRASS_COUNT * 3);
  const grng = rand(909);
  let gi = 0;
  for (let i = 0; i < GRASS_COUNT * 2 && gi < GRASS_COUNT; i++) {
    const x = (grng() - 0.5) * 42;
    const z = (grng() - 0.5) * 62 - 10;
    if (Math.abs(x) < 1.15 && z > -28 && z < 8.5) continue;
    const y = meadowHeight(x, z) - 0.04;
    gDummy.position.set(x, y, z);
    gDummy.rotation.set(0, grng() * Math.PI * 2, (grng() - 0.5) * 0.25);
    const sc = 0.72 + grng() * 0.85;
    gDummy.scale.set(sc, sc * (0.75 + grng() * 0.55), sc);
    gDummy.updateMatrix();
    grassInst.setMatrixAt(gi, gDummy.matrix);

    const tone = grng();
    gCols[gi * 3] = 0.28 + tone * 0.18;
    gCols[gi * 3 + 1] = 0.48 + tone * 0.22;
    gCols[gi * 3 + 2] = 0.18 + tone * 0.1;
    gi++;
  }
  grassInst.count = gi;
  bladeGeo.setAttribute("aGrassCol", new THREE.InstancedBufferAttribute(gCols, 3));
  grassInst.frustumCulled = false;
  scene.add(grassInst);

  // Mossy weathered limestone stepping stones (receive real soft shadows)
  const stonePBR = createStonePBR();
  const stoneGeo = new THREE.CylinderGeometry(0.66, 0.76, 0.15, 24);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stonePBR.map,
    bumpMap: stonePBR.bumpMap,
    bumpScale: 0.12,
    roughness: 0.9,
    metalness: 0.02
  });
  for (let i = 0; i < 18; i++) {
    const z = 7.5 - i * 2.15;
    const x = Math.sin(i * 0.45) * 0.55;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(x, meadowHeight(x, z) + 0.03, z);
    stone.scale.set(1.18, 1, 0.84);
    stone.rotation.y = Math.sin(i * 1.4) * 0.4;
    stone.receiveShadow = true;
    stone.castShadow = true;
    scene.add(stone);
  }

  // Lush meadow of real curved 3D InstancedMesh lily flowers
  const GARDEN_COLORS = {
    sakura:   [[0.85, 0.28, 0.48], [1.0, 0.56, 0.72], [1.0, 0.86, 0.92]],
    peach:    [[0.88, 0.36, 0.22], [1.0, 0.62, 0.44], [1.0, 0.88, 0.76]],
    marigold: [[0.85, 0.45, 0.06], [1.0, 0.72, 0.18], [1.0, 0.92, 0.55]],
    ivory:    [[0.78, 0.68, 0.58], [0.96, 0.93, 0.88], [1.0, 1.0, 0.98]],
    lavender: [[0.48, 0.32, 0.72], [0.76, 0.58, 0.94], [0.95, 0.88, 1.0]]
  };

  const flowerRng = rand(2027);
  const buckets = { sakura: [], peach: [], marigold: [], ivory: [], lavender: [] };
  const bucketNames = Object.keys(buckets);
  for (let i = 0; i < 1650; i++) {
    const x = (flowerRng() - 0.5) * 44;
    const z = (flowerRng() - 0.5) * 68 - 10;
    if (Math.abs(x) < 1.8 && z > -24 && z < 8) continue;
    const y = meadowHeight(x, z) + 0.18 + flowerRng() * 0.28;
    const bName = bucketNames[Math.floor(flowerRng() * bucketNames.length)];
    buckets[bName].push({
      p: [x, y, z],
      n: [(flowerRng() - 0.5) * 0.36, 1.0, (flowerRng() - 0.5) * 0.36],
      s: 0.28 + flowerRng() * 0.35,
      k: 0.74 + flowerRng() * 0.36,
      d: 0
    });
  }
  const gardenFlowerGroup = new THREE.Group();
  for (const name of bucketNames) {
    if (!buckets[name].length) continue;
    gardenFlowerGroup.add(cluster(LILY, 4, GARDEN_COLORS[name], buckets[name], { edge: 0.18, sway: 0.08 }));
  }
  scene.add(gardenFlowerGroup);

  // Algorithmic pipe-model recursive Sakura Trees (realistic curving branches + blossoms!)
  const barkPBR = createBarkPBR();
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkPBR.map,
    bumpMap: barkPBR.bumpMap,
    bumpScale: 0.18,
    roughness: 0.92
  });
  const sprigA = createSakuraSprigTexture(41);
  const sprigB = createSakuraSprigTexture(87);
  const sprigMatA = new THREE.MeshStandardMaterial({
    map: sprigA,
    alphaTest: 0.2,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.72
  });
  const sprigMatB = new THREE.MeshStandardMaterial({
    map: sprigB,
    alphaTest: 0.2,
    transparent: true,
    side: THREE.DoubleSide,
    roughness: 0.72
  });

  const treeCanopies = [];
  function growBranch(parent, length, radiusBottom, depth, maxDepth, rng, blossomGroup) {
    const radiusTop = radiusBottom * 0.68;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3((rng() - 0.5) * length * 0.28, length * 0.5, (rng() - 0.5) * length * 0.28),
      new THREE.Vector3((rng() - 0.5) * length * 0.35, length, (rng() - 0.5) * length * 0.35)
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 6, radiusBottom, 8, false);
    // Taper vertices cleanly along branch length
    const tp = tubeGeo.attributes.position;
    for (let i = 0; i < tp.count; i++) {
      const y = Math.max(0, tp.getY(i));
      const f = Math.min(1, y / length);
      const scale = THREE.MathUtils.lerp(1.0, radiusTop / radiusBottom, f);
      const center = curve.getPoint(f);
      tp.setX(i, center.x + (tp.getX(i) - center.x) * scale);
      tp.setZ(i, center.z + (tp.getZ(i) - center.z) * scale);
    }
    tubeGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(tubeGeo, barkMat);
    mesh.castShadow = true;
    parent.add(mesh);

    const tip = curve.getPoint(1);
    const node = new THREE.Group();
    node.position.copy(tip);
    parent.add(node);

    if (depth >= maxDepth) {
      // Cluster delicate painted sakura blossom cards naturally at every branch tip
      for (let c = 0; c < 4; c++) {
        const card = new THREE.Mesh(
          new THREE.PlaneGeometry(1.95 + rng() * 0.85, 1.95 + rng() * 0.85),
          (c + depth) % 2 === 0 ? sprigMatA : sprigMatB
        );
        card.position.set((rng() - 0.5) * 0.85, (rng() - 0.5) * 0.55, (rng() - 0.5) * 0.85);
        card.rotation.set((rng() - 0.5) * 0.8, rng() * Math.PI, (rng() - 0.5) * 0.6);
        blossomGroup.add(card);
        card.position.add(parent.localToWorld(tip.clone()).sub(blossomGroup.getWorldPosition(new THREE.Vector3())));
      }
      return;
    }

    const forks = depth === 0 ? 3 : 2;
    for (let f = 0; f < forks; f++) {
      const child = new THREE.Group();
      const az = (f / forks) * Math.PI * 2 + (rng() - 0.5) * 0.9;
      const spread = 0.48 + rng() * 0.38;
      child.rotation.set(Math.sin(az) * spread, rng() * 0.5, Math.cos(az) * spread);
      node.add(child);
      growBranch(child, length * (0.68 + rng() * 0.14), radiusTop, depth + 1, maxDepth, rng, blossomGroup);
    }
  }

  function createPipeModelSakuraTree(x, z, scale = 1, seed = 10) {
    const rng = rand(seed);
    const tree = new THREE.Group();
    tree.position.set(x, meadowHeight(x, z), z);
    tree.scale.setScalar(scale);

    const canopy = new THREE.Group();
    tree.add(canopy);
    growBranch(canopy, 2.8, 0.34, 0, 2, rng, canopy);

    tree.userData = { canopy, phase: rng() * Math.PI * 2 };
    treeCanopies.push(tree);
    return tree;
  }

  [
    [-7.6, -1.5, 1.15, 11],
    [8.0, -3.2, 1.08, 22],
    [-8.4, -12.2, 1.24, 33],
    [8.2, -15.4, 1.14, 44],
    [-7.5, -24.2, 1.2, 55],
    [7.8, -28.0, 1.28, 66]
  ].forEach(([x, z, s, seed]) => scene.add(createPipeModelSakuraTree(x, z, s, seed)));

  // Ivory garden archway framing the entrance banner
  const archGroup = new THREE.Group();
  archGroup.position.set(0, meadowHeight(0, 1.8), 1.8);
  const archMesh = new THREE.Mesh(
    new THREE.TorusGeometry(4.65, 0.13, 16, 52, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf7eee6, roughness: 0.5, metalness: 0.06 })
  );
  archMesh.position.y = 0.2;
  archMesh.castShadow = true;
  archGroup.add(archMesh);

  const archFlowers = [];
  for (let i = 0; i < 84; i++) {
    const a = (i / 83) * Math.PI;
    archFlowers.push({
      p: [Math.cos(a) * 4.65 + (Math.random() - 0.5) * 0.28, Math.sin(a) * 4.65 + 0.22, (Math.random() - 0.5) * 0.28],
      n: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.9],
      s: 0.26 + Math.random() * 0.22,
      k: 0.94 + Math.random() * 0.24,
      d: 0
    });
  }
  archGroup.add(cluster(LILY, 4, GARDEN_COLORS.sakura, archFlowers, { edge: 0.2, sway: 0.04 }));
  scene.add(archGroup);

  // Realistic veined translucent 3D butterflies
  const butterflies = [];
  const bfTexPalettes = [
    createButterflyWingTexture("#ff9bb8", "#e84a76"),
    createButterflyWingTexture("#ffe082", "#f59e0b"),
    createButterflyWingTexture("#9fd8ff", "#4f95e8"),
    createButterflyWingTexture("#d8b4fe", "#9333ea")
  ];
  const bfWingGeo = new THREE.PlaneGeometry(0.46, 0.46);
  bfWingGeo.translate(0.22, 0, 0);

  for (let i = 0; i < 16; i++) {
    const bf = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      map: bfTexPalettes[i % bfTexPalettes.length],
      transparent: true,
      alphaTest: 0.08,
      side: THREE.DoubleSide
    });
    const wingL = new THREE.Mesh(bfWingGeo, mat);
    const wingR = new THREE.Mesh(bfWingGeo, mat);
    wingR.rotation.y = Math.PI;
    bf.add(wingL, wingR);

    const cx = (Math.random() - 0.5) * 14;
    const cz = -Math.random() * 26 + 4;
    const cy = meadowHeight(cx, cz) + 2.2 + Math.random() * 2.8;
    bf.userData = {
      wingL,
      wingR,
      cx,
      cy,
      cz,
      rx: 1.5 + Math.random() * 2.2,
      rz: 1.5 + Math.random() * 2.2,
      speed: 0.34 + Math.random() * 0.38,
      flapSpeed: 11 + Math.random() * 5,
      phase: Math.random() * Math.PI * 2
    };
    scene.add(bf);
    butterflies.push(bf);
  }

  // Soft curved drifting cherry-blossom petals
  const petalGeo = new THREE.BufferGeometry();
  const petalCount = 240;
  const petalPos = new Float32Array(petalCount * 3);
  const petalMeta = [];
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 34;
    petalPos[i * 3 + 1] = Math.random() * 12 + 0.5;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 48 - 10;
    petalMeta.push({ speedY: 0.35 + Math.random() * 0.5, driftX: (Math.random() - 0.3) * 0.45, phase: Math.random() * Math.PI * 2 });
  }
  petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
  scene.add(
    new THREE.Points(
      petalGeo,
      new THREE.PointsMaterial({ map: createPetalSpriteTexture(), size: 0.42, transparent: true, opacity: 0.92, depthWrite: false })
    )
  );

  // Soft glowing sunlit bokeh orbs
  const glowCount = 140;
  const glowGeo = new THREE.BufferGeometry();
  const glowPos = new Float32Array(glowCount * 3);
  const glowSeeds = [];
  for (let i = 0; i < glowCount; i++) {
    glowPos[i * 3] = (Math.random() - 0.5) * 28;
    glowPos[i * 3 + 1] = Math.random() * 7.5 + 0.6;
    glowPos[i * 3 + 2] = -Math.random() * 34 + 6;
    glowSeeds.push(Math.random() * Math.PI * 2);
  }
  glowGeo.setAttribute("position", new THREE.BufferAttribute(glowPos, 3));
  const glowMat = new THREE.PointsMaterial({
    map: createGlowOrbTexture(),
    size: 0.4,
    transparent: true,
    opacity: 0.8,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  scene.add(new THREE.Points(glowGeo, glowMat));

  // ---------------------------------------------------------------------------
  // 4. FLOATING 3D SUNLIT POLAROID MEMORY FRAMES
  // ---------------------------------------------------------------------------
  function buildTextureFromPortraitJSON(data) {
    const grid = 86;
    const src = document.createElement("canvas");
    src.width = grid;
    src.height = grid;
    const sg = src.getContext("2d");
    sg.fillStyle = "#fff8f4";
    sg.fillRect(0, 0, grid, grid);

    const arr = data && Array.isArray(data.d) ? data.d : [];
    for (let i = 0; i < arr.length; i++) {
      const [wx, wy, , cr, cg, cb, fade = 1] = arr[i];
      const u = (wx / 2.15) * 0.5 + 0.5;
      const v = -((wy + 1.82) / 2.15) * 0.5 + 0.5;
      const gx = Math.round(u * (grid - 1));
      const gy = Math.round(v * (grid - 1));
      const inv = fade > 0.25 ? 1 / fade : 1;
      sg.fillStyle = `rgb(${Math.min(255, Math.round(cr * inv * 255))},${Math.min(255, Math.round(cg * inv * 255))},${Math.min(255, Math.round(cb * inv * 255))})`;
      sg.fillRect(gx, gy, 1, 1);
    }

    const size = 512;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    g.fillStyle = "#fff8f4";
    g.fillRect(0, 0, size, size);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.filter = "contrast(1.06) brightness(1.03) saturate(1.06)";
    const pad = -size * 0.08;
    g.drawImage(src, pad, pad, size - pad * 2, size - pad * 2);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    return tex;
  }

  function createPolaroidFrame(tex, captionText, x, z, rotY) {
    const group = new THREE.Group();
    const baseY = meadowHeight(x, z) + 2.95;
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;
    group.userData = { baseY, phase: Math.random() * Math.PI * 2 };

    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.95, 3.55, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfffaf6, roughness: 0.42, metalness: 0.04 })
    );
    frameMesh.castShadow = true;
    group.add(frameMesh);

    const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.58, 2.58), new THREE.MeshBasicMaterial({ map: tex }));
    photoMesh.position.set(0, 0.24, 0.045);
    group.add(photoMesh);

    const capC = document.createElement("canvas");
    capC.width = 512;
    capC.height = 100;
    const cg = capC.getContext("2d");
    cg.fillStyle = "#fffaf6";
    cg.fillRect(0, 0, 512, 100);
    cg.fillStyle = "#4d2738";
    cg.textAlign = "center";
    cg.textBaseline = "middle";
    cg.font = "italic 600 44px 'Cormorant Garamond', Georgia, serif";
    cg.fillText(captionText, 256, 52);

    const capTex = new THREE.CanvasTexture(capC);
    capTex.colorSpace = THREE.SRGBColorSpace;
    const capMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.55, 0.5), new THREE.MeshBasicMaterial({ map: capTex }));
    capMesh.position.set(0, -1.36, 0.045);
    group.add(capMesh);

    group.add(
      cluster(
        LILY,
        4,
        GARDEN_COLORS.sakura,
        [
          { p: [1.32, 1.56, 0.09], n: [0.1, 0.1, 1], s: 0.26, k: 1.0, d: 0 },
          { p: [1.05, 1.66, 0.08], n: [-0.1, 0.2, 1], s: 0.2, k: 1.0, d: 0 }
        ],
        { edge: 0.15, sway: 0.03 }
      )
    );
    return group;
  }

  function createGardenTitleBanner(title, subtitle, x, y, z) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 360;
    const g = c.getContext("2d");
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#e84a76";
    g.font = "700 28px Inter, sans-serif";
    g.fillText(subtitle, 512, 92);
    g.fillStyle = "#3a1f2b";
    g.shadowColor = "rgba(255, 245, 232, 0.95)";
    g.shadowBlur = 24;
    g.font = "italic 600 132px 'Cormorant Garamond', Georgia, serif";
    g.fillText(title, 512, 208);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 3.1),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    return mesh;
  }

  const introBanner = createGardenTitleBanner("Nithyashree", "HAPPY NEW YEAR · 2027", 0, 3.55, 2.2);
  scene.add(introBanner);

  let polaroidFrames = [];
  let cameraStops = [];

  function rebuildGardenStops(portraitDatas) {
    polaroidFrames.forEach((f) => scene.remove(f));
    polaroidFrames = [];

    const captions = ["my favorite smile", "simple & real", "calm & bright", "blooming grace", "the little moments"];
    const layout = [
      { x: -1.6, z: -4.2, ry: 0.22 },
      { x: 1.75, z: -9.8, ry: -0.24 },
      { x: -1.55, z: -15.4, ry: 0.2 },
      { x: 1.65, z: -21.0, ry: -0.22 },
      { x: -1.2, z: -26.6, ry: 0.16 }
    ];

    cameraStops = [
      { pos: new THREE.Vector3(0, 3.7, 10.6), look: new THREE.Vector3(0, 3.2, 1.5), label: "HAPPY NEW YEAR · 2027" }
    ];

    portraitDatas.forEach((data, i) => {
      const slot = layout[i % layout.length];
      const frame = createPolaroidFrame(buildTextureFromPortraitJSON(data), captions[i], slot.x, slot.z, slot.ry);
      scene.add(frame);
      polaroidFrames.push(frame);

      cameraStops.push({
        pos: new THREE.Vector3(slot.x + Math.sin(slot.ry) * 0.4, frame.position.y + 0.15, slot.z + 6.4),
        look: new THREE.Vector3(slot.x, frame.position.y - 0.15, slot.z),
        label: captions[i].toUpperCase()
      });
    });

    cameraStops.push({
      pos: new THREE.Vector3(0, 9.5, -18),
      look: new THREE.Vector3(0, 2.2, -32),
      label: "HERE'S TO 2027"
    });

    chapterCount = cameraStops.length;
    buildDots();
    updateDots();
  }

  // ---------------------------------------------------------------------------
  // 5. UI, CINEMATIC QUOTES & OPTIONAL CHIMES
  // ---------------------------------------------------------------------------
  function buildDots() {
    sceneDotsEl.innerHTML = "";
    for (let i = 0; i < chapterCount; i++) {
      const btn = document.createElement("button");
      btn.className = "scene-dot" + (i === activeChapter ? " active" : "");
      btn.setAttribute("aria-label", `Chapter ${i + 1}`);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        goToChapter(i);
      });
      sceneDotsEl.appendChild(btn);
    }
  }

  function updateDots() {
    sceneDotsEl.querySelectorAll(".scene-dot").forEach((d, i) => d.classList.toggle("active", i === activeChapter));
    const stop = cameraStops[activeChapter];
    sceneLabel.textContent = stop ? stop.label : "";
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function showQuote(idx) {
    const chIdx = idx % QUOTES.length;
    const words = QUOTES[chIdx].split(/\s+/).filter(Boolean);
    quotePill.classList.add("fading");
    setTimeout(() => {
      quoteTag.textContent = CHAPTER_TAGS[chIdx];
      quoteText.innerHTML = words
        .map(
          (w, i) =>
            `<span class="q-word" style="--wd:${i * 44}ms">${escapeHtml(i === 0 ? "“" + w : i === words.length - 1 ? w + "”" : w)}</span>`
        )
        .join("");
      quotePill.classList.remove("fading");
    }, 300);
  }

  function goToChapter(idx) {
    activeChapter = (idx + chapterCount) % chapterCount;
    holdTimer = 0;
    updateDots();
    showQuote(activeChapter);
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
      [293.66, 369.99, 440.0, 523.25],
      [329.63, 392.0, 493.88, 587.33],
      [261.63, 329.63, 392.0, 523.25]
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
        gain.gain.linearRampToValueAtTime(0.022 / (i * 0.35 + 1), now + 1.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.14);
        osc.stop(now + 5.1);
      });
    };
    playChord();
    clearInterval(chimeTimer);
    chimeTimer = setInterval(playChord, 4200);
  }

  function stopAmbientAudio() {
    audioEnabled = false;
    audioBtn.classList.remove("active");
    clearInterval(chimeTimer);
    chimeTimer = null;
  }

  // ---------------------------------------------------------------------------
  // 6. MAIN RENDER LOOP
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  const smoothLook = new THREE.Vector3(0, 3.2, 1.5);
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (!paused) {
      elapsed += dt;
      holdTimer += dt;
      skyMat.uniforms.uTime.value = elapsed;
      grassShaderMat.uniforms.uTime.value = elapsed;
      quotePill.style.setProperty("--progress", Math.min(1, holdTimer / HOLD_SECONDS).toFixed(3));
      if (holdTimer >= HOLD_SECONDS && chapterCount > 0) {
        goToChapter(activeChapter + 1);
      }

      gardenFlowerGroup.traverse((o) => {
        if (o.material && o.material.uniforms && o.material.uniforms.time) {
          o.material.uniforms.time.value = elapsed;
        }
      });

      const posArr = petalGeo.attributes.position.array;
      for (let i = 0; i < petalCount; i++) {
        const m = petalMeta[i];
        posArr[i * 3] += Math.sin(elapsed * 0.8 + m.phase) * dt * 0.35 + m.driftX * dt;
        posArr[i * 3 + 1] -= m.speedY * dt;
        if (posArr[i * 3 + 1] < 0.2) {
          posArr[i * 3 + 1] = 11.5;
          posArr[i * 3] = (Math.random() - 0.5) * 34;
        }
      }
      petalGeo.attributes.position.needsUpdate = true;

      for (const tree of treeCanopies) {
        const ph = tree.userData.phase;
        tree.userData.canopy.rotation.z = Math.sin(elapsed * 0.8 + ph) * 0.032;
        tree.userData.canopy.rotation.x = Math.cos(elapsed * 0.6 + ph) * 0.02;
      }

      for (const bf of butterflies) {
        const u = bf.userData;
        const a = elapsed * u.speed + u.phase;
        const nx = u.cx + Math.cos(a) * u.rx;
        const nz = u.cz + Math.sin(a * 2) * u.rz * 0.5;
        const ny = u.cy + Math.sin(a * 1.5) * 0.45;
        bf.rotation.y = Math.atan2(nx - bf.position.x, nz - bf.position.z);
        bf.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * u.flapSpeed + u.phase) * 0.92;
        u.wingL.rotation.y = flap;
        u.wingR.rotation.y = Math.PI - flap;
      }

      const gArr = glowGeo.attributes.position.array;
      for (let i = 0; i < glowCount; i++) {
        const ph = glowSeeds[i];
        gArr[i * 3 + 1] += dt * (0.14 + Math.sin(elapsed + ph) * 0.08);
        gArr[i * 3] += Math.sin(elapsed * 0.7 + ph) * dt * 0.16;
        if (gArr[i * 3 + 1] > 8.5) gArr[i * 3 + 1] = 0.6;
      }
      glowGeo.attributes.position.needsUpdate = true;
      glowMat.opacity = 0.6 + Math.sin(elapsed * 2.1) * 0.18;
    }

    introBanner.position.y = 3.55 + Math.sin(elapsed * 0.9) * 0.12;
    polaroidFrames.forEach((f) => {
      f.position.y = f.userData.baseY + Math.sin(elapsed * 1.15 + f.userData.phase) * 0.14;
      f.rotation.z = Math.sin(elapsed * 0.75 + f.userData.phase) * 0.03;
    });

    const stop = cameraStops[activeChapter];
    if (stop) {
      const targetPos = stop.pos.clone();
      targetPos.x += mouseX * 0.65;
      targetPos.y += mouseY * 0.28 + Math.sin(elapsed * 0.6) * 0.08;
      camera.position.lerp(targetPos, Math.min(1, dt * 1.35));
      smoothLook.lerp(stop.look, Math.min(1, dt * 1.8));
      camera.lookAt(smoothLook);
    }

    composer.render();
  }

  window.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
  });

  renderer.domElement.addEventListener("click", () => goToChapter(activeChapter + 1));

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

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") goToChapter(activeChapter + 1);
    else if (e.key === "ArrowLeft") goToChapter(activeChapter - 1);
    else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      pauseIcon.textContent = paused ? "▶" : "❚❚";
      pauseBtn.classList.toggle("active", paused);
    }
  });

  // Boot
  rebuildGardenStops([]);
  showQuote(0);
  animate();

  Promise.all(
    PORTRAIT_FILES.map((url) =>
      fetch(url)
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)
    )
  ).then((results) => {
    const valid = results.filter((d) => d && Array.isArray(d.d) && d.d.length);
    if (valid.length) rebuildGardenStops(valid);
  });
})();
