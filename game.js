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
    targetCancellations: 4,
    unlocked: true,
    description: "Wide fungal corridors with gentle bioluminescent drift.",
  },
  {
    id: 2,
    name: "Grove II — Tangled Hyphae (Finale)",
    difficulty: "Normal",
    targetCancellations: 6,
    unlocked: false,
    description: "Complex hyphae, 3 wave-splitters, and moving spore hazards.",
  },
  {
    id: 3,
    name: "Grove III — Abyssal Core",
    difficulty: "Hard",
    targetCancellations: 8,
    unlocked: false,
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
  health: 100,
  maxHealth: 100,
  invulnTimer: 0,
};

const mainMenuEl = document.getElementById("mainMenu");
const levelSelectMenuEl = document.getElementById("levelSelectMenu");
const instructionsMenuEl = document.getElementById("instructionsMenu");
const endScreenEl = document.getElementById("endScreen");
const endEyebrowEl = document.getElementById("endEyebrow");
const endTitleEl = document.getElementById("endTitle");
const endMessageEl = document.getElementById("endMessage");
const gameHudEl = document.getElementById("gameHud");
const selectedLevelNameEl = document.getElementById("selectedLevelName");
const selectedDifficultyEl = document.getElementById("selectedDifficulty");
const hudLevelTitleEl = document.getElementById("hudLevelTitle");
const hudObjectiveEl = document.getElementById("hudObjective");
const hudHealthTextEl = document.getElementById("hudHealthText");
const hudHealthFillEl = document.getElementById("hudHealthFill");
const hudProgressTextEl = document.getElementById("hudProgressText");
const hudProgressFillEl = document.getElementById("hudProgressFill");
const hudRipplesEl = document.getElementById("hudRipples");
const hudPuzzleStatusEl = document.getElementById("hudPuzzleStatus");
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

// Floating bioluminescent spores (some are dangerous toxic spores)
const spores = Array.from({ length: 55 }, (_, i) => {
  const dangerous = i % 5 === 0;
  return {
    x: rand() * canvas.width,
    y: rand() * canvas.height,
    r: dangerous ? 3.2 + rand() * 1.4 : 0.8 + rand() * 2.2,
    speedY: -0.12 - rand() * 0.25,
    speedX: (rand() - 0.5) * 0.2,
    phase: rand() * Math.PI * 2,
    dangerous,
    color: dangerous ? "244, 63, 94" : rand() > 0.3 ? "94, 234, 212" : "167, 243, 208",
  };
});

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

// Interactive Hyphae Network Nodes & Pathways
const networkNodes = [
  { id: "src", x: 65, y: 215, type: "source", active: true, label: "Source" },
  { id: "n1", x: 250, y: 175, type: "relay", active: true, label: "Relay A" },
  { id: "n2", x: 435, y: 180, type: "relay", active: false, label: "Relay B" },
  { id: "n3", x: 245, y: 440, type: "relay", active: true, label: "Relay C" },
  { id: "n4", x: 475, y: 475, type: "relay", active: false, label: "Relay D" },
  { id: "n5", x: 690, y: 185, type: "relay", active: true, label: "Relay E" },
  { id: "core", x: 885, y: 310, type: "receiver", active: false, label: "Core" },
];

const networkEdges = [
  { from: "src", to: "n1" },
  { from: "n1", to: "n2" },
  { from: "n1", to: "n3" },
  { from: "n3", to: "n4" },
  { from: "n2", to: "n4" },
  { from: "n2", to: "n5" },
  { from: "n5", to: "core" },
  { from: "n4", to: "core" },
];

// Interactive Wave-Splitters placed on network junctions
const waveSplitters = [
  {
    id: "sp1",
    nodeId: "n1",
    x: 250,
    y: 175,
    modeIndex: 0,
    modes: [
      { label: "UP", targets: ["n2"] },
      { label: "DOWN", targets: ["n3"] },
      { label: "DUAL", targets: ["n2", "n3"] },
    ],
  },
  {
    id: "sp2",
    nodeId: "n2",
    x: 435,
    y: 180,
    modeIndex: 0,
    modes: [
      { label: "RIGHT", targets: ["n5"] },
      { label: "DOWN", targets: ["n4"] },
      { label: "DUAL", targets: ["n5", "n4"] },
    ],
  },
  {
    id: "sp3",
    nodeId: "n4",
    x: 475,
    y: 475,
    modeIndex: 0,
    minLevel: 2,
    modes: [
      { label: "CORE", targets: ["core"] },
      { label: "UP", targets: ["n2"] },
      { label: "DUAL", targets: ["core", "n2"] },
    ],
  },
];

const energizedNodes = new Set();
const activeRipples = [];
const cancellationEffects = [];
let rippleSpawnTimer = 0;
let counterRippleSpawnTimer = 0;
let cancelledCount = 0;
let sporesActive = true;
let levelCompleted = false;
let currentPuzzleIndex = 0;

// EMP pulse & switch lock state (Level 2+)
let lastUsedSwitch = null; // { kind: "splitter" | "relay", ref }
let lockedSwitch = null; // { kind, ref, remainingFrames }
let empTimer = 0;
let empWave = null;
let audioCtx = null;
let musicStarted = false;
const fxParticles = [];

function ensureAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume();
  }
  if (!musicStarted) {
    startAmbientMusic();
  }
}

function startAmbientMusic() {
  if (musicStarted || !audioCtx) return;
  musicStarted = true;
  try {
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.045, audioCtx.currentTime);
    masterGain.connect(audioCtx.destination);

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(320, audioCtx.currentTime);
    filter.connect(masterGain);

    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    osc1.type = "sine";
    osc2.type = "triangle";
    osc1.frequency.setValueAtTime(73.42, audioCtx.currentTime); // D2
    osc2.frequency.setValueAtTime(110.0, audioCtx.currentTime); // A2
    osc1.connect(filter);
    osc2.connect(filter);
    osc1.start();
    osc2.start();
  } catch {
    // Ignore if audio is blocked
  }
}

function spawnParticles(x, y, color, count = 12) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.2 + Math.random() * 2.4;
    fxParticles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      r: 1.8 + Math.random() * 2.2,
      alpha: 1,
      color,
    });
  }
}

function playTone(freqStart, freqEnd, duration, type = "sawtooth") {
  try {
    ensureAudioContext();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freqEnd, audioCtx.currentTime + duration);
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch {
    // Ignore audio errors if blocked by browser autoplay policy
  }
}

// Dormant spore dead-end hazards that cycle periodically and follow predefined paths in Level 2+
const sporeHazards = [
  {
    x: 115,
    y: 395,
    radius: 24,
    state: "dormant",
    offset: 0,
    pathIndex: 0,
    pathDir: 1,
    speed: 1.1,
    waypoints: [
      { x: 115, y: 395 },
      { x: 245, y: 435 },
      { x: 370, y: 455 },
    ],
  },
  {
    x: 435,
    y: 120,
    radius: 24,
    state: "dormant",
    offset: 80,
    pathIndex: 0,
    pathDir: 1,
    speed: 1.25,
    waypoints: [
      { x: 435, y: 120 },
      { x: 435, y: 245 },
      { x: 435, y: 365 },
    ],
  },
  {
    x: 690,
    y: 430,
    radius: 24,
    state: "dormant",
    offset: 160,
    pathIndex: 0,
    pathDir: 1,
    speed: 1.15,
    waypoints: [
      { x: 690, y: 430 },
      { x: 585, y: 460 },
      { x: 485, y: 470 },
    ],
  },
  {
    x: 690,
    y: 185,
    radius: 22,
    state: "dormant",
    offset: 220,
    pathIndex: 0,
    pathDir: 1,
    speed: 1.2,
    waypoints: [
      { x: 610, y: 180 },
      { x: 740, y: 205 },
      { x: 845, y: 270 },
    ],
  },
];

const LEVEL1_PUZZLES = [
  {
    title: "Puzzle 1/2: Shift Splitter A to UP & Splitter B to RIGHT",
    requiredCancelled: 2,
  },
  {
    title: "Puzzle 2/2: Shift Splitter A to DUAL & Splitter B to DOWN",
    requiredCancelled: 4,
  },
];

function getEdgeCurveMidpoint(fromNode, toNode, edgeIndex) {
  return {
    x: (fromNode.x + toNode.x) / 2,
    y: (fromNode.y + toNode.y) / 2 + (edgeIndex % 2 === 0 ? -14 : 14),
  };
}

function spawnRippleOnEdge(fromId, toId, edgeIndex, phase = 1) {
  const fromNode = networkNodes.find((n) => n.id === fromId);
  if (!fromNode) return;
  const speedByDiff = { Easy: 0.009, Normal: 0.013, Hard: 0.017 };
  activeRipples.push({
    fromId,
    toId,
    edgeIndex,
    phase, // 1 = destructive (crimson), -1 = counter-phase (cyan)
    progress: 0,
    speed: speedByDiff[selectedLevel.difficulty] || 0.013,
    x: fromNode.x,
    y: fromNode.y,
    dirX: 1,
    dirY: 0,
  });
}

function getSplitterForNode(nodeId) {
  return (
    waveSplitters.find(
      (sp) => sp.nodeId === nodeId && (!sp.minLevel || selectedLevel.id >= sp.minLevel)
    ) || null
  );
}

function isEdgeAllowedBySplitter(fromId, toId) {
  const splitter = getSplitterForNode(fromId);
  if (!splitter) return true;
  const activeMode = splitter.modes[splitter.modeIndex];
  return activeMode.targets.includes(toId);
}

function updateNetworkState() {
  energizedNodes.clear();
  const queue = [];

  for (const node of networkNodes) {
    if (node.type === "source") {
      energizedNodes.add(node.id);
      queue.push(node.id);
    }
  }

  while (queue.length > 0) {
    const currentId = queue.shift();
    for (const edge of networkEdges) {
      let neighborId = null;
      if (edge.from === currentId && isEdgeAllowedBySplitter(currentId, edge.to)) {
        neighborId = edge.to;
      } else if (edge.to === currentId && isEdgeAllowedBySplitter(currentId, edge.from)) {
        neighborId = edge.from;
      }

      if (!neighborId || energizedNodes.has(neighborId)) continue;

      const neighbor = networkNodes.find((n) => n.id === neighborId);
      if (!neighbor) continue;

      if (neighbor.type === "receiver") {
        energizedNodes.add(neighbor.id);
      } else if (neighbor.active) {
        energizedNodes.add(neighbor.id);
        queue.push(neighbor.id);
      }
    }
  }

  const coreNode = networkNodes.find((n) => n.type === "receiver");
  if (coreNode) {
    coreNode.active = energizedNodes.has(coreNode.id);
  }
}

updateNetworkState();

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

  // Draw visible connected pathways between network nodes
  for (let i = 0; i < networkEdges.length; i++) {
    const edge = networkEdges[i];
    const fromNode = networkNodes.find((n) => n.id === edge.from);
    const toNode = networkNodes.find((n) => n.id === edge.to);
    if (!fromNode || !toNode) continue;

    const isEnergized =
      energizedNodes.has(fromNode.id) &&
      isEdgeAllowedBySplitter(fromNode.id, toNode.id) &&
      (toNode.type === "receiver" ? energizedNodes.has(toNode.id) : toNode.active && energizedNodes.has(toNode.id));

    const midX = (fromNode.x + toNode.x) / 2;
    const midY = (fromNode.y + toNode.y) / 2 + (i % 2 === 0 ? -14 : 14);

    // Outer glow for energized paths
    if (isEnergized) {
      ctx.beginPath();
      ctx.moveTo(fromNode.x, fromNode.y);
      ctx.quadraticCurveTo(midX, midY, toNode.x, toNode.y);
      ctx.strokeStyle = "rgba(45, 212, 191, 0.24)";
      ctx.lineWidth = 8;
      ctx.stroke();
    }

    // Main pathway filament
    ctx.beginPath();
    ctx.moveTo(fromNode.x, fromNode.y);
    ctx.quadraticCurveTo(midX, midY, toNode.x, toNode.y);
    ctx.setLineDash(isEnergized ? [] : [6, 6]);
    ctx.strokeStyle = isEnergized ? "#5eead4" : "rgba(100, 116, 139, 0.45)";
    ctx.lineWidth = isEnergized ? 2.6 : 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Animated signal pulse along energized pathways
    if (isEnergized) {
      const t = ((time * 0.012 + i * 0.23) % 1);
      const invT = 1 - t;
      const px = invT * invT * fromNode.x + 2 * invT * t * midX + t * t * toNode.x;
      const py = invT * invT * fromNode.y + 2 * invT * t * midY + t * t * toNode.y;

      ctx.beginPath();
      ctx.arc(px, py, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = "#f0fdfa";
      ctx.fill();
    }
  }

  // Draw interactive network nodes
  for (const node of networkNodes) {
    const isPowered = energizedNodes.has(node.id);
    const distToPlayer = Math.hypot(player.x - node.x, player.y - node.y);
    const isNear = gameState === "playing" && node.type === "relay" && distToPlayer < 48;

    // Node halo
    if (isPowered || node.active) {
      const halo = ctx.createRadialGradient(node.x, node.y, 2, node.x, node.y, 26);
      const color = node.type === "receiver" ? "251, 191, 36" : "94, 234, 212";
      halo.addColorStop(0, `rgba(${color}, 0.38)`);
      halo.addColorStop(1, `rgba(${color}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(node.x, node.y, 26, 0, Math.PI * 2);
      ctx.fill();
    }

    // Proximity highlight ring for interactive relay nodes
    if (isNear) {
      ctx.beginPath();
      ctx.arc(node.x, node.y, 18 + Math.sin(time * 0.1) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(253, 230, 138, 0.85)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    // Node body
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.type === "relay" ? 9 : 11, 0, Math.PI * 2);
    if (node.type === "source") {
      ctx.fillStyle = "#2dd4bf";
    } else if (node.type === "receiver") {
      ctx.fillStyle = isPowered ? "#fbbf24" : "#334155";
    } else {
      ctx.fillStyle = node.active ? (isPowered ? "#10b981" : "#0f766e") : "#1e293b";
    }
    ctx.fill();

    ctx.strokeStyle = isPowered ? "#f0fdfa" : "#64748b";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Interaction hint
    if (isNear && !getSplitterForNode(node.id)) {
      ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("[E] Toggle", node.x, node.y - 22);
    }
  }

  // Draw interactive wave-splitters with directional indicators
  for (const sp of waveSplitters) {
    if (sp.minLevel && selectedLevel.id < sp.minLevel) continue;
    const activeMode = sp.modes[sp.modeIndex];
    const isPowered = energizedNodes.has(sp.nodeId);
    const distToPlayer = Math.hypot(player.x - sp.x, player.y - sp.y);
    const isNear = gameState === "playing" && distToPlayer < 52;

    // Directional beams pointing to active targets
    for (const targetId of activeMode.targets) {
      const targetNode = networkNodes.find((n) => n.id === targetId);
      if (!targetNode) continue;
      const angle = Math.atan2(targetNode.y - sp.y, targetNode.x - sp.x);
      const tipX = sp.x + Math.cos(angle) * 24;
      const tipY = sp.y + Math.sin(angle) * 24;

      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(tipX, tipY);
      ctx.strokeStyle = isPowered ? "#fde68a" : "#94a3b8";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // Arrowhead
      ctx.beginPath();
      ctx.arc(tipX, tipY, 3, 0, Math.PI * 2);
      ctx.fillStyle = isPowered ? "#fde68a" : "#94a3b8";
      ctx.fill();
    }

    // Crystalline diamond prism body
    ctx.save();
    ctx.translate(sp.x, sp.y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = isPowered ? "#0f766e" : "#1e293b";
    ctx.strokeStyle = isNear ? "#fde68a" : "#5eead4";
    ctx.lineWidth = isNear ? 2.5 : 1.8;
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.restore();

    // Mode label
    ctx.font = "bold 10px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#f0fdfa";
    ctx.fillText(activeMode.label, sp.x, sp.y + 24);

    if (isNear) {
      ctx.font = "11px 'Segoe UI', system-ui, sans-serif";
      ctx.fillStyle = "#fde68a";
      ctx.fillText("[E / Click] Shift Splitter", sp.x, sp.y - 24);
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
  endScreenEl.classList.toggle("hidden", state !== "victory" && state !== "gameover");
  gameHudEl.classList.toggle("hidden", state !== "playing");
}

function showEndScreen(isVictory, message) {
  endEyebrowEl.textContent = isVictory ? "OBJECTIVES COMPLETE" : "SIGNAL LOST";
  endTitleEl.textContent = isVictory ? "Victory!" : "Game Over";
  endTitleEl.style.color = isVictory ? "#5eead4" : "#fda4af";
  endMessageEl.textContent = message;
  setScreen(isVictory ? "victory" : "gameover");
}

function isLevel2FinalAligned() {
  const sp1 = waveSplitters[0];
  const sp2 = waveSplitters[1];
  const sp3 = waveSplitters[2];
  if (!sp1 || !sp2 || !sp3) return false;
  return (
    sp1.modes[sp1.modeIndex].label === "DUAL" &&
    sp2.modes[sp2.modeIndex].label === "DOWN" &&
    sp3.modes[sp3.modeIndex].label === "DUAL"
  );
}

function updateHud() {
  const target = selectedLevel.targetCancellations || 5;
  const hpPct = Math.max(0, Math.min(100, (player.health / player.maxHealth) * 100));
  const progPct = Math.max(0, Math.min(100, (cancelledCount / target) * 100));
  const destructiveCount = activeRipples.filter((r) => r.phase === 1).length;
  const coreOnline = energizedNodes.has("core");

  hudLevelTitleEl.textContent = `${selectedLevel.name} · ${selectedLevel.difficulty}`;
  if (levelCompleted) {
    hudObjectiveEl.textContent =
      selectedLevel.id === 2
        ? "Final Puzzle Solved! Fungal Grove Stabilized!"
        : "Success! All Puzzles Complete — Level 2 Unlocked!";
  } else if (selectedLevel.id === 1) {
    const puzzle = LEVEL1_PUZZLES[Math.min(currentPuzzleIndex, LEVEL1_PUZZLES.length - 1)];
    hudObjectiveEl.textContent = puzzle.title;
  } else if (selectedLevel.id === 2) {
    const aligned = isLevel2FinalAligned();
    hudObjectiveEl.textContent = aligned
      ? `Aligned! Cancel ${Math.max(0, target - cancelledCount)} more ripples`
      : "Final Puzzle: Align Splitters (A: DUAL, B: DOWN, C: DUAL)";
  } else {
    hudObjectiveEl.textContent = `Objective: Energize Core & Cancel ${target} Ripples`;
  }

  hudHealthTextEl.textContent = `${player.health}/${player.maxHealth}`;
  hudHealthFillEl.style.width = `${hpPct}%`;

  hudProgressTextEl.textContent = `${cancelledCount}/${target}`;
  hudProgressFillEl.style.width = `${progPct}%`;

  hudRipplesEl.textContent = `Destructive Ripples: ${destructiveCount}`;
  hudPuzzleStatusEl.textContent = coreOnline ? "Core: Synchronized" : "Core: Offline";
  hudPuzzleStatusEl.className = `hud-stat ${coreOnline ? "status-online" : "status-offline"}`;
}

function updateSelectedLevelUI() {
  selectedLevelNameEl.textContent = selectedLevel.name;
  selectedDifficultyEl.textContent = selectedLevel.difficulty;
  updateHud();
}

function renderLevelCards() {
  levelListEl.innerHTML = "";
  for (const level of LEVELS) {
    const card = document.createElement("button");
    card.type = "button";
    const isLocked = !level.unlocked;
    card.className = `level-card${level.id === selectedLevel.id ? " selected" : ""}${isLocked ? " locked" : ""}`;
    card.disabled = isLocked;
    card.innerHTML = `
      <h3>${level.name}</h3>
      <span class="level-diff">${isLocked ? "Locked" : `Difficulty: ${level.difficulty}`}</span>
      <p>${isLocked ? "Complete the previous grove to unlock." : level.description}</p>
    `;
    if (!isLocked) {
      card.addEventListener("click", () => {
        selectedLevel = level;
        updateSelectedLevelUI();
        renderLevelCards();
        setScreen("menu");
      });
    }
    levelListEl.appendChild(card);
  }
}

function loadLevel(level) {
  selectedLevel = level;
  cancelledCount = 0;
  levelCompleted = false;
  currentPuzzleIndex = 0;
  lastUsedSwitch = null;
  lockedSwitch = null;
  empTimer = 0;
  empWave = null;
  activeRipples.length = 0;
  cancellationEffects.length = 0;
  rippleSpawnTimer = 0;
  counterRippleSpawnTimer = 0;
  player.health = player.maxHealth;
  player.invulnTimer = 0;
  player.vx = 0;
  player.vy = 0;

  if (level.id === 1) {
    // Level 1: Controlled tutorial room
    sporesActive = false; // Keep dormant spore dead-ends inactive initially
    player.x = 180;
    player.y = 210;

    // Simple initial state: sp1 points to dormant dead-end (DOWN) so player learns to shift it UP
    waveSplitters[0].modeIndex = 1; // DOWN
    waveSplitters[1].modeIndex = 0; // RIGHT

    for (const node of networkNodes) {
      if (node.id === "n3" || node.id === "n4") {
        node.active = false; // Dormant dead-end branches
      } else if (node.type === "relay") {
        node.active = true;
      }
    }
  } else {
    sporesActive = true;
    player.x = 440;
    player.y = 295;
    waveSplitters[0].modeIndex = 0;
    waveSplitters[1].modeIndex = 0;
    for (const node of networkNodes) {
      if (node.id === "n2" || node.id === "n4") {
        node.active = false;
      } else if (node.type === "relay") {
        node.active = true;
      }
    }
  }

  updateNetworkState();
  updateSelectedLevelUI();
}

document.getElementById("btnStartGame").addEventListener("click", () => {
  ensureAudioContext();
  loadLevel(selectedLevel);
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

document.getElementById("btnRestartLevel").addEventListener("click", () => {
  loadLevel(selectedLevel);
  setScreen("playing");
});

document.getElementById("btnEndMenu").addEventListener("click", () => {
  setScreen("menu");
});

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect =
      yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function collidesWithRockMasses(cx, cy, radius) {
  for (const poly of rockMasses) {
    if (pointInPolygon(cx, cy, poly)) return true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      if (distToSegment(cx, cy, poly[j].x, poly[j].y, poly[i].x, poly[i].y) < radius) {
        return true;
      }
    }
  }
  return false;
}

function damagePlayer(amount) {
  if (player.invulnTimer > 0 || gameState !== "playing") return;
  player.health = Math.max(0, player.health - amount);
  player.invulnTimer = 45;
  playTone(150, 65, 0.18, "sawtooth");
  spawnParticles(player.x, player.y, "244, 63, 94", 10);
  updateSelectedLevelUI();
  if (player.health <= 0) {
    activeRipples.length = 0;
    playTone(220, 75, 0.4, "sawtooth");
    showEndScreen(false, "Your health reached zero in the subterranean grove.");
  }
}

function updatePlayer() {
  if (gameState !== "playing") return;

  if (player.invulnTimer > 0) {
    player.invulnTimer -= 1;
  }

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

  const pad = player.radius + 4;

  // Move X with obstacle & boundary collision
  const nextX = Math.max(pad, Math.min(canvas.width - pad, player.x + player.vx));
  if (!collidesWithRockMasses(nextX, player.y, player.radius - 2)) {
    player.x = nextX;
  } else {
    player.vx = 0;
  }

  // Move Y with obstacle & boundary collision
  const nextY = Math.max(pad, Math.min(canvas.height - pad, player.y + player.vy));
  if (!collidesWithRockMasses(player.x, nextY, player.radius - 2)) {
    player.y = nextY;
  } else {
    player.vy = 0;
  }

  const moving = Math.hypot(player.vx, player.vy) > 0.25;
  if (moving) {
    player.walkCycle += 0.2;
  }

  // Detect contact with dangerous spores (inactive in Level 1 tutorial)
  if (sporesActive) {
    for (const s of spores) {
      if (s.dangerous && Math.hypot(player.x - s.x, player.y - s.y) < player.radius + s.r + 2) {
        damagePlayer(10);
        break;
      }
    }
  }

  // Detect contact with active spore dead-end hazards
  if (sporesActive) {
    for (const h of sporeHazards) {
      if (h.state === "active" && Math.hypot(player.x - h.x, player.y - h.y) < player.radius + h.radius) {
        damagePlayer(15);
        break;
      }
    }
  }

  // Detect contact with destructive network ripple hazards
  for (const r of activeRipples) {
    if (r.phase === 1 && Math.hypot(player.x - r.x, player.y - r.y) < player.radius + 10) {
      damagePlayer(15);
      break;
    }
  }
}

function drawPlayer() {
  const { x, y, facing, walkCycle, invulnTimer } = player;
  const bob = Math.sin(walkCycle) * 2;
  const isHit = invulnTimer > 0 && Math.floor(invulnTimer / 4) % 2 === 0;

  ctx.save();
  ctx.translate(x, y);

  // Soft bioluminescent aura around player for clear visibility
  const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
  aura.addColorStop(0, isHit ? "rgba(244, 63, 94, 0.45)" : "rgba(94, 234, 212, 0.32)");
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

function shiftSplitter(splitter) {
  if (!splitter) return;
  if (lockedSwitch && lockedSwitch.ref === splitter) return;
  splitter.modeIndex = (splitter.modeIndex + 1) % splitter.modes.length;
  lastUsedSwitch = { kind: "splitter", ref: splitter };
  playTone(560, 780, 0.08, "triangle");
  spawnParticles(splitter.x, splitter.y, "94, 234, 212", 8);
  updateNetworkState();
}

function toggleRelayNode(node) {
  if (!node || node.type !== "relay") return;
  if (lockedSwitch && lockedSwitch.ref === node) return;
  node.active = !node.active;
  lastUsedSwitch = { kind: "relay", ref: node };
  playTone(420, 620, 0.08, "triangle");
  spawnParticles(node.x, node.y, "94, 234, 212", 8);
  updateNetworkState();
}

canvas.addEventListener("click", (event) => {
  if (gameState !== "playing") return;
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const clickX = (event.clientX - rect.left) * scaleX;
  const clickY = (event.clientY - rect.top) * scaleY;

  for (const sp of waveSplitters) {
    if (Math.hypot(clickX - sp.x, clickY - sp.y) <= 24) {
      shiftSplitter(sp);
      return;
    }
  }

  for (const node of networkNodes) {
    if (node.type === "relay" && Math.hypot(clickX - node.x, clickY - node.y) <= 22) {
      toggleRelayNode(node);
      break;
    }
  }
});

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

  if (gameState === "playing" && (event.code === "KeyE" || event.code === "Space")) {
    event.preventDefault();
    for (const sp of waveSplitters) {
      if (Math.hypot(player.x - sp.x, player.y - sp.y) < 52) {
        shiftSplitter(sp);
        return;
      }
    }
    for (const node of networkNodes) {
      if (node.type === "relay" && Math.hypot(player.x - node.x, player.y - node.y) < 48) {
        toggleRelayNode(node);
        break;
      }
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.code);
});

function updateRipples() {
  if (gameState !== "playing") return;

  rippleSpawnTimer += 1;
  if (rippleSpawnTimer >= 95) {
    rippleSpawnTimer = 0;
    for (let i = 0; i < networkEdges.length; i++) {
      const edge = networkEdges[i];
      if (edge.from === "src" && energizedNodes.has(edge.to)) {
        spawnRippleOnEdge("src", edge.to, i, 1);
      }
    }
  }

  // Emit counter-phase interferometer waves from Core when energized
  counterRippleSpawnTimer += 1;
  if (counterRippleSpawnTimer >= 95 && energizedNodes.has("core")) {
    counterRippleSpawnTimer = 0;
    for (let i = 0; i < networkEdges.length; i++) {
      const edge = networkEdges[i];
      if (edge.to === "core" && energizedNodes.has(edge.from)) {
        spawnRippleOnEdge("core", edge.from, i, -1);
      }
    }
  }

  for (let i = activeRipples.length - 1; i >= 0; i--) {
    const r = activeRipples[i];
    const fromNode = networkNodes.find((n) => n.id === r.fromId);
    const toNode = networkNodes.find((n) => n.id === r.toId);

    if (!fromNode || !toNode || !energizedNodes.has(r.toId)) {
      activeRipples.splice(i, 1);
      continue;
    }

    r.progress += r.speed;
    const t = Math.min(1, r.progress);
    const invT = 1 - t;
    const mid = getEdgeCurveMidpoint(fromNode, toNode, r.edgeIndex);

    // Position on quadratic Bezier curve
    r.x = invT * invT * fromNode.x + 2 * invT * t * mid.x + t * t * toNode.x;
    r.y = invT * invT * fromNode.y + 2 * invT * t * mid.y + t * t * toNode.y;

    // Continuous tangent direction tracking
    const tx = 2 * invT * (mid.x - fromNode.x) + 2 * t * (toNode.x - mid.x);
    const ty = 2 * invT * (mid.y - fromNode.y) + 2 * t * (toNode.y - mid.y);
    const len = Math.hypot(tx, ty) || 1;
    r.dirX = tx / len;
    r.dirY = ty / len;

    if (r.progress >= 1) {
      // Branch to connected downstream energized edges
      for (let eIdx = 0; eIdx < networkEdges.length; eIdx++) {
        const edge = networkEdges[eIdx];
        let nextId = null;
        if (edge.from === r.toId && edge.to !== r.fromId) {
          nextId = edge.to;
        } else if (edge.to === r.toId && edge.from !== r.fromId) {
          nextId = edge.from;
        }

        if (
          nextId &&
          (r.phase === -1 || isEdgeAllowedBySplitter(r.toId, nextId)) &&
          energizedNodes.has(nextId)
        ) {
          spawnRippleOnEdge(r.toId, nextId, eIdx, r.phase);
        }
      }
      activeRipples.splice(i, 1);
    }
  }

  // Interferometer wave cancellation: opposite-phase waves meet and cancel
  const toRemove = new Set();
  for (let i = 0; i < activeRipples.length; i++) {
    if (toRemove.has(i)) continue;
    for (let j = i + 1; j < activeRipples.length; j++) {
      if (toRemove.has(j)) continue;
      const a = activeRipples[i];
      const b = activeRipples[j];
      if (a.phase === b.phase) continue;

      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      if (dist < 22) {
        toRemove.add(i);
        toRemove.add(j);
        cancelledCount += 1;

        if (selectedLevel.id === 1 && !levelCompleted) {
          const currentPuzzle = LEVEL1_PUZZLES[currentPuzzleIndex];
          if (currentPuzzle && cancelledCount >= currentPuzzle.requiredCancelled) {
            if (currentPuzzleIndex < LEVEL1_PUZZLES.length - 1) {
              currentPuzzleIndex += 1;
              // Activate lower relay for Puzzle 2
              const n4 = networkNodes.find((n) => n.id === "n4");
              if (n4) n4.active = true;
              updateNetworkState();
            } else {
              // All Level 1 puzzles completed & destructive ripples cancelled
              levelCompleted = true;
              activeRipples.length = 0;
              LEVELS[1].unlocked = true;
              playTone(440, 880, 0.35, "sine");
              showEndScreen(true, "All Level 1 puzzles solved! Level 2 is now unlocked.");
            }
          }
        } else if (
          selectedLevel.id === 2 &&
          cancelledCount >= (selectedLevel.targetCancellations || 6) &&
          isLevel2FinalAligned() &&
          !levelCompleted
        ) {
          levelCompleted = true;
          activeRipples.length = 0;
          playTone(440, 880, 0.35, "sine");
          const nextLevel = LEVELS.find((l) => l.id === 3);
          if (nextLevel) nextLevel.unlocked = true;
          showEndScreen(true, "Final Puzzle Solved! Fungal Grove stabilized and Level 3 unlocked.");
        } else if (
          selectedLevel.id !== 2 &&
          cancelledCount >= (selectedLevel.targetCancellations || 5) &&
          !levelCompleted
        ) {
          levelCompleted = true;
          activeRipples.length = 0;
          const nextLevel = LEVELS.find((l) => l.id === selectedLevel.id + 1);
          if (nextLevel) nextLevel.unlocked = true;
          showEndScreen(true, "All grove objectives completed!");
        }

        updateSelectedLevelUI();
        cancellationEffects.push({
          x: (a.x + b.x) / 2,
          y: (a.y + b.y) / 2,
          radius: 6,
          alpha: 1,
        });
        playTone(480, 960, 0.2, "sine");
        spawnParticles((a.x + b.x) / 2, (a.y + b.y) / 2, "253, 230, 138", 14);
        break;
      }
    }
  }

  if (toRemove.size > 0) {
    const indices = Array.from(toRemove).sort((a, b) => b - a);
    for (const idx of indices) {
      activeRipples.splice(idx, 1);
    }
  }

  // Update cancellation visual effects
  for (let i = cancellationEffects.length - 1; i >= 0; i--) {
    const fx = cancellationEffects[i];
    fx.radius += 1.6;
    fx.alpha -= 0.025;
    if (fx.alpha <= 0) {
      cancellationEffects.splice(i, 1);
    }
  }
}

function drawRipples() {
  for (const r of activeRipples) {
    const angle = Math.atan2(r.dirY, r.dirX);
    const pulse = 10 + Math.sin(time * 0.25) * 3;

    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(angle);

    // Destructive (crimson) vs Counter-phase (cyan) outer glow
    const isDestructive = r.phase === 1;
    const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, pulse + 10);
    glow.addColorStop(0, isDestructive ? "rgba(251, 113, 133, 0.75)" : "rgba(94, 234, 212, 0.75)");
    glow.addColorStop(0.5, isDestructive ? "rgba(244, 63, 94, 0.35)" : "rgba(45, 212, 191, 0.35)");
    glow.addColorStop(1, isDestructive ? "rgba(244, 63, 94, 0)" : "rgba(45, 212, 191, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, pulse + 10, 0, Math.PI * 2);
    ctx.fill();

    // Expanding ripple ring
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.strokeStyle = isDestructive ? "rgba(253, 164, 175, 0.85)" : "rgba(153, 246, 228, 0.85)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Directional shockwave chevron
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-5, -6);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fillStyle = "#fff1f2";
    ctx.fill();

    ctx.restore();
  }

  // Draw wave cancellation burst effects
  for (const fx of cancellationEffects) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(253, 230, 138, ${fx.alpha})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(fx.x, fx.y, fx.radius * 0.55, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(240, 253, 250, ${fx.alpha * 0.6})`;
    ctx.fill();

    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = `rgba(253, 230, 138, ${fx.alpha})`;
    ctx.fillText("WAVE CANCELLED", fx.x, fx.y - fx.radius - 6);
    ctx.restore();
  }
}

function updateSporeHazards() {
  if (gameState !== "playing" || !sporesActive) {
    for (const h of sporeHazards) {
      h.state = "dormant";
    }
    return;
  }

  const dormantDur = 140;
  const warningDur = 65;
  const activeDur = 95;
  const totalCycle = dormantDur + warningDur + activeDur;

  for (const h of sporeHazards) {
    // Follow predefined waypoint paths in Level 2+
    if (selectedLevel.id >= 2 && h.waypoints && h.waypoints.length > 1) {
      const target = h.waypoints[h.pathIndex];
      const dx = target.x - h.x;
      const dy = target.y - h.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= h.speed) {
        h.x = target.x;
        h.y = target.y;
        if (h.pathIndex + h.pathDir >= h.waypoints.length || h.pathIndex + h.pathDir < 0) {
          h.pathDir *= -1;
        }
        h.pathIndex += h.pathDir;
      } else {
        h.x += (dx / dist) * h.speed;
        h.y += (dy / dist) * h.speed;
      }
    }

    const t = (time + h.offset) % totalCycle;
    if (t < dormantDur) {
      h.state = "dormant";
      h.progress = t / dormantDur;
    } else if (t < dormantDur + warningDur) {
      h.state = "warning";
      h.progress = (t - dormantDur) / warningDur;
    } else {
      h.state = "active";
      h.progress = (t - dormantDur - warningDur) / activeDur;
    }
  }
}

function drawSporeHazards() {
  // Draw predefined patrol paths in Level 2+ so dangerous areas are clear
  if (selectedLevel.id >= 2 && gameState === "playing") {
    ctx.save();
    ctx.setLineDash([4, 6]);
    ctx.strokeStyle = "rgba(244, 63, 94, 0.25)";
    ctx.lineWidth = 1.5;
    for (const h of sporeHazards) {
      if (!h.waypoints || h.waypoints.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(h.waypoints[0].x, h.waypoints[0].y);
      for (let i = 1; i < h.waypoints.length; i++) {
        ctx.lineTo(h.waypoints[i].x, h.waypoints[i].y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const h of sporeHazards) {
    ctx.save();
    ctx.translate(h.x, h.y);

    if (h.state === "dormant") {
      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.6, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(30, 41, 59, 0.7)";
      ctx.fill();
      ctx.strokeStyle = "rgba(100, 116, 139, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    } else if (h.state === "warning") {
      // Glowing amber/orange warning animation before activation
      const pulse = 0.5 + 0.5 * Math.sin(time * 0.35);
      const warnGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, h.radius + 14);
      warnGlow.addColorStop(0, `rgba(251, 191, 36, ${0.55 * pulse})`);
      warnGlow.addColorStop(1, "rgba(251, 191, 36, 0)");
      ctx.fillStyle = warnGlow;
      ctx.beginPath();
      ctx.arc(0, 0, h.radius + 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, h.radius * (0.65 + 0.35 * h.progress), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.6 + 0.4 * pulse})`;
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (h.state === "active") {
      // Active toxic crimson spore cloud
      const pulse = 0.85 + 0.15 * Math.sin(time * 0.25);
      const activeGlow = ctx.createRadialGradient(0, 0, 4, 0, 0, h.radius + 12);
      activeGlow.addColorStop(0, "rgba(244, 63, 94, 0.78)");
      activeGlow.addColorStop(0.6, "rgba(225, 29, 72, 0.42)");
      activeGlow.addColorStop(1, "rgba(225, 29, 72, 0)");
      ctx.fillStyle = activeGlow;
      ctx.beginPath();
      ctx.arc(0, 0, (h.radius + 12) * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, h.radius * 0.85, 0, Math.PI * 2);
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

function updateEmpSystem() {
  if (gameState !== "playing" || selectedLevel.id < 2 || levelCompleted) {
    return;
  }

  empTimer += 1;
  if (empTimer >= 300) {
    empTimer = 0;
    empWave = { x: canvas.width / 2, y: canvas.height / 2, radius: 20, alpha: 0.9 };
    playTone(520, 110, 0.35, "sawtooth");
    spawnParticles(canvas.width / 2, canvas.height / 2, "167, 139, 250", 16);

    if (lastUsedSwitch) {
      lockedSwitch = {
        kind: lastUsedSwitch.kind,
        ref: lastUsedSwitch.ref,
        remainingFrames: 180,
      };
    }
  }

  if (empWave) {
    empWave.radius += 16;
    empWave.alpha -= 0.025;
    if (empWave.alpha <= 0) {
      empWave = null;
    }
  }

  if (lockedSwitch) {
    lockedSwitch.remainingFrames -= 1;
    if (lockedSwitch.remainingFrames <= 0) {
      lockedSwitch = null;
      playTone(320, 640, 0.18, "sine");
    }
  }
}

function drawEmpAndLockFeedback() {
  if (empWave) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(empWave.x, empWave.y, empWave.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(167, 139, 250, ${empWave.alpha})`;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }

  if (lockedSwitch) {
    const target = lockedSwitch.ref;
    const secs = (lockedSwitch.remainingFrames / 60).toFixed(1);
    ctx.save();
    ctx.beginPath();
    ctx.arc(target.x, target.y, 20 + Math.sin(time * 0.25) * 2, 0, Math.PI * 2);
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.font = "bold 11px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "#fda4af";
    ctx.fillText(`EMP LOCKED (${secs}s)`, target.x, target.y - 28);
    ctx.restore();
  }
}

function updateAndDrawParticles() {
  for (let i = fxParticles.length - 1; i >= 0; i--) {
    const p = fxParticles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.96;
    p.vy *= 0.96;
    p.alpha -= 0.025;
    if (p.alpha <= 0) {
      fxParticles.splice(i, 1);
      continue;
    }
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${p.color}, ${p.alpha})`;
    ctx.fill();
  }
}

function render() {
  time += 1;
  updatePlayer();
  updateSporeHazards();
  updateEmpSystem();
  updateRipples();
  if (gameState === "playing") {
    updateHud();
  }

  drawBackground();
  drawHyphaeNetwork();
  drawSporeHazards();
  drawRipples();
  drawEmpAndLockFeedback();
  drawRockMasses();
  mushrooms.forEach(drawMushroom);
  drawPlayer();
  drawSpores();
  updateAndDrawParticles();

  if (gameState === "playing" && selectedLevel.id === 1 && !levelCompleted) {
    const puzzle = LEVEL1_PUZZLES[Math.min(currentPuzzleIndex, LEVEL1_PUZZLES.length - 1)];
    ctx.save();
    ctx.font = "13px 'Segoe UI', system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(9, 18, 23, 0.82)";
    ctx.fillRect(180, canvas.height - 42, canvas.width - 360, 28);
    ctx.strokeStyle = "rgba(94, 234, 212, 0.35)";
    ctx.strokeRect(180, canvas.height - 42, canvas.width - 360, 28);
    ctx.fillStyle = "#fde68a";
    ctx.fillText(puzzle.title, canvas.width / 2, canvas.height - 24);
    ctx.restore();
  }

  if (gameState === "playing" && levelCompleted) {
    ctx.save();
    ctx.fillStyle = "rgba(6, 14, 18, 0.72)";
    ctx.fillRect(220, 220, 520, 140);
    ctx.strokeStyle = "#5eead4";
    ctx.lineWidth = 2;
    ctx.strokeRect(220, 220, 520, 140);

    ctx.textAlign = "center";
    ctx.fillStyle = "#5eead4";
    ctx.font = "bold 24px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      selectedLevel.id === 2 ? "Final Puzzle Solved!" : "All Puzzles Completed!",
      canvas.width / 2,
      268
    );

    ctx.fillStyle = "#fde68a";
    ctx.font = "15px 'Segoe UI', system-ui, sans-serif";
    ctx.fillText(
      selectedLevel.id === 1
        ? "All destructive ripples cancelled · Level 2 Unlocked!"
        : selectedLevel.id === 2
          ? "Wave-splitters aligned & grove stabilized · Level 3 Unlocked!"
          : "Grove stabilized! Use Menu to select another grove.",
      canvas.width / 2,
      305
    );
    ctx.restore();
  }

  requestAnimationFrame(render);
}

updateSelectedLevelUI();
setScreen("menu");
requestAnimationFrame(render);
