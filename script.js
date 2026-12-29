const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;
const CX = W / 2;
const CY = H / 2;
const RING_RADIUS = 112;
const SLOT_COUNT = 8;
const SLOT_RADIUS = 20;
const SPAWN_RADIUS = Math.hypot(CX, CY) + 34;

const TURRET_DEFS = {
  teacup: {
    name: "Teacup Tosser",
    cost: 30,
    color: "#5cc8ff",
    range: 175,
    fireRate: 0.55,
    damage: 18,
    projectileSpeed: 390,
    splash: 0,
    slow: 0,
  },
  sugar: {
    name: "Sugar Mortar",
    cost: 50,
    color: "#e05d75",
    range: 205,
    fireRate: 1.25,
    damage: 34,
    projectileSpeed: 290,
    splash: 54,
    slow: 0,
  },
  yarn: {
    name: "Yarn Spinner",
    cost: 45,
    color: "#b794f4",
    range: 165,
    fireRate: 0.9,
    damage: 12,
    projectileSpeed: 330,
    splash: 28,
    slow: 0.45,
  },
  steam: {
    name: "Steam Whistle",
    cost: 75,
    color: "#52d1a0",
    range: 250,
    fireRate: 1.5,
    damage: 58,
    projectileSpeed: 540,
    splash: 0,
    slow: 0,
  },
};

const ENEMY_TYPES = {
  raccoon: { color: "#9da3b4", radius: 13, hp: 46, speed: 46, reward: 12 },
  pigeon: { color: "#d8dee9", radius: 10, hp: 28, speed: 74, reward: 10 },
  gremlin: { color: "#ff7f50", radius: 16, hp: 115, speed: 34, reward: 22 },
};

const state = {
  running: false,
  paused: false,
  gameOver: false,
  coins: 120,
  hp: 10,
  wave: 1,
  score: 0,
  ringAngle: 0,
  ringVelocity: 0,
  selectedTurretType: "teacup",
  selectedSlotIndex: -1,
  turboCooldown: 0,
  turboMaxCooldown: 7,
  waveActive: false,
  spawnQueue: [],
  spawnTimer: 0,
  slots: Array.from({ length: SLOT_COUNT }, () => null),
  enemies: [],
  projectiles: [],
  particles: [],
  pulseRings: [],
  keys: { left: false, right: false },
};

// UI elements
const homeScreen = document.getElementById("homeScreen");
const homePlayBtn = document.getElementById("homePlayBtn");
const homeInstructionsBtn = document.getElementById("homeInstructionsBtn");
const instructionsModal = document.getElementById("instructionsModal");
const closeInstructionsBtn = document.getElementById("closeInstructionsBtn");
const coinsEl = document.getElementById("coins");
const hpEl = document.getElementById("hp");
const waveEl = document.getElementById("wave");
const scoreEl = document.getElementById("score");
const waveBtn = document.getElementById("waveBtn");
const pauseBtn = document.getElementById("pauseBtn");
const startBtn = document.getElementById("startBtn");
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const turboBtn = document.getElementById("turboBtn");
const turboFill = document.getElementById("turboFill");
const spinLeftBtn = document.getElementById("spinLeftBtn");
const spinRightBtn = document.getElementById("spinRightBtn");
const inspectorText = document.getElementById("inspectorText");
const inspectorActions = document.getElementById("inspectorActions");
const upgradeBtn = document.getElementById("upgradeBtn");
const sellBtn = document.getElementById("sellBtn");
const turretCards = document.querySelectorAll(".turret-card");

function getSlotPos(index) {
  const angle = state.ringAngle + (index * Math.PI * 2) / SLOT_COUNT;
  return {
    x: CX + Math.cos(angle) * RING_RADIUS,
    y: CY + Math.sin(angle) * RING_RADIUS,
    angle,
  };
}

function updateHUD() {
  coinsEl.textContent = state.coins;
  hpEl.textContent = state.hp;
  waveEl.textContent = state.wave;
  scoreEl.textContent = state.score;
  waveBtn.disabled = state.waveActive || !state.running || state.gameOver;
  waveBtn.textContent = state.waveActive ? `Wave ${state.wave}...` : `Start Wave ${state.wave}`;
  pauseBtn.textContent = state.paused ? "Resume" : "Pause";
  turboBtn.disabled = state.turboCooldown > 0 || !state.running || state.gameOver;
  const pct = 1 - Math.max(0, state.turboCooldown) / state.turboMaxCooldown;
  turboFill.style.width = `${Math.round(pct * 100)}%`;
  updateInspector();
}

function updateInspector() {
  const idx = state.selectedSlotIndex;
  if (idx < 0) {
    inspectorText.textContent = "Click a slot on the ring to build or upgrade.";
    inspectorActions.hidden = true;
    return;
  }

  const slot = state.slots[idx];
  if (!slot) {
    const def = TURRET_DEFS[state.selectedTurretType];
    inspectorText.textContent = `Slot ${idx + 1} is empty. Click again to build ${def.name} (${def.cost}g).`;
    inspectorActions.hidden = true;
    return;
  }

  const def = TURRET_DEFS[slot.type];
  const upgradeCost = getUpgradeCost(slot);
  const sellValue = getSellValue(slot);
  inspectorText.textContent = `${def.name} (Lv.${slot.level}) — DMG ${getTurretDamage(slot)}`;
  inspectorActions.hidden = false;
  upgradeBtn.textContent = slot.level >= 4 ? "Max Level" : `Upgrade (${upgradeCost}g)`;
  upgradeBtn.disabled = slot.level >= 4 || state.coins < upgradeCost;
  sellBtn.textContent = `Sell (+${sellValue}g)`;
}

function getUpgradeCost(slot) {
  return Math.round(TURRET_DEFS[slot.type].cost * 0.75 * slot.level);
}

function getSellValue(slot) {
  return Math.round(TURRET_DEFS[slot.type].cost * (0.6 + (slot.level - 1) * 0.45));
}

function getTurretDamage(slot) {
  return Math.round(TURRET_DEFS[slot.type].damage * (1 + (slot.level - 1) * 0.45));
}

function getTurretRange(slot) {
  return TURRET_DEFS[slot.type].range + (slot.level - 1) * 18;
}

function spawnParticles(x, y, color, count = 8, speed = 110) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (0.35 + Math.random() * 0.65) * speed;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      life: 0.45 + Math.random() * 0.25,
      maxLife: 0.7,
      radius: 2 + Math.random() * 3,
      color,
    });
  }
}

function startGame() {
  state.running = true;
  state.paused = false;
  state.gameOver = false;
  state.coins = 120;
  state.hp = 10;
  state.wave = 1;
  state.score = 0;
  state.ringAngle = 0;
  state.ringVelocity = 0;
  state.selectedSlotIndex = -1;
  state.turboCooldown = 0;
  state.waveActive = false;
  state.spawnQueue = [];
  state.spawnTimer = 0;
  state.slots = Array.from({ length: SLOT_COUNT }, () => null);
  state.enemies = [];
  state.projectiles = [];
  state.particles = [];
  state.pulseRings = [];

  // Place one starter Teacup Tosser so action begins quickly
  state.slots[0] = { type: "teacup", level: 1, cooldown: 0 };

  overlay.classList.add("hidden");
  startWave();
  updateHUD();
}

function startWave() {
  if (state.waveActive || state.gameOver) return;
  const count = 6 + state.wave * 3;
  state.spawnQueue = [];
  for (let i = 0; i < count; i++) {
    let type = "raccoon";
    if (state.wave >= 2 && i % 3 === 0) type = "pigeon";
    if (state.wave >= 3 && i % 5 === 4) type = "gremlin";
    state.spawnQueue.push(type);
  }
  state.waveActive = true;
  state.spawnTimer = 0.2;
  updateHUD();
}

function spawnEnemy(type) {
  const def = ENEMY_TYPES[type];
  const angle = Math.random() * Math.PI * 2;
  const hpScale = 1 + (state.wave - 1) * 0.22;
  state.enemies.push({
    type,
    x: CX + Math.cos(angle) * SPAWN_RADIUS,
    y: CY + Math.sin(angle) * SPAWN_RADIUS,
    radius: def.radius,
    hp: Math.round(def.hp * hpScale),
    maxHp: Math.round(def.hp * hpScale),
    speed: def.speed,
    reward: def.reward,
    color: def.color,
    slowTimer: 0,
    knockback: 0,
  });
}

function triggerTurboSpin() {
  if (!state.running || state.paused || state.gameOver || state.turboCooldown > 0) return;
  state.turboCooldown = state.turboMaxCooldown;
  state.ringVelocity = 7.5;
  state.pulseRings.push({ x: CX, y: CY, r: RING_RADIUS, maxR: 280, life: 0.55 });
  spawnParticles(CX, CY, "#f5b942", 22, 220);

  for (const e of state.enemies) {
    const dist = Math.hypot(e.x - CX, e.y - CY);
    if (dist < 260) {
      e.knockback = 240;
      e.hp -= 16;
      spawnParticles(e.x, e.y, "#fff3d6", 5, 90);
    }
  }
  updateHUD();
}

function endGame() {
  state.gameOver = true;
  state.running = false;
  overlayTitle.textContent = "Kettle Tipped!";
  overlayText.textContent = `You reached Wave ${state.wave} with a score of ${state.score}. Give the centrifuge another spin!`;
  startBtn.textContent = "Play Again";
  overlay.classList.remove("hidden");
  updateHUD();
}

function update(dt) {
  if (!state.running || state.paused || state.gameOver) return;

  // Ring rotation
  let inputSpin = 0;
  if (state.keys.left) inputSpin -= 2.4;
  if (state.keys.right) inputSpin += 2.4;
  state.ringAngle += (inputSpin + state.ringVelocity) * dt;
  state.ringVelocity *= Math.pow(0.08, dt);

  if (state.turboCooldown > 0) {
    state.turboCooldown = Math.max(0, state.turboCooldown - dt);
  }

  // Wave spawning
  if (state.waveActive && state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnEnemy(state.spawnQueue.shift());
      state.spawnTimer = Math.max(0.32, 1.05 - state.wave * 0.06);
    }
  }

  // Update enemies
  for (let i = state.enemies.length - 1; i >= 0; i--) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      state.coins += e.reward;
      state.score += e.reward * 5;
      spawnParticles(e.x, e.y, e.color, 10, 120);
      state.enemies.splice(i, 1);
      continue;
    }

    const dx = CX - e.x;
    const dy = CY - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    if (e.slowTimer > 0) e.slowTimer -= dt;
    const slowMult = e.slowTimer > 0 ? 0.5 : 1;

    if (e.knockback > 0) {
      e.x -= nx * e.knockback * dt;
      e.y -= ny * e.knockback * dt;
      e.knockback -= 420 * dt;
    } else {
      e.x += nx * e.speed * slowMult * dt;
      e.y += ny * e.speed * slowMult * dt;
    }

    if (dist < 42) {
      state.hp -= 1;
      spawnParticles(CX, CY, "#e5484d", 12, 140);
      state.enemies.splice(i, 1);
      if (state.hp <= 0) {
        state.hp = 0;
        endGame();
        return;
      }
    }
  }

  // Turret firing
  for (let i = 0; i < SLOT_COUNT; i++) {
    const slot = state.slots[i];
    if (!slot) continue;
    slot.cooldown -= dt;
    if (slot.cooldown > 0) continue;

    const pos = getSlotPos(i);
    const def = TURRET_DEFS[slot.type];
    const range = getTurretRange(slot);

    let target = null;
    let bestDist = Infinity;
    for (const e of state.enemies) {
      const d = Math.hypot(e.x - pos.x, e.y - pos.y);
      if (d <= range && d < bestDist) {
        bestDist = d;
        target = e;
      }
    }

    if (target) {
      const angle = Math.atan2(target.y - pos.y, target.x - pos.x);
      state.projectiles.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(angle) * def.projectileSpeed,
        vy: Math.sin(angle) * def.projectileSpeed,
        damage: getTurretDamage(slot),
        color: def.color,
        splash: def.splash,
        slow: def.slow,
        life: 1.6,
      });
      slot.cooldown = Math.max(0.22, def.fireRate - (slot.level - 1) * 0.06);
    }
  }

  // Update projectiles
  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;

    let hit = false;
    for (const e of state.enemies) {
      if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + 7) {
        hit = true;
        if (p.splash > 0) {
          for (const other of state.enemies) {
            if (Math.hypot(other.x - p.x, other.y - p.y) <= p.splash) {
              other.hp -= p.damage;
              if (p.slow > 0) other.slowTimer = 1.9;
            }
          }
          spawnParticles(p.x, p.y, p.color, 9, 130);
        } else {
          e.hp -= p.damage;
          if (p.slow > 0) e.slowTimer = 1.9;
          spawnParticles(p.x, p.y, p.color, 5, 80);
        }
        break;
      }
    }

    if (hit || p.life <= 0) {
      state.projectiles.splice(i, 1);
    }
  }

  // Particles & pulse rings
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.life -= dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  for (let i = state.pulseRings.length - 1; i >= 0; i--) {
    const pr = state.pulseRings[i];
    pr.r += (pr.maxR - pr.r) * 7 * dt;
    pr.life -= dt;
    if (pr.life <= 0) state.pulseRings.splice(i, 1);
  }

  // Check wave completion
  if (state.waveActive && state.spawnQueue.length === 0 && state.enemies.length === 0) {
    state.waveActive = false;
    state.coins += 25 + state.wave * 5;
    state.wave += 1;
    spawnParticles(CX, CY, "#52d1a0", 16, 150);
  }

  updateHUD();
}

function draw() {
  ctx.clearRect(0, 0, W, H);

  // Subtle radial grid
  ctx.save();
  for (let r = 80; r <= 360; r += 70) {
    ctx.beginPath();
    ctx.arc(CX, CY, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(185, 168, 201, 0.08)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();

  // Pulse rings (Turbo Spin)
  for (const pr of state.pulseRings) {
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(245, 185, 66, ${pr.life * 1.4})`;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  // Centrifuge ring & spokes
  ctx.beginPath();
  ctx.arc(CX, CY, RING_RADIUS, 0, Math.PI * 2);
  ctx.strokeStyle = "rgba(245, 185, 66, 0.45)";
  ctx.lineWidth = 10;
  ctx.stroke();

  for (let i = 0; i < SLOT_COUNT; i++) {
    const pos = getSlotPos(i);
    ctx.beginPath();
    ctx.moveTo(CX, CY);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = "rgba(245, 185, 66, 0.25)";
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Granny's Golden Kettle in center
  ctx.beginPath();
  ctx.arc(CX, CY, 34, 0, Math.PI * 2);
  ctx.fillStyle = "#f5b942";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#fff3d6";
  ctx.stroke();

  ctx.fillStyle = "#1f1608";
  ctx.font = "bold 13px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("KETTLE", CX, CY);

  // Selected slot range indicator
  if (state.selectedSlotIndex >= 0) {
    const sPos = getSlotPos(state.selectedSlotIndex);
    const slot = state.slots[state.selectedSlotIndex];
    const range = slot ? getTurretRange(slot) : TURRET_DEFS[state.selectedTurretType].range;
    ctx.beginPath();
    ctx.arc(sPos.x, sPos.y, range, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(245, 185, 66, 0.08)";
    ctx.fill();
    ctx.strokeStyle = "rgba(245, 185, 66, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // Slots & Turrets
  for (let i = 0; i < SLOT_COUNT; i++) {
    const pos = getSlotPos(i);
    const slot = state.slots[i];
    const isSelected = i === state.selectedSlotIndex;

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, SLOT_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = slot ? TURRET_DEFS[slot.type].color : "#2a2133";
    ctx.fill();
    ctx.lineWidth = isSelected ? 4 : 2.5;
    ctx.strokeStyle = isSelected ? "#fff3d6" : "rgba(255, 255, 255, 0.35)";
    ctx.stroke();

    ctx.fillStyle = slot ? "#1a1220" : "#b9a8c9";
    ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(slot ? `L${slot.level}` : "+", pos.x, pos.y);
  }

  // Enemies
  for (const e of state.enemies) {
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius, 0, Math.PI * 2);
    ctx.fillStyle = e.slowTimer > 0 ? "#b794f4" : e.color;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#17121c";
    ctx.stroke();

    // HP bar
    const bw = e.radius * 2.2;
    const bh = 4;
    const bx = e.x - bw / 2;
    const by = e.y - e.radius - 8;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = "#52d1a0";
    ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxHp), bh);
  }

  // Projectiles
  for (const p of state.projectiles) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = p.color;
    ctx.fill();
  }

  // Particles
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fillStyle = pt.color;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Event listeners
canvas.addEventListener("click", (event) => {
  if (!state.running || state.gameOver) return;
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (W / rect.width);
  const y = (event.clientY - rect.top) * (H / rect.height);

  for (let i = 0; i < SLOT_COUNT; i++) {
    const pos = getSlotPos(i);
    if (Math.hypot(x - pos.x, y - pos.y) <= SLOT_RADIUS + 8) {
      if (!state.slots[i]) {
        const def = TURRET_DEFS[state.selectedTurretType];
        if (state.coins >= def.cost) {
          state.coins -= def.cost;
          state.slots[i] = { type: state.selectedTurretType, level: 1, cooldown: 0 };
          spawnParticles(pos.x, pos.y, def.color, 10, 100);
        }
      }
      state.selectedSlotIndex = i;
      updateHUD();
      return;
    }
  }
  state.selectedSlotIndex = -1;
  updateHUD();
});

turretCards.forEach((card) => {
  card.addEventListener("click", () => {
    turretCards.forEach((c) => c.classList.remove("selected"));
    card.classList.add("selected");
    state.selectedTurretType = card.dataset.type;
    updateHUD();
  });
});

upgradeBtn.addEventListener("click", () => {
  const idx = state.selectedSlotIndex;
  const slot = state.slots[idx];
  if (!slot || slot.level >= 4) return;
  const cost = getUpgradeCost(slot);
  if (state.coins >= cost) {
    state.coins -= cost;
    slot.level += 1;
    const pos = getSlotPos(idx);
    spawnParticles(pos.x, pos.y, "#f5b942", 12, 120);
    updateHUD();
  }
});

sellBtn.addEventListener("click", () => {
  const idx = state.selectedSlotIndex;
  const slot = state.slots[idx];
  if (!slot) return;
  state.coins += getSellValue(slot);
  state.slots[idx] = null;
  state.selectedSlotIndex = -1;
  updateHUD();
});

homePlayBtn.addEventListener("click", () => {
  homeScreen.classList.add("hidden");
  startGame();
});

homeInstructionsBtn.addEventListener("click", () => {
  instructionsModal.classList.remove("hidden");
});

closeInstructionsBtn.addEventListener("click", () => {
  instructionsModal.classList.add("hidden");
});

instructionsModal.addEventListener("click", (e) => {
  if (e.target === instructionsModal) {
    instructionsModal.classList.add("hidden");
  }
});

startBtn.addEventListener("click", startGame);
waveBtn.addEventListener("click", startWave);
pauseBtn.addEventListener("click", () => {
  if (!state.running || state.gameOver) return;
  state.paused = !state.paused;
  updateHUD();
});

turboBtn.addEventListener("click", triggerTurboSpin);

spinLeftBtn.addEventListener("mousedown", () => (state.keys.left = true));
spinLeftBtn.addEventListener("mouseup", () => (state.keys.left = false));
spinLeftBtn.addEventListener("mouseleave", () => (state.keys.left = false));
spinRightBtn.addEventListener("mousedown", () => (state.keys.right = true));
spinRightBtn.addEventListener("mouseup", () => (state.keys.right = false));
spinRightBtn.addEventListener("mouseleave", () => (state.keys.right = false));

window.addEventListener("keydown", (e) => {
  if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") state.keys.left = true;
  if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") state.keys.right = true;
  if (e.code === "Space") {
    e.preventDefault();
    triggerTurboSpin();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") state.keys.left = false;
  if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") state.keys.right = false;
});

updateHUD();
requestAnimationFrame(loop);
