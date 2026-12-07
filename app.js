"use strict";

const canvas = document.querySelector("#game-canvas");
const ctx = canvas.getContext("2d", { alpha: false });
const gameScreen = document.querySelector("#game-screen");
const stageHud = document.querySelector("#stage-hud");
const gameOverlay = document.querySelector("#game-overlay");
const resultTitle = document.querySelector("#result-title");
const resultCopy = document.querySelector("#result-copy");
const resultEyebrow = document.querySelector("#result-eyebrow");
const gameInfo = {
  runner: {
    title: "Neon Sprint", genre: "ENDLESS RUNNER",
    summary: "Dodge the blocks, scoop up the stars, and keep your streak alive.",
    tip: "Stay nimble — you can change lanes mid-jump.",
    controls: [["← →", "Switch lanes"], ["SPACE / ↑", "Jump"], ["TOUCH", "Tap a side to move"]],
  },
  blaster: {
    title: "Star Pop", genre: "SPACE SHOOTER",
    summary: "Pop incoming space rocks before they reach your ship. Your aim is your superpower.",
    tip: "Aim for the biggest cluster and keep your eyes moving.",
    controls: [["MOUSE", "Aim your blaster"], ["CLICK", "Fire"], ["TOUCH", "Tap to fire"]],
  },
  maze: {
    title: "Prism Maze", genre: "3D MAZE QUEST",
    summary: "A fresh maze every round. Find the glowing key, then make it to the portal.",
    tip: "Watch the minimap in the corner if you need to reorient.",
    controls: [["W / ↑", "Walk forward"], ["S / ↓", "Walk back"], ["A D / ← →", "Turn"]],
  },
};

const keys = new Set();
const stars = Array.from({ length: 95 }, (_, i) => ({
  x: ((i * 127 + 31) % 997) / 997,
  y: ((i * 233 + 17) % 991) / 991,
  size: 0.5 + ((i * 7) % 13) / 10,
  phase: (i * 13) % 10,
}));

let activeGame = null;
let game = null;
let animationFrame = 0;
let previousTime = 0;
let canvasWidth = 0;
let canvasHeight = 0;
let pixelRatio = 1;
let pointer = { x: 0.5, y: 0.5 };

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  if (!bounds.width || !bounds.height) return;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 1.6);
  canvasWidth = bounds.width;
  canvasHeight = bounds.height;
  canvas.width = Math.round(canvasWidth * pixelRatio);
  canvas.height = Math.round(canvasHeight * pixelRatio);
  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  if (game) drawGame();
}

function setHud(left, right) {
  stageHud.innerHTML = `<div class="hud-chip">${left}</div><div class="hud-chip">${right}</div>`;
}

function openGame(type) {
  activeGame = type;
  gameScreen.classList.toggle("maze-active", type === "maze");
  const info = gameInfo[type];
  document.querySelector("#game-title").textContent = info.title;
  document.querySelector("#game-genre").textContent = info.genre;
  document.querySelector("#game-summary").textContent = info.summary;
  document.querySelector("#game-tip").textContent = info.tip;
  document.querySelector("#control-list").innerHTML = info.controls.map(([key, description]) =>
    `<div class="control-row"><span class="key-group">${key.split(" / ").map(part => `<kbd>${part}</kbd>`).join("")}</span><span>${description}</span></div>`
  ).join("");
  gameScreen.hidden = false;
  document.body.style.overflow = "hidden";
  gameOverlay.hidden = true;
  keys.clear();
  requestAnimationFrame(() => {
    resizeCanvas();
    startGame();
  });
}

function closeGame() {
  cancelAnimationFrame(animationFrame);
  animationFrame = 0;
  game = null;
  activeGame = null;
  gameScreen.hidden = true;
  document.body.style.overflow = "";
  keys.clear();
}

function startGame() {
  cancelAnimationFrame(animationFrame);
  gameOverlay.hidden = true;
  previousTime = performance.now();
  game = activeGame === "runner" ? makeRunner()
    : activeGame === "blaster" ? makeBlaster()
      : makeMaze();
  drawGame();
  animationFrame = requestAnimationFrame(frame);
}

function frame(now) {
  if (!game || game.finished) return;
  const dt = Math.min((now - previousTime) / 1000, 0.04);
  previousTime = now;
  if (activeGame === "runner") updateRunner(dt);
  else if (activeGame === "blaster") updateBlaster(dt);
  else updateMaze(dt);
  drawGame();
  if (!game.finished) animationFrame = requestAnimationFrame(frame);
}

function finishGame(title, copy, success = false) {
  if (!game || game.finished) return;
  game.finished = true;
  resultEyebrow.textContent = success ? "NICE WORK" : "ROUND OVER";
  resultTitle.textContent = title;
  resultCopy.textContent = copy;
  gameOverlay.hidden = false;
}

function makeRunner() {
  return {
    lane: 0, targetLane: 0, jump: 0, elapsed: 0, distance: 0, score: 0,
    lives: 3, spawn: 0.5, objects: [], finished: false, speed: 22, flash: 0,
  };
}

function updateRunner(dt) {
  game.elapsed += dt;
  game.distance += game.speed * dt;
  game.speed = Math.min(37, 22 + game.elapsed * 0.28);
  game.lane += (game.targetLane - game.lane) * Math.min(1, dt * 13);
  game.jump = Math.max(0, game.jump - dt);
  game.flash = Math.max(0, game.flash - dt);
  game.score += dt * 8;
  game.spawn -= dt;
  if (game.spawn <= 0) {
    const lane = Math.floor(Math.random() * 3) - 1;
    game.objects.push({ lane, distance: 72, type: Math.random() < 0.3 ? "star" : "block", hit: false });
    game.spawn = Math.max(0.52, 1.05 - game.elapsed * 0.008) + Math.random() * 0.32;
  }
  for (const object of game.objects) {
    object.distance -= game.speed * dt;
    if (!object.hit && object.distance < 4.8 && object.distance > 0 &&
      Math.abs(game.lane - object.lane) < 0.54) {
      object.hit = true;
      if (object.type === "star") game.score += 35;
      else if (game.jump < 0.2) {
        game.lives--;
        game.flash = 0.35;
        if (game.lives <= 0) finishGame("Wipeout!", `You scored ${Math.floor(game.score)} points.`);
      }
    }
  }
  game.objects = game.objects.filter(object => object.distance > 0 && !object.hit);
  if (game.elapsed >= 60 && !game.finished)
    finishGame("You’re unstoppable!", `You ran up ${Math.floor(game.score)} points in one minute.`, true);
  setHud(`SCORE <span>${Math.floor(game.score)}</span>`, `LIVES <span>${"♥".repeat(game.lives)}${"♡".repeat(3 - game.lives)}</span>`);
}

function projectRunner(x, y, distance) {
  const focal = canvasHeight * 0.92;
  const depth = distance + 5;
  return { x: canvasWidth / 2 + x * focal / depth, y: canvasHeight * 0.3 + (3.6 - y) * focal / depth, scale: focal / depth };
}

function drawRunner() {
  const w = canvasWidth, h = canvasHeight;
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#27204d"); sky.addColorStop(.58, "#a2528f"); sky.addColorStop(1, "#f3939c");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#ffcf91"; ctx.beginPath(); ctx.arc(w * .77, h * .22, h * .07, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,210,177,.13)";
  ctx.beginPath(); ctx.ellipse(w * .77, h * .28, h * .12, h * .027, 0, 0, Math.PI * 2); ctx.fill();
  const farLeft = projectRunner(-6.5, 0, 100), farRight = projectRunner(6.5, 0, 100);
  const nearLeft = projectRunner(-6.5, 0, 0), nearRight = projectRunner(6.5, 0, 0);
  ctx.fillStyle = "#272344";
  ctx.beginPath(); ctx.moveTo(farLeft.x, farLeft.y); ctx.lineTo(farRight.x, farRight.y);
  ctx.lineTo(nearRight.x, nearRight.y); ctx.lineTo(nearLeft.x, nearLeft.y); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(220,233,255,.38)";
  ctx.lineWidth = 2;
  for (const x of [-2.17, 2.17]) {
    const top = projectRunner(x, 0, 100), bottom = projectRunner(x, 0, 0);
    ctx.beginPath(); ctx.moveTo(top.x, top.y); ctx.lineTo(bottom.x, bottom.y + h * .2); ctx.stroke();
  }
  for (let i = 0; i < 13; i++) {
    const distance = ((i * 8 + game.distance % 8) % 100);
    const left = projectRunner(-6.5, 0, distance), right = projectRunner(6.5, 0, distance);
    ctx.strokeStyle = `rgba(255,255,255,${.04 + (100 - distance) * .001})`;
    ctx.lineWidth = Math.max(0.5, left.scale * .008);
    ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(right.x, right.y); ctx.stroke();
  }
  game.objects.slice().sort((a, b) => b.distance - a.distance).forEach(object => {
    const p = projectRunner(object.lane * 2.17, 0, object.distance);
    const size = Math.max(4, p.scale * .38);
    if (object.type === "star") {
      ctx.save(); ctx.translate(p.x, p.y - size * 2); ctx.rotate(game.elapsed * 3);
      ctx.fillStyle = "#d4ff68"; ctx.shadowColor = "#d4ff68"; ctx.shadowBlur = size;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? size * .45 : size;
        const a = i * Math.PI / 5 - Math.PI / 2;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath(); ctx.fill(); ctx.restore();
    } else {
      const height = size * 1.45;
      ctx.fillStyle = "#ff638e"; ctx.shadowColor = "#f054ac"; ctx.shadowBlur = size * .5;
      ctx.beginPath(); ctx.roundRect(p.x - size, p.y - height, size * 2, height, size * .12); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.23)";
      ctx.fillRect(p.x - size * .63, p.y - height, size * .18, height);
      ctx.shadowBlur = 0;
    }
  });
  const player = projectRunner(game.lane * 2.17, game.jump > 0 ? Math.sin((1 - game.jump / .72) * Math.PI) * 2.25 : 0, 4);
  const size = Math.max(17, player.scale * .42);
  const shadowY = projectRunner(game.lane * 2.17, 0, 4).y;
  ctx.fillStyle = "rgba(16,12,39,.33)"; ctx.beginPath(); ctx.ellipse(player.x, shadowY, size * .7, size * .17, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  if (game.flash > 0) ctx.globalAlpha = .5 + Math.sin(game.elapsed * 60) * .4;
  ctx.fillStyle = "#caff67"; ctx.shadowColor = "#baff60"; ctx.shadowBlur = size * .5;
  ctx.beginPath(); ctx.roundRect(player.x - size * .34, player.y - size * 1.05, size * .68, size * 1.04, size * .3); ctx.fill();
  ctx.fillStyle = "#ffd1a0"; ctx.beginPath(); ctx.arc(player.x, player.y - size * 1.22, size * .28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#533c75"; ctx.fillRect(player.x + size * .06, player.y - size * 1.26, size * .16, size * .045);
  ctx.restore();
}

function makeBlaster() {
  return {
    elapsed: 0, score: 0, lives: 3, spawn: 0.5, targets: [], shots: [],
    finished: false, damage: 0,
  };
}

function updateBlaster(dt) {
  game.elapsed += dt;
  game.spawn -= dt;
  game.damage = Math.max(0, game.damage - dt);
  if (game.spawn <= 0 && game.targets.length < 16) {
    game.targets.push({
      x: (Math.random() - .5) * 18, y: (Math.random() - .5) * 10,
      z: 48 + Math.random() * 12, size: .45 + Math.random() * .6,
      spin: Math.random() * Math.PI * 2, hue: Math.random() < .5 ? 1 : 0,
    });
    game.spawn = Math.max(.38, .92 - game.elapsed * .009) + Math.random() * .35;
  }
  for (const target of game.targets) {
    target.z -= (10 + Math.min(game.elapsed * .13, 5)) * dt;
    target.spin += dt * (target.hue ? 1.3 : -1.05);
    target.x += Math.sin(game.elapsed * .7 + target.spin) * dt * .25;
    if (target.z < 5) {
      target.z = 100;
      game.lives--;
      game.damage = .4;
      if (game.lives <= 0) finishGame("Galaxy lost!", `You popped ${game.score} space rocks.`);
    }
  }
  game.targets = game.targets.filter(target => target.z < 100);
  for (const shot of game.shots) shot.time -= dt;
  game.shots = game.shots.filter(shot => shot.time > 0);
  if (game.elapsed >= 45 && !game.finished)
    finishGame("Galaxy saved!", `You popped ${game.score} space rocks.`, true);
  setHud(`POPS <span>${game.score}</span>`, `SHIELDS <span>${"♥".repeat(game.lives)}${"♡".repeat(3 - game.lives)}</span>`);
}

function projectSpace(x, y, z) {
  const focal = canvasHeight * .9;
  const depth = z + 7;
  return { x: canvasWidth / 2 + x * focal / depth, y: canvasHeight * .52 - y * focal / depth, scale: focal / depth };
}

function drawBlaster() {
  const w = canvasWidth, h = canvasHeight;
  ctx.fillStyle = "#10132a"; ctx.fillRect(0, 0, w, h);
  const nebula = ctx.createRadialGradient(w * .69, h * .42, 0, w * .69, h * .42, w * .65);
  nebula.addColorStop(0, "rgba(80,54,151,.37)"); nebula.addColorStop(.55, "rgba(34,40,107,.13)"); nebula.addColorStop(1, "rgba(13,16,32,0)");
  ctx.fillStyle = nebula; ctx.fillRect(0, 0, w, h);
  for (const star of stars) {
    const twinkle = .45 + Math.sin(game.elapsed * 2 + star.phase) * .25;
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = "#d9e8ff"; ctx.fillRect(star.x * w, star.y * h, star.size, star.size);
  }
  ctx.globalAlpha = 1;
  game.targets.slice().sort((a, b) => b.z - a.z).forEach(target => {
    const p = projectSpace(target.x, target.y, target.z);
    const r = Math.max(3, p.scale * target.size * .42);
    const gradient = ctx.createRadialGradient(p.x - r * .34, p.y - r * .38, 1, p.x, p.y, r);
    gradient.addColorStop(0, target.hue ? "#ffd9a1" : "#b2efff");
    gradient.addColorStop(.42, target.hue ? "#fa8e96" : "#68b9e8");
    gradient.addColorStop(1, target.hue ? "#934d88" : "#4652a5");
    ctx.fillStyle = gradient; ctx.shadowColor = target.hue ? "#fa8e96" : "#70dcff"; ctx.shadowBlur = r * .45;
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill(); ctx.shadowBlur = 0;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(target.spin);
    ctx.strokeStyle = "rgba(255,255,255,.39)"; ctx.lineWidth = Math.max(1, r * .045);
    ctx.beginPath(); ctx.ellipse(0, 0, r * .7, r * .22, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.33)";
    ctx.beginPath(); ctx.moveTo(-r * .62, -r * .05); ctx.lineTo(r * .05, -r * .7); ctx.lineTo(r * .25, r * .1); ctx.closePath(); ctx.fill();
    ctx.restore();
  });
  for (const shot of game.shots) {
    const target = shot.target;
    const p = projectSpace(target.x, target.y, target.z);
    ctx.strokeStyle = `rgba(211,255,99,${Math.min(1, shot.time * 8)})`;
    ctx.lineWidth = 2; ctx.shadowColor = "#d3ff63"; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.moveTo(w / 2, h * .82); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.shadowBlur = 0;
  }
  const crossX = pointer.x * w, crossY = pointer.y * h;
  ctx.strokeStyle = "rgba(211,255,99,.9)"; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(crossX, crossY, 9, 0, Math.PI * 2); ctx.moveTo(crossX - 15, crossY); ctx.lineTo(crossX - 5, crossY);
  ctx.moveTo(crossX + 5, crossY); ctx.lineTo(crossX + 15, crossY); ctx.moveTo(crossX, crossY - 15); ctx.lineTo(crossX, crossY - 5);
  ctx.moveTo(crossX, crossY + 5); ctx.lineTo(crossX, crossY + 15); ctx.stroke();
  if (game.damage > 0) {
    ctx.fillStyle = `rgba(255,70,111,${game.damage * .25})`; ctx.fillRect(0, 0, w, h);
  }
  ctx.fillStyle = "rgba(101,176,255,.8)"; ctx.beginPath();
  ctx.moveTo(w * .5, h * .78); ctx.lineTo(w * .46, h * .91); ctx.lineTo(w * .5, h * .88); ctx.lineTo(w * .54, h * .91); ctx.closePath(); ctx.fill();
}

function fireBlaster() {
  if (!game || game.finished || activeGame !== "blaster") return;
  const x = pointer.x * canvasWidth, y = pointer.y * canvasHeight;
  let best = null, bestDistance = Infinity;
  for (const target of game.targets) {
    const p = projectSpace(target.x, target.y, target.z);
    const distance = Math.hypot(p.x - x, p.y - y);
    if (distance < Math.max(20, p.scale * target.size * .5) && distance < bestDistance) {
      best = target; bestDistance = distance;
    }
  }
  if (best) {
    game.targets.splice(game.targets.indexOf(best), 1);
    game.score += Math.max(10, Math.round(120 - best.z));
    game.shots.push({ target: { x: best.x, y: best.y, z: best.z }, time: .16 });
  } else {
    game.shots.push({ target: { x: (pointer.x - .5) * 30, y: (.5 - pointer.y) * 18, z: 20 }, time: .1 });
  }
}

function makeMaze() {
  const size = 13;
  const map = Array.from({ length: size }, () => Array(size).fill(1));
  const visited = new Set(["1,1"]);
  const stack = [[1, 1]];
  map[1][1] = 0;
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const neighbors = [[x + 2, y], [x - 2, y], [x, y + 2], [x, y - 2]]
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && !visited.has(`${nx},${ny}`));
    if (!neighbors.length) { stack.pop(); continue; }
    const [nx, ny] = neighbors[Math.floor(Math.random() * neighbors.length)];
    visited.add(`${nx},${ny}`);
    map[(ny + y) / 2][(nx + x) / 2] = 0;
    map[ny][nx] = 0;
    stack.push([nx, ny]);
  }
  const distances = new Map([["1,1", 0]]);
  const queue = [[1, 1]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i], distance = distances.get(`${x},${y}`);
    for (const [nx, ny] of [[x + 2, y], [x - 2, y], [x, y + 2], [x, y - 2]]) {
      if (nx > 0 && ny > 0 && nx < size - 1 && ny < size - 1 && map[(ny + y) / 2][(nx + x) / 2] === 0 && !distances.has(`${nx},${ny}`)) {
        distances.set(`${nx},${ny}`, distance + 1);
        queue.push([nx, ny]);
      }
    }
  }
  const farthest = queue[queue.length - 1];
  const keyCell = queue[Math.floor(queue.length * .55)];
  const firstPath = [[1, 0], [0, 1], [0, -1], [-1, 0]].find(([dx, dy]) => map[1 + dy][1 + dx] === 0);
  return {
    map, x: 1.5, y: 1.5,
    angle: Math.atan2(firstPath[1], firstPath[0]),
    key: { x: keyCell[0] + .5, y: keyCell[1] + .5, found: false },
    exit: { x: farthest[0] + .5, y: farthest[1] + .5 },
    elapsed: 0, finished: false, won: false,
  };
}

function mazeBlocked(x, y) {
  const mapX = Math.floor(x), mapY = Math.floor(y);
  return !game.map[mapY] || game.map[mapY][mapX] !== 0;
}

function updateMaze(dt) {
  game.elapsed += dt;
  const turn = (keys.has("ArrowRight") || keys.has("KeyD") ? 1 : 0) -
    (keys.has("ArrowLeft") || keys.has("KeyA") ? 1 : 0);
  game.angle += turn * dt * 2.4;
  const move = (keys.has("ArrowUp") || keys.has("KeyW") ? 1 : 0) -
    (keys.has("ArrowDown") || keys.has("KeyS") ? 1 : 0);
  if (move) {
    const speed = move * dt * 2.5;
    const nextX = game.x + Math.cos(game.angle) * speed;
    const nextY = game.y + Math.sin(game.angle) * speed;
    if (!mazeBlocked(nextX + Math.sign(speed * Math.cos(game.angle)) * .18, game.y)) game.x = nextX;
    if (!mazeBlocked(game.x, nextY + Math.sign(speed * Math.sin(game.angle)) * .18)) game.y = nextY;
  }
  if (!game.key.found && Math.hypot(game.x - game.key.x, game.y - game.key.y) < .48) game.key.found = true;
  if (game.key.found && Math.hypot(game.x - game.exit.x, game.y - game.exit.y) < .52) {
    game.won = true;
    finishGame("Maze mastered!", `You found the portal in ${Math.floor(game.elapsed)} seconds.`, true);
  }
  setHud(game.key.found ? "KEY <span>FOUND ✓</span>" : "KEY <span>FIND IT ✦</span>",
    `TIME <span>${Math.floor(game.elapsed)}s</span>`);
}

function drawMaze() {
  const w = canvasWidth, h = canvasHeight;
  const sky = ctx.createLinearGradient(0, 0, 0, h * .52);
  sky.addColorStop(0, "#151b38"); sky.addColorStop(1, "#25375b");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h * .52);
  const floor = ctx.createLinearGradient(0, h * .48, 0, h);
  floor.addColorStop(0, "#24304b"); floor.addColorStop(1, "#0e1529");
  ctx.fillStyle = floor; ctx.fillRect(0, h * .48, w, h * .52);
  const dirX = Math.cos(game.angle), dirY = Math.sin(game.angle);
  const planeX = -dirY * .68, planeY = dirX * .68;
  const strip = Math.max(1, Math.floor(w / 360));
  for (let screenX = 0; screenX < w; screenX += strip) {
    const cameraX = 2 * screenX / w - 1;
    const rayX = dirX + planeX * cameraX, rayY = dirY + planeY * cameraX;
    let mapX = Math.floor(game.x), mapY = Math.floor(game.y);
    const deltaX = Math.abs(1 / (rayX || .00001)), deltaY = Math.abs(1 / (rayY || .00001));
    const stepX = rayX < 0 ? -1 : 1, stepY = rayY < 0 ? -1 : 1;
    let sideX = (rayX < 0 ? game.x - mapX : mapX + 1 - game.x) * deltaX;
    let sideY = (rayY < 0 ? game.y - mapY : mapY + 1 - game.y) * deltaY;
    let side = 0, safety = 0;
    while (safety++ < 40) {
      if (sideX < sideY) { sideX += deltaX; mapX += stepX; side = 0; }
      else { sideY += deltaY; mapY += stepY; side = 1; }
      if (!game.map[mapY] || game.map[mapY][mapX] !== 0) break;
    }
    const distance = Math.max(.1, side === 0 ? sideX - deltaX : sideY - deltaY);
    const lineHeight = Math.min(h * 2, h / distance);
    const wallTop = (h - lineHeight) / 2;
    const hit = side === 0 ? game.y + distance * rayY : game.x + distance * rayX;
    const texture = hit - Math.floor(hit);
    const brightness = Math.max(.22, 1 - distance * .075) * (side ? .72 : 1);
    const stripe = Math.floor(texture * 10) % 2 ? .82 : 1;
    const r = Math.floor(72 * brightness * stripe), g = Math.floor(207 * brightness * stripe), b = Math.floor(200 * brightness * stripe);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(screenX, wallTop, strip + 1, lineHeight);
    ctx.fillStyle = `rgba(10,18,37,${Math.min(.7, distance * .035)})`;
    ctx.fillRect(screenX, wallTop, strip + 1, lineHeight);
    if (texture > .96 || texture < .04) {
      ctx.fillStyle = "rgba(205,255,244,.28)";
      ctx.fillRect(screenX, wallTop, strip + 1, lineHeight);
    }
  }
  if (!game.key.found) drawMazeSprite(game.key.x, game.key.y, "#e6ff76", "key", dirX, dirY, planeX, planeY);
  drawMazeSprite(game.exit.x, game.exit.y, game.key.found ? "#77eaff" : "#7785a7", "exit", dirX, dirY, planeX, planeY);
  drawMiniMap();
  ctx.fillStyle = "rgba(0,0,0,.16)";
  ctx.beginPath(); ctx.arc(w / 2, h / 2, 2, 0, Math.PI * 2); ctx.fill();
}

function drawMazeSprite(x, y, color, type, dirX, dirY, planeX, planeY) {
  const relX = x - game.x, relY = y - game.y;
  const determinant = planeX * dirY - dirX * planeY;
  const transformX = (dirY * relX - dirX * relY) / determinant;
  const transformY = (-planeY * relX + planeX * relY) / determinant;
  if (transformY <= .15) return;
  const screenX = canvasWidth / 2 * (1 + transformX / transformY);
  if (screenX < -40 || screenX > canvasWidth + 40) return;
  const size = Math.min(canvasHeight * .48, canvasHeight / transformY * (type === "key" ? .2 : .32));
  const yPos = canvasHeight * .5;
  ctx.save(); ctx.translate(screenX, yPos); ctx.shadowColor = color; ctx.shadowBlur = Math.min(25, size * .3);
  if (type === "key") {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, size * .09); ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(-size * .14, -size * .05, size * .22, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(size * .07, -size * .05); ctx.lineTo(size * .42, size * .25);
    ctx.lineTo(size * .29, size * .38); ctx.moveTo(size * .19, size * .1); ctx.lineTo(size * .07, size * .23); ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.78)"; ctx.beginPath(); ctx.arc(-size * .14, -size * .05, size * .08, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(2, size * .055);
    ctx.strokeRect(-size * .32, -size * .48, size * .64, size * .96);
    ctx.fillStyle = `${color}55`; ctx.fillRect(-size * .27, -size * .43, size * .54, size * .86);
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(size * .19, 0, size * .04, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawMiniMap() {
  const cell = Math.min(8, canvasWidth * .018), mapSize = cell * game.map.length;
  const startX = canvasWidth - mapSize - 14, startY = 14;
  ctx.fillStyle = "rgba(9,14,30,.68)"; ctx.fillRect(startX - 5, startY - 5, mapSize + 10, mapSize + 10);
  for (let y = 0; y < game.map.length; y++) for (let x = 0; x < game.map[y].length; x++) {
    ctx.fillStyle = game.map[y][x] ? "#465a70" : "#17253b";
    ctx.fillRect(startX + x * cell, startY + y * cell, cell - .5, cell - .5);
  }
  const point = (x, y, color, radius) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.arc(startX + x * cell, startY + y * cell, radius, 0, Math.PI * 2); ctx.fill();
  };
  if (!game.key.found) point(game.key.x, game.key.y, "#e6ff76", 2.2);
  point(game.exit.x, game.exit.y, game.key.found ? "#77eaff" : "#91a0b7", 2.2);
  point(game.x, game.y, "#ff82ac", 2.6);
  ctx.strokeStyle = "#ff82ac"; ctx.beginPath();
  ctx.moveTo(startX + game.x * cell, startY + game.y * cell);
  ctx.lineTo(startX + (game.x + Math.cos(game.angle) * .8) * cell, startY + (game.y + Math.sin(game.angle) * .8) * cell); ctx.stroke();
}

function drawGame() {
  if (!game || !canvasWidth || !canvasHeight) return;
  if (activeGame === "runner") drawRunner();
  else if (activeGame === "blaster") drawBlaster();
  else drawMaze();
}

document.querySelectorAll("[data-game]").forEach(button => button.addEventListener("click", () => openGame(button.dataset.game)));
document.querySelector("#back-button").addEventListener("click", closeGame);
document.querySelector("#restart-button").addEventListener("click", startGame);
document.querySelector("#result-restart").addEventListener("click", startGame);
window.addEventListener("resize", resizeCanvas);

window.addEventListener("keydown", event => {
  if (gameScreen.hidden) return;
  if (event.code === "Escape") { closeGame(); return; }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space"].includes(event.code)) event.preventDefault();
  keys.add(event.code);
  if (activeGame === "runner" && !event.repeat && (event.code === "ArrowLeft" || event.code === "KeyA"))
    game.targetLane = Math.max(-1, game.targetLane - 1);
  if (activeGame === "runner" && !event.repeat && (event.code === "ArrowRight" || event.code === "KeyD"))
    game.targetLane = Math.min(1, game.targetLane + 1);
  if (activeGame === "runner" && !event.repeat && (event.code === "Space" || event.code === "ArrowUp") && game.jump <= 0)
    game.jump = .72;
});
window.addEventListener("keyup", event => keys.delete(event.code));
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("pointermove", event => {
  const bounds = canvas.getBoundingClientRect();
  pointer = { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
});
canvas.addEventListener("pointerdown", event => {
  if (!game || game.finished) return;
  const bounds = canvas.getBoundingClientRect();
  pointer = { x: (event.clientX - bounds.left) / bounds.width, y: (event.clientY - bounds.top) / bounds.height };
  if (activeGame === "blaster") fireBlaster();
  if (activeGame === "runner") {
    const x = pointer.x;
    if (x < .36) game.targetLane = Math.max(-1, game.targetLane - 1);
    else if (x > .64) game.targetLane = Math.min(1, game.targetLane + 1);
    else if (game.jump <= 0) game.jump = .72;
  }
});

document.querySelectorAll("[data-touch-key]").forEach(button => {
  const release = () => keys.delete(button.dataset.touchKey);
  button.addEventListener("pointerdown", event => {
    event.preventDefault();
    keys.add(button.dataset.touchKey);
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("lostpointercapture", release);
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden && game && !game.finished) {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  } else if (!document.hidden && game && !game.finished && !animationFrame) {
    previousTime = performance.now();
    animationFrame = requestAnimationFrame(frame);
  }
});
