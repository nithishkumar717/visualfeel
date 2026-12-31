(() => {
  "use strict";

  const STORAGE_KEY = "fav_person_flowers_v2";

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

  const SCENE_COUNT = 5;
  const SCENE_HOLD_MS = 6200;
  const DIVE_MS = 2250;

  // Color palettes for layered flower sprites
  const PALETTES = [
    { outer: "#4f0618", mid: "#8c1030", inner: "#d92b56", core: "#ffcf7f" }, // deep velvet crimson
    { outer: "#7a0c28", mid: "#c21b45", inner: "#f54d77", core: "#ffe6ad" }, // ruby rose
    { outer: "#9e1f40", mid: "#e0486c", inner: "#ff85a2", core: "#fff0c4" }, // rose coral
    { outer: "#bf5873", mid: "#f090aa", inner: "#ffd3de", core: "#fff8db" }, // soft blush
    { outer: "#c8868f", mid: "#f5ccd2", inner: "#fff4f6", core: "#ffd980" }, // ivory cream
    { outer: "#c28d40", mid: "#f2cb7a", inner: "#fff0ba", core: "#ffffff" }  // warm champagne gold
  ];

  // DOM references
  const canvas = document.getElementById("sceneCanvas");
  const ctx = canvas.getContext("2d");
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
  const brandTagEl = document.querySelector(".brand-tag");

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
  let width = 0;
  let height = 0;
  let dpr = 1;
  let sharpSprites = [];
  let bokehSprites = [];
  let scenes = [[], [], [], [], []];
  let customPhotoImg = null;
  let starField = [];
  let vortexPetals = [];
  let warpStreaks = [];
  let fiberThreads = [];

  let currentScene = 0;
  let phase = "hold"; // "hold" | "dive"
  let phaseElapsed = 0;
  let totalTime = 0;
  let lastFrame = 0;
  let paused = false;
  let started = false;

  let quoteIndex = 0;
  let quoteTimer = 0;
  let codeScrollY = 0;

  // Interactive mouse / touch parallax targets
  let pointerX = 0;
  let pointerY = 0;
  let smoothPointerX = 0;
  let smoothPointerY = 0;

  // Ambient Web Audio state
  let audioCtx = null;
  let audioEnabled = false;
  let chimeTimer = null;

  // Hide customize button if ?view=1
  const params = new URLSearchParams(window.location.search);
  if (params.get("view") === "1") {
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

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  // Generate sharp focal flower sprites + soft out-of-focus bokeh sprites
  function createSprites() {
    const size = 96;
    const half = size / 2;

    sharpSprites = PALETTES.map((pal, idx) => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const g = c.getContext("2d");

      const glow = g.createRadialGradient(half, half, 4, half, half, half);
      glow.addColorStop(0, pal.inner + "66");
      glow.addColorStop(0.5, pal.mid + "26");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(half, half, half, 0, Math.PI * 2);
      g.fill();

      const outerCount = 8 + (idx % 2);
      for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2;
        g.save();
        g.translate(half, half);
        g.rotate(angle);
        const pg = g.createLinearGradient(0, -4, 0, -35);
        pg.addColorStop(0, pal.outer);
        pg.addColorStop(0.55, pal.mid);
        pg.addColorStop(1, pal.inner);
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -19, 9.2, 16.5, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      const innerCount = 6;
      for (let i = 0; i < innerCount; i++) {
        const angle = (i / innerCount) * Math.PI * 2 + 0.42;
        g.save();
        g.translate(half, half);
        g.rotate(angle);
        const pg = g.createLinearGradient(0, -2, 0, -23);
        pg.addColorStop(0, pal.mid);
        pg.addColorStop(0.68, pal.inner);
        pg.addColorStop(1, "#fff8f6");
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -11.5, 6.2, 11.2, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      const cg = g.createRadialGradient(half, half, 1, half, half, 8.5);
      cg.addColorStop(0, "#ffffff");
      cg.addColorStop(0.42, pal.core);
      cg.addColorStop(1, pal.outer + "00");
      g.fillStyle = cg;
      g.beginPath();
      g.arc(half, half, 8.5, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = "#fff6d8";
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        g.beginPath();
        g.arc(half + Math.cos(a) * 4.8, half + Math.sin(a) * 4.8, 1.15, 0, Math.PI * 2);
        g.fill();
      }

      return c;
    });

    bokehSprites = PALETTES.map((pal) => {
      const c = document.createElement("canvas");
      c.width = 64;
      c.height = 64;
      const g = c.getContext("2d");
      const bg = g.createRadialGradient(32, 32, 2, 32, 32, 32);
      bg.addColorStop(0, pal.inner + "99");
      bg.addColorStop(0.45, pal.mid + "55");
      bg.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = bg;
      g.beginPath();
      g.arc(32, 32, 32, 0, Math.PI * 2);
      g.fill();
      return c;
    });
  }

  function makePoint3D(x, y, z, size, spriteIdx, alpha = 1) {
    return {
      x,
      y,
      z,
      baseX: x,
      baseY: y,
      baseZ: z,
      size,
      spriteIdx,
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.35, 0.35),
      phase: rand(0, Math.PI * 2),
      alpha,
      drift: rand(2.2, 6.2)
    };
  }

  // Build 3D extruded floral text (front + depth layers)
  function buildTextScene3D(rawText, paletteBias = "crimson") {
    const text = (rawText || "NITHYASHREE").trim().toUpperCase();
    const off = document.createElement("canvas");
    const ow = 980;
    const oh = 400;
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
    if (words.length >= 3) {
      lines = [words[0], words[1], words.slice(2).join(" ")];
    } else if (words.length === 2 && text.length > 9) {
      lines = [words[0], words[1]];
    } else {
      lines = [text];
    }

    const baseSize = lines.length === 3 ? 112 : lines.length === 2 ? 148 : 168;
    g.font = `900 ${baseSize}px Inter, Arial Black, sans-serif`;
    const maxW = Math.max(...lines.map((l) => g.measureText(l).width));
    const fontSize = maxW > ow - 70 ? Math.floor(baseSize * ((ow - 70) / maxW)) : baseSize;
    g.font = `900 ${fontSize}px Inter, Arial Black, sans-serif`;

    const gap = fontSize * 0.98;
    const startY = oh / 2 - ((lines.length - 1) * gap) / 2;
    lines.forEach((line, i) => g.fillText(line, ow / 2, startY + i * gap));

    const data = g.getImageData(0, 0, ow, oh).data;
    const step = lines.length === 3 ? 11 : 12;
    const points = [];
    const worldScale = 0.72;

    for (let y = 0; y < oh; y += step) {
      for (let x = 0; x < ow; x += step) {
        if (data[(y * ow + x) * 4] > 140) {
          const isEdge = y > step && data[((y - step) * ow + x) * 4] < 90;
          const wx = (x - ow / 2) * worldScale + rand(-2.5, 2.5);
          const wy = (y - oh / 2) * worldScale - 18 + rand(-2.5, 2.5);

          // Front sculptural relief layer
          const wz = rand(-22, 26);
          let spriteIdx;
          if (isEdge && Math.random() < 0.5) {
            spriteIdx = Math.random() < 0.55 ? 4 : 5;
          } else if (paletteBias === "warm") {
            const r = Math.random();
            spriteIdx = r < 0.25 ? 5 : r < 0.55 ? 3 : r < 0.8 ? 2 : 1;
          } else {
            const r = Math.random();
            spriteIdx = r < 0.28 ? 0 : r < 0.56 ? 1 : r < 0.78 ? 2 : r < 0.92 ? 3 : 4;
          }

          points.push(makePoint3D(wx, wy, wz, rand(17, 27), spriteIdx, 1));

          // Extruded dark back-volume petal on 25% of samples for real 3D thickness
          if (Math.random() < 0.26) {
            points.push(makePoint3D(wx, wy, wz - rand(28, 52), rand(18, 28), 0, 0.78));
          }
        }
      }
    }

    // Orbiting blossom halo around the text
    for (let i = 0; i < 80; i++) {
      const a = rand(0, Math.PI * 2);
      const r = rand(240, 440);
      points.push(
        makePoint3D(
          Math.cos(a) * r,
          Math.sin(a) * r * 0.52 - 20,
          rand(-220, 180),
          rand(10, 20),
          i % 4 === 0 ? 5 : i % 2 === 0 ? 4 : 2,
          0.72
        )
      );
    }

    return points;
  }

  // True volumetric 3D floral beating heart (front & back thickness!)
  function buildVolumetricHeart3D() {
    const points = [];
    const scale = 12.6;
    const rings = 11;

    for (let r = 0; r < rings; r++) {
      const f = 1 - r / rings;
      const samples = Math.floor(145 * (0.32 + f * 0.85));

      // Dome thickness peaks in the heart center and tapers at the edge
      const thickness = Math.sqrt(Math.max(0.02, 1 - f * f * 0.88)) * 96;

      for (let i = 0; i < samples; i++) {
        const t = (i / samples) * Math.PI * 2 + rand(-0.02, 0.02);
        const hx = 16 * Math.pow(Math.sin(t), 3) * f;
        const hy = -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        ) * f;

        const wx = hx * scale + rand(-4, 4);
        const wy = hy * scale - 24 + rand(-4, 4);

        const highlight = hx < 3.5 && hy < -1 && f > 0.35;
        let spriteIdx;
        if (highlight && Math.random() < 0.6) spriteIdx = Math.random() < 0.4 ? 4 : 3;
        else if (f > 0.84) spriteIdx = Math.random() < 0.5 ? 0 : 1;
        else {
          const roll = Math.random();
          spriteIdx = roll < 0.28 ? 0 : roll < 0.6 ? 1 : roll < 0.84 ? 2 : 3;
        }

        // Front hemisphere bloom
        points.push(makePoint3D(wx, wy, thickness + rand(-10, 10), rand(18, 29), spriteIdx, 1));

        // Back hemisphere bloom for real 3D rotation depth
        if (i % 2 === 0) {
          points.push(
            makePoint3D(wx, wy, -thickness + rand(-10, 10), rand(17, 26), Math.max(0, spriteIdx - 1), 0.84)
          );
        }
      }
    }

    // Orbiting golden stardust ring around the heart
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const rad = 250 + rand(-14, 14);
      points.push(makePoint3D(Math.cos(a) * rad, Math.sin(a) * 58 - 10, Math.sin(a) * rad, rand(8, 14), 5, 0.72));
    }

    return points;
  }

  // Scene 3: 3D Rippling Celestial Flower Galaxy OR Uploaded Photo 3D Relief Portrait
  function buildGalaxyOrPortrait3D() {
    if (customPhotoImg) {
      const off = document.createElement("canvas");
      const grid = 48;
      off.width = grid;
      off.height = grid;
      const g = off.getContext("2d");

      const side = Math.min(customPhotoImg.width, customPhotoImg.height);
      const sx = (customPhotoImg.width - side) / 2;
      const sy = (customPhotoImg.height - side) / 2;
      g.drawImage(customPhotoImg, sx, sy, side, side, 0, 0, grid, grid);

      const data = g.getImageData(0, 0, grid, grid).data;
      const points = [];
      const span = 350;
      const cell = span / grid;

      for (let y = 0; y < grid; y++) {
        for (let x = 0; x < grid; x++) {
          const dx = (x - grid / 2) / (grid / 2);
          const dy = (y - grid / 2) / (grid / 2);
          const dist = Math.hypot(dx, dy);
          if (dist > 0.98) continue;

          const idx = (y * grid + x) * 4;
          const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;

          let spriteIdx;
          if (lum > 0.78) spriteIdx = 4;
          else if (lum > 0.6) spriteIdx = 3;
          else if (lum > 0.44) spriteIdx = 2;
          else if (lum > 0.26) spriteIdx = 1;
          else spriteIdx = 0;

          const alpha = dist > 0.8 ? Math.max(0.25, 1 - (dist - 0.8) * 3.8) : 1;
          // Bright facial features gently pop forward in Z
          const wz = (lum - 0.35) * 78;
          points.push(
            makePoint3D(
              (x - grid / 2) * cell,
              (y - grid / 2) * cell - 20,
              wz,
              11 + lum * 13,
              spriteIdx,
              alpha
            )
          );
        }
      }
      return points;
    }

    // Default: Stunning 3D tilted phyllotaxis flower galaxy
    const points = [];
    const goldenAngle = 2.399963229728653;
    const count = 640;

    for (let i = 0; i < count; i++) {
      const f = i / count;
      const r = Math.sqrt(f) * 280;
      const a = i * goldenAngle;
      const wave = Math.sin(f * Math.PI * 3.5) * 38;
      const wx = Math.cos(a) * r;
      const wy = Math.sin(a) * r * 0.66 - 24 + wave * 0.55;
      const wz = Math.sin(a * 2 + f * 4) * 52 + (1 - f) * 72;

      let spriteIdx;
      if (f < 0.12) spriteIdx = 5;
      else if (f < 0.28) spriteIdx = 4;
      else if (f < 0.52) spriteIdx = 3;
      else if (f < 0.76) spriteIdx = 2;
      else if (f < 0.91) spriteIdx = 1;
      else spriteIdx = 0;

      points.push(makePoint3D(wx, wy, wz, 11 + (1 - f) * 16, spriteIdx, 0.95));
    }

    return points;
  }

  function buildAllScenes() {
    scenes = [
      buildTextScene3D(config.titleText, "crimson"),
      buildVolumetricHeart3D(),
      buildGalaxyOrPortrait3D(),
      buildTextScene3D(config.closingText, "warm"),
      buildTextScene3D("MY FAV PERSON", "crimson")
    ];
    buildCodeStream();
    brandTagEl.textContent = config.herName.trim()
      ? `FOR ${config.herName.trim().toUpperCase()}`
      : "FOR MY FAV PERSON";
  }

  function initParticles() {
    starField = Array.from({ length: 140 }, () => ({
      x: rand(-760, 760),
      y: rand(-480, 480),
      z: rand(-420, 680),
      r: rand(1, 2.8),
      gold: Math.random() < 0.52,
      alpha: rand(0.2, 0.78),
      phase: rand(0, Math.PI * 2)
    }));

    vortexPetals = Array.from({ length: 110 }, () => ({
      angle: rand(0, Math.PI * 2),
      radius: rand(0.06, 1.05),
      speed: rand(0.6, 1.45),
      size: rand(20, 56),
      spriteIdx: Math.floor(rand(0, PALETTES.length))
    }));

    warpStreaks = Array.from({ length: 48 }, () => ({
      angle: rand(0, Math.PI * 2),
      dist: rand(0.05, 0.95),
      len: rand(40, 140),
      speed: rand(0.8, 1.8),
      gold: Math.random() < 0.55
    }));

    fiberThreads = Array.from({ length: 46 }, (_, i) => ({
      spread: (i / 45 - 0.5) * 2.1,
      heightMult: rand(1.15, 2.05),
      swayPhase: rand(0, Math.PI * 2),
      pulseOffset: rand(0, 1),
      pulseSpeed: rand(0.32, 0.72)
    }));
  }

  // True 3D perspective projection with yaw, pitch, roll & camera offset
  function project3D(x, y, z, cam) {
    let dx = x - cam.x;
    let dy = y - cam.y;
    let dz = z - cam.z;

    // Yaw (around Y axis)
    const cy = Math.cos(cam.yaw);
    const sy = Math.sin(cam.yaw);
    const rx = dx * cy - dz * sy;
    const rz1 = dx * sy + dz * cy;

    // Pitch (around X axis)
    const cp = Math.cos(cam.pitch);
    const sp = Math.sin(cam.pitch);
    const ry1 = dy * cp - rz1 * sp;
    const rz = dy * sp + rz1 * cp;

    // Reject points behind camera lens
    if (rz < 35) return null;

    const scale = cam.fov / rz;

    // Roll (around screen center)
    const cr = Math.cos(cam.roll);
    const sr = Math.sin(cam.roll);
    const sx = (rx * cr - ry1 * sr) * scale + width / 2;
    const sy2 = (rx * sr + ry1 * cr) * scale + height / 2;

    return { sx, sy: sy2, scale, rz };
  }

  // Volumetric rotating god-rays behind the glowing Hero Flower
  function drawVolumetricRays(cx, cy, radius, time, intensity = 1) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.globalCompositeOperation = "screen";

    const rayCount = 10;
    for (let i = 0; i < rayCount; i++) {
      const a = (i / rayCount) * Math.PI * 2 + time * 0.08;
      ctx.save();
      ctx.rotate(a);
      const rg = ctx.createLinearGradient(0, 0, radius * 4.2, 0);
      rg.addColorStop(0, `rgba(255, 224, 178, ${0.12 * intensity})`);
      rg.addColorStop(0.45, `rgba(255, 118, 152, ${0.05 * intensity})`);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(radius * 4.2, -52);
      ctx.lineTo(radius * 4.2, 52);
      ctx.lineTo(0, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  // Upgraded Hero Flower with travelling golden pulses climbing up each filament
  function drawHeroFlower(cx, cy, radius, time, boost = 1) {
    drawVolumetricRays(cx, cy, radius, time, boost);

    ctx.save();
    ctx.translate(cx, cy);

    const aura = ctx.createRadialGradient(0, 0, radius * 0.08, 0, 0, radius * 2.5);
    aura.addColorStop(0, `rgba(255, 246, 220, ${0.52 * boost})`);
    aura.addColorStop(0.32, `rgba(255, 134, 164, ${0.24 * boost})`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Upward curved glowing fiber-optic stamens
    for (const f of fiberThreads) {
      const sway = Math.sin(time * 1.4 + f.swayPhase) * 6;
      const tipX = f.spread * radius * 0.85 + sway;
      const tipY = -radius * f.heightMult * (0.68 + Math.cos(f.spread * 1.1) * 0.34);

      const lg = ctx.createLinearGradient(0, 0, tipX, tipY);
      lg.addColorStop(0, "rgba(255, 248, 224, 0.9)");
      lg.addColorStop(0.55, "rgba(255, 214, 145, 0.48)");
      lg.addColorStop(1, "rgba(255, 240, 200, 0.04)");

      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(f.spread * 5, 0);
      ctx.quadraticCurveTo(tipX * 0.38, tipY * 0.46, tipX, tipY);
      ctx.stroke();

      // Tip pearl
      ctx.fillStyle = "rgba(255, 250, 232, 0.95)";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 1.5, 0, Math.PI * 2);
      ctx.fill();

      // Animated light spark climbing up the filament
      const u = (time * f.pulseSpeed + f.pulseOffset) % 1;
      const qx = (1 - u) * (1 - u) * (f.spread * 5) + 2 * (1 - u) * u * (tipX * 0.38) + u * u * tipX;
      const qy = (1 - u) * (1 - u) * 0 + 2 * (1 - u) * u * (tipY * 0.46) + u * u * tipY;
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.sin(u * Math.PI) * 0.9})`;
      ctx.beginPath();
      ctx.arc(qx, qy, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered luminous lotus petals
    const layers = [
      { n: 13, rx: radius * 1.02, ry: radius * 0.36, color: "rgba(255, 196, 214, 0.8)" },
      { n: 9, rx: radius * 0.68, ry: radius * 0.28, color: "rgba(255, 242, 240, 0.94)" }
    ];
    layers.forEach((layer, li) => {
      for (let i = 0; i < layer.n; i++) {
        const a = (i / layer.n) * Math.PI * 2 + time * (li === 0 ? 0.16 : -0.2);
        ctx.save();
        ctx.rotate(a);
        ctx.scale(1, 0.4);
        const pg = ctx.createRadialGradient(0, -layer.rx * 0.42, 2, 0, -layer.rx * 0.5, layer.rx * 0.72);
        pg.addColorStop(0, "#ffffff");
        pg.addColorStop(0.48, layer.color);
        pg.addColorStop(1, "rgba(255, 120, 152, 0.08)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, -layer.rx * 0.54, layer.ry, layer.rx * 0.54, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    const core = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.32);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.55, "#ffe9b8");
    core.addColorStop(1, "rgba(255, 165, 185, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.32, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderBackdrop(time) {
    ctx.fillStyle = "#040002";
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2 + smoothPointerX * 28;
    const cy = height * 0.42 + smoothPointerY * 18;
    const pulse = 1 + Math.sin(time * 1.15) * 0.08;
    const r = Math.max(width, height) * 0.65 * pulse;

    const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, r);
    bg.addColorStop(0, "rgba(130, 18, 50, 0.38)");
    bg.addColorStop(0.42, "rgba(48, 6, 20, 0.28)");
    bg.addColorStop(1, "rgba(4, 0, 2, 0)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  function render3DStars(cam, time) {
    ctx.save();
    for (const s of starField) {
      const p = project3D(s.x, s.y + Math.sin(time * 0.35 + s.phase) * 18, s.z, cam);
      if (!p) continue;
      if (p.sx < -10 || p.sx > width + 10 || p.sy < -10 || p.sy > height + 10) continue;
      const rad = Math.max(0.6, s.r * p.scale * 1.1);
      const tw = 0.7 + 0.3 * Math.sin(time * 2.2 + s.phase);
      ctx.fillStyle = s.gold
        ? `rgba(246, 213, 145, ${s.alpha * tw})`
        : `rgba(255, 196, 214, ${s.alpha * tw * 0.85})`;
      ctx.beginPath();
      ctx.arc(p.sx, p.sy, rad, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Render depth-sorted 3D flower sculpture with simulated depth-of-field bokeh
  function renderSculpture3D(points, cam, globalAlpha, beatScale, time, rippleMode = false) {
    if (!points || !points.length || globalAlpha <= 0.01) return;

    const projected = [];
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      const wobbleX = Math.sin(time * 0.85 + pt.phase) * pt.drift;
      const wobbleY = Math.cos(time * 0.72 + pt.phase) * pt.drift * 0.65;
      const rippleZ = rippleMode ? Math.sin(time * 1.6 - Math.hypot(pt.x, pt.y) * 0.025) * 26 : 0;

      const wx = (pt.x + wobbleX) * beatScale;
      const wy = (pt.y + wobbleY) * beatScale;
      const wz = (pt.z + rippleZ) * beatScale;

      const pr = project3D(wx, wy, wz, cam);
      if (!pr) continue;
      projected.push({ pt, pr });
    }

    // Painter's algorithm: farthest flowers first
    projected.sort((a, b) => b.pr.rz - a.pr.rz);

    for (let i = 0; i < projected.length; i++) {
      const { pt, pr } = projected[i];
      const sz = pt.size * pr.scale;
      if (pr.sx + sz < 0 || pr.sx - sz > width || pr.sy + sz < 0 || pr.sy - sz > height) continue;

      // Simulated depth-of-field: focal plane near rz = 620
      const dofDist = Math.abs(pr.rz - 620);
      const useBokeh = dofDist > 340 || pr.rz < 260;
      const sprite = useBokeh ? bokehSprites[pt.spriteIdx] : sharpSprites[pt.spriteIdx];
      const shimmer = 0.86 + 0.14 * Math.sin(time * 2.2 + pt.phase);
      const depthFade = Math.min(1, Math.max(0.22, 1 - (pr.rz - 900) / 800));

      ctx.globalAlpha = Math.max(0, Math.min(1, globalAlpha * pt.alpha * shimmer * depthFade));
      ctx.save();
      ctx.translate(pr.sx, pr.sy);
      ctx.rotate(pt.rot + time * pt.rotSpeed);
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // Dramatic petal vortex + golden warp speed-streaks during camera dives
  function renderDiveVortex(progress) {
    const cx = width / 2;
    const cy = height * 0.43;
    const intensity = Math.sin(progress * Math.PI);

    ctx.save();
    // Golden speed streaks radiating from lens center
    for (const s of warpStreaks) {
      const d = (s.dist + progress * s.speed * 1.9) % 1.1;
      const r1 = Math.pow(d, 1.8) * Math.max(width, height) * 0.85;
      const r2 = r1 + s.len * (0.4 + d * 1.4);
      const a = s.angle + progress * 0.45;
      ctx.strokeStyle = s.gold
        ? `rgba(246, 213, 145, ${intensity * 0.55 * d})`
        : `rgba(255, 168, 192, ${intensity * 0.45 * d})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
      ctx.stroke();
    }

    // Swirling 3D petals blasting past camera lens
    for (const p of vortexPetals) {
      const depth = (p.radius + progress * p.speed * 2.0) % 1.28;
      const dist = Math.pow(depth, 2.0) * Math.max(width, height) * 0.96;
      const px = cx + Math.cos(p.angle + progress * 0.85) * dist;
      const py = cy + Math.sin(p.angle + progress * 0.85) * dist;
      const sz = p.size * (0.45 + depth * 2.4);

      const sprite = depth > 0.85 ? bokehSprites[p.spriteIdx] : sharpSprites[p.spriteIdx];
      ctx.globalAlpha = Math.min(0.95, depth * 1.35) * intensity;
      ctx.drawImage(sprite, px - sz / 2, py - sz / 2, sz, sz);
    }

    // Warm golden lens flare burst at peak dive
    const flash = Math.pow(intensity, 2.3) * 0.62;
    const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(width, height) * 0.62);
    fg.addColorStop(0, `rgba(255, 248, 228, ${flash})`);
    fg.addColorStop(0.42, `rgba(255, 168, 192, ${flash * 0.48})`);
    fg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Compute cinematic camera choreography for current scene
  function computeCamera(sceneIdx, tNorm, time) {
    const fov = Math.min(width, height) * 0.92;
    const px = smoothPointerX;
    const py = smoothPointerY;

    let cam = {
      x: 0,
      y: 0,
      z: -620,
      yaw: 0,
      pitch: 0,
      roll: 0,
      fov: Math.max(460, Math.min(fov, 760))
    };

    if (sceneIdx === 0) {
      // Sweeping push-in + gentle cinematic arc around NITHYASHREE
      cam.z = -740 + tNorm * 165;
      cam.yaw = Math.sin(tNorm * Math.PI - Math.PI / 2) * 0.28 + px * 0.22;
      cam.pitch = -0.06 + Math.sin(time * 0.5) * 0.03 + py * 0.12;
      cam.roll = Math.sin(time * 0.35) * 0.035;
    } else if (sceneIdx === 1) {
      // True 3D orbital sweep revealing the volumetric beating heart
      cam.z = -650 + Math.sin(tNorm * Math.PI) * 95;
      cam.yaw = Math.sin(time * 0.55) * 0.48 + px * 0.28;
      cam.pitch = Math.cos(time * 0.42) * 0.11 + py * 0.14;
      cam.roll = Math.sin(time * 0.3) * 0.04;
    } else if (sceneIdx === 2) {
      // Tilted sweeping flyover of the 3D Celestial Flower Galaxy / Portrait
      cam.z = -670 + tNorm * 120;
      cam.yaw = (customPhotoImg ? Math.sin(time * 0.4) * 0.24 : Math.sin(time * 0.5) * 0.34) + px * 0.25;
      cam.pitch = (customPhotoImg ? 0.04 : -0.26) + py * 0.15;
      cam.roll = Math.sin(time * 0.28) * 0.03;
    } else if (sceneIdx === 3) {
      // Warm crane-up push-in on I LIKE YOU
      cam.z = -680 + tNorm * 145;
      cam.y = 32 - tNorm * 44;
      cam.yaw = Math.cos(tNorm * Math.PI) * 0.26 + px * 0.22;
      cam.pitch = 0.06 - tNorm * 0.08 + py * 0.12;
      cam.roll = -Math.sin(time * 0.36) * 0.03;
    } else {
      // Grand pullback halo on MY FAV PERSON
      cam.z = -560 - tNorm * 160;
      cam.yaw = Math.sin(time * 0.45) * 0.3 + px * 0.24;
      cam.pitch = -0.05 + py * 0.14;
      cam.roll = Math.sin(time * 0.32) * 0.03;
    }

    return cam;
  }

  function getSceneLabel(idx) {
    if (idx === 0) return config.titleText.toUpperCase();
    if (idx === 1) return "3D HEARTBEAT";
    if (idx === 2) return customPhotoImg ? "FLOWER PORTRAIT" : "CELESTIAL BLOOM";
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
        jumpToScene(i);
      });
      sceneDotsEl.appendChild(btn);
    }
  }

  function updateDots() {
    sceneDotsEl.querySelectorAll(".scene-dot").forEach((d, idx) => {
      d.classList.toggle("active", idx === currentScene);
    });
    sceneLabel.textContent = getSceneLabel(currentScene);
  }

  function jumpToScene(targetIdx) {
    currentScene = (targetIdx + SCENE_COUNT) % SCENE_COUNT;
    phase = "hold";
    phaseElapsed = 0;
    updateDots();
    advanceQuote();
  }

  function triggerDiveNext() {
    if (phase === "dive") return;
    phase = "dive";
    phaseElapsed = 0;
  }

  function showQuote(idx) {
    const list = config.quotes.length ? config.quotes : DEFAULT_QUOTES;
    const raw = list[idx % list.length];
    const line = raw.replaceAll("{{name}}", config.herName.trim() || "you");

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
      `# --- written in light, petals & golden angles`,
      `def flower(petals, threads):`,
      `    for k in range(petals):`,
      `        a = k * TAU / petals`,
      `        petal(angle=a, curl=0.75, glow=GOLD)`,
      `    for k in range(threads):`,
      `        thread(angle=k * 2.39996, tip=PEARL)`,
      ``,
      `def ${fnName}():`,
      `    energy = "warm, calm, unforgettable"`,
      `    for p in surface("${config.titleText.toUpperCase()}"):`,
      `        flower(8, 7).at(p, depth=True)`,
      `    return appreciate(energy, pressure=0)`,
      ``,
      `# --- volumetric heart in 3D space`,
      `def heart(t, z):`,
      `    x = 16 * sin(t) ** 3`,
      `    y = 13*cos(t) - 5*cos(2*t) - 2*cos(3*t)`,
      `    return bloom_3d(x, y, z, beat=72)`,
      ``,
      `# --- genuine reminder for you`,
      `def why_i_like_you():`,
      `    return [`,
      `        "your laugh fixes heavy days",`,
      `        "talking to you feels effortless",`,
      `        "you bring calm wherever you go",`,
      `    ]`,
      ``,
      `# --- not a proposal, just pure honesty`,
      `while True:`,
      `    camera.orbit(target="${fnName}")`,
      `    camera.dive(into=hero_flower)`,
      `    whisper("${config.closingText.toUpperCase()}")`
    ];

    const highlight = (text) => {
      if (text.trim().startsWith("#")) return `<span class="tok-cm">${escapeHtml(text)}</span>`;
      return escapeHtml(text)
        .replace(/\b(def|for|in|return|while|True|False)\b/g, '<span class="tok-kw">$1</span>')
        .replace(/(&quot;[^&]*&quot;|"[^"]*")/g, '<span class="tok-str">$1</span>')
        .replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>')
        .replace(/\b([a-z_][a-z0-9_]*)(?=\()/gi, '<span class="tok-fn">$1</span>');
    };

    const fullLines = [...lines, "", ...lines];
    codeStream.innerHTML = fullLines
      .map((l, i) => `<span class="tok-ln">${String((i % lines.length) + 1).padStart(2, "0")}</span>${highlight(l)}`)
      .join("\n");
  }

  // Soft Web Audio dreamy ambient pad/chimes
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
        gain.gain.linearRampToValueAtTime(0.024 / (i * 0.35 + 1), now + 1.5);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.9);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.16);
        osc.stop(now + 5.2);
      });
    };

    playChord();
    clearInterval(chimeTimer);
    chimeTimer = setInterval(playChord, 4300);
  }

  function stopAmbientAudio() {
    audioEnabled = false;
    audioBtn.classList.remove("active");
    clearInterval(chimeTimer);
    chimeTimer = null;
  }

  // Main render loop
  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const dt = Math.min((now - lastFrame) / 1000, 0.05);
    lastFrame = now;

    // Smooth damped cursor parallax
    smoothPointerX += (pointerX - smoothPointerX) * Math.min(1, dt * 4.5);
    smoothPointerY += (pointerY - smoothPointerY) * Math.min(1, dt * 4.5);

    if (!paused) {
      totalTime += dt;
      if (started) {
        phaseElapsed += dt * 1000;
        quoteTimer += dt * 1000;
        if (quoteTimer > 5200) advanceQuote();
      }

      codeScrollY += dt * 17;
      const halfH = codeStream.scrollHeight / 2;
      if (halfH > 0 && codeScrollY >= halfH) codeScrollY -= halfH;
      codeStream.style.transform = `translateY(-${codeScrollY}px)`;
    }

    renderBackdrop(totalTime);

    const heartBeat = currentScene === 1
      ? 1 + Math.pow(Math.max(0, Math.sin(totalTime * 2.9)), 6) * 0.068
      : 1;

    if (phase === "hold") {
      const tNorm = Math.min(1, phaseElapsed / SCENE_HOLD_MS);
      const cam = computeCamera(currentScene, tNorm, totalTime);

      render3DStars(cam, totalTime);

      // Luminous Hero Flower floats at top-center of every scene
      const heroY = height * 0.2 + Math.sin(totalTime * 1.1) * 7;
      const heroR = Math.min(width, height) * 0.095;
      drawHeroFlower(width / 2 + smoothPointerX * 14, heroY, heroR, totalTime, 1);

      renderSculpture3D(
        scenes[currentScene],
        cam,
        1,
        heartBeat,
        totalTime,
        currentScene === 2 && !customPhotoImg
      );

      if (started && phaseElapsed >= SCENE_HOLD_MS) {
        phase = "dive";
        phaseElapsed = 0;
      }
    } else {
      const p = Math.min(1, phaseElapsed / DIVE_MS);
      const ease = p * p * (3 - 2 * p);
      const nextScene = (currentScene + 1) % SCENE_COUNT;

      if (p < 0.5) {
        const sub = p / 0.5;
        const cam = computeCamera(currentScene, 1, totalTime);
        cam.z += Math.pow(sub, 2.2) * 520;
        cam.roll += sub * 0.34;
        render3DStars(cam, totalTime);
        renderSculpture3D(scenes[currentScene], cam, 1 - sub, heartBeat, totalTime, currentScene === 2 && !customPhotoImg);
        drawHeroFlower(
          width / 2,
          height * 0.2 + sub * height * 0.24,
          Math.min(width, height) * (0.095 + sub * 0.22),
          totalTime,
          1 + sub * 0.85
        );
      } else {
        const sub = (p - 0.5) / 0.5;
        const cam = computeCamera(nextScene, 0, totalTime);
        cam.z -= (1 - sub) * 520;
        cam.roll -= (1 - sub) * 0.28;
        render3DStars(cam, totalTime);
        renderSculpture3D(scenes[nextScene], cam, sub, 1, totalTime, nextScene === 2 && !customPhotoImg);
        drawHeroFlower(
          width / 2,
          height * 0.2,
          Math.min(width, height) * 0.095,
          totalTime,
          0.7 + sub * 0.3
        );
      }

      renderDiveVortex(ease);

      if (p >= 1) {
        currentScene = nextScene;
        phase = "hold";
        phaseElapsed = 0;
        updateDots();
      }
    }

    requestAnimationFrame(frame);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Drawer helpers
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

  // Pointer parallax tracking
  window.addEventListener("pointermove", (e) => {
    pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
    pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  });

  // Event bindings
  startBtn.addEventListener("click", () => {
    started = true;
    introOverlay.classList.add("hidden");
    showQuote(0);
    startAmbientAudio();
  });

  canvas.addEventListener("click", () => {
    if (!started) return;
    triggerDiveNext();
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
        scenes[2] = buildGalaxyOrPortrait3D();
        updateDots();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  clearPhotoBtn.addEventListener("click", () => {
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using 3D celestial flower galaxy";
    scenes[2] = buildGalaxyOrPortrait3D();
    updateDots();
  });

  applyBtn.addEventListener("click", () => {
    config.herName = nameInput.value.trim();
    config.titleText = titleInput.value.trim() || DEFAULT_CONFIG.titleText;
    config.closingText = closingInput.value.trim() || DEFAULT_CONFIG.closingText;
    const cleanedQuotes = quotesInput.value
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    config.quotes = cleanedQuotes.length ? cleanedQuotes : [...DEFAULT_QUOTES];
    saveConfig();
    buildAllScenes();
    updateDots();
    showQuote(0);
    closeDrawer();
  });

  resetBtn.addEventListener("click", () => {
    config = { ...DEFAULT_CONFIG, quotes: [...DEFAULT_QUOTES] };
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using 3D celestial flower galaxy";
    saveConfig();
    nameInput.value = config.herName;
    titleInput.value = config.titleText;
    closingInput.value = config.closingText;
    quotesInput.value = config.quotes.join("\n");
    buildAllScenes();
    updateDots();
    showQuote(0);
  });

  window.addEventListener("keydown", (e) => {
    if (customizeDrawer.classList.contains("open")) {
      if (e.key === "Escape") closeDrawer();
      return;
    }
    if (e.key === "ArrowRight") triggerDiveNext();
    else if (e.key === "ArrowLeft") jumpToScene(currentScene - 1);
    else if (e.key === " ") {
      e.preventDefault();
      paused = !paused;
      pauseIcon.textContent = paused ? "▶" : "❚❚";
      pauseBtn.classList.toggle("active", paused);
    }
  });

  window.addEventListener("resize", resize);

  // Boot
  createSprites();
  initParticles();
  resize();
  buildDots();
  buildAllScenes();
  showQuote(0);
  requestAnimationFrame(frame);
})();
