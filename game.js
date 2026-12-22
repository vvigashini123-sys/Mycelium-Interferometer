const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_TITLE = "G1144: Mycelium Interferometer";

let gameState = "menu"; // "menu" | "levelSelect" | "instructions" | "playing"
let time = 0;

const LEVELS = [
  {
    id: 1,
    name: "Grove I — Shallow Channels",
    difficulty: "Easy",
    description: "Wide fungal corridors with gentle bioluminescent drift.",
  },
  {
    id: 2,
    name: "Grove II — Tangled Hyphae",
    difficulty: "Normal",
    description: "Narrower passages and denser spore interference.",
  },
  {
    id: 3,
    name: "Grove III — Abyssal Core",
    difficulty: "Hard",
    description: "Tight subterranean channels with rapid phase shifts.",
  },
];

let selectedLevel = LEVELS[1];

const keys = new Set();

const player = {
  x: 440,
  y: 295,
  vx: 0,
  vy: 0,
  speed: 3.4,
  radius: 16,
  facing: 1, // 1 = right, -1 = left
  walkCycle: 0,
};

const mainMenuEl = document.getElementById("mainMenu");
const levelSelectMenuEl = document.getElementById("levelSelectMenu");
const instructionsMenuEl = document.getElementById("instructionsMenu");
const gameHudEl = document.getElementById("gameHud");
const selectedLevelNameEl = document.getElementById("selectedLevelName");
const selectedDifficultyEl = document.getElementById("selectedDifficulty");
const hudLevelInfoEl = document.getElementById("hudLevelInfo");
const levelListEl = document.getElementById("levelList");

// Deterministic pseudo-random helper for consistent cavern details
function seededRandom(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const rand = seededRandom(1144);

// Floating bioluminescent spores
const spores = Array.from({ length: 55 }, () => ({
  x: rand() * canvas.width,
  y: rand() * canvas.height,
  r: 0.8 + rand() * 2.2,
  speedY: -0.12 - rand() * 0.25,
  speedX: (rand() - 0.5) * 0.2,
  phase: rand() * Math.PI * 2,
  color: rand() > 0.3 ? "94, 234, 212" : "167, 243, 208",
}));

// Distant background rock pillars
const bgPillars = Array.from({ length: 9 }, (_, i) => ({
  x: i * 120 + (rand() - 0.5) * 40,
  width: 35 + rand() * 55,
  topCurve: (rand() - 0.5) * 30,
}));

// Subterranean rock formations / narrow channel walls
// Each polygon defines a dark cavern mass, leaving narrow winding channels between them
const rockMasses = [
  // Top-left ceiling overhang
  [
    { x: 0, y: 0 },
    { x: 340, y: 0 },
    { x: 310, y: 85 },
    { x: 240, y: 120 },
    { x: 170, y: 105 },
    { x: 110, y: 155 },
    { x: 0, y: 175 },
  ],
  // Top-right ceiling overhang
  [
    { x: 520, y: 0 },
    { x: 960, y: 0 },
    { x: 960, y: 195 },
    { x: 860, y: 165 },
    { x: 770, y: 190 },
    { x: 690, y: 130 },
    { x: 600, y: 110 },
    { x: 540, y: 55 },
  ],
  // Central-left grove island (creates narrow upper-left & lower-left channels)
  [
    { x: 150, y: 245 },
    { x: 290, y: 215 },
    { x: 375, y: 265 },
    { x: 355, y: 360 },
    { x: 260, y: 390 },
    { x: 165, y: 350 },
    { x: 130, y: 290 },
  ],
  // Central-right grove island (creates narrow central & right channels)
  [
    { x: 530, y: 220 },
    { x: 675, y: 235 },
    { x: 735, y: 310 },
    { x: 695, y: 395 },
    { x: 575, y: 405 },
    { x: 495, y: 345 },
    { x: 485, y: 265 },
  ],
  // Bottom-left floor & wall
  [
    { x: 0, y: 410 },
    { x: 95, y: 435 },
    { x: 190, y: 485 },
    { x: 310, y: 495 },
    { x: 395, y: 535 },
    { x: 440, y: 600 },
    { x: 0, y: 600 },
  ],
  // Bottom-right floor & wall
  [
    { x: 540, y: 600 },
    { x: 585, y: 530 },
    { x: 690, y: 495 },
    { x: 810, y: 465 },
    { x: 900, y: 420 },
    { x: 960, y: 405 },
    { x: 960, y: 600 },
  ],
];

// Hyphae network paths weaving through the narrow channels and groves
const hyphaePaths = [
  // Main horizontal channel filament
  [
    { x: 40, y: 215 },
    { x: 130, y: 195 },
    { x: 250, y: 175 },
    { x: 390, y: 185 },
    { x: 480, y: 165 },
    { x: 610, y: 180 },
    { x: 760, y: 225 },
    { x: 910, y: 255 },
  ],
  // Central vertical channel filament
  [
    { x: 435, y: 40 },
    { x: 445, y: 135 },
    { x: 430, y: 245 },
    { x: 440, y: 365 },
    { x: 475, y: 475 },
    { x: 490, y: 575 },
  ],
  // Lower-left channel branch
  [
    { x: 45, y: 380 },
    { x: 125, y: 405 },
    { x: 245, y: 440 },
    { x: 380, y: 465 },
    { x: 475, y: 475 },
  ],
  // Lower-right channel branch
  [
    { x: 475, y: 475 },
    { x: 590, y: 460 },
    { x: 720, y: 435 },
    { x: 845, y: 385 },
    { x: 930, y: 345 },
  ],
  // Upper-right grove branch
  [
    { x: 610, y: 180 },
    { x: 685, y: 165 },
    { x: 785, y: 215 },
    { x: 865, y: 295 },
  ],
  // Fine secondary rootlets
  [
    { x: 250, y: 175 },
    { x: 295, y: 135 },
    { x: 350, y: 105 },
  ],
  [
    { x: 430, y: 245 },
    { x: 390, y: 300 },
    { x: 415, y: 395 },
  ],
];

// Glowing mushroom clusters placed in groves and along channel edges
const mushrooms = [
  { x: 112, y: 436, scale: 1.15, hue: "cyan", tilt: -0.15 },
  { x: 134, y: 448, scale: 0.75, hue: "cyan", tilt: 0.2 },
  { x: 225, y: 486, scale: 1.3, hue: "emerald", tilt: -0.05 },
  { x: 255, y: 491, scale: 0.85, hue: "emerald", tilt: 0.18 },
  { x: 340, y: 508, scale: 0.95, hue: "amber", tilt: -0.12 },
  { x: 625, y: 512, scale: 1.25, hue: "cyan", tilt: 0.1 },
  { x: 655, y: 502, scale: 0.8, hue: "cyan", tilt: -0.2 },
  { x: 775, y: 472, scale: 1.35, hue: "emerald", tilt: -0.08 },
  { x: 810, y: 465, scale: 0.9, hue: "amber", tilt: 0.15 },
  { x: 215, y: 228, scale: 0.9, hue: "cyan", tilt: -0.1 },
  { x: 242, y: 222, scale: 0.65, hue: "emerald", tilt: 0.15 },
  { x: 585, y: 224, scale: 1.0, hue: "amber", tilt: -0.08 },
  { x: 615, y: 228, scale: 0.7, hue: "cyan", tilt: 0.18 },
  { x: 845, y: 168, scale: 0.85, hue: "emerald", tilt: 0.1, inverted: true },
  { x: 190, y: 112, scale: 0.75, hue: "cyan", tilt: -0.12, inverted: true },
];

const MUSHROOM_PALETTES = {
  cyan: { glow: "94, 234, 212", cap: "#2dd4bf", rim: "#99f6e4" },
  emerald: { glow: "52, 211, 153", cap: "#10b981", rim: "#a7f3d0" },
  amber: { glow: "251, 191, 36", cap: "#f59e0b", rim: "#fde68a" },
};

function drawBackground() {
  const { width, height } = canvas;

  // Deep subterranean gradient
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    60,
    width * 0.5,
    height * 0.5,
    width * 0.75
  );
  bgGrad.addColorStop(0, "#0f1e24");
  bgGrad.addColorStop(0.55, "#091217");
  bgGrad.addColorStop(1, "#04080b");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Distant rock pillars for depth
  ctx.fillStyle = "#081014";
  for (const p of bgPillars) {
    ctx.beginPath();
    ctx.moveTo(p.x, 0);
    ctx.quadraticCurveTo(p.x + p.width * 0.3, height * 0.5 + p.topCurve, p.x + 8, height);
    ctx.lineTo(p.x + p.width, height);
    ctx.quadraticCurveTo(p.x + p.width * 0.7, height * 0.5 - p.topCurve, p.x + p.width - 6, 0);
    ctx.closePath();
    ctx.fill();
  }
}

function drawHyphaeNetwork() {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < hyphaePaths.length; i++) {
    const path = hyphaePaths[i];
    const pulse = 0.45 + 0.25 * Math.sin(time * 0.025 + i * 1.1);

    // Outer bioluminescent aura
    ctx.beginPath();
    ctx.moveTo(path[0].x, path[0].y);
    for (let j = 1; j < path.length; j++) {
      const prev = path[j - 1];
      const curr = path[j];
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;
      ctx.quadraticCurveTo(prev.x, prev.y, midX, midY);
    }
    ctx.lineTo(path[path.length - 1].x, path[path.length - 1].y);

    ctx.strokeStyle = `rgba(45, 212, 191, ${0.14 * pulse})`;
    ctx.lineWidth = 6;
    ctx.stroke();

    // Inner bright filament
    ctx.strokeStyle = `rgba(153, 246, 228, ${0.42 + 0.28 * pulse})`;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing nodes along the hyphae
    for (let j = 1; j < path.length - 1; j++) {
      const node = path[j];
      ctx.beginPath();
      ctx.arc(node.x, node.y, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(204, 251, 241, ${0.55 + 0.35 * pulse})`;
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawRockMasses() {
  for (const poly of rockMasses) {
    // Main dark cavern rock
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) {
      ctx.lineTo(poly[i].x, poly[i].y);
    }
    ctx.closePath();

    const rockGrad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    rockGrad.addColorStop(0, "#101b21");
    rockGrad.addColorStop(1, "#080e12");
    ctx.fillStyle = rockGrad;
    ctx.fill();

    // Subtle rim light along narrow channels
    ctx.strokeStyle = "rgba(45, 212, 191, 0.22)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function drawMushroom(m, index) {
  const palette = MUSHROOM_PALETTES[m.hue];
  const pulse = 0.75 + 0.25 * Math.sin(time * 0.03 + index * 0.9);

  ctx.save();
  ctx.translate(m.x, m.y);
  if (m.inverted) {
    ctx.scale(1, -1);
  }
  ctx.rotate(m.tilt);
  ctx.scale(m.scale, m.scale);

  // Soft radial bioluminescent halo
  const halo = ctx.createRadialGradient(0, -24, 2, 0, -24, 46);
  halo.addColorStop(0, `rgba(${palette.glow}, ${0.32 * pulse})`);
  halo.addColorStop(1, `rgba(${palette.glow}, 0)`);
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, -24, 46, 0, Math.PI * 2);
  ctx.fill();

  // Stem
  ctx.beginPath();
  ctx.moveTo(-3.5, 0);
  ctx.quadraticCurveTo(-2, -14, -2.5, -24);
  ctx.lineTo(2.5, -24);
  ctx.quadraticCurveTo(2, -14, 3.5, 0);
  ctx.closePath();
  ctx.fillStyle = "#b8dbd3";
  ctx.fill();

  // Cap
  ctx.beginPath();
  ctx.moveTo(-16, -22);
  ctx.quadraticCurveTo(0, -40, 16, -22);
  ctx.quadraticCurveTo(0, -18, -16, -22);
  ctx.closePath();
  ctx.fillStyle = palette.cap;
  ctx.fill();

  // Glowing rim highlight
  ctx.strokeStyle = palette.rim;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.restore();
}

function drawSpores() {
  for (const s of spores) {
    s.y += s.speedY;
    s.x += s.speedX + Math.sin(time * 0.02 + s.phase) * 0.12;

    if (s.y < -10) s.y = canvas.height + 10;
    if (s.x < -10) s.x = canvas.width + 10;
    if (s.x > canvas.width + 10) s.x = -10;

    const alpha = 0.35 + 0.45 * Math.sin(time * 0.04 + s.phase);
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${s.color}, ${alpha})`;
    ctx.fill();
  }
}

function setScreen(state) {
  gameState = state;
  mainMenuEl.classList.toggle("hidden", state !== "menu");
  levelSelectMenuEl.classList.toggle("hidden", state !== "levelSelect");
  instructionsMenuEl.classList.toggle("hidden", state !== "instructions");
  gameHudEl.classList.toggle("hidden", state !== "playing");
}

function updateSelectedLevelUI() {
  selectedLevelNameEl.textContent = selectedLevel.name;
  selectedDifficultyEl.textContent = selectedLevel.difficulty;
  hudLevelInfoEl.textContent = `${selectedLevel.name} · ${selectedLevel.difficulty}`;
}

function renderLevelCards() {
  levelListEl.innerHTML = "";
  for (const level of LEVELS) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = `level-card${level.id === selectedLevel.id ? " selected" : ""}`;
    card.innerHTML = `
      <h3>${level.name}</h3>
      <span class="level-diff">Difficulty: ${level.difficulty}</span>
      <p>${level.description}</p>
    `;
    card.addEventListener("click", () => {
      selectedLevel = level;
      updateSelectedLevelUI();
      renderLevelCards();
      setScreen("menu");
    });
    levelListEl.appendChild(card);
  }
}

document.getElementById("btnStartGame").addEventListener("click", () => {
  setScreen("playing");
});

document.getElementById("btnLevelSelect").addEventListener("click", () => {
  renderLevelCards();
  setScreen("levelSelect");
});

document.getElementById("btnInstructions").addEventListener("click", () => {
  setScreen("instructions");
});

document.getElementById("btnLevelBack").addEventListener("click", () => {
  setScreen("menu");
});

document.getElementById("btnInstructionsBack").addEventListener("click", () => {
  setScreen("menu");
});

document.getElementById("btnReturnMenu").addEventListener("click", () => {
  setScreen("menu");
});

function updatePlayer() {
  if (gameState !== "playing") return;

  let dx = 0;
  let dy = 0;

  if (keys.has("KeyW") || keys.has("ArrowUp")) dy -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) dy += 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) dx -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) dx += 1;

  if (dx !== 0 && dy !== 0) {
    const inv = 1 / Math.SQRT2;
    dx *= inv;
    dy *= inv;
  }

  if (dx !== 0) {
    player.facing = dx > 0 ? 1 : -1;
  }

  const targetVx = dx * player.speed;
  const targetVy = dy * player.speed;
  const smoothing = 0.22;

  player.vx += (targetVx - player.vx) * smoothing;
  player.vy += (targetVy - player.vy) * smoothing;

  player.x += player.vx;
  player.y += player.vy;

  // Screen boundary restrictions
  const pad = player.radius + 4;
  player.x = Math.max(pad, Math.min(canvas.width - pad, player.x));
  player.y = Math.max(pad, Math.min(canvas.height - pad, player.y));

  const moving = Math.hypot(player.vx, player.vy) > 0.25;
  if (moving) {
    player.walkCycle += 0.2;
  }
}

function drawPlayer() {
  const { x, y, facing, walkCycle } = player;
  const bob = Math.sin(walkCycle) * 2;

  ctx.save();
  ctx.translate(x, y);

  // Soft bioluminescent aura around player for clear visibility
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  aura.addColorStop(0, "rgba(94, 234, 212, 0.32)");
  aura.addColorStop(1, "rgba(94, 234, 212, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Ground shadow
  ctx.fillStyle = "rgba(0, 0, 0, 0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 15, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.scale(facing, 1);
  ctx.translate(0, bob);

  // Cloak / body
  ctx.beginPath();
  ctx.moveTo(-10, 12);
  ctx.quadraticCurveTo(-12, -2, -5, -8);
  ctx.lineTo(6, -8);
  ctx.quadraticCurveTo(12, -2, 10, 12);
  ctx.closePath();
  ctx.fillStyle = "#134e4a";
  ctx.fill();
  ctx.strokeStyle = "#5eead4";
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Head / hood
  ctx.beginPath();
  ctx.arc(0, -10, 8.5, 0, Math.PI * 2);
  ctx.fillStyle = "#0f766e";
  ctx.fill();
  ctx.strokeStyle = "#99f6e4";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Glowing visor
  ctx.beginPath();
  ctx.ellipse(3.5, -10, 4, 2.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = "#fde68a";
  ctx.fill();

  // Handheld spore-lantern
  ctx.beginPath();
  ctx.arc(11, 2, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = "#5eead4";
  ctx.fill();

  ctx.restore();
}

window.addEventListener("keydown", (event) => {
  if (
    ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(
      event.code
    )
  ) {
    keys.add(event.code);
    if (gameState === "playing") {
      event.preventDefault();
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

function render() {
  time += 1;
  updatePlayer();

  drawBackground();
  drawHyphaeNetwork();
  drawRockMasses();
  mushrooms.forEach(drawMushroom);
  drawPlayer();
  drawSpores();

  requestAnimationFrame(render);
}

updateSelectedLevelUI();
setScreen("menu");
requestAnimationFrame(render);
