import * as THREE from "three";
import { LILY, cluster, rand } from "./flowers.js";

(() => {
  "use strict";

  const STORAGE_KEY = "nithyashree_garden_3d_v2";
  const HOLD_SECONDS = 6.2;

  // Strictly 1-to-1 aligned with the 7 sunlit garden camera stops:
  // 0: Opening Banner, 1-5: Polaroids 1-5, 6: Sunset Garden Finale
  const DEFAULT_QUOTES = [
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
  let paused = false;
  let activeChapter = 0;
  let chapterCount = 7;
  let holdTimer = 0;
  let mouseX = 0;
  let mouseY = 0;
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
  // 1. SUNLIT THREE.JS GOLDEN-HOUR GARDEN RENDERER & ATMOSPHERE
  // ---------------------------------------------------------------------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  webglRoot.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xffe9de, 0.022);

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.position.set(0, 3.4, 10.5);

  function resize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.fov = camera.aspect < 0.85 ? 58 : 48;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", resize);
  resize();

  // Warm sunlit sky dome (pastel sky blue zenith -> peach sunrise -> creamy horizon)
  const skyGeo = new THREE.SphereGeometry(110, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.42, 0.34, -0.84).normalize() }
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      varying vec3 vWorldDir;
      void main() {
        float h = clamp(vWorldDir.y, -0.15, 1.0);
        vec3 horizon = vec3(1.0, 0.91, 0.84);   // soft golden peach
        vec3 mid     = vec3(0.98, 0.80, 0.86);  // sakura blush
        vec3 zenith  = vec3(0.60, 0.79, 0.96);  // cheerful spring sky blue

        vec3 col = mix(horizon, mid, smoothstep(0.0, 0.32, h));
        col = mix(col, zenith, smoothstep(0.28, 0.88, h));

        // Warm glowing morning sun disc + atmospheric halo
        float sunAmt = max(0.0, dot(normalize(vWorldDir), uSunDir));
        col += vec3(1.0, 0.92, 0.72) * pow(sunAmt, 14.0) * 0.42;
        col += vec3(1.0, 0.98, 0.9) * pow(sunAmt, 180.0) * 0.95;

        gl_FragColor = vec4(col, 1.0);
      }
    `
  });
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Soft golden-hour sunlight + sky/grass hemisphere fill
  const hemiLight = new THREE.HemisphereLight(0xfff4e8, 0x5c8d58, 1.25);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xffe6c2, 1.65);
  sunLight.position.set(16, 18, -14);
  scene.add(sunLight);

  const fillLight = new THREE.DirectionalLight(0xffd2dc, 0.65);
  fillLight.position.set(-12, 8, 12);
  scene.add(fillLight);

  // ---------------------------------------------------------------------------
  // 2. ROLLING 3D ENCHANTED GARDEN MEADOW TERRAIN
  // ---------------------------------------------------------------------------
  function meadowHeight(x, z) {
    return (
      Math.sin(x * 0.14) * 0.85 +
      Math.cos(z * 0.12) * 0.72 +
      Math.sin((x + z) * 0.08) * 0.55 -
      0.6
    );
  }

  const groundGeo = new THREE.PlaneGeometry(110, 120, 72, 72);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  const gColors = [];
  const tmpCol = new THREE.Color();

  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const y = meadowHeight(x, z);
    gPos.setY(i, y);

    // Sunlit emerald & warm meadow sage variation
    const n = (Math.sin(x * 0.25) * Math.cos(z * 0.22) + 1) * 0.5;
    tmpCol.setRGB(
      0.28 + n * 0.14,
      0.56 + n * 0.16,
      0.25 + n * 0.08
    );
    gColors.push(tmpCol.r, tmpCol.g, tmpCol.b);
  }
  groundGeo.setAttribute("color", new THREE.Float32BufferAttribute(gColors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.9,
    metalness: 0.02
  });
  scene.add(new THREE.Mesh(groundGeo, groundMat));

  // ---------------------------------------------------------------------------
  // 3. LUSH 3D BLOOMING GARDEN FLOWERS (flowers.js InstancedMesh)
  // ---------------------------------------------------------------------------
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

  for (let i = 0; i < 1500; i++) {
    const x = (flowerRng() - 0.5) * 44;
    const z = (flowerRng() - 0.5) * 68 - 10;
    // Leave a charming gentle walking lane down the center path
    if (Math.abs(x) < 1.8 && z > -24 && z < 8) continue;

    const y = meadowHeight(x, z) + 0.18 + flowerRng() * 0.26;
    const bName = bucketNames[Math.floor(flowerRng() * bucketNames.length)];
    buckets[bName].push({
      p: [x, y, z],
      n: [(flowerRng() - 0.5) * 0.38, 1.0, (flowerRng() - 0.5) * 0.38],
      s: 0.28 + flowerRng() * 0.34,
      k: 0.72 + flowerRng() * 0.36,
      d: 0
    });
  }

  const gardenFlowerGroup = new THREE.Group();
  for (const name of bucketNames) {
    if (!buckets[name].length) continue;
    gardenFlowerGroup.add(cluster(LILY, 4, GARDEN_COLORS[name], buckets[name], { edge: 0.2, sway: 0.08 }));
  }
  scene.add(gardenFlowerGroup);

  // Curved wooden/stone stepping path leading through the enchanted garden
  const stoneGeo = new THREE.CylinderGeometry(0.68, 0.74, 0.14, 16);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xefe3d4, roughness: 0.92, metalness: 0.02 });
  for (let i = 0; i < 18; i++) {
    const z = 7.5 - i * 2.15;
    const x = Math.sin(i * 0.45) * 0.55;
    const y = meadowHeight(x, z) + 0.04;
    const stone = new THREE.Mesh(stoneGeo, stoneMat);
    stone.position.set(x, y, z);
    stone.scale.set(1.15, 1, 0.82);
    stone.rotation.y = Math.sin(i) * 0.35;
    scene.add(stone);
  }

  // Stylized 3D Enchanted Sakura / Blossom Trees framing the garden path
  const treeCanopies = [];
  function createBlossomTree(x, z, scale = 1, tint = 0xffb7ca) {
    const tree = new THREE.Group();
    const baseY = meadowHeight(x, z);
    tree.position.set(x, baseY, z);
    tree.scale.setScalar(scale);

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b473a, roughness: 0.9 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 4.2, 8), trunkMat);
    trunk.position.y = 2.0;
    trunk.rotation.z = (Math.random() - 0.5) * 0.14;
    tree.add(trunk);

    const canopy = new THREE.Group();
    canopy.position.y = 4.2;
    const puffGeo = new THREE.IcosahedronGeometry(1.45, 2);
    const puffOffsets = [
      [0, 0.6, 0, 1.35],
      [-1.15, 0.1, 0.4, 0.98],
      [1.18, 0.15, -0.35, 1.05],
      [0.3, 0.3, 1.05, 0.9],
      [-0.45, 0.45, -0.95, 0.92]
    ];
    puffOffsets.forEach(([px, py, pz, s], i) => {
      const m = new THREE.Mesh(
        puffGeo,
        new THREE.MeshStandardMaterial({
          color: i % 2 === 0 ? tint : 0xffe4eb,
          roughness: 0.72,
          metalness: 0.02
        })
      );
      m.position.set(px, py, pz);
      m.scale.set(s * 1.1, s * 0.78, s * 1.05);
      canopy.add(m);
    });
    tree.add(canopy);
    tree.userData = { canopy, phase: Math.random() * Math.PI * 2 };
    treeCanopies.push(tree);
    return tree;
  }

  const treeSpots = [
    [-7.8, -1.5, 1.18, 0xffaec4],
    [8.2, -3.2, 1.08, 0xffc6d5],
    [-8.6, -12.0, 1.28, 0xffbfd0],
    [8.4, -15.2, 1.15, 0xffa8c0],
    [-7.6, -24.0, 1.22, 0xffd0dc],
    [7.8, -28.0, 1.32, 0xffb3c8]
  ];
  treeSpots.forEach(([x, z, s, tint]) => scene.add(createBlossomTree(x, z, s, tint)));

  // Delicate 3D Garden Rose Archway framing the entrance banner
  const archGroup = new THREE.Group();
  const archY = meadowHeight(0, 1.8);
  archGroup.position.set(0, archY, 1.8);
  const archGeo = new THREE.TorusGeometry(4.65, 0.16, 10, 40, Math.PI);
  const archMat = new THREE.MeshStandardMaterial({ color: 0xf7eee6, roughness: 0.65 });
  const archMesh = new THREE.Mesh(archGeo, archMat);
  archMesh.position.y = 0.2;
  archGroup.add(archMesh);

  const archFlowers = [];
  for (let i = 0; i < 64; i++) {
    const a = (i / 63) * Math.PI;
    archFlowers.push({
      p: [Math.cos(a) * 4.65 + (Math.random() - 0.5) * 0.28, Math.sin(a) * 4.65 + 0.22, (Math.random() - 0.5) * 0.28],
      n: [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.9],
      s: 0.26 + Math.random() * 0.22,
      k: 0.92 + Math.random() * 0.25,
      d: 0
    });
  }
  archGroup.add(cluster(LILY, 4, GARDEN_COLORS.sakura, archFlowers, { edge: 0.22, sway: 0.04 }));
  scene.add(archGroup);

  // 16 Animated 3D Flapping Pastel Butterflies gliding across the meadow!
  const butterflies = [];
  const wingGeo = new THREE.CircleGeometry(0.18, 6);
  wingGeo.scale(1.25, 0.85, 1);
  wingGeo.translate(0.14, 0, 0);
  const butterflyPalette = [0xff8fb1, 0xffd166, 0x8ecae6, 0xd4a5ff, 0xffb4a2];

  for (let i = 0; i < 16; i++) {
    const bf = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: butterflyPalette[i % butterflyPalette.length],
      side: THREE.DoubleSide
    });
    const wingL = new THREE.Mesh(wingGeo, mat);
    const wingR = new THREE.Mesh(wingGeo, mat);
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
      rx: 1.4 + Math.random() * 2.2,
      rz: 1.4 + Math.random() * 2.2,
      speed: 0.35 + Math.random() * 0.4,
      flapSpeed: 10 + Math.random() * 6,
      phase: Math.random() * Math.PI * 2
    };
    scene.add(bf);
    butterflies.push(bf);
  }

  // Shimmering golden sunlit pollen / firefly motes
  const glowCount = 160;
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
    color: 0xffe89e,
    size: 0.16,
    transparent: true,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const glowMotes = new THREE.Points(glowGeo, glowMat);
  scene.add(glowMotes);

  // Softly swaying cherry-blossom & sunlit petal canopy drifting through the breeze
  const petalCount = 260;
  const petalGeo = new THREE.BufferGeometry();
  const petalPos = new Float32Array(petalCount * 3);
  const petalCol = new Float32Array(petalCount * 3);
  const petalMeta = [];

  for (let i = 0; i < petalCount; i++) {
    petalPos[i * 3] = (Math.random() - 0.5) * 34;
    petalPos[i * 3 + 1] = Math.random() * 12 + 0.5;
    petalPos[i * 3 + 2] = (Math.random() - 0.5) * 48 - 10;

    const c = Math.random() < 0.6
      ? new THREE.Color("#ffb6c9")
      : Math.random() < 0.5
        ? new THREE.Color("#fff3cf")
        : new THREE.Color("#ffd1b3");
    petalCol[i * 3] = c.r;
    petalCol[i * 3 + 1] = c.g;
    petalCol[i * 3 + 2] = c.b;

    petalMeta.push({
      speedY: 0.35 + Math.random() * 0.55,
      driftX: (Math.random() - 0.3) * 0.45,
      phase: Math.random() * Math.PI * 2
    });
  }
  petalGeo.setAttribute("position", new THREE.BufferAttribute(petalPos, 3));
  petalGeo.setAttribute("color", new THREE.BufferAttribute(petalCol, 3));
  const petalMat = new THREE.PointsMaterial({
    size: 0.24,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    depthWrite: false
  });
  const petalPoints = new THREE.Points(petalGeo, petalMat);
  scene.add(petalPoints);

  // ---------------------------------------------------------------------------
  // 4. FLOATING 3D SUNLIT POLAROID MEMORY FRAMES (NO FUNERAL WREATHS!)
  // ---------------------------------------------------------------------------
  // Reconstruct a razor-sharp full-square photo texture from portrait JSON (smooth upscaling, no dark vignette)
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
      // Undo old circular vignette fade so the photo looks bright & natural edge-to-edge
      const inv = fade > 0.25 ? 1 / fade : 1;
      const r = Math.min(255, Math.round(cr * inv * 255));
      const g = Math.min(255, Math.round(cg * inv * 255));
      const b = Math.min(255, Math.round(cb * inv * 255));
      sg.fillStyle = `rgb(${r},${g},${b})`;
      sg.fillRect(gx, gy, 1, 1);
    }

    // High-quality upscaling onto 512x512 crisp canvas + gentle contrast polish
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
    // Slight 1.10x zoom neatly fills square corners past old circular mask
    const pad = -size * 0.08;
    g.drawImage(src, pad, pad, size - pad * 2, size - pad * 2);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function createPolaroidFrame(tex, captionText, x, z, rotY) {
    const group = new THREE.Group();
    const baseY = meadowHeight(x, z) + 2.95;
    group.position.set(x, baseY, z);
    group.rotation.y = rotY;
    group.userData = { baseY, phase: Math.random() * Math.PI * 2 };

    // Clean warm ivory Polaroid card backing
    const frameW = 2.95;
    const frameH = 3.55;
    const frameMesh = new THREE.Mesh(
      new THREE.BoxGeometry(frameW, frameH, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfffaf6, roughness: 0.45, metalness: 0.02 })
    );
    group.add(frameMesh);

    // Crisp square photo surface
    const photoMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(2.58, 2.58),
      new THREE.MeshBasicMaterial({ map: tex })
    );
    photoMesh.position.set(0, 0.24, 0.045);
    group.add(photoMesh);

    // Subtle handwritten-feel caption strip on the Polaroid chin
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

    // Cheerful tiny pastel blossoms tucked on the top-right corner of the Polaroid!
    const cornerItems = [
      { p: [1.32, 1.56, 0.09], n: [0.1, 0.1, 1], s: 0.26, k: 1.0, d: 0 },
      { p: [1.05, 1.66, 0.08], n: [-0.1, 0.2, 1], s: 0.2, k: 1.0, d: 0 }
    ];
    group.add(cluster(LILY, 4, GARDEN_COLORS.sakura, cornerItems, { edge: 0.15, sway: 0.03 }));

    return group;
  }

  // Cheerful glowing sunlit 3D garden sign for the entrance & finale
  function createGardenTitleBanner(title, subtitle, x, y, z) {
    const c = document.createElement("canvas");
    c.width = 1024;
    c.height = 360;
    const g = c.getContext("2d");
    g.clearRect(0, 0, 1024, 360);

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
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 3.1), mat);
    mesh.position.set(x, y, z);
    return mesh;
  }

  const introBanner = createGardenTitleBanner(config.herName || "Nithyashree", "HAPPY NEW YEAR · 2027", 0, 3.55, 2.2);
  scene.add(introBanner);

  // Build camera stops along a scenic gliding path through the sunlit 3D garden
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

    // Stagger Polaroids organically left/right along the sunlit garden path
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
      const tex = buildTextureFromPortraitJSON(data);
      const frame = createPolaroidFrame(tex, captions[i] || `memory ${i + 1}`, slot.x, slot.z, slot.ry);
      scene.add(frame);
      polaroidFrames.push(frame);

      const frontOffset = new THREE.Vector3(Math.sin(slot.ry) * 0.4, 0.1, 6.4);
      cameraStops.push({
        pos: new THREE.Vector3(slot.x + frontOffset.x, frame.position.y + 0.15, slot.z + frontOffset.z),
        look: new THREE.Vector3(slot.x, frame.position.y - 0.15, slot.z),
        label: captions[i].toUpperCase()
      });
    });

    // Grand soaring sunset garden finale overlooking all blooms
    cameraStops.push({
      pos: new THREE.Vector3(0, 9.5, -18),
      look: new THREE.Vector3(0, 2.2, -32),
      label: "HERE'S TO 2027"
    });

    chapterCount = cameraStops.length;
    buildDots();
    updateDots();
    brandTag.textContent = config.herName.trim()
      ? `FOR ${config.herName.trim().toUpperCase()}`
      : "HAPPY NEW YEAR 2027";
  }

  // ---------------------------------------------------------------------------
  // 5. UI, WORD-BY-WORD CINEMATIC QUOTES & OPTIONAL CHIMES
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
  // 6. SMOOTH CINEMATIC DRONE / DOLLY GARDEN ANIMATION LOOP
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
      quotePill.style.setProperty("--progress", Math.min(1, holdTimer / HOLD_SECONDS).toFixed(3));
      if (holdTimer >= HOLD_SECONDS && chapterCount > 0) {
        goToChapter(activeChapter + 1);
      }

      // Gently float garden blossoms & drifting sunlit petals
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

      // Gentle breeze sway on blossom tree canopies
      for (const tree of treeCanopies) {
        const ph = tree.userData.phase;
        tree.userData.canopy.rotation.z = Math.sin(elapsed * 0.85 + ph) * 0.045;
        tree.userData.canopy.rotation.x = Math.cos(elapsed * 0.65 + ph) * 0.03;
      }

      // Flapping 3D butterflies gliding in figure-8 curves
      for (const bf of butterflies) {
        const u = bf.userData;
        const a = elapsed * u.speed + u.phase;
        const nx = u.cx + Math.cos(a) * u.rx;
        const nz = u.cz + Math.sin(a * 2) * u.rz * 0.5;
        const ny = u.cy + Math.sin(a * 1.5) * 0.45;
        bf.rotation.y = Math.atan2(nx - bf.position.x, nz - bf.position.z);
        bf.position.set(nx, ny, nz);
        const flap = Math.sin(elapsed * u.flapSpeed + u.phase) * 0.95;
        u.wingL.rotation.y = flap;
        u.wingR.rotation.y = Math.PI - flap;
      }

      // Shimmering golden pollen motes drifting softly upward
      const gArr = glowGeo.attributes.position.array;
      for (let i = 0; i < glowCount; i++) {
        const ph = glowSeeds[i];
        gArr[i * 3 + 1] += dt * (0.14 + Math.sin(elapsed + ph) * 0.08);
        gArr[i * 3] += Math.sin(elapsed * 0.7 + ph) * dt * 0.16;
        if (gArr[i * 3 + 1] > 8.5) gArr[i * 3 + 1] = 0.6;
      }
      glowGeo.attributes.position.needsUpdate = true;
      glowMat.opacity = 0.58 + Math.sin(elapsed * 2.2) * 0.2;
    }

    // Subtle living breeze sway on floating Polaroids & banner
    introBanner.position.y = 3.55 + Math.sin(elapsed * 0.9) * 0.12;
    polaroidFrames.forEach((f) => {
      f.position.y = f.userData.baseY + Math.sin(elapsed * 1.15 + f.userData.phase) * 0.14;
      f.rotation.z = Math.sin(elapsed * 0.75 + f.userData.phase) * 0.032;
    });

    // Smooth cinematic drone glide to active garden stop (+ gentle cursor sway)
    const stop = cameraStops[activeChapter];
    if (stop) {
      const targetPos = stop.pos.clone();
      targetPos.x += mouseX * 0.65;
      targetPos.y += mouseY * 0.28 + Math.sin(elapsed * 0.6) * 0.08;
      camera.position.lerp(targetPos, Math.min(1, dt * 1.35));
      smoothLook.lerp(stop.look, Math.min(1, dt * 1.8));
      camera.lookAt(smoothLook);
    }

    renderer.render(scene, camera);
  }

  // ---------------------------------------------------------------------------
  // 7. INTERACTION & CUSTOMIZE DRAWER
  // ---------------------------------------------------------------------------
  window.addEventListener("pointermove", (e) => {
    mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    mouseY = -(e.clientY / window.innerHeight - 0.5) * 2;
  });

  renderer.domElement.addEventListener("click", () => {
    goToChapter(activeChapter + 1);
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
    nameInput.value = config.herName;
    titleInput.value = config.titleText;
    closingInput.value = config.closingText;
    quotesInput.value = config.quotes.join("\n");
    customizeDrawer.classList.add("open");
    drawerBackdrop.classList.add("open");
  });

  function closeDrawer() {
    customizeDrawer.classList.remove("open");
    drawerBackdrop.classList.remove("open");
  }
  closeDrawerBtn.addEventListener("click", closeDrawer);
  drawerBackdrop.addEventListener("click", closeDrawer);

  applyBtn.addEventListener("click", () => {
    config.herName = nameInput.value.trim();
    config.titleText = titleInput.value.trim() || DEFAULT_CONFIG.titleText;
    config.closingText = closingInput.value.trim() || DEFAULT_CONFIG.closingText;
    const cleaned = quotesInput.value.split("\n").map((s) => s.trim()).filter(Boolean);
    config.quotes = cleaned.length ? cleaned : [...DEFAULT_QUOTES];
    saveConfig();
    showQuote(activeChapter);
    closeDrawer();
  });

  resetBtn.addEventListener("click", () => {
    config = { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
    saveConfig();
    showQuote(0);
  });

  window.addEventListener("keydown", (e) => {
    if (customizeDrawer.classList.contains("open")) {
      if (e.key === "Escape") closeDrawer();
      return;
    }
    if (e.key === "ArrowRight") goToChapter(activeChapter + 1);
    else if (e.key === "ArrowLeft") goToChapter(activeChapter - 1);
    else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      pauseIcon.textContent = paused ? "▶" : "❚❚";
      pauseBtn.classList.toggle("active", paused);
    }
  });

  // Boot sunlit garden immediately, then populate all 5 floating Polaroid frames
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
    if (valid.length) {
      photoStatus.textContent = `${valid.length} sunlit Polaroid memories loaded`;
      rebuildGardenStops(valid);
    }
  });
})();
