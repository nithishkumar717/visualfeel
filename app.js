import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { LILY, cluster, rand } from "./flowers.js";

(() => {
  "use strict";

  const HOLD_SECONDS = 6.2;

  // Strictly 1-to-1 aligned with the 7 sunlit garden camera stops:
  // 0: Opening Banner, 1-5: Polaroids 1-5, 6: Sunset Garden Finale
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
  // 1. PROCEDURAL REALISTIC CANVAS TEXTURES (NO FLAT/BLOCKY MINECRAFT LOOK!)
  // ---------------------------------------------------------------------------
  function createGrassTextures() {
    const size = 512;
    const diffC = document.createElement("canvas");
    diffC.width = size;
    diffC.height = size;
    const dg = diffC.getContext("2d");

    const bumpC = document.createElement("canvas");
    bumpC.width = size;
    bumpC.height = size;
    const bg = bumpC.getContext("2d");

    // Soft mossy sunlit meadow base
    dg.fillStyle = "#5c8c4a";
    dg.fillRect(0, 0, size, size);
    bg.fillStyle = "#808080";
    bg.fillRect(0, 0, size, size);

    const rng = rand(101);
    // Dappled sunlight/shadow patches
    for (let i = 0; i < 60; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 30 + rng() * 90;
      const grad = dg.createRadialGradient(x, y, 2, x, y, r);
      const bright = rng() < 0.55;
      grad.addColorStop(0, bright ? "rgba(138, 178, 92, 0.25)" : "rgba(48, 84, 42, 0.24)");
      grad.addColorStop(1, "rgba(0,0,0,0)");
      dg.fillStyle = grad;
      dg.beginPath();
      dg.arc(x, y, r, 0, Math.PI * 2);
      dg.fill();
    }

    // Thousands of fine organic grass blades
    for (let i = 0; i < 6500; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const h = 6 + rng() * 14;
      const tilt = (rng() - 0.5) * 6;
      const tone = rng();
      dg.strokeStyle = tone < 0.35
        ? "rgba(62, 104, 48, 0.65)"
        : tone < 0.72
          ? "rgba(104, 152, 72, 0.68)"
          : "rgba(162, 194, 102, 0.52)";
      dg.lineWidth = 0.8 + rng() * 1.1;
      dg.beginPath();
      dg.moveTo(x, y);
      dg.quadraticCurveTo(x + tilt * 0.5, y - h * 0.5, x + tilt, y - h);
      dg.stroke();

      const bVal = Math.floor(110 + rng() * 110);
      bg.strokeStyle = `rgb(${bVal},${bVal},${bVal})`;
      bg.lineWidth = 1;
      bg.beginPath();
      bg.moveTo(x, y);
      bg.lineTo(x + tilt, y - h);
      bg.stroke();
    }

    const map = new THREE.CanvasTexture(diffC);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(14, 16);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;

    const bumpMap = new THREE.CanvasTexture(bumpC);
    bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(14, 16);

    return { map, bumpMap };
  }

  function createStoneTextures() {
    const size = 256;
    const diffC = document.createElement("canvas");
    diffC.width = size;
    diffC.height = size;
    const dg = diffC.getContext("2d");

    const bumpC = document.createElement("canvas");
    bumpC.width = size;
    bumpC.height = size;
    const bg = bumpC.getContext("2d");

    dg.fillStyle = "#e5d8c8";
    dg.fillRect(0, 0, size, size);
    bg.fillStyle = "#909090";
    bg.fillRect(0, 0, size, size);

    const rng = rand(202);
    for (let i = 0; i < 420; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const r = 2 + rng() * 16;
      const v = Math.floor(188 + rng() * 55);
      dg.fillStyle = rng() < 0.08
        ? "rgba(112, 138, 86, 0.22)" // tiny moss fleck
        : `rgba(${v},${v - 10},${v - 24},0.22)`;
      dg.beginPath();
      dg.arc(x, y, r, 0, Math.PI * 2);
      dg.fill();

      const bv = Math.floor(90 + rng() * 120);
      bg.fillStyle = `rgba(${bv},${bv},${bv},0.3)`;
      bg.beginPath();
      bg.arc(x, y, r * 0.7, 0, Math.PI * 2);
      bg.fill();
    }

    const map = new THREE.CanvasTexture(diffC);
    map.colorSpace = THREE.SRGBColorSpace;
    const bumpMap = new THREE.CanvasTexture(bumpC);
    return { map, bumpMap };
  }

  function createBarkTexture() {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 512;
    const g = c.getContext("2d");
    g.fillStyle = "#5c3d33";
    g.fillRect(0, 0, 256, 512);

    const rng = rand(303);
    for (let i = 0; i < 240; i++) {
      const x = rng() * 256;
      const y = rng() * 512;
      const w = 1 + rng() * 5;
      const h = 25 + rng() * 85;
      g.fillStyle = rng() < 0.5 ? "rgba(42, 24, 18, 0.45)" : "rgba(118, 82, 68, 0.34)";
      g.fillRect(x, y, w, h);
    }
    // Subtle cherry-bark horizontal lenticels
    for (let i = 0; i < 95; i++) {
      const x = rng() * 256;
      const y = rng() * 512;
      g.fillStyle = "rgba(165, 128, 114, 0.32)";
      g.fillRect(x, y, 12 + rng() * 22, 2);
    }

    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Painted organic cluster of delicate sakura blossoms (replaces blocky polyhedrons!)
  function createSakuraClusterTexture(hueShift = 0) {
    const size = 256;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    g.clearRect(0, 0, size, size);

    const rng = rand(404 + Math.floor(hueShift * 100));
    const petalCount = 46;
    for (let i = 0; i < petalCount; i++) {
      const a = rng() * Math.PI * 2;
      const dist = Math.pow(rng(), 0.65) * 92;
      const cx = size / 2 + Math.cos(a) * dist;
      const cy = size / 2 + Math.sin(a) * dist;
      const r = 16 + rng() * 20;

      // Paint a dainty 5-petal blossom
      g.save();
      g.translate(cx, cy);
      g.rotate(rng() * Math.PI * 2);
      const isDeep = rng() < 0.38;
      for (let p = 0; p < 5; p++) {
        g.save();
        g.rotate((p / 5) * Math.PI * 2);
        const pg = g.createRadialGradient(0, -r * 0.25, 1, 0, -r * 0.48, r * 0.68);
        if (isDeep) {
          pg.addColorStop(0, "rgba(255, 182, 206, 0.96)");
          pg.addColorStop(1, "rgba(244, 134, 172, 0.72)");
        } else {
          pg.addColorStop(0, "rgba(255, 246, 249, 0.98)");
          pg.addColorStop(1, "rgba(255, 206, 222, 0.76)");
        }
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -r * 0.46, r * 0.3, r * 0.46, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      // Golden stamen dot
      g.fillStyle = "rgba(255, 212, 132, 0.85)";
      g.beginPath();
      g.arc(0, 0, r * 0.14, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Soft curved single cherry petal texture (replaces square pixel Points!)
  function createPetalSpriteTexture() {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const pg = g.createRadialGradient(32, 26, 3, 32, 32, 26);
    pg.addColorStop(0, "rgba(255, 250, 252, 1.0)");
    pg.addColorStop(0.65, "rgba(255, 198, 218, 0.92)");
    pg.addColorStop(1, "rgba(255, 165, 196, 0.0)");
    g.fillStyle = pg;
    g.beginPath();
    g.ellipse(32, 32, 14, 24, 0.25, 0, Math.PI * 2);
    g.fill();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Soft glowing bokeh orb texture (replaces square pollen pixels!)
  function createGlowOrbTexture() {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const og = g.createRadialGradient(32, 32, 1, 32, 32, 30);
    og.addColorStop(0, "rgba(255, 252, 224, 1.0)");
    og.addColorStop(0.32, "rgba(255, 228, 148, 0.72)");
    og.addColorStop(0.7, "rgba(255, 200, 120, 0.16)");
    og.addColorStop(1, "rgba(255, 200, 120, 0.0)");
    g.fillStyle = og;
    g.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  // Delicate veined translucent butterfly wing texture
  function createButterflyWingTexture(primaryHex, accentHex) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 128;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 128, 128);

    // Upper wing
    const ug = g.createLinearGradient(8, 56, 118, 14);
    ug.addColorStop(0, accentHex);
    ug.addColorStop(0.55, primaryHex);
    ug.addColorStop(1, "#fff8f4");
    g.fillStyle = ug;
    g.beginPath();
    g.moveTo(8, 62);
    g.bezierCurveTo(22, 10, 96, 2, 116, 28);
    g.bezierCurveTo(124, 52, 74, 70, 8, 66);
    g.closePath();
    g.fill();

    // Lower wing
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

    // Fine delicate veins
    g.strokeStyle = "rgba(92, 48, 62, 0.24)";
    g.lineWidth = 1.4;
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
  // 2. SUNLIT RENDERER, GOLDEN-HOUR BLOOM COMPOSER & ATMOSPHERIC SKY
  // ---------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  webglRoot.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffe9dc, 0.02);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0, 3.4, 10.5);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.22, // subtle dreamy golden-hour glow filter
    0.65,
    0.82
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

  // Golden-hour gradient sky dome with soft glowing clouds & warm sun disc
  const skyGeo = new THREE.SphereGeometry(110, 32, 24);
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

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      void main() {
        float h = clamp(vDir.y, -0.15, 1.0);
        vec3 horizon = vec3(1.0, 0.90, 0.82);
        vec3 mid     = vec3(0.99, 0.81, 0.86);
        vec3 zenith  = vec3(0.56, 0.77, 0.96);

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.30, h));
        col = mix(col, zenith, smoothstep(0.26, 0.86, h));

        // Soft drifting sunlit clouds
        if (h > 0.04) {
          vec2 cuv = vDir.xz / (h + 0.22) * 1.45 + vec2(uTime * 0.008, 0.0);
          float cl = noise(cuv) * 0.6 + noise(cuv * 2.1 + 3.2) * 0.4;
          float cloudMask = smoothstep(0.56, 0.84, cl) * smoothstep(0.04, 0.26, h);
          col = mix(col, vec3(1.0, 0.97, 0.94), cloudMask * 0.52);
        }

        // Warm glowing golden sun disc + soft halo
        float sunAmt = max(0.0, dot(normalize(vDir), uSunDir));
        col += vec3(1.0, 0.90, 0.68) * pow(sunAmt, 12.0) * 0.45;
        col += vec3(1.0, 0.98, 0.92) * pow(sunAmt, 200.0) * 1.05;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Warm three-point daylight lighting
  scene.add(new THREE.HemisphereLight(0xfff5ea, 0x4f7c46, 1.3));
  const sunLight = new THREE.DirectionalLight(0xffe6c0, 1.7);
  sunLight.position.set(16, 18, -14);
  scene.add(sunLight);
  const fillLight = new THREE.DirectionalLight(0xffd6e2, 0.65);
  fillLight.position.set(-12, 9, 12);
  scene.add(fillLight);

  // ---------------------------------------------------------------------------
  // 3. TEXTURED MEADOW, FLAGSTONES, BRANCHING SAKURA TREES & REALISTIC MOTES
  // ---------------------------------------------------------------------------
  function meadowHeight(x, z) {
    return (
      Math.sin(x * 0.14) * 0.82 +
      Math.cos(z * 0.12) * 0.68 +
      Math.sin((x + z) * 0.08) * 0.5 -
      0.6
    );
  }

  const grassTex = createGrassTextures();
  const groundGeo = new THREE.PlaneGeometry(110, 120, 72, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  for (let i = 0; i < gPos.count; i++) {
    gPos.setY(i, meadowHeight(gPos.getX(i), gPos.getZ(i)));
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: grassTex.map,
    bumpMap: grassTex.bumpMap,
    bumpScale: 0.18,
    roughness: 0.92,
    metalness: 0.02
  });
  scene.add(new THREE.Mesh(groundGeo, groundMat));

  // Real textured limestone stepping stones curving along the path
  const stoneTex = createStoneTextures();
  const stoneGeo = new THREE.CylinderGeometry(0.68, 0.78, 0.15, 22);
  const stoneMat = new THREE.MeshStandardMaterial({
    map: stoneTex.map,
    bumpMap: stoneTex.bumpMap,
    bumpScale: 0.1,
    roughness: 0.88,
    metalness: 0.03
  });
  for (let i = 0; i < 18; i++) {
    const z = 7.5 - i * 2.15;
    const x = Math.sin(i * 0.45) * 0.55;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(x, meadowHeight(x, z) + 0.03, z);
    stone.scale.set(1.18, 1, 0.84);
    stone.rotation.y = Math.sin(i * 1.4) * 0.4;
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
    const y = meadowHeight(x, z) + 0.16 + flowerRng() * 0.28;
    const bName = bucketNames[Math.floor(flowerRng() * bucketNames.length)];
    buckets[bName].push({
      p: [x, y, z],
      n: [(flowerRng() - 0.5) * 0.36, 1.0, (flowerRng() - 0.5) * 0.36],
      s: 0.28 + flowerRng() * 0.36,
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

  // Photorealistic painted Sakura Trees (bark trunk + branches + layered painted blossom cards!)
  const barkTex = createBarkTexture();
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    bumpMap: barkTex,
    bumpScale: 0.14,
    roughness: 0.9
  });
  const sakuraCardTexA = createSakuraClusterTexture(0.1);
  const sakuraCardTexB = createSakuraClusterTexture(0.6);

  const treeCanopies = [];
  function createRealisticSakuraTree(x, z, scale = 1) {
    const tree = new THREE.Group();
    tree.position.set(x, meadowHeight(x, z), z);
    tree.scale.setScalar(scale);

    // Tapered slightly curved trunk
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.38, 4.1, 14), barkMat);
    trunk.position.y = 1.95;
    trunk.rotation.z = (Math.random() - 0.5) * 0.14;
    tree.add(trunk);

    // 4 sculpted organic branches reaching outward
    const canopy = new THREE.Group();
    canopy.position.y = 3.8;
    const branchAngles = [0.2, 1.75, 3.3, 4.85];
    branchAngles.forEach((ang, idx) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.14, 2.35, 10), barkMat);
      b.position.set(Math.cos(ang) * 0.65, 0.45, Math.sin(ang) * 0.65);
      b.rotation.z = -Math.cos(ang) * 0.72;
      b.rotation.x = Math.sin(ang) * 0.72;
      canopy.add(b);

      // Layered painted sakura blossom cards around each branch tip (NO blocky icosahedrons!)
      const cardMat = new THREE.MeshStandardMaterial({
        map: idx % 2 === 0 ? sakuraCardTexA : sakuraCardTexB,
        alphaTest: 0.18,
        transparent: true,
        side: THREE.DoubleSide,
        roughness: 0.75
      });
      for (let c = 0; c < 6; c++) {
        const card = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), cardMat);
        card.position.set(
          Math.cos(ang) * (1.25 + Math.random() * 0.85) + (Math.random() - 0.5) * 0.8,
          0.7 + Math.random() * 1.15,
          Math.sin(ang) * (1.25 + Math.random() * 0.85) + (Math.random() - 0.5) * 0.8
        );
        card.rotation.set(
          (Math.random() - 0.5) * 0.65,
          (c / 6) * Math.PI + Math.random() * 0.5,
          (Math.random() - 0.5) * 0.5
        );
        canopy.add(card);
      }
    });

    // Soft top crown blossom cards
    const crownMat = new THREE.MeshStandardMaterial({
      map: sakuraCardTexA,
      alphaTest: 0.18,
      transparent: true,
      side: THREE.DoubleSide,
      roughness: 0.72
    });
    for (let c = 0; c < 6; c++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 2.9), crownMat);
      card.position.set((Math.random() - 0.5) * 1.4, 1.35 + Math.random() * 0.85, (Math.random() - 0.5) * 1.4);
      card.rotation.set((Math.random() - 0.5) * 0.55, (c / 6) * Math.PI, (Math.random() - 0.5) * 0.45);
      canopy.add(card);
    }

    tree.add(canopy);
    tree.userData = { canopy, phase: Math.random() * Math.PI * 2 };
    treeCanopies.push(tree);
    return tree;
  }

  [
    [-7.6, -1.5, 1.15],
    [8.0, -3.2, 1.08],
    [-8.4, -12.2, 1.24],
    [8.2, -15.4, 1.14],
    [-7.5, -24.2, 1.2],
    [7.8, -28.0, 1.28]
  ].forEach(([x, z, s]) => scene.add(createRealisticSakuraTree(x, z, s)));

  // Delicate ivory floral garden archway framing the entrance banner
  const archGroup = new THREE.Group();
  archGroup.position.set(0, meadowHeight(0, 1.8), 1.8);
  const archMesh = new THREE.Mesh(
    new THREE.TorusGeometry(4.65, 0.13, 14, 48, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0xf7eee6, roughness: 0.55, metalness: 0.05 })
  );
  archMesh.position.y = 0.2;
  archGroup.add(archMesh);

  const archFlowers = [];
  for (let i = 0; i < 72; i++) {
    const a = (i / 71) * Math.PI;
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

  // Realistic veined translucent 3D butterflies (zero circle primitives!)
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

  // Soft curved drifting cherry-blossom petals (NOT square pixels!)
  const petalTex = createPetalSpriteTexture();
  const petalCount = 240;
  const petalGeo = new THREE.BufferGeometry();
  const petalPos = new Float32Array(petalCount * 3);
  const petalMeta = [];
  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 34;
    petalPos[i * 3 + 1] = Math.random() * 12 + 0.5;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 48 - 10;
    petalMeta.push({
      speedY: 0.35 + Math.random() * 0.5,
      driftX: (Math.random() - 0.3) * 0.45,
      phase: Math.random() * Math.PI * 2
    });
  }
  petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
  const petalPoints = new THREE.Points(
    petalGeo,
    new THREE.PointsMaterial({
      map: petalTex,
      size: 0.42,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    })
  );
  scene.add(petalPoints);

  // Soft glowing sunlit golden bokeh orbs (NOT square pixels!)
  const orbTex = createGlowOrbTexture();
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
    map: orbTex,
    size: 0.38,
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
    group.add(frameMesh);

    const photoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.58, 2.58),
      new THREE.MeshBasicMaterial({ map: tex })
    );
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
    const capMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 0.5),
      new THREE.MeshBasicMaterial({ map: capTex })
    );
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

    const captions = [
      "my favorite smile",
      "simple & real",
      "calm & bright",
      "blooming grace",
      "the little moments"
    ];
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
    sceneDotsEl.querySelectorAll(".scene-dot").forEach((d, i) => {
      d.classList.toggle("active", i === activeChapter);
    });
    const stop = cameraStops[activeChapter];
    sceneLabel.textContent = stop ? stop.label : "";
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function showQuote(idx) {
    const chIdx = idx % QUOTES.length;
    const raw = QUOTES[chIdx];
    const words = raw.split(/\s+/).filter(Boolean);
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
  // 6. MAIN GOLDEN-HOUR CINEMATIC RENDER LOOP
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
        tree.userData.canopy.rotation.z = Math.sin(elapsed * 0.85 + ph) * 0.04;
        tree.userData.canopy.rotation.x = Math.cos(elapsed * 0.65 + ph) * 0.025;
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

  // Events (clean — no settings drawer)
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
