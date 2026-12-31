(() => {
  "use strict";

  const STORAGE_KEY = "fav_person_flowers_v1";

  const DEFAULT_QUOTES = [
    "Some people feel like sunshine without even trying — you're one of them.",
    "You have a way of making ordinary conversations my favorite part of the day.",
    "No pressure, no big speech — just wanted you to know I genuinely like you a lot.",
    "Your smile fixes moods you don't even know were broken.",
    "In a noisy world, talking to you always feels calm and easy.",
    "You deserve soft mornings, real laughter, and people who notice the little things.",
    "Honestly, I'm just really glad our paths crossed when they did.",
    "Keep being exactly who you are — it's more than enough, it's wonderful.",
    "If kindness had a favorite sound, it would probably sound like you laughing.",
    "Whenever I think of good energy and warm vibes, your name comes first."
  ];

  const DEFAULT_CONFIG = {
    herName: "",
    titleText: "MY FAV PERSON",
    closingText: "I LIKE YOU",
    quotes: [...DEFAULT_QUOTES]
  };

  const SCENE_HOLD_MS = 6400;
  const DIVE_MS = 2300;
  const SCENE_COUNT = 4;

  // Color palettes for layered flower sprites
  const PALETTES = [
    { outer: "#59091d", mid: "#8f1333", inner: "#d63059", core: "#ffcf7f" }, // deep velvet crimson
    { outer: "#7c0e2b", mid: "#be1f47", inner: "#f25278", core: "#ffe4a8" }, // ruby rose
    { outer: "#9e2343", mid: "#dd4b6c", inner: "#ff85a1", core: "#fff0c4" }, // rose coral
    { outer: "#bf5873", mid: "#f090aa", inner: "#ffd1dc", core: "#fff8db" }, // soft blush
    { outer: "#c8868f", mid: "#f5ccd2", inner: "#fff2f4", core: "#ffd980" }, // ivory cream
    { outer: "#c2924c", mid: "#f2cd82", inner: "#fff2c2", core: "#ffffff" }  // warm gold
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
  let sprites = [];
  let scenes = [[], [], [], []]; // Array of flower point arrays
  let customPhotoImg = null;
  let dustParticles = [];
  let tunnelPetals = [];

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

  // Ambient Web Audio state
  let audioCtx = null;
  let audioEnabled = false;
  let chimeTimer = null;

  // Check ?view=1 to hide customization gear for sharing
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
        herName: typeof parsed.herName === "string" ? parsed.herName : "",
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

  // Generate high-res procedural flower sprites once
  function createFlowerSprites() {
    const size = 96;
    const half = size / 2;

    sprites = PALETTES.map((pal, idx) => {
      const c = document.createElement("canvas");
      c.width = size;
      c.height = size;
      const g = c.getContext("2d");

      // Soft outer halo glow
      const glow = g.createRadialGradient(half, half, 4, half, half, half);
      glow.addColorStop(0, pal.inner + "55");
      glow.addColorStop(0.55, pal.mid + "22");
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(half, half, half, 0, Math.PI * 2);
      g.fill();

      // Outer petal ring
      const outerCount = 7 + (idx % 2);
      for (let i = 0; i < outerCount; i++) {
        const angle = (i / outerCount) * Math.PI * 2;
        g.save();
        g.translate(half, half);
        g.rotate(angle);
        const pg = g.createLinearGradient(0, -4, 0, -34);
        pg.addColorStop(0, pal.outer);
        pg.addColorStop(0.58, pal.mid);
        pg.addColorStop(1, pal.inner);
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -18, 9.5, 16, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Inner petal ring rotated half step
      const innerCount = 6;
      for (let i = 0; i < innerCount; i++) {
        const angle = (i / innerCount) * Math.PI * 2 + 0.45;
        g.save();
        g.translate(half, half);
        g.rotate(angle);
        const pg = g.createLinearGradient(0, -2, 0, -22);
        pg.addColorStop(0, pal.mid);
        pg.addColorStop(0.7, pal.inner);
        pg.addColorStop(1, "#fff8f6");
        g.fillStyle = pg;
        g.beginPath();
        g.ellipse(0, -11, 6.4, 11, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Golden stamen center
      const cg = g.createRadialGradient(half, half, 1, half, half, 8);
      cg.addColorStop(0, "#ffffff");
      cg.addColorStop(0.45, pal.core);
      cg.addColorStop(1, pal.outer + "00");
      g.fillStyle = cg;
      g.beginPath();
      g.arc(half, half, 8, 0, Math.PI * 2);
      g.fill();

      // Tiny bright dots around stamen
      g.fillStyle = "#fff4cf";
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.beginPath();
        g.arc(half + Math.cos(a) * 4.5, half + Math.sin(a) * 4.5, 1.15, 0, Math.PI * 2);
        g.fill();
      }

      return c;
    });
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function makeFlowerPoint(x, y, z, size, spriteIdx, tintAlpha = 1) {
    return {
      x,
      y,
      z,
      size,
      spriteIdx,
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-0.25, 0.25),
      phase: rand(0, Math.PI * 2),
      twinkle: rand(0.65, 1.0) * tintAlpha,
      drift: rand(1.5, 5.5)
    };
  }

  // Scene 1 & 4: Sculpt bold multi-line text out of flowers
  function buildTextScene(rawText, paletteBias = "crimson") {
    const text = (rawText || "MY FAV PERSON").trim().toUpperCase();
    const off = document.createElement("canvas");
    const ow = 920;
    const oh = 420;
    off.width = ow;
    off.height = oh;
    const g = off.getContext("2d");

    g.fillStyle = "#000";
    g.fillRect(0, 0, ow, oh);
    g.fillStyle = "#fff";
    g.textAlign = "center";
    g.textBaseline = "middle";

    // Smart line wrapping so long phrases look monumental
    const words = text.split(/\s+/).filter(Boolean);
    let lines = [];
    if (words.length >= 3) {
      lines = [words[0], words[1], words.slice(2).join(" ")];
    } else if (words.length === 2 && text.length > 9) {
      lines = [words[0], words[1]];
    } else {
      lines = [text];
    }

    const fontSize = lines.length === 3 ? 112 : lines.length === 2 ? 148 : 172;
    g.font = `900 ${fontSize}px Inter, Arial Black, sans-serif`;

    // Shrink if any line is wider than canvas
    const maxLineW = Math.max(...lines.map((l) => g.measureText(l).width));
    const adjusted = maxLineW > ow - 90 ? Math.floor(fontSize * ((ow - 90) / maxLineW)) : fontSize;
    g.font = `900 ${adjusted}px Inter, Arial Black, sans-serif`;

    const lineGap = adjusted * 0.98;
    const startY = oh / 2 - ((lines.length - 1) * lineGap) / 2;
    lines.forEach((line, i) => {
      g.fillText(line, ow / 2, startY + i * lineGap);
    });

    const data = g.getImageData(0, 0, ow, oh).data;
    const step = lines.length === 3 ? 10 : 11;
    const points = [];

    const scale = Math.min(width * 0.86, 860) / ow;
    const verticalOffset = -height * 0.06;

    for (let y = 0; y < oh; y += step) {
      for (let x = 0; x < ow; x += step) {
        const idx = (y * ow + x) * 4;
        if (data[idx] > 140) {
          // Slight edge highlight check
          const up = y > step ? data[((y - step) * ow + x) * 4] : 0;
          const isEdge = up < 100;
          const px = (x - ow / 2) * scale + rand(-3, 3);
          const py = (y - oh / 2) * scale + verticalOffset + rand(-3, 3);
          const pz = rand(-0.35, 0.35);

          let spriteIdx;
          if (isEdge && Math.random() < 0.45) {
            spriteIdx = Math.random() < 0.5 ? 4 : 3;
          } else if (paletteBias === "warm") {
            const r = Math.random();
            spriteIdx = r < 0.25 ? 5 : r < 0.55 ? 3 : r < 0.82 ? 2 : 1;
          } else {
            const r = Math.random();
            spriteIdx = r < 0.3 ? 0 : r < 0.6 ? 1 : r < 0.8 ? 2 : r < 0.93 ? 3 : 4;
          }

          const size = rand(14, 24) * Math.max(0.68, scale * 1.15);
          points.push(makeFlowerPoint(px, py, pz, size, spriteIdx));
        }
      }
    }

    // Add sparse floating accent blossoms around the text
    const haloCount = 65;
    for (let i = 0; i < haloCount; i++) {
      const a = rand(0, Math.PI * 2);
      const rx = rand(0.28, 0.52) * Math.min(width, 920);
      const ry = rand(0.16, 0.34) * Math.min(height, 640);
      points.push(
        makeFlowerPoint(
          Math.cos(a) * rx,
          Math.sin(a) * ry + verticalOffset,
          rand(-0.5, 0.5),
          rand(8, 16),
          Math.random() < 0.4 ? 4 : 2,
          0.75
        )
      );
    }

    return points;
  }

  // Scene 2: Classic parametric 3D beating floral heart
  function buildHeartScene() {
    const points = [];
    const baseScale = Math.min(width, height) * 0.0175;
    const clampedScale = Math.max(7.2, Math.min(baseScale, 15.2));
    const verticalOffset = -height * 0.05;

    // Dense outer contour rings
    const ringCount = 12;
    for (let r = 0; r < ringCount; r++) {
      const f = 1 - r / ringCount;
      const fillScale = Math.pow(f, 0.78);
      const samples = Math.floor(155 * (0.35 + f * 0.85));

      for (let i = 0; i < samples; i++) {
        const t = (i / samples) * Math.PI * 2 + rand(-0.02, 0.02);
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(
          13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)
        );

        const jitter = (1 - f) * 5 + 3;
        const px = hx * clampedScale * fillScale + rand(-jitter, jitter);
        const py = hy * clampedScale * fillScale + verticalOffset + rand(-jitter, jitter);

        // Faux dome depth
        const pz = Math.sin(f * Math.PI) * 0.5 + rand(-0.2, 0.2);

        // Highlight upper left lobe softly with blush/cream/gold
        const highlight = (hx < 4 && hy < -1 && f > 0.35) || (Math.abs(f - 0.55) < 0.14 && Math.random() < 0.25);
        let spriteIdx;
        if (highlight && Math.random() < 0.65) {
          spriteIdx = Math.random() < 0.35 ? 4 : 3;
        } else if (f > 0.86) {
          spriteIdx = Math.random() < 0.45 ? 0 : 1;
        } else {
          const roll = Math.random();
          spriteIdx = roll < 0.28 ? 0 : roll < 0.62 ? 1 : roll < 0.85 ? 2 : 3;
        }

        const size = rand(14, 26) * (clampedScale / 12.2);
        points.push(makeFlowerPoint(px, py, pz, size, spriteIdx));
      }
    }

    // Center white/gold highlight cluster
    for (let i = 0; i < 18; i++) {
      const a = rand(0, Math.PI * 2);
      const d = rand(4, clampedScale * 2.5);
      points.push(makeFlowerPoint(Math.cos(a) * d, Math.sin(a) * d + verticalOffset - clampedScale * 1.4, 0.6, rand(14, 24), i % 3 === 0 ? 5 : 4));
    }

    return points;
  }

  // Scene 3: Uploaded Photo Flower Portrait OR Default Radiant Floral Halo Bloom
  function buildPortraitOrBloomScene() {
    const verticalOffset = -height * 0.05;

    if (customPhotoImg) {
      const off = document.createElement("canvas");
      const grid = 46;
      off.width = grid;
      off.height = grid;
      const g = off.getContext("2d");

      // Crop cover square
      const iw = customPhotoImg.width;
      const ih = customPhotoImg.height;
      const side = Math.min(iw, ih);
      const sx = (iw - side) / 2;
      const sy = (ih - side) / 2;
      g.drawImage(customPhotoImg, sx, sy, side, side, 0, 0, grid, grid);

      const data = g.getImageData(0, 0, grid, grid).data;
      const span = Math.min(width * 0.72, height * 0.56, 420);
      const cell = span / grid;
      const points = [];

      for (let y = 0; y < grid; y++) {
        for (let x = 0; x < grid; x++) {
          const dx = (x - grid / 2) / (grid / 2);
          const dy = (y - grid / 2) / (grid / 2);
          const dist = Math.hypot(dx, dy);
          if (dist > 0.98) continue; // Soft circular floral vignette

          const idx = (y * grid + x) * 4;
          const lum = (0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2]) / 255;

          let spriteIdx;
          if (lum > 0.78) spriteIdx = 4;
          else if (lum > 0.62) spriteIdx = 3;
          else if (lum > 0.45) spriteIdx = 2;
          else if (lum > 0.28) spriteIdx = 1;
          else spriteIdx = 0;

          const size = (10 + lum * 13) * (span / 340);
          const alpha = dist > 0.78 ? Math.max(0.25, 1 - (dist - 0.78) * 3.8) : 1;
          points.push(
            makeFlowerPoint(
              (x - grid / 2) * cell + rand(-1.5, 1.5),
              (y - grid / 2) * cell + verticalOffset + rand(-1.5, 1.5),
              lum * 0.4,
              size,
              spriteIdx,
              alpha
            )
          );
        }
      }
      return points;
    }

    // Default: Luminous phyllotaxis flower mandala / golden bloom
    const points = [];
    const goldenAngle = 2.399963229728653;
    const count = 480;
    const maxR = Math.min(width * 0.36, height * 0.27, 235);

    for (let i = 0; i < count; i++) {
      const f = i / count;
      const r = Math.sqrt(f) * maxR;
      const a = i * goldenAngle;

      // Subtle petal-wave modulation around the mandala
      const petalWave = 1 + 0.14 * Math.sin(a * 6);
      const px = Math.cos(a) * r * petalWave;
      const py = Math.sin(a) * r * petalWave + verticalOffset;
      const pz = (1 - f) * 0.6;

      let spriteIdx;
      if (f < 0.14) spriteIdx = 5;
      else if (f < 0.32) spriteIdx = 4;
      else if (f < 0.56) spriteIdx = 3;
      else if (f < 0.78) spriteIdx = 2;
      else if (f < 0.92) spriteIdx = 1;
      else spriteIdx = 0;

      const size = (12 + (1 - f) * 14) * (maxR / 210);
      points.push(makeFlowerPoint(px, py, pz, size, spriteIdx, 0.96));
    }

    return points;
  }

  function buildAllScenes() {
    scenes = [
      buildTextScene(config.titleText, "crimson"),
      buildHeartScene(),
      buildPortraitOrBloomScene(),
      buildTextScene(config.closingText, "warm")
    ];
    buildCodeStream();
  }

  function initAmbientParticles() {
    dustParticles = Array.from({ length: 72 }, () => ({
      x: rand(0, width),
      y: rand(0, height),
      r: rand(0.9, 2.4),
      vy: rand(-12, -28),
      vx: rand(-8, 8),
      alpha: rand(0.18, 0.68),
      gold: Math.random() < 0.45
    }));

    tunnelPetals = Array.from({ length: 85 }, () => ({
      angle: rand(0, Math.PI * 2),
      radius: rand(0.08, 1.0),
      speed: rand(0.55, 1.35),
      size: rand(18, 46),
      spriteIdx: Math.floor(rand(0, sprites.length))
    }));
  }

  // Draw the signature luminous Hero Flower with glowing golden fiber threads
  function drawHeroFlower(cx, cy, radius, time, glowBoost = 1) {
    ctx.save();
    ctx.translate(cx, cy);

    // Warm radiant aura
    const aura = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius * 2.2);
    aura.addColorStop(0, `rgba(255, 244, 214, ${0.42 * glowBoost})`);
    aura.addColorStop(0.35, `rgba(255, 130, 160, ${0.2 * glowBoost})`);
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Upward golden fiber-optic stamens (iconic reel signature)
    const threadCount = 34;
    for (let i = 0; i < threadCount; i++) {
      const spread = (i / (threadCount - 1) - 0.5) * 1.9;
      const sway = Math.sin(time * 1.4 + i * 0.7) * 5;
      const tipX = spread * radius * 0.78 + sway;
      const tipY = -radius * (1.15 + Math.cos(spread * 1.2) * 0.68);

      const lg = ctx.createLinearGradient(0, 0, tipX, tipY);
      lg.addColorStop(0, "rgba(255, 244, 214, 0.85)");
      lg.addColorStop(0.6, "rgba(255, 214, 145, 0.52)");
      lg.addColorStop(1, "rgba(255, 240, 200, 0.05)");

      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(spread * 4, 0);
      ctx.quadraticCurveTo(tipX * 0.42, tipY * 0.42, tipX, tipY);
      ctx.stroke();

      // Tiny glowing pearl tip
      ctx.fillStyle = "rgba(255, 248, 224, 0.92)";
      ctx.beginPath();
      ctx.arc(tipX, tipY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Layered luminous petals fanned flat like a glowing lotus
    const layers = [
      { n: 12, rx: radius * 0.96, ry: radius * 0.34, color: "rgba(255, 198, 212, 0.78)" },
      { n: 9, rx: radius * 0.66, ry: radius * 0.28, color: "rgba(255, 240, 238, 0.92)" }
    ];

    layers.forEach((layer, li) => {
      for (let i = 0; i < layer.n; i++) {
        const a = (i / layer.n) * Math.PI * 2 + time * (li === 0 ? 0.14 : -0.18);
        ctx.save();
        ctx.rotate(a * 0.25 + (i / layer.n) * Math.PI * 2);
        ctx.scale(1, 0.42);
        const pg = ctx.createRadialGradient(0, -layer.rx * 0.4, 2, 0, -layer.rx * 0.5, layer.rx * 0.7);
        pg.addColorStop(0, "#ffffff");
        pg.addColorStop(0.5, layer.color);
        pg.addColorStop(1, "rgba(255, 120, 152, 0.1)");
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.ellipse(0, -layer.rx * 0.52, layer.ry, layer.rx * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    });

    // Bright pearl core
    const cg = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 0.28);
    cg.addColorStop(0, "#ffffff");
    cg.addColorStop(0.6, "#ffe9b8");
    cg.addColorStop(1, "rgba(255, 165, 185, 0)");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.28, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function renderBackgroundGlow(time) {
    ctx.fillStyle = "#050103";
    ctx.fillRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height * 0.44;
    const pulse = 1 + Math.sin(time * 1.1) * 0.06;
    const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, Math.max(width, height) * 0.62 * pulse);
    bg.addColorStop(0, "rgba(110, 16, 42, 0.34)");
    bg.addColorStop(0.45, "rgba(42, 6, 18, 0.24)");
    bg.addColorStop(1, "rgba(5, 1, 3, 0)");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }

  function renderAmbientDust(dt) {
    ctx.save();
    for (const p of dustParticles) {
      p.y += p.vy * dt;
      p.x += p.vx * dt;
      if (p.y < -10) {
        p.y = height + 10;
        p.x = rand(0, width);
      }
      if (p.x < -10) p.x = width + 10;
      if (p.x > width + 10) p.x = -10;

      ctx.fillStyle = p.gold
        ? `rgba(245, 208, 138, ${p.alpha})`
        : `rgba(255, 182, 198, ${p.alpha * 0.85})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function renderFlowerSculpture(points, scale, alpha, beatScale = 1, time = 0) {
    if (!points || !points.length || alpha <= 0.01) return;
    const cx = width / 2;
    const cy = height / 2;

    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const wobbleX = Math.sin(time * 0.8 + p.phase) * p.drift;
      const wobbleY = Math.cos(time * 0.72 + p.phase * 1.1) * p.drift * 0.75;

      const s = scale * beatScale * (1 + p.z * 0.16);
      const sx = cx + (p.x + wobbleX) * s;
      const sy = cy + (p.y + wobbleY) * s;
      const drawSize = p.size * s;

      if (sx + drawSize < 0 || sx - drawSize > width || sy + drawSize < 0 || sy - drawSize > height) {
        continue;
      }

      const sprite = sprites[p.spriteIdx];
      const shimmer = 0.88 + 0.12 * Math.sin(time * 2.1 + p.phase);
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha * p.twinkle * shimmer));

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(p.rot + time * p.rotSpeed);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    }

    ctx.restore();
  }

  function renderDiveTunnel(progress) {
    const cx = width / 2;
    const cy = height * 0.44;
    const intensity = Math.sin(progress * Math.PI);

    ctx.save();
    for (const p of tunnelPetals) {
      const depth = (p.radius + progress * p.speed * 1.8) % 1.25;
      const dist = Math.pow(depth, 1.9) * Math.max(width, height) * 0.88;
      const px = cx + Math.cos(p.angle + progress * 0.65) * dist;
      const py = cy + Math.sin(p.angle + progress * 0.65) * dist;
      const sz = p.size * (0.4 + depth * 2.2);

      ctx.globalAlpha = Math.min(0.95, depth * 1.4) * intensity;
      const sprite = sprites[p.spriteIdx];
      ctx.drawImage(sprite, px - sz / 2, py - sz / 2, sz, sz);
    }

    // Soft golden flash at peak of the dive
    const flash = Math.pow(intensity, 2.2) * 0.55;
    const fg = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(width, height) * 0.58);
    fg.addColorStop(0, `rgba(255, 246, 224, ${flash})`);
    fg.addColorStop(0.5, `rgba(255, 160, 184, ${flash * 0.42})`);
    fg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.globalAlpha = 1;
    ctx.fillStyle = fg;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  function getSceneLabel(idx) {
    if (idx === 0) return config.titleText.toUpperCase();
    if (idx === 1) return "HEARTBEAT";
    if (idx === 2) return customPhotoImg ? "FLOWER PORTRAIT" : "RADIANT BLOOM";
    return config.closingText.toUpperCase();
  }

  function updateDots() {
    const dots = sceneDotsEl.querySelectorAll(".scene-dot");
    dots.forEach((d, idx) => d.classList.toggle("active", idx === currentScene));
    sceneLabel.textContent = getSceneLabel(currentScene);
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

  function jumpToScene(targetIdx) {
    if (targetIdx === currentScene && phase === "hold") return;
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

  // Quotes rotation
  function showQuote(idx) {
    const list = config.quotes.length ? config.quotes : DEFAULT_QUOTES;
    const raw = list[idx % list.length];
    const line = config.herName.trim()
      ? raw.replaceAll("you're", `${config.herName.trim()}, you're`).replaceAll("{{name}}", config.herName.trim())
      : raw.replaceAll("{{name}}", "you");

    quotePill.classList.add("fading");
    setTimeout(() => {
      quoteTag.textContent = config.herName.trim() ? `FOR ${config.herName.trim().toUpperCase()}` : "GOOD VIBES";
      quoteText.textContent = `“${line}”`;
      quotePill.classList.remove("fading");
    }, 280);
  }

  function advanceQuote() {
    quoteIndex = (quoteIndex + 1) % Math.max(1, config.quotes.length);
    quoteTimer = 0;
    showQuote(quoteIndex);
  }

  // Poetic syntax-highlighted Python code stream (like the reel)
  function buildCodeStream() {
    const who = config.herName.trim() || "favorite_person";
    const lines = [
      `# --- three things I genuinely want you to know`,
      `def flower(petals, threads):`,
      `    for k in range(petals):`,
      `        a = k * TAU / petals`,
      `        petal(angle=a, curl=0.75, warm=True)`,
      `    for k in range(threads):`,
      `        thread(angle=k * 2.39996, tip=GOLD)`,
      ``,
      `def ${who.toLowerCase().replace(/[^a-z0-9_]+/g, "_") || "favorite_person"}():`,
      `    vibe = "calm, bright, effortless"`,
      `    for p in surface("${config.titleText.toUpperCase()}"):`,
      `        flower(6, 7).at(p, glowing=True)`,
      `    return appreciate(vibe, pressure=0)`,
      ``,
      `# --- a heart is just x, y and quiet warmth`,
      `def heart(t):`,
      `    x = 16 * sin(t) ** 3`,
      `    y = 13*cos(t) - 5*cos(2*t) - 2*cos(3*t)`,
      `    return bloom(x, y, pulse=beat(72))`,
      ``,
      `# --- good feel reminder`,
      `def why_i_like_you():`,
      `    return [`,
      `        "your laugh fixes heavy days",`,
      `        "conversations feel effortless",`,
      `        "you radiate genuine kindness",`,
      `    ]`,
      ``,
      `# --- no proposal, just honesty`,
      `while True:`,
      `    smile = remind_her_she_matters()`,
      `    light.glow_softly("${config.closingText.toUpperCase()}")`,
      `    dive_deeper(into=bloom)`
    ];

    const highlight = (text) => {
      if (text.trim().startsWith("#")) {
        return `<span class="tok-cm">${escapeHtml(text)}</span>`;
      }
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

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  // Soft synthesized Web Audio ambient chimes (optional toggle)
  function startAmbientAudio() {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    audioEnabled = true;
    audioBtn.classList.add("active");

    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0]   // G6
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
        gain.gain.linearRampToValueAtTime(0.022 / (i * 0.4 + 1), now + 1.4);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + i * 0.14);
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

  // Main animation loop
  function frame(now) {
    if (!lastFrame) lastFrame = now;
    const rawDt = (now - lastFrame) / 1000;
    lastFrame = now;
    const dt = Math.min(rawDt, 0.05);

    if (!paused) {
      totalTime += dt;
      if (started) {
        phaseElapsed += dt * 1000;
        quoteTimer += dt * 1000;

        if (quoteTimer > 5400) {
          advanceQuote();
        }
      }

      // Smooth scrolling code panel
      codeScrollY += dt * 16;
      const halfH = codeStream.scrollHeight / 2;
      if (halfH > 0 && codeScrollY >= halfH) codeScrollY -= halfH;
      codeStream.style.transform = `translateY(-${codeScrollY}px)`;
    }

    renderBackgroundGlow(totalTime);
    renderAmbientDust(paused ? 0 : dt);

    const heartBeat = currentScene === 1
      ? 1 + Math.pow(Math.max(0, Math.sin(totalTime * 2.8)), 6) * 0.055
      : 1;

    if (phase === "hold") {
      const heroY = currentScene === 1 ? height * 0.2 : height * 0.19;
      const heroR = Math.min(width, height) * 0.095;
      drawHeroFlower(width / 2, heroY, heroR, totalTime, 1);

      renderFlowerSculpture(scenes[currentScene], 1, 1, heartBeat, totalTime);

      if (started && phaseElapsed >= SCENE_HOLD_MS) {
        phase = "dive";
        phaseElapsed = 0;
      }
    } else {
      const p = Math.min(1, phaseElapsed / DIVE_MS);
      const easeIn = p * p * (3 - 2 * p);
      const nextScene = (currentScene + 1) % SCENE_COUNT;

      if (p < 0.52) {
        const sub = p / 0.52;
        const zoomOut = 1 + Math.pow(sub, 2.2) * 3.8;
        renderFlowerSculpture(scenes[currentScene], zoomOut, 1 - sub, heartBeat, totalTime);
        drawHeroFlower(width / 2, height * 0.19 + sub * height * 0.25, Math.min(width, height) * (0.095 + sub * 0.18), totalTime, 1 + sub * 0.7);
      } else {
        const sub = (p - 0.52) / 0.48;
        const zoomIn = 0.25 + sub * 0.75;
        renderFlowerSculpture(scenes[nextScene], zoomIn, sub, 1, totalTime);
        drawHeroFlower(width / 2, height * 0.19, Math.min(width, height) * 0.095, totalTime, 0.8 + sub * 0.2);
      }

      renderDiveTunnel(easeIn);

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

    buildAllScenes();
    initAmbientParticles();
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

  // Event bindings
  startBtn.addEventListener("click", () => {
    started = true;
    introOverlay.classList.add("hidden");
    showQuote(0);
    // Start gentle chimes only if user clicks button again or keep quiet by default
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
        photoStatus.textContent = `Loaded: ${file.name} (Flower Portrait ready!)`;
        scenes[2] = buildPortraitOrBloomScene();
        updateDots();
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

  clearPhotoBtn.addEventListener("click", () => {
    customPhotoImg = null;
    photoInput.value = "";
    photoStatus.textContent = "Using default glowing flower bloom";
    scenes[2] = buildPortraitOrBloomScene();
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
    photoStatus.textContent = "Using default glowing flower bloom";
    saveConfig();
    nameInput.value = "";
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
  createFlowerSprites();
  buildDots();
  resize();
  showQuote(0);
  requestAnimationFrame(frame);
})();
