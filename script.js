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
const timerEl = document.getElementById("timer");
const hudEnergyEl = document.getElementById("hudEnergy");
const hudOreEl = document.getElementById("hudOre");
const hudChutesEl = document.getElementById("hudChutes");
const hudHoppersEl = document.getElementById("hudHoppers");
const waveBtn = document.getElementById("waveBtn");
const pauseBtn = document.getElementById("pauseBtn");
const muteBtn = document.getElementById("muteBtn");
const startBtn = document.getElementById("startBtn");

// Lightweight Web Audio API industrial machinery sound effects
let audioCtx = null;
let soundEnabled = true;

function playSfx(type) {
  if (!soundEnabled) return;
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === "spin") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(280, now + 0.08);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
      osc.start(now);
      osc.stop(now + 0.11);
    } else if (type === "collect") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
      gain.gain.setValueAtTime(0.035, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.09);
    } else if (type === "switch") {
      osc.type = "square";
      osc.frequency.setValueAtTime(300, now);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === "warn") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.linearRampToValueAtTime(95, now + 0.18);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.start(now);
      osc.stop(now + 0.23);
    } else if (type === "win") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(440, now);
      osc.frequency.setValueAtTime(554, now + 0.12);
      osc.frequency.setValueAtTime(659, now + 0.24);
      gain.gain.setValueAtTime(0.07, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc.start(now);
      osc.stop(now + 0.46);
    }
  } catch {
    // Ignore audio errors if blocked by browser policy
  }
}

if (muteBtn) {
  muteBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    muteBtn.textContent = soundEnabled ? "Sound: ON" : "Sound: OFF";
  });
}
const overlay = document.getElementById("overlay");
const overlayTitle = document.getElementById("overlayTitle");
const overlayText = document.getElementById("overlayText");
const turboBtn = document.getElementById("turboBtn");
const turboFill = document.getElementById("turboFill");
const spinLeftBtn = document.getElementById("spinLeftBtn");
const spinRightBtn = document.getElementById("spinRightBtn");
const drumStatus = document.getElementById("drumStatus");
const energyText = document.getElementById("energyText");
const energyFill = document.getElementById("energyFill");
const drumPrevBtn = document.getElementById("drumPrevBtn");
const drumNextBtn = document.getElementById("drumNextBtn");
const drumCCWBtn = document.getElementById("drumCCWBtn");
const drumCWBtn = document.getElementById("drumCWBtn");
const balanceStatus = document.getElementById("balanceStatus");
const routeABtn = document.getElementById("routeABtn");
const routeAutoBtn = document.getElementById("routeAutoBtn");
const routeBBtn = document.getElementById("routeBBtn");
const drumSpeedSlider = document.getElementById("drumSpeedSlider");
const drumSpeedVal = document.getElementById("drumSpeedVal");
const oreFlowSlider = document.getElementById("oreFlowSlider");
const oreFlowVal = document.getElementById("oreFlowVal");
const flowToggleBtn = document.getElementById("flowToggleBtn");
const clearHoppersBtn = document.getElementById("clearHoppersBtn");
const stageStatus = document.getElementById("stageStatus");
const stageBtns = document.querySelectorAll(".stage-btn");
const objSeparate = document.getElementById("objSeparate");
const objBalance = document.getElementById("objBalance");
const objHoppers = document.getElementById("objHoppers");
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

  // Reset factory systems cleanly on restart / Play Again
  drumEnergy = DRUM_MAX_ENERGY;
  countdownTime = 120;
  currentStage = 1;
  routedOres.length = 0;
  for (const key of ["A", "B"]) {
    const ch = OUTPUT_CHUTES[key];
    ch.inCount = 0;
    ch.outCount = 0;
    ch.load = 0;
    ch.drainTimer = 0;
    ch.overloaded = false;
    ch.pulse = 0;
  }
  for (const h of AUGER_HOPPERS) {
    h.passed = 0;
    h.load = 0;
    h.drainTimer = 0;
    h.activeTimer = 0;
    h.clogged = false;
    h.clogTimer = 0;
  }
  for (const c of COLLECTOR_RINGS) {
    c.count = 0;
    c.pulse = 0;
  }
  updateStageUI();
  updateEnergyUI();
  updateTopHUDExtras();
  updateObjectivesUI();

  // Place one starter Teacup Tosser so action begins quickly
  state.slots[0] = { type: "teacup", level: 1, cooldown: 0 };

  overlay.classList.add("hidden");
  startWave();
  updateHUD();
}

const EXTRA_ORE_TYPES = [
  { name: "Titanium", color: "#a3e635", stroke: "#ecfccb", shape: "hex" },
  { name: "Obsidian", color: "#a855f7", stroke: "#f3e8ff", shape: "square" },
];
let routingChallengeText = "Wave 1: Keep Chute A & B balanced";

function applyWaveChallenge() {
  // Unlock additional density ore types on higher waves
  if (state.wave >= 2 && !ORE_TYPES.some((t) => t.name === "Titanium")) {
    ORE_TYPES.push(EXTRA_ORE_TYPES[0]);
  }
  if (state.wave >= 3 && !ORE_TYPES.some((t) => t.name === "Obsidian")) {
    ORE_TYPES.push(EXTRA_ORE_TYPES[1]);
  }

  // Increase mixed ore quantities inside silo chambers (capped for smooth FPS)
  const addCount = Math.min(8, Math.max(0, 140 - oreParticles.length));
  for (let i = 0; i < addCount; i++) {
    const siloIndex = i % SILO_CHAMBERS.length;
    const s = SILO_CHAMBERS[siloIndex];
    const type = ORE_TYPES[(oreParticles.length + i) % ORE_TYPES.length];
    oreParticles.push({
      siloIndex,
      x: s.x + 10 + Math.random() * (s.w - 20),
      y: s.y + 18 + Math.random() * (s.h - 28),
      vx: (Math.random() - 0.5) * 20,
      vy: (Math.random() - 0.5) * 16,
      size: 3.5 + Math.random() * 2.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2.4,
      separated: false,
      transferring: false,
      targetSilo: -1,
      type,
    });
  }

  // Update routing challenge requirement for this wave
  if (state.wave === 1) {
    routingChallengeText = "Wave 1: Balance Chute A & B (AUTO)";
  } else if (state.wave % 3 === 2) {
    routingChallengeText = `Wave ${state.wave}: +Titanium! Favor CHUTE A (Z) & avoid overload`;
  } else if (state.wave % 3 === 0) {
    routingChallengeText = `Wave ${state.wave}: +Obsidian! Favor CHUTE B (C) & clear clogs`;
  } else {
    routingChallengeText = `Wave ${state.wave}: High Ore Volume! Alternate A/B rapidly`;
  }
}

function startWave() {
  if (state.waveActive || state.gameOver) return;
  applyWaveChallenge();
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

function winGame() {
  if (state.gameOver) return;
  state.gameOver = true;
  state.running = false;
  overlayTitle.textContent = "Victory! Factory Mastered";
  overlayText.textContent = `You completed all objectives across Stage ${currentStage} with a score of ${state.score}!`;
  startBtn.textContent = "Play Again";
  overlay.classList.remove("hidden");
  playSfx("win");
  updateHUD();
}

function endGame(reason) {
  state.gameOver = true;
  state.running = false;
  overlayTitle.textContent = "System Shutdown!";
  overlayText.textContent = reason
    ? `${reason} — Reached Stage ${currentStage}, Score: ${state.score}.`
    : `You reached Wave ${state.wave} with a score of ${state.score}. Give the centrifuge another spin!`;
  startBtn.textContent = "Play Again";
  overlay.classList.remove("hidden");
  playSfx("warn");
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

let envTime = 0;

// Silo chamber bounds used for drums and mixed ore particles
const SILO_CHAMBERS = [
  { x: 118, y: 22, w: 72, h: 128, fill: 0.72 },
  { x: 202, y: 38, w: 62, h: 112, fill: 0.56 },
  { x: W - 264, y: 38, w: 62, h: 112, fill: 0.64 },
  { x: W - 190, y: 22, w: 72, h: 128, fill: 0.8 },
];

// Distinct ore types with unique colors and shapes
const ORE_TYPES = [
  { name: "Gold", color: "#fbbf24", stroke: "#fef3c7", shape: "diamond" },
  { name: "Copper", color: "#f97316", stroke: "#ffedd5", shape: "hex" },
  { name: "Iron", color: "#94a3b8", stroke: "#e2e8f0", shape: "square" },
  { name: "Cobalt", color: "#38bdf8", stroke: "#e0f2fe", shape: "triangle" },
  { name: "Quartz", color: "#e879f9", stroke: "#fae8ff", shape: "circle" },
];

// Outer collector rings positioned around the centrifuge perimeter
const COLLECTOR_RADIUS = 238;
const COLLECTOR_RINGS = ORE_TYPES.map((type, idx) => {
  const angle = -Math.PI / 2 + (idx * Math.PI * 2) / ORE_TYPES.length;
  return {
    type,
    x: CX + Math.cos(angle) * COLLECTOR_RADIUS,
    y: CY + Math.sin(angle) * COLLECTOR_RADIUS,
    r: 26,
    count: 0,
    pulse: 0,
  };
});

function getCollectorForType(typeName) {
  return COLLECTOR_RINGS.find((c) => c.type.name === typeName);
}

// Auger hoppers mounted on the left and right terraced grain elevators
const AUGER_HOPPERS = [
  { id: "HOPPER L", x: 54, y: 248, passed: 0, load: 0, maxLoad: 6, drainTimer: 0, activeTimer: 0, clogged: false, clogTimer: 0, phase: 0 },
  { id: "HOPPER R", x: W - 54, y: 248, passed: 0, load: 0, maxLoad: 6, drainTimer: 0, activeTimer: 0, clogged: false, clogTimer: 0, phase: 0 },
];

function updateAugerHoppers(dt) {
  for (const h of AUGER_HOPPERS) {
    if (h.clogged) {
      h.clogTimer -= dt;
      if (h.clogTimer <= 0) {
        h.clogged = false;
        h.clogTimer = 0;
        h.load = 0;
      }
      continue; // Temporarily stop auger rotation while clogged
    }

    const speed = h.activeTimer > 0 ? 10 : 2.2;
    h.phase += dt * speed;
    if (h.activeTimer > 0) h.activeTimer = Math.max(0, h.activeTimer - dt);

    // Gradually clear accumulated ore load
    if (h.load > 0) {
      h.drainTimer += dt;
      if (h.drainTimer >= 1.1) {
        h.drainTimer = 0;
        h.load = Math.max(0, h.load - 1);
      }
    }
  }
}

function drawAugerHoppers() {
  for (const h of AUGER_HOPPERS) {
    const isClogged = h.clogged;
    const isFeeding = !isClogged && h.activeTimer > 0;
    const statusText = isClogged
      ? `CLOGGED! ${h.clogTimer.toFixed(1)}s`
      : isFeeding
      ? "FEEDING"
      : "IDLE";
    const statusColor = isClogged ? "#ef4444" : isFeeding ? "#52d1a0" : "#f59e0b";

    ctx.save();
    ctx.translate(h.x, h.y);

    // Hopper funnel body
    ctx.beginPath();
    ctx.moveTo(-26, -18);
    ctx.lineTo(26, -18);
    ctx.lineTo(14, 14);
    ctx.lineTo(-14, 14);
    ctx.closePath();
    ctx.fillStyle = isClogged ? "#3b1515" : "#261d16";
    ctx.fill();
    ctx.strokeStyle = statusColor;
    ctx.lineWidth = isClogged ? 3 : 2;
    ctx.stroke();

    // Animated rotating auger screw spiral inside hopper (frozen when clogged)
    ctx.strokeStyle = isClogged ? "#fca5a5" : isFeeding ? "#fde68a" : "#c09b6c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = -18; x <= 18; x += 3) {
      const yOff = Math.sin(x * 0.45 + h.phase) * 5;
      if (x === -18) ctx.moveTo(x, -2 + yOff);
      else ctx.lineTo(x, -2 + yOff);
    }
    ctx.stroke();

    // Status LED
    ctx.beginPath();
    ctx.arc(-20, -26, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = statusColor;
    ctx.fill();

    // Status label, pass-through count & load bar
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(h.id, 3, -24);

    // Mini load bar
    const bw = 44;
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(-bw / 2, 16, bw, 4);
    ctx.fillStyle = statusColor;
    ctx.fillRect(-bw / 2, 16, bw * Math.min(1, h.load / h.maxLoad), 4);

    ctx.fillStyle = statusColor;
    ctx.font = "bold 7.5px Segoe UI, sans-serif";
    ctx.fillText(isClogged ? statusText : `${statusText} (${h.passed})`, 0, 29);

    ctx.restore();
  }
}

// Two computing output chutes: Chute A (Heavy: Gold/Copper/Iron), Chute B (Light: Cobalt/Quartz)
const OUTPUT_CHUTES = {
  A: {
    x: 150, y: H - 96, side: -1, label: "CHUTE A", sub: "HEAVY ORE",
    inCount: 0, outCount: 0, load: 0, maxLoad: 8, drainTimer: 0, overloaded: false,
    pulse: 0, color: "#f59e0b",
  },
  B: {
    x: W - 150, y: H - 96, side: 1, label: "CHUTE B", sub: "LIGHT ORE",
    inCount: 0, outCount: 0, load: 0, maxLoad: 8, drainTimer: 0, overloaded: false,
    pulse: 0, color: "#38bdf8",
  },
};
const routedOres = [];
let chuteRouteMode = "AUTO"; // "A", "AUTO", or "B"
let routeToggle = 0;
let drumSpeedMult = 1.0;
let oreFlowMult = 1.0;
let flowPaused = false;

// Limited energy for rotating density drums
let drumEnergy = 100;
const DRUM_MAX_ENERGY = 100;
let countdownTime = 120; // 2:00 countdown timer

function formatTime(sec) {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function updateTopHUDExtras() {
  if (timerEl) timerEl.textContent = formatTime(countdownTime);
  if (hudEnergyEl) hudEnergyEl.textContent = `${Math.round(drumEnergy)}`;
  if (hudOreEl) hudOreEl.textContent = `${oreParticles.length}`;
  if (hudChutesEl) hudChutesEl.textContent = `${OUTPUT_CHUTES.A.outCount}/${OUTPUT_CHUTES.B.outCount}`;
  if (hudHoppersEl) {
    const clogged = AUGER_HOPPERS.filter((h) => h.clogged).length;
    hudHoppersEl.textContent = clogged > 0 ? `CLOG(${clogged})` : "OK";
    hudHoppersEl.style.color = clogged > 0 ? "#ef4444" : "#52d1a0";
  }
}

function updateEnergyUI() {
  const val = Math.round(drumEnergy);
  energyText.textContent = val <= 0 ? "Energy: DEPLETED (Recharging...)" : `Energy: ${val} / ${DRUM_MAX_ENERGY}`;
  energyFill.style.width = `${Math.max(0, Math.min(100, (drumEnergy / DRUM_MAX_ENERGY) * 100))}%`;
}

// 5 Progressive Stages (unlock next stage on completion)
let currentStage = 1;
let maxUnlockedStage = 1;
const STAGE_TARGETS = [0, 15, 30, 50, 75, 105];

function updateStageUI() {
  stageStatus.textContent = `Stage ${currentStage} / 5 (Unlocked: ${maxUnlockedStage})`;
  stageBtns.forEach((btn) => {
    const s = Number(btn.dataset.stage);
    const unlocked = s <= maxUnlockedStage;
    btn.disabled = !unlocked;
    btn.textContent = unlocked ? `${s}` : `🔒${s}`;
    btn.classList.toggle("primary", s === currentStage);
  });
}

function selectStage(stageNum) {
  if (stageNum < 1 || stageNum > maxUnlockedStage || stageNum > 5) return;
  currentStage = stageNum;
  state.wave = stageNum;
  state.waveActive = false;
  state.spawnQueue = [];
  state.enemies = [];
  applyWaveChallenge();
  startWave();
  updateStageUI();
  updateHUD();
}

function updateObjectivesUI() {
  const totalSeparated = COLLECTOR_RINGS.reduce((sum, c) => sum + c.count, 0);
  const sepTarget = STAGE_TARGETS[currentStage] || 15 + state.wave * 5;
  const sepDone = totalSeparated >= sepTarget;
  objSeparate.textContent = sepDone
    ? `✓ Separate Ores: ${totalSeparated} / ${sepTarget}`
    : `Separate Ores: ${totalSeparated} / ${sepTarget}`;
  objSeparate.style.borderColor = sepDone ? "#52d1a0" : "";

  const diff = Math.abs(OUTPUT_CHUTES.A.outCount - OUTPUT_CHUTES.B.outCount);
  const anyOverload = OUTPUT_CHUTES.A.overloaded || OUTPUT_CHUTES.B.overloaded;
  const balanced = !anyOverload && diff <= 4;
  objBalance.textContent = anyOverload
    ? `⚠ Chute OVERLOAD! (Δ ${diff})`
    : balanced
    ? `✓ Balance Chutes: OK (Δ ${diff})`
    : `⚠ Unbalanced Chutes (Δ ${diff})`;
  objBalance.style.borderColor = balanced ? "#52d1a0" : "#ef4444";

  const cloggedCount = AUGER_HOPPERS.filter((h) => h.clogged).length;
  objHoppers.textContent = cloggedCount > 0
    ? `⚠ Hoppers: ${cloggedCount} CLOGGED`
    : "✓ Hoppers: CLEAR";
  objHoppers.style.borderColor = cloggedCount === 0 ? "#52d1a0" : "#ef4444";

  // Unlock next stage or trigger victory when all objectives are completed
  if (sepDone && balanced && cloggedCount === 0) {
    if (currentStage >= 5 && state.running && !state.gameOver) {
      winGame();
    } else if (currentStage < 5 && maxUnlockedStage <= currentStage) {
      maxUnlockedStage = currentStage + 1;
      state.coins += 50;
      spawnParticles(CX, CY, "#52d1a0", 24, 180);
      updateStageUI();
    }
  }

  // Losing condition: simultaneous dual chute overload or dual hopper clog
  if (state.running && !state.gameOver) {
    if (OUTPUT_CHUTES.A.overloaded && OUTPUT_CHUTES.B.overloaded) {
      endGame("Both output chutes overloaded");
    } else if (cloggedCount >= 2) {
      endGame("Both auger hoppers clogged");
    }
  }
}

function setRouteMode(mode) {
  chuteRouteMode = mode;
  playSfx("switch");
  routeABtn.classList.toggle("primary", mode === "A");
  routeAutoBtn.classList.toggle("primary", mode === "AUTO");
  routeBBtn.classList.toggle("primary", mode === "B");
  if (mode === "A") balanceStatus.textContent = "Mode: Route to CHUTE A";
  else if (mode === "B") balanceStatus.textContent = "Mode: Route to CHUTE B";
  else balanceStatus.textContent = "Mode: AUTO (Even Split)";
}

function chooseTargetChuteKey() {
  if (chuteRouteMode === "A") return "A";
  if (chuteRouteMode === "B") return "B";
  routeToggle = 1 - routeToggle;
  return routeToggle === 0 ? "A" : "B";
}

function getChuteForOre(typeName) {
  return typeName === "Cobalt" || typeName === "Quartz" ? OUTPUT_CHUTES.B : OUTPUT_CHUTES.A;
}

function updateRoutedOres(dt) {
  for (const key of ["A", "B"]) {
    const ch = OUTPUT_CHUTES[key];
    if (ch.pulse > 0) ch.pulse = Math.max(0, ch.pulse - dt * 3);

    // Steady chute discharge (slower when overloaded)
    if (ch.load > 0) {
      ch.drainTimer += dt;
      const drainInterval = ch.overloaded ? 1.35 : 0.75;
      if (ch.drainTimer >= drainInterval) {
        ch.drainTimer = 0;
        chute.load = Math.max(0, ch.load - 1);
        chute.outCount += 1;
        // Score: balanced throughput bonus when neither chute is overloaded
        const diff = Math.abs(OUTPUT_CHUTES.A.outCount - OUTPUT_CHUTES.B.outCount);
        const hoppersClear = AUGER_HOPPERS.every((h) => !h.clogged);
        if (!OUTPUT_CHUTES.A.overloaded && !OUTPUT_CHUTES.B.overloaded && diff <= 4) {
          state.score += hoppersClear ? 8 : 4;
        }
        if (ch.overloaded && ch.load <= ch.maxLoad - 2) {
          ch.overloaded = false;
        }
      }
    }
  }

  for (let i = routedOres.length - 1; i >= 0; i--) {
    const r = routedOres[i];
    const chute = OUTPUT_CHUTES[r.chuteKey];
    r.t += dt * 1.15;
    const tx = chute.x;
    const ty = chute.y + 18;
    const p = Math.min(1, r.t);
    // Smooth quadratic arc toward the target output chute
    const mx = (r.sx + tx) / 2;
    const my = Math.min(r.sy, ty) - 24;
    const inv = 1 - p;
    r.x = inv * inv * r.sx + 2 * inv * p * mx + p * p * tx;
    r.y = inv * inv * r.sy + 2 * inv * p * my + p * p * ty;

    if (p >= 1) {
      chute.inCount += 1;
      chute.load += 1;
      if (chute.load >= chute.maxLoad) {
        chute.overloaded = true;
      }
      chute.pulse = 1;
      spawnParticles(tx, ty, chute.overloaded ? "#ef4444" : r.color, 5, 70);
      routedOres.splice(i, 1);
    }
  }
}

function drawRoutedOres() {
  // Subtle routing guide lines from each collector ring to its assigned chute
  ctx.save();
  ctx.setLineDash([4, 8]);
  ctx.lineWidth = 1.25;
  for (const c of COLLECTOR_RINGS) {
    const chute = getChuteForOre(c.type.name);
    ctx.strokeStyle = chute.color;
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.moveTo(c.x, c.y);
    ctx.lineTo(chute.x, chute.y + 12);
    ctx.stroke();
  }
  ctx.restore();

  // Draw moving routed ore packets
  for (const r of routedOres) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(r.x, r.y, 5, 0, Math.PI * 2);
    ctx.fillStyle = r.color;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#fff3d6";
    ctx.stroke();
    ctx.restore();
  }
}

function drawCollectorRings() {
  for (const c of COLLECTOR_RINGS) {
    ctx.save();
    ctx.translate(c.x, c.y);

    // Soft outer glow ring matching the ore type
    const glowR = c.r + 4 + c.pulse * 8;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.strokeStyle = c.type.color;
    ctx.globalAlpha = 0.25 + c.pulse * 0.45;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Collector basin
    ctx.beginPath();
    ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(18, 13, 10, 0.85)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = c.type.color;
    ctx.stroke();

    // Label & count
    ctx.fillStyle = c.type.stroke;
    ctx.font = "bold 8px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(c.type.name.toUpperCase(), 0, -6);

    ctx.fillStyle = c.type.color;
    ctx.font = "bold 11px Segoe UI, sans-serif";
    ctx.fillText(String(c.count), 0, 7);

    ctx.restore();
  }
}

// Seed mixed ore particles inside each silo chamber
const oreParticles = [];
SILO_CHAMBERS.forEach((s, siloIndex) => {
  for (let i = 0; i < 18; i++) {
    const type = ORE_TYPES[(i + siloIndex) % ORE_TYPES.length];
    oreParticles.push({
      siloIndex,
      x: s.x + 10 + Math.random() * (s.w - 20),
      y: s.y + 18 + Math.random() * (s.h - 28),
      vx: (Math.random() - 0.5) * 18,
      vy: (Math.random() - 0.5) * 14,
      size: 3.5 + Math.random() * 2.5,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 2.2,
      separated: false,
      type,
    });
  }
});

function updateOreParticles(dt) {
  for (const c of COLLECTOR_RINGS) {
    if (c.pulse > 0) c.pulse = Math.max(0, c.pulse - dt * 2.8);
  }

  for (const p of oreParticles) {
    const s = SILO_CHAMBERS[p.siloIndex];

    // If transferring between connected silo chambers through the centrifuge
    if (p.transferring) {
      const targetSilo = SILO_CHAMBERS[p.targetSilo];
      const tx = targetSilo.x + targetSilo.w / 2;
      const ty = targetSilo.y + targetSilo.h / 2;
      const dx = tx - p.x;
      const dy = ty - p.y;
      const dist = Math.hypot(dx, dy) || 1;
      const speed = 185;
      p.vx += ((dx / dist) * speed - p.vx) * 6 * dt;
      p.vy += ((dy / dist) * speed - p.vy) * 6 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (dist < 18) {
        p.siloIndex = p.targetSilo;
        p.transferring = false;
        p.targetSilo = -1;
        spawnParticles(p.x, p.y, p.type.color, 3, 45);
      }
      continue;
    }

    // If separated, steer smoothly toward the matching outer collector ring
    if (p.separated) {
      const collector = getCollectorForType(p.type.name);
      if (collector) {
        const dx = collector.x - p.x;
        const dy = collector.y - p.y;
        const dist = Math.hypot(dx, dy) || 1;
        const speed = 155;
        p.vx += ((dx / dist) * speed - p.vx) * 6 * dt;
        p.vy += ((dy / dist) * speed - p.vy) * 6 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.angle += p.spin * dt;

        if (dist <= collector.r - 4) {
          collector.count += 1;
          collector.pulse = 1;
          // Score: correct ore separation + efficient energy usage bonus
          const energyBonus = drumEnergy >= 50 ? 5 : 0;
          state.score += 10 + energyBonus;
          playSfx("collect");
          const chuteKey = chooseTargetChuteKey();
          routedOres.push({
            sx: collector.x,
            sy: collector.y,
            x: collector.x,
            y: collector.y,
            t: 0,
            chuteKey,
            color: collector.type.color,
          });
          spawnParticles(collector.x, collector.y, collector.type.color, 4, 65);
          // Respawn a fresh particle back inside its silo chamber
          p.separated = false;
          p.x = s.x + 12 + Math.random() * (s.w - 24);
          p.y = s.y + 20 + Math.random() * (s.h - 32);
          p.vx = (Math.random() - 0.5) * 18;
          p.vy = (Math.random() - 0.5) * 14;
        }
      }
      continue;
    }

    // Influence from spinning density drums inside the same silo chamber
    const firstDrum = p.siloIndex * 2;
    for (let di = firstDrum; di < firstDrum + 2; di++) {
      const d = densityDrums[di];
      if (!d) continue;
      const dx = p.x - d.x;
      const dy = p.y - d.y;
      const dist = Math.hypot(dx, dy) || 1;
      const influenceRadius = d.r + 34;

      if (dist < influenceRadius) {
        const falloff = 1 - dist / influenceRadius;
        const tx = -dy / dist; // tangent vector for swirl
        const ty = dx / dist;
        const swirlForce = d.vel * 95 * falloff;

        p.vx += tx * swirlForce * dt;
        p.vy += ty * swirlForce * dt;
        p.spin += d.vel * 1.4 * falloff * dt;

        // Centrifugal push when drum spins rapidly + trigger separation
        if (Math.abs(d.vel) > 1.0) {
          const push = Math.min(180, Math.abs(d.vel) * 32) * falloff;
          p.vx += (dx / dist) * push * dt;
          p.vy += (dy / dist) * push * dt;

          if (Math.abs(d.vel) > 1.2 && Math.random() < dt * 0.45) {
            p.transferring = true;
            p.targetSilo = (p.siloIndex + 1) % SILO_CHAMBERS.length;
          } else if (Math.abs(d.vel) > 1.6 && Math.random() < dt * 0.9) {
            const hopper = p.siloIndex < 2 ? AUGER_HOPPERS[0] : AUGER_HOPPERS[1];
            if (!hopper.clogged) {
              p.separated = true;
              hopper.passed += 1;
              hopper.load += 1;
              hopper.activeTimer = 0.9;
              if (hopper.load >= hopper.maxLoad) {
                hopper.clogged = true;
                hopper.clogTimer = 4.0;
                state.score = Math.max(0, state.score - 15);
                spawnParticles(hopper.x, hopper.y, "#ef4444", 10, 95);
              } else {
                spawnParticles(hopper.x, hopper.y + 8, p.type.color, 3, 50);
              }
            }
          }
        }
      }
    }

    // Clamp max speed & apply light air drag so motion stays natural
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > 135) {
      p.vx = (p.vx / speed) * 135;
      p.vy = (p.vy / speed) * 135;
    }
    const drag = Math.pow(0.82, dt);
    p.vx *= drag;
    p.vy *= drag;
    p.spin *= Math.pow(0.86, dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;

    const pad = p.size + 4;
    if (p.x < s.x + pad) {
      p.x = s.x + pad;
      p.vx = Math.abs(p.vx) * 0.85;
    } else if (p.x > s.x + s.w - pad) {
      p.x = s.x + s.w - pad;
      p.vx = -Math.abs(p.vx) * 0.85;
    }
    if (p.y < s.y + pad + 6) {
      p.y = s.y + pad + 6;
      p.vy = Math.abs(p.vy) * 0.85;
    } else if (p.y > s.y + s.h - pad) {
      p.y = s.y + s.h - pad;
      p.vy = -Math.abs(p.vy) * 0.85;
    }
  }
}

function drawOreParticles() {
  for (const p of oreParticles) {
    const { size, type } = p;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = type.color;
    ctx.strokeStyle = type.stroke;
    ctx.lineWidth = 0.8;

    ctx.beginPath();
    if (type.shape === "diamond") {
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.85, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.85, 0);
    } else if (type.shape === "hex") {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const hx = Math.cos(a) * size;
        const hy = Math.sin(a) * size;
        if (i === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
    } else if (type.shape === "square") {
      ctx.rect(-size * 0.8, -size * 0.8, size * 1.6, size * 1.6);
    } else if (type.shape === "triangle") {
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.95, size * 0.8);
      ctx.lineTo(-size * 0.95, size * 0.8);
    } else {
      ctx.arc(0, 0, size * 0.85, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}

// Circular density drums housed inside the 4 upper silo chambers
const densityDrums = [
  // Silo 1 (leftmost)
  { x: 154, y: 66, r: 22, angle: 0, vel: 0.35, color: "#d97706", rim: "#fde68a", label: "HD", spokes: 6 },
  { x: 154, y: 118, r: 19, angle: 0.6, vel: -0.25, color: "#b45309", rim: "#fdba74", label: "MD", spokes: 4 },
  // Silo 2
  { x: 233, y: 78, r: 20, angle: 0.2, vel: 0.2, color: "#64748b", rim: "#cbd5e1", label: "LD", spokes: 5 },
  { x: 233, y: 124, r: 17, angle: 1.1, vel: -0.3, color: "#475569", rim: "#94a3b8", label: "FN", spokes: 3 },
  // Silo 3
  { x: W - 233, y: 78, r: 20, angle: 0.4, vel: -0.22, color: "#0d9488", rim: "#99f6e4", label: "MD", spokes: 5 },
  { x: W - 233, y: 124, r: 17, angle: 0.9, vel: 0.3, color: "#0f766e", rim: "#5eead4", label: "HD", spokes: 6 },
  // Silo 4 (rightmost)
  { x: W - 154, y: 66, r: 22, angle: 0.3, vel: -0.32, color: "#dc2626", rim: "#fca5a5", label: "XH", spokes: 8 },
  { x: W - 154, y: 118, r: 19, angle: 1.4, vel: 0.28, color: "#991b1b", rim: "#f87171", label: "FN", spokes: 4 },
];
let activeDrumIndex = -1;
const drumKeys = { ccw: false, cw: false };
let draggingDrum = false;
let dragLastAngle = 0;

function selectDrum(index) {
  if (densityDrums.length === 0) return;
  activeDrumIndex = (index + densityDrums.length) % densityDrums.length;
  const d = densityDrums[activeDrumIndex];
  const siloNum = Math.floor(activeDrumIndex / 2) + 1;
  drumStatus.textContent = `Selected: Silo ${siloNum} — Drum ${activeDrumIndex + 1} (${d.label})`;
}

function getCanvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (W / rect.width),
    y: (event.clientY - rect.top) * (H / rect.height),
  };
}

function drawDensityDrums() {
  for (let i = 0; i < densityDrums.length; i++) {
    const d = densityDrums[i];
    const isActive = i === activeDrumIndex;

    ctx.save();
    ctx.translate(d.x, d.y);

    // Subtle selection halo
    if (isActive) {
      ctx.beginPath();
      ctx.arc(0, 0, d.r + 5, 0, Math.PI * 2);
      ctx.strokeStyle = "#fff3d6";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.rotate(d.angle);

    // Outer drum casing
    ctx.beginPath();
    ctx.arc(0, 0, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.color;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = d.rim;
    ctx.stroke();

    // Inner concentric density ring
    ctx.beginPath();
    ctx.arc(0, 0, d.r * 0.68, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(15, 10, 8, 0.55)";
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Distinguishing spokes / vanes
    ctx.strokeStyle = "rgba(255, 243, 214, 0.72)";
    ctx.lineWidth = 2;
    for (let s = 0; s < d.spokes; s++) {
      const a = (s * Math.PI * 2) / d.spokes;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 6, Math.sin(a) * 6);
      ctx.lineTo(Math.cos(a) * (d.r - 3), Math.sin(a) * (d.r - 3));
      ctx.stroke();
    }

    // Center hub
    ctx.beginPath();
    ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = "#16110e";
    ctx.fill();
    ctx.strokeStyle = d.rim;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Density code label
    ctx.fillStyle = "#fff3d6";
    ctx.font = "bold 7px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(d.label, 0, 0.5);

    ctx.restore();
  }
}

function drawFactoryEnvironment() {
  // Base dark industrial floor gradient
  const bg = ctx.createRadialGradient(CX, CY, 40, CX, CY, Math.max(W, H) * 0.65);
  bg.addColorStop(0, "#241b16");
  bg.addColorStop(0.55, "#16110e");
  bg.addColorStop(1, "#0b0807");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle steel floor grating
  ctx.strokeStyle = "rgba(217, 155, 58, 0.045)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 38) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 38) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  // ===== Upper Silo Chambers (left & right background bays) =====
  const silos = [
    { x: 118, y: 22, w: 72, h: 128, fill: 0.72 },
    { x: 202, y: 38, w: 62, h: 112, fill: 0.56 },
    { x: W - 264, y: 38, w: 62, h: 112, fill: 0.64 },
    { x: W - 190, y: 22, w: 72, h: 128, fill: 0.8 },
  ];

  for (const s of silos) {
    // Cylindrical body
    const sg = ctx.createLinearGradient(s.x, 0, s.x + s.w, 0);
    sg.addColorStop(0, "#120d0a");
    sg.addColorStop(0.35, "#2d221b");
    sg.addColorStop(0.7, "#1a1410");
    sg.addColorStop(1, "#0c0907");
    ctx.fillStyle = sg;
    ctx.fillRect(s.x, s.y, s.w, s.h);
    ctx.strokeStyle = "#4b3828";
    ctx.lineWidth = 2;
    ctx.strokeRect(s.x, s.y, s.w, s.h);

    // Conical cap
    ctx.beginPath();
    ctx.moveTo(s.x - 4, s.y);
    ctx.lineTo(s.x + s.w / 2, s.y - 16);
    ctx.lineTo(s.x + s.w + 4, s.y);
    ctx.closePath();
    ctx.fillStyle = "#2b2019";
    ctx.fill();
    ctx.stroke();

    // Grain level sight glass
    const wx = s.x + s.w / 2 - 9;
    const wy = s.y + 18;
    const wh = s.h - 36;
    ctx.fillStyle = "#0a0706";
    ctx.fillRect(wx, wy, 18, wh);
    const grainH = wh * s.fill;
    const gg = ctx.createLinearGradient(0, wy + wh - grainH, 0, wy + wh);
    gg.addColorStop(0, "#f5b942");
    gg.addColorStop(1, "#b45309");
    ctx.fillStyle = gg;
    ctx.fillRect(wx + 2, wy + wh - grainH, 14, grainH);
    ctx.strokeStyle = "#5c4430";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(wx, wy, 18, wh);
  }

  // Inter-silo transfer ducts connecting all 4 chambers through the centrifuge
  ctx.save();
  ctx.strokeStyle = "rgba(245, 185, 66, 0.25)";
  ctx.lineWidth = 4;
  ctx.setLineDash([7, 9]);
  ctx.lineDashOffset = -envTime * 34;
  ctx.beginPath();
  for (let i = 0; i < SILO_CHAMBERS.length; i++) {
    const a = SILO_CHAMBERS[i];
    const b = SILO_CHAMBERS[(i + 1) % SILO_CHAMBERS.length];
    ctx.moveTo(a.x + a.w / 2, a.y + a.h / 2);
    ctx.lineTo(b.x + b.w / 2, b.y + b.h / 2);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Outer color-coded collector rings
  drawCollectorRings();

  // Mixed ore particles inside the silo chambers & streaming to collectors
  drawOreParticles();

  // Circular rotatable density drums inside the silo chambers
  drawDensityDrums();

  // ===== Terraced Grain Elevators (left & right stepped shafts) =====
  drawTerracedElevator(26, 70, 56, 360, 1);
  drawTerracedElevator(W - 82, 70, 56, 360, -1);
  drawAugerHoppers();

  // ===== Industrial Machinery (overhead pipes & spinning gears) =====
  // Horizontal feed pipes linking silos to center
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#2d231c";
  ctx.beginPath();
  ctx.moveTo(82, 118);
  ctx.lineTo(290, 118);
  ctx.moveTo(W - 82, 118);
  ctx.lineTo(W - 290, 118);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(245, 185, 66, 0.28)";
  ctx.beginPath();
  ctx.moveTo(82, 114);
  ctx.lineTo(290, 114);
  ctx.moveTo(W - 82, 114);
  ctx.lineTo(W - 290, 114);
  ctx.stroke();

  // Ambient rotating gears in corners
  drawGear(106, 290, 26, 8, envTime * 0.65, "rgba(217, 155, 58, 0.22)");
  drawGear(138, 326, 18, 6, -envTime * 0.95, "rgba(245, 185, 66, 0.18)");
  drawGear(W - 106, 290, 26, 8, -envTime * 0.65, "rgba(217, 155, 58, 0.22)");
  drawGear(W - 138, 326, 18, 6, envTime * 0.95, "rgba(245, 185, 66, 0.18)");

  // ===== Two Output Chutes (bottom-left & bottom-right) =====
  drawOutputChute(OUTPUT_CHUTES.A);
  drawOutputChute(OUTPUT_CHUTES.B);
  drawRoutedOres();

  // Catwalk / platform rim
  ctx.strokeStyle = "rgba(245, 185, 66, 0.16)";
  ctx.lineWidth = 3;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  // Subtle active routing challenge banner
  ctx.fillStyle = "rgba(18, 13, 10, 0.72)";
  ctx.fillRect(CX - 175, 14, 350, 22);
  ctx.strokeStyle = "rgba(245, 185, 66, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(CX - 175, 14, 350, 22);
  ctx.fillStyle = "#fde68a";
  ctx.font = "bold 10px Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(routingChallengeText, CX, 25);
}

function drawTerracedElevator(x, y, w, h, dir) {
  // Stepped terraces framing the elevator shaft
  ctx.fillStyle = "#1c1511";
  ctx.strokeStyle = "#4b3828";
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const stepW = w + i * 14;
    const stepX = dir === 1 ? x : x - i * 14;
    const stepY = y + i * 115;
    const stepH = h - i * 115;
    ctx.fillRect(stepX, stepY, stepW, stepH);
    ctx.strokeRect(stepX, stepY, stepW, stepH);
  }

  // Central bucket belt
  const beltX = x + w / 2 - 11;
  ctx.fillStyle = "#0b0806";
  ctx.fillRect(beltX, y + 10, 22, h - 20);

  // Moving grain buckets
  const spacing = 34;
  const offset = (envTime * 36 * dir) % spacing;
  for (let by = y + 12; by < y + h - 24; by += spacing) {
    const bucketY = by + (dir === 1 ? -offset : offset);
    if (bucketY < y + 10 || bucketY > y + h - 22) continue;
    ctx.fillStyle = "#7c5223";
    ctx.fillRect(beltX + 3, bucketY, 16, 11);
    ctx.fillStyle = "#f5b942";
    ctx.fillRect(beltX + 4, bucketY, 14, 4);
  }

  // Top pulley head
  ctx.beginPath();
  ctx.arc(x + w / 2, y + 10, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#2b2019";
  ctx.fill();
  ctx.strokeStyle = "#f5b942";
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawGear(cx, cy, radius, teeth, angle, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i * Math.PI) / teeth;
    const r = i % 2 === 0 ? radius : radius - 6;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.42, 0, Math.PI * 2);
  ctx.fillStyle = "#16110e";
  ctx.fill();
  ctx.restore();
}

function drawOutputChute(chute) {
  const { x: cx, y, side, label, sub, inCount, outCount, load, maxLoad, overloaded, pulse, color } = chute;
  const activeColor = overloaded ? "#ef4444" : color;
  const loadPct = Math.min(1, load / maxLoad);
  ctx.save();
  // Angled metal funnel
  ctx.beginPath();
  ctx.moveTo(cx - 46, y);
  ctx.lineTo(cx + 46, y);
  ctx.lineTo(cx + side * 12 + 24, H);
  ctx.lineTo(cx + side * 12 - 24, H);
  ctx.closePath();
  const cg = ctx.createLinearGradient(cx - 40, y, cx + 40, H);
  cg.addColorStop(0, "#2f241c");
  cg.addColorStop(0.5, "#1b1410");
  cg.addColorStop(1, "#0d0a08");
  ctx.fillStyle = cg;
  ctx.fill();
  ctx.strokeStyle = overloaded || pulse > 0 ? activeColor : "#5e4632";
  ctx.lineWidth = overloaded || pulse > 0 ? 3.5 : 2.5;
  ctx.stroke();

  // Flowing grain/ore stream inside chute
  ctx.strokeStyle = activeColor;
  ctx.globalAlpha = 0.45 + pulse * 0.4;
  ctx.lineWidth = 4;
  ctx.setLineDash([8, 10]);
  ctx.lineDashOffset = -envTime * (overloaded ? 20 : 55);
  ctx.beginPath();
  ctx.moveTo(cx, y + 8);
  ctx.lineTo(cx + side * 12, H);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;

  // Throughput load bar
  const barW = 92;
  const barX = cx - barW / 2;
  const barY = y - 10;
  ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
  ctx.fillRect(barX, barY, barW, 6);
  ctx.fillStyle = overloaded ? "#ef4444" : loadPct > 0.7 ? "#f97316" : activeColor;
  ctx.fillRect(barX, barY, barW * loadPct, 6);
  ctx.strokeStyle = "rgba(255, 243, 214, 0.35)";
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, barY, barW, 6);

  // Computing header text with live IN / OUT / load
  ctx.textAlign = "center";
  ctx.fillStyle = overloaded ? "#fca5a5" : "#fff3d6";
  ctx.font = "bold 9px Segoe UI, sans-serif";
  ctx.fillText(overloaded ? `${label} OVERLOAD!` : `${label}  IN:${inCount} OUT:${outCount}`, cx, y - 18);
  ctx.fillStyle = activeColor;
  ctx.font = "bold 8px Segoe UI, sans-serif";
  ctx.fillText(`${sub} (${load}/${maxLoad})`, cx, y - 28);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  drawFactoryEnvironment();

  // Subtle radial grid
  ctx.save();
  for (let r = 80; r <= 360; r += 70) {
    ctx.beginPath();
    ctx.arc(CX, CY, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(245, 185, 66, 0.08)";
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
  envTime += dt;
  if (!flowPaused) {
    updateOreParticles(dt * oreFlowMult);
    updateAugerHoppers(dt * Math.max(0.25, oreFlowMult));
    updateRoutedOres(dt * oreFlowMult);
  }
  let activelySpinning = false;
  for (let i = 0; i < densityDrums.length; i++) {
    const d = densityDrums[i];
    if (i === activeDrumIndex && (drumKeys.ccw || drumKeys.cw) && drumEnergy > 0) {
      activelySpinning = true;
      const dir = (drumKeys.cw ? 1 : 0) - (drumKeys.ccw ? 1 : 0);
      d.angle += dir * 3.8 * drumSpeedMult * dt;
      d.vel = dir * 1.6 * drumSpeedMult;
      drumEnergy = Math.max(0, drumEnergy - 24 * drumSpeedMult * dt);
    } else if (!draggingDrum || i !== activeDrumIndex) {
      d.angle += d.vel * drumSpeedMult * dt;
      // Gently damp high click-spins back to a slow idle turn
      if (Math.abs(d.vel) > 0.45) {
        d.vel *= Math.pow(0.28, dt);
      }
    }
  }
  if (!activelySpinning && !draggingDrum) {
    drumEnergy = Math.min(DRUM_MAX_ENERGY, drumEnergy + 14 * dt);
  }
  updateEnergyUI();
  if (state.running && !state.paused && !state.gameOver) {
    countdownTime = Math.max(0, countdownTime - dt);
    if (countdownTime <= 0) {
      endGame();
    }
  }
  updateTopHUDExtras();
  updateObjectivesUI();
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

// Mouse drag & wheel rotation for density drums
canvas.addEventListener("mousedown", (event) => {
  const pt = getCanvasPoint(event);
  for (let i = 0; i < densityDrums.length; i++) {
    const d = densityDrums[i];
    if (Math.hypot(pt.x - d.x, pt.y - d.y) <= d.r + 6) {
      selectDrum(i);
      draggingDrum = true;
      dragLastAngle = Math.atan2(pt.y - d.y, pt.x - d.x);
      return;
    }
  }
});

window.addEventListener("mousemove", (event) => {
  if (!draggingDrum || activeDrumIndex < 0 || drumEnergy <= 0) return;
  const pt = getCanvasPoint(event);
  const d = densityDrums[activeDrumIndex];
  const angle = Math.atan2(pt.y - d.y, pt.x - d.x);
  const delta = angle - dragLastAngle;
  d.angle += delta;
  d.vel = delta * 18;
  drumEnergy = Math.max(0, drumEnergy - Math.abs(delta) * 10);
  dragLastAngle = angle;
  updateEnergyUI();
  if (state.running && !state.paused && !state.gameOver) {
    countdownTime = Math.max(0, countdownTime - dt);
    if (countdownTime <= 0) {
      endGame();
    }
  }
  updateTopHUDExtras();
  updateObjectivesUI();
});

window.addEventListener("mouseup", () => {
  draggingDrum = false;
});

canvas.addEventListener("wheel", (event) => {
  if (activeDrumIndex < 0) return;
  const pt = getCanvasPoint(event);
  const d = densityDrums[activeDrumIndex];
  if (Math.hypot(pt.x - d.x, pt.y - d.y) <= d.r + 18) {
    event.preventDefault();
    const nudge = Math.sign(event.deltaY) * 0.35;
    d.angle += nudge;
    d.vel = nudge * 6;
  }
}, { passive: false });

// Event listeners
canvas.addEventListener("click", (event) => {
  const pt = getCanvasPoint(event);
  const x = pt.x;
  const y = pt.y;

  // Check if a density drum inside the silo chambers was clicked to select & spin it
  for (let i = 0; i < densityDrums.length; i++) {
    const d = densityDrums[i];
    if (Math.hypot(x - d.x, y - d.y) <= d.r + 5) {
      selectDrum(i);
      if (drumEnergy >= 10) {
        drumEnergy -= 10;
        d.vel = d.vel >= 0 ? 5.2 : -5.2;
        spawnParticles(d.x, d.y, d.rim, 6, 70);
        updateEnergyUI();
  if (state.running && !state.paused && !state.gameOver) {
    countdownTime = Math.max(0, countdownTime - dt);
    if (countdownTime <= 0) {
      endGame();
    }
  }
  updateTopHUDExtras();
  updateObjectivesUI();
      }
      return;
    }
  }

  if (!state.running || state.gameOver) return;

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

drumPrevBtn.addEventListener("click", () => {
  selectDrum(activeDrumIndex < 0 ? 0 : activeDrumIndex - 1);
});
drumNextBtn.addEventListener("click", () => {
  selectDrum(activeDrumIndex < 0 ? 0 : activeDrumIndex + 1);
});

drumCCWBtn.addEventListener("mousedown", () => {
  if (activeDrumIndex < 0) selectDrum(0);
  drumKeys.ccw = true;
});
drumCCWBtn.addEventListener("mouseup", () => (drumKeys.ccw = false));
drumCCWBtn.addEventListener("mouseleave", () => (drumKeys.ccw = false));

drumCWBtn.addEventListener("mousedown", () => {
  if (activeDrumIndex < 0) selectDrum(0);
  drumKeys.cw = true;
});
drumCWBtn.addEventListener("mouseup", () => (drumKeys.cw = false));
drumCWBtn.addEventListener("mouseleave", () => (drumKeys.cw = false));

stageBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    selectStage(Number(btn.dataset.stage));
  });
});

routeABtn.addEventListener("click", () => setRouteMode("A"));
routeAutoBtn.addEventListener("click", () => setRouteMode("AUTO"));
routeBBtn.addEventListener("click", () => setRouteMode("B"));

drumSpeedSlider.addEventListener("input", () => {
  drumSpeedMult = Number(drumSpeedSlider.value);
  drumSpeedVal.textContent = `${drumSpeedMult.toFixed(1)}×`;
});

oreFlowSlider.addEventListener("input", () => {
  oreFlowMult = Number(oreFlowSlider.value);
  oreFlowVal.textContent = `${oreFlowMult.toFixed(1)}×`;
});

flowToggleBtn.addEventListener("click", () => {
  flowPaused = !flowPaused;
  flowToggleBtn.textContent = flowPaused ? "Resume Flow" : "Pause Flow";
  flowToggleBtn.classList.toggle("primary", flowPaused);
});

clearHoppersBtn.addEventListener("click", () => {
  for (const h of AUGER_HOPPERS) {
    h.clogged = false;
    h.clogTimer = 0;
    h.load = 0;
    spawnParticles(h.x, h.y, "#52d1a0", 8, 90);
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "z" || e.key === "Z") setRouteMode("A");
  if (e.key === "x" || e.key === "X") setRouteMode("AUTO");
  if (e.key === "c" || e.key === "C") setRouteMode("B");
  if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") state.keys.left = true;
  if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") state.keys.right = true;
  if (e.key === "a" || e.key === "A") {
    if (activeDrumIndex < 0) selectDrum(0);
    drumKeys.ccw = true;
  }
  if (e.key === "d" || e.key === "D") {
    if (activeDrumIndex < 0) selectDrum(0);
    drumKeys.cw = true;
  }
  if (e.key >= "1" && e.key <= "8") {
    selectDrum(Number(e.key) - 1);
  }
  if (e.key === "[") {
    selectDrum(activeDrumIndex < 0 ? 0 : activeDrumIndex - 1);
  }
  if (e.key === "]") {
    selectDrum(activeDrumIndex < 0 ? 0 : activeDrumIndex + 1);
  }
  if (e.code === "Space") {
    e.preventDefault();
    triggerTurboSpin();
  }
});

window.addEventListener("keyup", (e) => {
  if (e.key === "q" || e.key === "Q" || e.key === "ArrowLeft") state.keys.left = false;
  if (e.key === "e" || e.key === "E" || e.key === "ArrowRight") state.keys.right = false;
  if (e.key === "a" || e.key === "A") drumKeys.ccw = false;
  if (e.key === "d" || e.key === "D") drumKeys.cw = false;
});

updateHUD();
requestAnimationFrame(loop);
