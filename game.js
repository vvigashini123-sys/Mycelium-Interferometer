const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const GAME_TITLE = "G1144: Mycelium Interferometer";

let gameState = "start"; // "start" | "playing"

function drawStartScreen() {
  const { width, height } = canvas;

  // Background
  ctx.fillStyle = "#0b1216";
  ctx.fillRect(0, 0, width, height);

  // Subtle interferometer grid
  ctx.strokeStyle = "rgba(45, 212, 191, 0.08)";
  ctx.lineWidth = 1;
  const gridSize = 40;
  for (let x = 0; x <= width; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let y = 0; y <= height; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }

  // Concentric interference rings
  const centerX = width / 2;
  const centerY = height / 2 - 20;
  for (let r = 80; r <= 240; r += 40) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(94, 234, 212, ${0.22 - r / 1400})`;
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Game Title
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#e2f1ec";
  ctx.font = "bold 36px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText(GAME_TITLE, centerX, centerY);

  // Subtitle / Start prompt
  ctx.fillStyle = "#5eead4";
  ctx.font = "16px 'Segoe UI', system-ui, sans-serif";
  ctx.fillText("Click or press Enter to initialize", centerX, centerY + 56);
}

function render() {
  if (gameState === "start") {
    drawStartScreen();
  }
}

function handleStart() {
  if (gameState === "start") {
    gameState = "playing";
    render();
  }
}

canvas.addEventListener("click", handleStart);
window.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    handleStart();
  }
});

render();
