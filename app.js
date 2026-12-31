import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

(() => {
  "use strict";

  const STORAGE_KEY = "fav_person_flowers_3d_v1";
  const PARTICLE_COUNT = 22000;
  const SCENE_COUNT = 5;
  const SCENE_HOLD_MS = 6800;
  const MORPH_MS = 2350;

  const DEFAULT_QUOTES = [
    "Nithyashree, some people feel like sunshine without even trying — you're one of them.",
    "You have a way of making ordinary conversations my favorite part of the day.",
    "No pressure, no big speech — just wanted you to know I genuinely like you a lot.",
    "Your smile fixes moods you don't even know were broken.",
    "In a noisy world, talking to you always feels calm, warm, and easy.",
    "You deserve soft mornings, real laughter, and people who notice the little things.",
    "Honestly, Nithyashree, I'm just really glad our paths crossed when they did.",
    "Keep being exactly who you are — it's more than enough, it's wonderful.",
    "If kindness had a favorite sound, it would probably sound like you laughing.",
    "Whenever I think of good energy and calm vibes, your name comes first."
  ];

  const DEFAULT_CONFIG = {
    herName: "Nithyashree",
    titleText: "NITHYASHREE",
    closingText: "I LIKE YOU",
    quotes: [...DEFAULT_QUOTES]
  };

  // DOM references
  const webglRoot = document.getElementById("webglRoot");
  const introOverlay = document.getElementById("introOverlay");
  const startBtn = document.getElementById("startBtn");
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
  const codeStream = document.getElementById("codeStream");
  const sceneLabel = document.getElementById("sceneLabel");
  const brandTag = document.getElementById("brandTag");

  // Drawer inputs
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
  let currentScene = 0;
  let nextScene = 0;
  let morphing = false;
  let phaseElapsed = 0;
  let started = false;
  let paused = false;
  let quoteIndex = 0;
  let quoteTimer = 0;
  let codeScrollY = 0;
  let isUserDragging = false;
  let dragCooldown = 0;

  // Ambient Web Audio state
  let audioCtx = null;
  let audioEnabled = false;
  let chimeTimer = null;

  // Hide customize button when sharing clean link (?view=1)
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
      // ignore storage errors
    }
  }

  // ---------------------------------------------------------------------------
  // 1. THREE.JS SCENE, RENDERER, CAMERA, LIGHTING & UNREAL BLOOM POST-PROCESSING
  // ---------------------------------------------------------------------------
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#050103");
  scene.fog = new THREE.FogExp2("#080105", 0.022);

  const camera = new THREE.PerspectiveCamera(
    52,
    window.innerWidth / window.innerHeight,
    0.1,
    180
  );
  camera.position.set(0, 1.8, 22);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance"
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  webglRoot.appendChild(renderer.domElement);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 38;
  controls.target.set(0, 0.2, 0);

  controls.addEventListener("start", () => {
    isUserDragging = true;
    dragCooldown = 4.0;
  });
  controls.addEventListener("end", () => {
    isUserDragging = false;
  });

  // UnrealBloomPass composer (cinematic glowing HDR aesthetic)
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.92, // strength
    0.58, // radius
    0.18  // threshold
  );
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  // 3D Lighting for real curved petals & hero lotus
  const ambientLight = new THREE.AmbientLight(0xffb8cc, 0.55);
  scene.add(ambientLight);

  const coreLight = new THREE.PointLight(0xffe1a8, 26, 36, 1.4);
  coreLight.position.set(0, 4.6, 1.5);
  scene.add(coreLight);

  const crimsonRim = new THREE.PointLight(0xff245c, 22, 40, 1.5);
  crimsonRim.position.set(-9, -3, -6);
  scene.add(crimsonRim);

  const goldRim = new THREE.PointLight(0xf6c970, 18, 40, 1.5);
  goldRim.position.set(9, 2, -6);
  scene.add(goldRim);

  // ---------------------------------------------------------------------------
  // 2. REAL 3D HERO LOTUS FLOWER WITH GLOWING FIBER-OPTIC GOLD STAMENS
  // ---------------------------------------------------------------------------
  const heroFlower = new THREE.Group();
  heroFlower.position.set(0, 5.1, 0);
  scene.add(heroFlower);

  function createCurvedPetalGeometry(length = 1.65, width = 0.56) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(width, length * 0.25, width * 0.9, length * 0.78, 0, length);
    shape.bezierCurveTo(-width * 0.9, length * 0.78, -width, length * 0.25, 0, 0);

    const geom = new THREE.ShapeGeometry(shape, 14);
    const pos = geom.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const t = py / length;
      // Cupped upward lotus curve
      const pz = Math.pow(t, 1.8) * 0.55 - (px * px) * 0.42;
      pos.setZ(i, pz);
    }
    geom.computeVertexNormals();
    return geom;
  }

  const outerPetalGeo = createCurvedPetalGeometry(2.05, 0.72);
  const innerPetalGeo = createCurvedPetalGeometry(1.45, 0.54);

  const outerPetalMat = new THREE.MeshStandardMaterial({
    color: 0xffbfd0,
    emissive: 0xff5e8c,
    emissiveIntensity: 0.72,
    roughness: 0.25,
    metalness: 0.08,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86
  });

  const innerPetalMat = new THREE.MeshStandardMaterial({
    color: 0xfff3f0,
    emissive: 0xffe4b8,
    emissiveIntensity: 0.95,
    roughness: 0.2,
    metalness: 0.05,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.94
  });

  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(outerPetalGeo, outerPetalMat);
    p.rotation.y = (i / 12) * Math.PI * 2;
    p.rotation.x = 1.18;
    heroFlower.add(p);
  }
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(innerPetalGeo, innerPetalMat);
    p.rotation.y = (i / 8) * Math.PI * 2 + 0.38;
    p.rotation.x = 0.82;
    heroFlower.add(p);
  }

  // Luminous glowing pearl core
  const coreMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 24, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff7dc })
  );
  coreMesh.position.y = 0.14;
  heroFlower.add(coreMesh);

  // 72 curved 3D golden fiber-optic stamens shooting upwards with glowing tips
  const tipPositions = [];
  const tipColors = [];
  const stamenGroup = new THREE.Group();
  heroFlower.add(stamenGroup);

  for (let i = 0; i < 72; i++) {
    const goldenAngle = i * 2.399963229728653;
    const rad = Math.sqrt(i / 72) * 1.45;
    const height = 2.0 + Math.cos((rad / 1.45) * Math.PI * 0.5) * 1.7 + Math.random() * 0.55;
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(Math.cos(goldenAngle) * 0.16, 0.12, Math.sin(goldenAngle) * 0.16),
      new THREE.Vector3(Math.cos(goldenAngle) * rad * 0.45, height * 0.58, Math.sin(goldenAngle) * rad * 0.45),
      new THREE.Vector3(Math.cos(goldenAngle) * rad, height, Math.sin(goldenAngle) * rad)
    );
    const pts = curve.getPoints(14);
    const lGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const lMat = new THREE.LineBasicMaterial({
      color: i % 3 === 0 ? 0xfff2cc : 0xffd085,
      transparent: true,
      opacity: 0.42
    });
    stamenGroup.add(new THREE.Line(lGeo, lMat));

    const end = pts[pts.length - 1];
    tipPositions.push(end.x, end.y, end.z);
    const c = new THREE.Color().setHSL(0.11 + Math.random() * 0.04, 0.9, 0.88);
    tipColors.push(c.r, c.g, c.b);
  }

  const tipsGeo = new THREE.BufferGeometry();
  tipsGeo.setAttribute("position", new THREE.Float32BufferAttribute(tipPositions, 3));
  tipsGeo.setAttribute("color", new THREE.Float32BufferAttribute(tipColors, 3));
  const tipsMat = new THREE.PointsMaterial({
    size: 0.18,
    vertexColors: true,
    transparent: true,
    opacity: 0.96,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  stamenGroup.add(new THREE.Points(tipsGeo, tipsMat));

  // ---------------------------------------------------------------------------
  // 3. FLOATING 3D TUMBLING ROSE PETALS (InstancedMesh)
  // ---------------------------------------------------------------------------
  const PETAL_INSTANCES = 190;
  const floatingPetalGeo = createCurvedPetalGeometry(0.42, 0.18);
  const floatingPetalMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xd92652,
    emissiveIntensity: 0.45,
    roughness: 0.35,
    metalness: 0.08,
    side: THREE.DoubleSide
  });

  const petalField = new THREE.InstancedMesh(floatingPetalGeo, floatingPetalMat, PETAL_INSTANCES);
  const petalData = [];
  const dummy = new THREE.Object3D();
  const tempColor = new THREE.Color();

  for (let i = 0; i < PETAL_INSTANCES; i++) {
    const theta = Math.random() * Math.PI * 2;
    const radius = 5.5 + Math.random() * 21;
    petalData.push({
      radius,
      theta,
      y: (Math.random() - 0.5) * 19,
      speedY: 0.25 + Math.random() * 0.55,
      orbitSpeed: (Math.random() * 0.18 + 0.05) * (i % 2 === 0 ? 1 : -1),
      rotX: Math.random() * Math.PI * 2,
      rotY: Math.random() * Math.PI * 2,
      rotZ: Math.random() * Math.PI * 2,
      spinX: (Math.random() - 0.5) * 1.4,
      spinY: (Math.random() - 0.5) * 1.4,
      scale: 0.65 + Math.random() * 1.1
    });

    const hueRoll = Math.random();
    if (hueRoll < 0.45) tempColor.set("#c91d4a");
    else if (hueRoll < 0.78) tempColor.set("#ff6e93");
    else if (hueRoll < 0.92) tempColor.set("#ffd4df");
    else tempColor.set("#f7d488");
    petalField.setColorAt(i, tempColor);
  }
  petalField.instanceColor.needsUpdate = true;
  scene.add(petalField);

  // Deep-space golden stardust halo
  const starCount = 1200;
  const starPos = new Float32Array(starCount * 3);
  const starCol = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 18 + Math.random() * 44;
    const th = Math.random() * Math.PI * 2;
    const ph = Math.acos(2 * Math.random() - 1);
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph);
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);

    const sc = Math.random() < 0.55 ? new THREE.Color("#f6d591") : new THREE.Color("#ffbfd0");
    starCol[i * 3] = sc.r;
    starCol[i * 3 + 1] = sc.g;
    starCol[i * 3 + 2] = sc.b;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
  const starMat = new THREE.PointsMaterial({
    size: 0.16,
    vertexColors: true,
    transparent: true,
    opacity: 0.72,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const starField = new THREE.Points(starGeo, starMat);
  scene.add(starField);

  // ---------------------------------------------------------------------------
  // 4. GPU-ACCELERATED GLSL MORPHING 3D PARTICLE SCULPTURE (22,000 POINTS!)
  // ---------------------------------------------------------------------------
  const vertexShader = /* glsl */ `
    attribute vec3 aTarget;
    attribute vec3 aColorA;
    attribute vec3 aColorB;
    attribute float aSize;
    attribute float aSeed;

    uniform float uTime;
    uniform float uMorph;
    uniform float uBeat;
    uniform float uPixelRatio;

    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      // Smooth cubic ease
      float t = uMorph * uMorph * (3.0 - 2.0 * uMorph);
      vec3 pos = mix(position, aTarget, t);

      // Dramatic swirling curl turbulence during morph transitions
      float swirl = sin(t * 3.14159265);
      float angle = swirl * (2.6 + aSeed * 1.9);
      float cs = cos(angle);
      float sn = sin(angle);
      pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;
      pos += vec3(
        sin(uTime * 1.8 + aSeed * 14.0),
        cos(uTime * 1.5 + aSeed * 11.0),
        sin(uTime * 1.3 + aSeed * 19.0)
      ) * swirl * 2.4;

      // Subtle living breathing motion + heartbeat pulse
      pos *= uBeat;
      pos.y += sin(uTime * 1.2 + aSeed * 6.28) * 0.08;
      pos.x += cos(uTime * 0.9 + aSeed * 6.28) * 0.05;

      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      gl_Position = projectionMatrix * mvPosition;

      float dist = max(1.0, -mvPosition.z);
      gl_PointSize = clamp(aSize * uPixelRatio * (185.0 / dist), 1.5, 42.0);

      vColor = mix(aColorA, aColorB, t);
      float twinkle = 0.8 + 0.2 * sin(uTime * 3.0 + aSeed * 31.4);
      vAlpha = twinkle;
    }
  `;

  const fragmentShader = /* glsl */ `
    varying vec3 vColor;
    varying float vAlpha;

    void main() {
      vec2 uv = gl_PointCoord - vec2(0.5);
      float d = length(uv);
      if (d > 0.5) discard;

      // Soft luminous flower-spark core with crisp center glow
      float glow = pow(max(0.0, 1.0 - d * 2.0), 2.15);
      vec3 finalCol = mix(vColor, vec3(1.0, 0.96, 0.9), smoothstep(0.22, 0.0, d) * 0.72);
      gl_FragColor = vec4(finalCol, glow * vAlpha * 0.92);
    }
  `;

  const morphMat = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uBeat: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) }
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });

  // Shape generators returning { positions: Float32Array, colors: Float32Array }
  function sampleTextShape3D(rawText, paletteMode = "crimson") {
    const text = (rawText || "NITHYASHREE").trim().toUpperCase();
    const off = document.createElement("canvas");
    const ow = 1024;
    const oh = 360;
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
    if (words.length >= 3) lines = [words[0], words[1], words.slice(2).join(" ")];
    else if (words.length === 2 && text.length > 9) lines = [words[0], words[1]];
    else lines = [text];

    const baseSize = lines.length === 3 ? 112 : lines.length === 2 ? 142 : 158;
    g.font = `900 ${baseSize}px Inter, Arial Black, sans-serif`;
    const maxW = Math.max(...lines.map((l) => g.measureText(l).width));
    const fontSize = maxW > ow - 70 ? Math.floor(baseSize * ((ow - 70) / maxW)) : baseSize;
    g.font = `900 ${fontSize}px Inter, Arial Black, sans-serif`;

    const gap = fontSize * 0.96;
    const startY = oh / 2 - ((lines.length - 1) * gap) / 2;
    lines.forEach((line, i) => g.fillText(line, ow / 2, startY + i * gap));

    const data = g.getImageData(0, 0, ow, oh).data;
    const valid = [];
    for (let y = 0; y < oh; y += 3) {
      for (let x = 0; x < ow; x += 3) {
        if (data[(y * ow + x) * 4] > 140) valid.push([x, y]);
      }
    }

    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const col = new THREE.Color();

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i < PARTICLE_COUNT * 0.94 && valid.length) {
        const pick = valid[Math.floor(Math.random() * valid.length)];
        const wx = ((pick[0] - ow / 2) / ow) * 19.5 + (Math.random() - 0.5) * 0.14;
        const wy = -((pick[1] - oh / 2) / oh) * 7.1 - 0.5 + (Math.random() - 0.5) * 0.14;
        const wz = (Math.random() - 0.5) * 1.45;
        positions[i * 3] = wx;
        positions[i * 3 + 1] = wy;
        positions[i * 3 + 2] = wz;

        const r = Math.random();
        if (paletteMode === "gold") {
          if (r < 0.35) col.set("#f7d58b");
          else if (r < 0.7) col.set("#ff89a6");
          else col.set("#fff4eb");
        } else {
          if (r < 0.34) col.set("#e62458");
          else if (r < 0.68) col.set("#ff6e93");
          else if (r < 0.9) col.set("#ffd1de");
          else col.set("#ffe8b0");
        }
      } else {
        // Orbiting halo sparks around the text
        const a = Math.random() * Math.PI * 2;
        const rad = 6 + Math.random() * 8;
        positions[i * 3] = Math.cos(a) * rad;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 8;
        positions[i * 3 + 2] = Math.sin(a) * rad * 0.6;
        col.set("#ffd98f");
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    return { positions, colors };
  }

  // True 3D parametric volumetric heart sculpture
  function sampleHeartShape3D() {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const col = new THREE.Color();

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      if (i < PARTICLE_COUNT * 0.9) {
        const t = Math.random() * Math.PI * 2;
        const shell = Math.pow(Math.random(), 0.38);
        const hx = 16 * Math.pow(Math.sin(t), 3) * shell;
        const hy = (
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        ) * shell;

        // Smooth rounded 3D front/back heart volume
        const thickness = Math.sqrt(Math.max(0, 1 - shell * shell * 0.72)) * 4.4;
        const z = (Math.random() < 0.5 ? 1 : -1) * thickness * (0.35 + Math.random() * 0.65);

        positions[i * 3] = hx * 0.42;
        positions[i * 3 + 1] = hy * 0.42 - 0.5;
        positions[i * 3 + 2] = z * 0.88;

        const r = Math.random();
        if (shell > 0.82) col.set(r < 0.4 ? "#ffd6e2" : "#ff4575");
        else if (r < 0.35) col.set("#c91442");
        else if (r < 0.72) col.set("#ff4f7f");
        else if (r < 0.9) col.set("#ff9eb8");
        else col.set("#ffe6a8");
      } else {
        // Golden orbital ring around the heart
        const a = Math.random() * Math.PI * 2;
        const r = 7.4 + (Math.random() - 0.5) * 0.8;
        positions[i * 3] = Math.cos(a) * r;
        positions[i * 3 + 1] = Math.sin(a * 2) * 0.8 - 0.6;
        positions[i * 3 + 2] = Math.sin(a) * r;
        col.set("#f7d58b");
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    return { positions, colors };
  }

  // 3D Mathematical Blooming Lotus Rose OR Uploaded Photo 3D Relief Portrait
  function sampleLotusOrPortrait3D() {
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const colors = new Float32Array(PARTICLE_COUNT * 3);
    const col = new THREE.Color();

    if (customPhotoImg) {
      const off = document.createElement("canvas");
      const grid = 148;
      off.width = grid;
      off.height = grid;
      const g = off.getContext("2d");
      const side = Math.min(customPhotoImg.width, customPhotoImg.height);
      const sx = (customPhotoImg.width - side) / 2;
      const sy = (customPhotoImg.height - side) / 2;
      g.drawImage(customPhotoImg, sx, sy, side, side, 0, 0, grid, grid);
      const data = g.getImageData(0, 0, grid, grid).data;

      let ptr = 0;
      let attempts = 0;
      while (ptr < PARTICLE_COUNT && attempts < PARTICLE_COUNT * 6) {
        attempts++;
        const x = Math.floor(Math.random() * grid);
        const y = Math.floor(Math.random() * grid);
        const nx = (x / grid - 0.5) * 2;
        const ny = (y / grid - 0.5) * 2;
        if (Math.hypot(nx, ny) > 0.96) continue;

        const idx = (y * grid + x) * 4;
        const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;
        if (Math.random() > lum * 0.92 + 0.12) continue;

        positions[ptr * 3] = nx * 6.5;
        positions[ptr * 3 + 1] = -ny * 6.5 - 0.4;
        positions[ptr * 3 + 2] = (lum - 0.35) * 3.4;

        // Rose-tinted luminous portrait grading
        col.setRGB(
          Math.min(1, lum * 1.15 + 0.18),
          Math.min(1, lum * 0.85 + 0.08),
          Math.min(1, lum * 0.9 + 0.12)
        );
        colors[ptr * 3] = col.r;
        colors[ptr * 3 + 1] = col.g;
        colors[ptr * 3 + 2] = col.b;
        ptr++;
      }
      return { positions, colors };
    }

    // Mathematical 3D Blooming Rose / Lotus Surface
    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const u = (i / PARTICLE_COUNT) * Math.PI * 22;
      const v = i / PARTICLE_COUNT;
      const petalMod = 0.55 + 0.45 * Math.sin(u * 5.0 / 22.0 * Math.PI * 2);
      const r = Math.sqrt(v) * 7.2 * (0.72 + 0.34 * Math.cos(u * 0.25));
      const height = (1.0 - v) * 3.2 - Math.cos(r * 0.9) * 1.25 + petalMod * 0.85;

      positions[i * 3] = Math.cos(u) * r;
      positions[i * 3 + 1] = height - 1.4;
      positions[i * 3 + 2] = Math.sin(u) * r;

      if (v < 0.14) col.set("#fff0bf");
      else if (v < 0.36) col.set("#ffd1df");
      else if (v < 0.68) col.set("#ff5e8a");
      else col.set("#b3123f");

      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    return { positions, colors };
  }

  let shapeLibrary = [];
  let particleSystem = null;
  let particleGeo = null;

  function buildAllShapes() {
    shapeLibrary = [
      sampleTextShape3D(config.titleText, "crimson"),
      sampleHeartShape3D(),
      sampleLotusOrPortrait3D(),
      sampleTextShape3D(config.closingText, "gold"),
      sampleTextShape3D("MY FAV PERSON", "crimson")
    ];

    if (!particleGeo) {
      particleGeo = new THREE.BufferGeometry();
      const seeds = new Float32Array(PARTICLE_COUNT);
      const sizes = new Float32Array(PARTICLE_COUNT);
      for (let i = 0; i < PARTICLE_COUNT; i++) {
        seeds[i] = Math.random();
        sizes[i] = 0.2 + Math.random() * 0.42;
      }

      particleGeo.setAttribute("position", new THREE.BufferAttribute(shapeLibrary[0].positions.slice(), 3));
      particleGeo.setAttribute("aTarget", new THREE.BufferAttribute(shapeLibrary[0].positions.slice(), 3));
      particleGeo.setAttribute("aColorA", new THREE.BufferAttribute(shapeLibrary[0].colors.slice(), 3));
      particleGeo.setAttribute("aColorB", new THREE.BufferAttribute(shapeLibrary[0].colors.slice(), 3));
      particleGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
      particleGeo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

      particleSystem = new THREE.Points(particleGeo, morphMat);
      scene.add(particleSystem);
    } else {
      const targetShape = shapeLibrary[currentScene];
      particleGeo.attributes.position.array.set(targetShape.positions);
      particleGeo.attributes.aTarget.array.set(targetShape.positions);
      particleGeo.attributes.aColorA.array.set(targetShape.colors);
      particleGeo.attributes.aColorB.array.set(targetShape.colors);
      particleGeo.attributes.position.needsUpdate = true;
      particleGeo.attributes.aTarget.needsUpdate = true;
      particleGeo.attributes.aColorA.needsUpdate = true;
      particleGeo.attributes.aColorB.needsUpdate = true;
      morphMat.uniforms.uMorph.value = 0;
    }

    brandTag.textContent = config.herName.trim()
      ? `FOR ${config.herName.trim().toUpperCase()}`
      : "FOR MY FAV PERSON";
    buildCodeStream();
  }

  function startMorphTo(targetIdx) {
    const dest = (targetIdx + SCENE_COUNT) % SCENE_COUNT;
    if (dest === currentScene && !morphing) return;

    const fromShape = shapeLibrary[currentScene];
    const toShape = shapeLibrary[dest];

    particleGeo.attributes.position.array.set(fromShape.positions);
    particleGeo.attributes.aColorA.array.set(fromShape.colors);
    particleGeo.attributes.aTarget.array.set(toShape.positions);
    particleGeo.attributes.aColorB.array.set(toShape.colors);

    particleGeo.attributes.position.needsUpdate = true;
    particleGeo.attributes.aColorA.needsUpdate = true;
    particleGeo.attributes.aTarget.needsUpdate = true;
    particleGeo.attributes.aColorB.needsUpdate = true;

    nextScene = dest;
    morphing = true;
    phaseElapsed = 0;
    morphMat.uniforms.uMorph.value = 0;
    advanceQuote();
  }

  // ---------------------------------------------------------------------------
  // 5. UI, QUOTES, POETIC CODE STREAM & AMBIENT AUDIO
  // ---------------------------------------------------------------------------
  function getSceneLabel(idx) {
    if (idx === 0) return config.titleText.toUpperCase();
    if (idx === 1) return "3D HEART";
    if (idx === 2) return customPhotoImg ? "3D PORTRAIT" : "3D LOTUS ROSE";
    if (idx === 3) return config.closingText.toUpperCase();
    return "MY FAV PERSON";
  }

  function buildDots() {
    sceneDotsEl.innerHTML = "";
    for (let i = 0; i < SCENE_COUNT; i++) {
      const btn = document.createElement("button");
      btn.className = "scene-dot" + (i === currentScene ? " active" : "");
      btn.setAttribute("aria-label", `Go to scene ${i + 1}`);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        startMorphTo(i);
      });
      sceneDotsEl.appendChild(btn);
    }
  }

  function updateDots() {
    sceneDotsEl.querySelectorAll(".scene-dot").forEach((d, i) => {
      d.classList.toggle("active", i === (morphing ? nextScene : currentScene));
    });
    sceneLabel.textContent = getSceneLabel(morphing ? nextScene : currentScene);
  }

  function showQuote(idx) {
    const list = config.quotes.length ? config.quotes : DEFAULT_QUOTES;
    const line = list[idx % list.length].replaceAll("{{name}}", config.herName.trim() || "you");
    quotePill.classList.add("fading");
    setTimeout(() => {
      quoteTag.textContent = config.herName.trim()
        ? `FOR ${config.herName.trim().toUpperCase()}`
        : "GOOD VIBES";
      quoteText.textContent = `“${line}”`;
      quotePill.classList.remove("fading");
    }, 280);
  }

  function advanceQuote() {
    quoteIndex = (quoteIndex + 1) % Math.max(1, config.quotes.length);
    quoteTimer = 0;
    showQuote(quoteIndex);
  }

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function buildCodeStream() {
    const fnName = (config.herName.trim() || "favorite_person")
      .toLowerCase()
      .replace(/[^a-z0-9_]+/g, "_");

    const lines = [
      `# --- real-time WebGL + GLSL + UnrealBloomPass`,
      `def ${fnName}():`,
      `    particles = 22000`,
      `    bloom = UnrealBloomPass(strength=0.92)`,
      `    return morph("${config.titleText.toUpperCase()}", glow=GOLD)`,
      ``,
      `# --- 3D volumetric heart with living pulse`,
      `def heart_3d(t, shell):`,
      `    x = 16 * sin(t) ** 3 * shell`,
      `    y = 13*cos(t) - 5*cos(2*t) - 2*cos(3*t)`,
      `    return bloom_volume(x, y, z=depth(shell))`,
      ``,
      `# --- why I genuinely like you`,
      `def good_vibes():`,
      `    return [`,
      `        "your laugh fixes heavy days",`,
      `        "talking to you feels effortless",`,
      `        "calm energy wherever you go",`,
      `    ]`,
      ``,
      `# --- no proposal, just pure honesty`,
      `while True:`,
      `    camera.orbit(target="${fnName}")`,
      `    particles.morph(into=hero_lotus)`,
      `    whisper("${config.closingText.toUpperCase()}")`
    ];

    const hi = (text) => {
      if (text.trim().startsWith("#")) return `<span class="tok-cm">${escapeHtml(text)}</span>`;
      return escapeHtml(text)
        .replace(/\b(def|for|in|return|while|True|False)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/(&quot;[^&]*&quot;|"[^"]*")/g, '<span class="tok-str">$1</span>')
        .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>')
        .replace(/\b([a-z_][a-z0-9_]*)(?=\()/gi, '<span class="tok-fn">$1</span>');
    };

    const doubled = [...lines, "", ...lines];
    codeStream.innerHTML = doubled
      .map((l, i) => `<span class="tok-ln">${String((i % lines.length) + 1).padStart(2, "0")}</span>${hi(l)}`)
      .join("\n");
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
  // 6. MAIN 60FPS WEBGL RENDER LOOP WITH CINEMATIC CAMERA & BLOOM
  // ---------------------------------------------------------------------------
  const clock = new THREE.Clock();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    if (!paused) {
      elapsed += dt;
      morphMat.uniforms.uTime.value = elapsed;

      if (started) {
        phaseElapsed += dt * 1000;
        quoteTimer += dt * 1000;
        if (quoteTimer > 5200) advanceQuote();
      }

      if (morphing) {
        const p = Math.min(1, phaseElapsed / MORPH_MS);
        morphMat.uniforms.uMorph.value = p;
        // Dramatic cinematic bloom spike during morph!
        bloomPass.strength = 0.9 + Math.sin(p * Math.PI) * 0.72;
        if (p >= 1) {
          currentScene = nextScene;
          morphing = false;
          phaseElapsed = 0;
          morphMat.uniforms.uMorph.value = 0;
          const cur = shapeLibrary[currentScene];
          particleGeo.attributes.position.array.set(cur.positions);
          particleGeo.attributes.aColorA.array.set(cur.colors);
          particleGeo.attributes.position.needsUpdate = true;
          particleGeo.attributes.aColorA.needsUpdate = true;
          updateDots();
        }
      } else {
        bloomPass.strength = 0.88 + Math.sin(elapsed * 1.6) * 0.08;
        if (started && phaseElapsed >= SCENE_HOLD_MS) {
          startMorphTo(currentScene + 1);
          updateDots();
        }
      }

      // Scrolling poetic code
      codeScrollY += dt * 17;
      const halfH = codeStream.scrollHeight / 2;
      if (halfH > 0 && codeScrollY >= halfH) codeScrollY -= halfH;
      codeStream.style.transform = `translateY(-${codeScrollY}px)`;
    }

    // Heartbeat shader pulse on Scene 1
    const beat = (currentScene === 1 || (morphing && nextScene === 1))
      ? 1 + Math.pow(Math.max(0, Math.sin(elapsed * 3.1)), 6) * 0.085
      : 1;
    morphMat.uniforms.uBeat.value = beat;

    // Animate 3D Hero Lotus flower
    heroFlower.position.y = 5.0 + Math.sin(elapsed * 1.15) * 0.25;
    heroFlower.rotation.y = elapsed * 0.22;
    stamenGroup.rotation.y = -elapsed * 0.14;

    // Animate floating 3D tumbling petals
    for (let i = 0; i < PETAL_INSTANCES; i++) {
      const d = petalData[i];
      if (!paused) {
        d.theta += d.orbitSpeed * dt;
        d.y += d.speedY * dt;
        if (d.y > 10.5) d.y = -9.5;
        d.rotX += d.spinX * dt;
        d.rotY += d.spinY * dt;
      }
      dummy.position.set(Math.cos(d.theta) * d.radius, d.y, Math.sin(d.theta) * d.radius);
      dummy.rotation.set(d.rotX, d.rotY, d.rotZ);
      dummy.scale.setScalar(d.scale);
      dummy.updateMatrix();
      petalField.setMatrixAt(i, dummy.matrix);
    }
    petalField.instanceMatrix.needsUpdate = true;

    starField.rotation.y = elapsed * 0.018;

    // Smooth auto-orbit cinematic camera (yields gracefully if user drags!)
    if (dragCooldown > 0) dragCooldown -= dt;
    if (!isUserDragging && dragCooldown <= 0 && !paused) {
      const active = morphing ? nextScene : currentScene;
      const targetR = active === 1 ? 18.5 : active === 2 ? 19.5 : 21.8;
      const sweepSpeed = active === 1 ? 0.28 : 0.18;
      const az = Math.sin(elapsed * sweepSpeed) * 0.65;
      const elev = active === 2 ? 4.8 + Math.sin(elapsed * 0.25) * 1.2 : 1.6 + Math.cos(elapsed * 0.22) * 1.4;

      const gx = Math.sin(az) * targetR;
      const gz = Math.cos(az) * targetR;
      camera.position.x += (gx - camera.position.x) * dt * 1.3;
      camera.position.y += (elev - camera.position.y) * dt * 1.3;
      camera.position.z += (gz - camera.position.z) * dt * 1.3;
    }

    controls.update();
    composer.render();
  }

  // ---------------------------------------------------------------------------
  // 7. EVENTS & CUSTOMIZE DRAWER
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

  startBtn.addEventListener("click", () => {
    started = true;
    introOverlay.classList.add("hidden");
    showQuote(0);
    startAmbientAudio();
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
        photoStatus.textContent = `Loaded: ${file.name} (3D Portrait ready!)`;
        shapeLibrary[2] = sampleLotusOrPortrait3D();
        startMorphTo(2);
        updateDots();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  clearPhotoBtn.addEventListener("click", () => {
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using 3D mathematical lotus rose";
    shapeLibrary[2] = sampleLotusOrPortrait3D();
    updateDots();
  });

  applyBtn.addEventListener("click", () => {
    config.herName = nameInput.value.trim();
    config.titleText = titleInput.value.trim() || DEFAULT_CONFIG.titleText;
    config.closingText = closingInput.value.trim() || DEFAULT_CONFIG.closingText;
    const cleaned = quotesInput.value.split("\n").map((s) => s.trim()).filter(Boolean);
    config.quotes = cleaned.length ? cleaned : [...DEFAULT_QUOTES];
    saveConfig();
    buildAllShapes();
    updateDots();
    showQuote(0);
    closeDrawer();
  });

  resetBtn.addEventListener("click", () => {
    config = { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using 3D mathematical lotus rose";
    saveConfig();
    nameInput.value = config.herName;
    titleInput.value = config.titleText;
    closingInput.value = config.closingText;
    quotesInput.value = config.quotes.join("\n");
    buildAllShapes();
    updateDots();
    showQuote(0);
  });

  window.addEventListener("keydown", (e) => {
    if (customizeDrawer.classList.contains("open")) {
      if (e.key === "Escape") closeDrawer();
      return;
    }
    if (e.key === "ArrowRight") {
      startMorphTo(currentScene + 1);
      updateDots();
    } else if (e.key === "ArrowLeft") {
      startMorphTo(currentScene - 1);
      updateDots();
    } else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      pauseIcon.textContent = paused ? "▶" : "❚❚";
      pauseBtn.classList.toggle("active", paused);
    }
  });

  window.addEventListener("resize", () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    morphMat.uniforms.uPixelRatio.value = Math.min(window.devicePixelRatio || 1, 2);
  });

  // Boot
  buildDots();
  buildAllShapes();
  updateDots();
  showQuote(0);
  animate();
})();
