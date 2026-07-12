const soundButtons = document.querySelectorAll("[data-phrase]");
const grassCanvas = document.querySelector("#grass-canvas");
const grassCtx = grassCanvas.getContext("2d");

const audioCache = new Map();
const gusts = [];
const clouds = [];
const houses = [];
const trees = [];
const groundStrokes = [];
let audioContext;
let grassBlades = [];
let width = 0;
let height = 0;
let dpr = 1;
let lastPointer = null;
let parallaxX = 0;
let parallaxY = 0;
let targetParallaxX = 0;
let targetParallaxY = 0;

function getAudioContext() {
  audioContext ||= new (window.AudioContext || window.webkitAudioContext)();
  return audioContext;
}

function playTone(ctx, start, frequency, duration, type, gainValue) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency * 0.74), start + duration);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainValue, start + 0.018);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

function playBeat(ctx, start, phrase) {
  const digits = phrase.replace(/\D/g, "");
  const seed = [...phrase].reduce((total, char) => total + char.charCodeAt(0), 0);
  const base = digits === "52" ? 150 : 110 + (seed % 70);
  const hitTimes = digits ? [0, 0.13, 0.28, 0.46] : [0, 0.1, 0.22];

  hitTimes.forEach((offset, index) => {
    const when = start + offset;
    const lift = index === hitTimes.length - 1 ? 1.62 : 1 + index * 0.18;
    playTone(ctx, when, base * lift, 0.1, "triangle", 0.2);
    playTone(ctx, when, base * lift * 4.2, 0.05, "square", 0.03);
  });
}

function getAudio(src) {
  if (!audioCache.has(src)) {
    const audio = new Audio(src);
    audio.preload = "auto";
    audioCache.set(src, audio);
  }

  return audioCache.get(src);
}

function playRealSound(src) {
  const audio = getAudio(src);
  audio.pause();
  audio.currentTime = 0;
  audio.play().catch(() => {
    const ctx = getAudioContext();
    playBeat(ctx, ctx.currentTime + 0.02, src);
  });
}

function animateButton(button) {
  button.classList.remove("is-playing");
  requestAnimationFrame(() => button.classList.add("is-playing"));
  window.setTimeout(() => button.classList.remove("is-playing"), 420);
}

function playMeme(event) {
  const button = event.currentTarget;
  const phrase = button.dataset.phrase || button.textContent.trim();

  if (button.dataset.sound) {
    playRealSound(button.dataset.sound);
  } else {
    const ctx = getAudioContext();

    if (ctx.state === "suspended") {
      ctx.resume();
    }

    playBeat(ctx, ctx.currentTime + 0.02, phrase);
  }

  animateButton(button);
}

function resizeGrass() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  width = window.innerWidth;
  height = window.innerHeight;
  grassCanvas.width = Math.round(width * dpr);
  grassCanvas.height = Math.round(height * dpr);
  grassCanvas.style.width = `${width}px`;
  grassCanvas.style.height = `${height}px`;
  grassCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  buildWorld();
}

function groundHorizon() {
  return height * 0.38;
}

function projectGround(worldX, depth) {
  const horizon = groundHorizon();
  const t = Math.max(0, Math.min(1, depth));
  const perspectiveY = Math.pow(t, 1.72);
  const spread = 0.08 + t * 1.08;

  return {
    x: width * 0.5 + worldX * width * spread + parallaxX * (1 - t) * 0.42,
    y: horizon + perspectiveY * (height - horizon + 70) + parallaxY * (1 - t) * 0.12,
    scale: 0.16 + Math.pow(t, 1.34) * 1.9,
  };
}

function buildWorld() {
  buildClouds();
  buildHouses();
  buildTrees();
  buildGroundStrokes();
  buildGrass();
}

function buildClouds() {
  clouds.length = 0;
  const count = Math.max(7, Math.floor(width / 190));

  for (let i = 0; i < count; i += 1) {
    clouds.push({
      x: Math.random() * width,
      y: height * (0.06 + Math.random() * 0.2),
      scale: 0.55 + Math.random() * 1.15,
      speed: 0.012 + Math.random() * 0.026,
      depth: 0.12 + Math.random() * 0.22,
      alpha: 0.42 + Math.random() * 0.32,
    });
  }
}

function buildHouses() {
  houses.length = 0;
  houses.push({ worldX: -0.54, depth: 0.58, baseScale: 0.98, side: -1 });
  houses.push({ worldX: -0.24, depth: 0.34, baseScale: 0.6, side: 1 });
  houses.push({ worldX: 0.02, depth: 0.27, baseScale: 0.46, side: -1 });
  houses.push({ worldX: 0.42, depth: 0.48, baseScale: 0.78, side: 1 });
  houses.push({ worldX: 0.63, depth: 0.36, baseScale: 0.52, side: -1 });
}

function buildTrees() {
  trees.length = 0;
  const count = Math.max(34, Math.floor(width / 25));

  for (let i = 0; i < count; i += 1) {
    const depth = 0.18 + Math.pow(Math.random(), 1.15) * 0.52;
    const edgeBias = Math.random() < 0.48 ? Math.pow(Math.random(), 1.7) : 1 - Math.pow(Math.random(), 1.7);
    const worldX = (edgeBias - 0.5) * 1.45;
    const scale = 0.34 + depth * 1.15 + Math.random() * 0.26;

    trees.push({
      worldX,
      depth,
      scale,
      lean: -0.08 + Math.random() * 0.16,
    });
  }
}

function buildGroundStrokes() {
  const horizon = groundHorizon();
  groundStrokes.length = 0;

  for (let i = 0; i < 900; i += 1) {
    const depth = Math.pow(Math.random(), 0.5);
    const spread = 0.08 + depth * 1.1;
    groundStrokes.push({
      worldX: (Math.random() - 0.5) * spread,
      depth,
      len: 3 + depth * 18 * Math.random(),
      angle: -0.5 + Math.random(),
      alpha: 0.05 + depth * 0.13,
    });
  }
}

function buildGrass() {
  const horizon = groundHorizon();
  const count = Math.floor((width * height) / 410);
  grassBlades = Array.from({ length: Math.max(1800, Math.min(5200, count)) }, () => {
    const depth = Math.pow(Math.random(), 0.5);
    const perspective = 0.16 + Math.pow(depth, 1.46) * 2.0;
    const lane = (Math.random() - 0.5) * (0.1 + depth * 1.85);
    const clumpSize = 1 + Math.floor(Math.random() * (depth > 0.45 ? 4 : 2));

    return {
      worldX: lane + (Math.random() - 0.5) * 0.14 * depth,
      depth,
      length: (12 + Math.random() * 46) * perspective,
      width: (0.32 + Math.random() * 1.42) * perspective,
      phase: Math.random() * Math.PI * 2,
      stiffness: 0.28 + Math.random() * 0.58,
      angle: -0.42 + Math.random() * 0.84,
      hue: 76 + Math.random() * 44,
      light: 15 + Math.random() * 24 + depth * 12,
      alpha: 0.44 + depth * 0.56,
      clumpSize,
    };
  }).sort((a, b) => a.depth - b.depth);
}

function addGust(x, y, vx, vy, strength = 1) {
  const speed = Math.hypot(vx, vy) || 1;
  const directionX = vx / speed;
  const directionY = vy / speed;

  gusts.push({
    x,
    y,
    directionX,
    directionY,
    age: 0,
    radius: 75 + Math.min(210, speed * 1.9),
    strength: strength * Math.min(2.8, 0.75 + speed / 32),
  });

  if (gusts.length > 52) {
    gusts.shift();
  }
}

function drawCloud(cloud, time) {
  const drift = (time * cloud.speed) % (width + 260);
  const x = ((cloud.x + drift + parallaxX * -cloud.depth * 2) % (width + 260)) - 130;
  const y = cloud.y + parallaxY * -cloud.depth * 0.9;
  const s = cloud.scale;

  grassCtx.fillStyle = `rgba(255, 255, 255, ${cloud.alpha})`;
  grassCtx.beginPath();
  grassCtx.ellipse(x, y, 48 * s, 18 * s, -0.1, 0, Math.PI * 2);
  grassCtx.ellipse(x + 36 * s, y - 9 * s, 38 * s, 22 * s, 0.15, 0, Math.PI * 2);
  grassCtx.ellipse(x - 35 * s, y - 6 * s, 32 * s, 19 * s, 0.12, 0, Math.PI * 2);
  grassCtx.ellipse(x + 76 * s, y + 2 * s, 28 * s, 13 * s, 0.06, 0, Math.PI * 2);
  grassCtx.fill();
}

function drawGround() {
  const horizon = groundHorizon();
  const ground = grassCtx.createLinearGradient(0, horizon, 0, height);
  ground.addColorStop(0, "#789946");
  ground.addColorStop(0.28, "#496f2a");
  ground.addColorStop(0.68, "#244f15");
  ground.addColorStop(1, "#0b2608");

  grassCtx.fillStyle = ground;
  grassCtx.beginPath();
  grassCtx.moveTo(0, horizon);
  grassCtx.lineTo(width, horizon);
  grassCtx.lineTo(width + width * 0.18, height);
  grassCtx.lineTo(-width * 0.18, height);
  grassCtx.closePath();
  grassCtx.fill();

  grassCtx.strokeStyle = "rgba(197, 229, 138, 0.18)";
  grassCtx.lineWidth = 1;

  for (let i = -18; i <= 18; i += 1) {
    const startX = width * 0.5 + i * width * 0.018 + parallaxX * 0.28;
    const endX = width * 0.5 + i * width * 0.13;
    grassCtx.beginPath();
    grassCtx.moveTo(startX, horizon);
    grassCtx.lineTo(endX, height);
    grassCtx.stroke();
  }

  for (let i = 0; i < 28; i += 1) {
    const t = i / 27;
    const y = horizon + Math.pow(t, 1.72) * (height - horizon);
    grassCtx.globalAlpha = 0.15 * (1 - t);
    grassCtx.beginPath();
    grassCtx.moveTo(0, y);
    grassCtx.lineTo(width, y);
    grassCtx.stroke();
  }

  grassCtx.strokeStyle = "#15390f";
  groundStrokes.forEach((stroke) => {
    const root = projectGround(stroke.worldX, stroke.depth);
    grassCtx.globalAlpha = stroke.alpha;
    grassCtx.beginPath();
    grassCtx.moveTo(root.x, root.y);
    grassCtx.lineTo(root.x + stroke.angle * stroke.len * root.scale, root.y - stroke.len * 0.35 * root.scale);
    grassCtx.stroke();
  });
  grassCtx.globalAlpha = 1;
}

function drawSky(time) {
  const sky = grassCtx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, "#8fc7f2");
  sky.addColorStop(0.25, "#d8e7f3");
  sky.addColorStop(0.43, "#b7d39b");
  sky.addColorStop(1, "#15390d");
  grassCtx.fillStyle = sky;
  grassCtx.fillRect(0, 0, width, height);

  grassCtx.fillStyle = "rgba(255, 248, 207, 0.34)";
  grassCtx.beginPath();
  grassCtx.arc(width * 0.58 + parallaxX * -0.06, height * 0.12 + parallaxY * -0.04, Math.min(width, height) * 0.075, 0, Math.PI * 2);
  grassCtx.fill();

  clouds.forEach((cloud) => drawCloud(cloud, time));
}

function drawTree(tree, time) {
  const root = projectGround(tree.worldX, tree.depth);
  const x = root.x;
  const y = root.y - 4 * root.scale;
  const s = tree.scale * root.scale;
  const sway = Math.sin(time * 0.0011 + tree.x * 0.01) * 2.2 * s;

  grassCtx.strokeStyle = "#46311f";
  grassCtx.lineWidth = Math.max(1, 3 * s);
  grassCtx.beginPath();
  grassCtx.moveTo(x, y + 40 * s);
  grassCtx.lineTo(x + tree.lean * 18 * s + sway * 0.3, y - 34 * s);
  grassCtx.stroke();

  for (let i = 0; i < 5; i += 1) {
    const level = i / 5;
    const topY = y - (36 - i * 17) * s;
    const half = (12 + i * 9) * s;

    grassCtx.fillStyle = i % 2 ? "#1d5a2d" : "#236b35";
    grassCtx.beginPath();
    grassCtx.moveTo(x + sway * level, topY - 25 * s);
    grassCtx.lineTo(x - half + sway * 0.25, topY + 16 * s);
    grassCtx.lineTo(x + half + sway * 0.35, topY + 16 * s);
    grassCtx.closePath();
    grassCtx.fill();
  }
}

function drawHouse(house) {
  const root = projectGround(house.worldX, house.depth);
  const x = root.x;
  const baseY = root.y;
  const s = house.baseScale * root.scale;
  const w = 94 * s;
  const h = 62 * s;
  const d = 34 * s * house.side;
  const roof = 38 * s;
  const y = baseY - h;

  grassCtx.fillStyle = "rgba(0, 0, 0, 0.18)";
  grassCtx.beginPath();
  grassCtx.ellipse(x + w * 0.12, baseY + 5 * s, w * 0.55, 7 * s, 0, 0, Math.PI * 2);
  grassCtx.fill();

  grassCtx.fillStyle = "#745033";
  grassCtx.fillRect(x - w / 2, y, w, h);

  grassCtx.fillStyle = "#4b321f";
  grassCtx.beginPath();
  grassCtx.moveTo(x + w / 2, y);
  grassCtx.lineTo(x + w / 2 + d, y - 12 * s);
  grassCtx.lineTo(x + w / 2 + d, y + h - 12 * s);
  grassCtx.lineTo(x + w / 2, y + h);
  grassCtx.closePath();
  grassCtx.fill();

  grassCtx.fillStyle = "#382417";
  grassCtx.beginPath();
  grassCtx.moveTo(x - w / 2 - 8 * s, y + 3 * s);
  grassCtx.lineTo(x, y - roof);
  grassCtx.lineTo(x + w / 2 + 8 * s, y + 3 * s);
  grassCtx.closePath();
  grassCtx.fill();

  grassCtx.fillStyle = "#2c1d14";
  grassCtx.beginPath();
  grassCtx.moveTo(x, y - roof);
  grassCtx.lineTo(x + w / 2 + 8 * s, y + 3 * s);
  grassCtx.lineTo(x + w / 2 + d + 4 * s, y - 12 * s);
  grassCtx.lineTo(x + d * 0.58, y - roof - 13 * s);
  grassCtx.closePath();
  grassCtx.fill();

  grassCtx.strokeStyle = "rgba(42, 25, 14, 0.7)";
  grassCtx.lineWidth = Math.max(1, 2 * s);
  for (let i = 0; i < 7; i += 1) {
    const yy = y + 8 * s + i * 8 * s;
    grassCtx.beginPath();
    grassCtx.moveTo(x - w / 2 + 5 * s, yy);
    grassCtx.lineTo(x + w / 2 - 5 * s, yy - 2 * s);
    grassCtx.stroke();
  }

  grassCtx.strokeStyle = "rgba(160, 113, 68, 0.32)";
  grassCtx.lineWidth = Math.max(1, 1.1 * s);
  for (let i = 0; i < 4; i += 1) {
    const xx = x - w / 2 + 14 * s + i * 22 * s;
    grassCtx.beginPath();
    grassCtx.moveTo(xx, y + 3 * s);
    grassCtx.lineTo(xx - 3 * s, y + h - 2 * s);
    grassCtx.stroke();
  }

  grassCtx.fillStyle = "#161512";
  grassCtx.fillRect(x - 31 * s, y + 22 * s, 18 * s, 18 * s);
  grassCtx.fillStyle = "#0c0d0c";
  grassCtx.fillRect(x - 27 * s, y + 26 * s, 10 * s, 10 * s);
  grassCtx.fillStyle = "#2b1b12";
  grassCtx.fillRect(x + 13 * s, y + 20 * s, 24 * s, 42 * s);
  grassCtx.fillStyle = "#111";
  grassCtx.fillRect(x + 17 * s, y + 24 * s, 7 * s, 6 * s);

  grassCtx.strokeStyle = "#1e150f";
  grassCtx.lineWidth = Math.max(1, 2.2 * s);
  grassCtx.beginPath();
  grassCtx.moveTo(x - w / 2, baseY);
  grassCtx.lineTo(x + w / 2, baseY);
  grassCtx.stroke();
}

function drawBackdrop(time) {
  drawSky(time);
  drawGround();

  const sceneObjects = [
    ...houses.map((house) => ({ type: "house", depth: house.depth, item: house })),
    ...trees.map((tree) => ({ type: "tree", depth: tree.depth, item: tree })),
  ];

  sceneObjects.sort((a, b) => a.depth - b.depth).forEach((object) => {
    if (object.type === "house") {
      drawHouse(object.item);
    } else {
      drawTree(object.item, time);
    }
  });
}

function gustForce(screenX, screenY) {
  let x = 0;

  for (const gust of gusts) {
    const dx = screenX - gust.x;
    const dy = screenY - gust.y;
    const distance = Math.hypot(dx, dy);
    const radius = gust.radius + gust.age * 1.8;

    if (distance < radius) {
      const falloff = 1 - distance / radius;
      const life = Math.max(0, 1 - gust.age / 56);
      const wave = Math.sin((falloff * Math.PI) + gust.age * 0.18) * 0.2 + 0.9;
      const force = falloff * gust.strength * life * wave;
      x += gust.directionX * force;
    }
  }

  return x;
}

function drawSingleBlade(blade, time, offset, size, hueShift) {
  const root = projectGround(blade.worldX, blade.depth);
  const rootX = root.x + offset * root.scale;
  const screenY = root.y;
  const breeze = Math.sin(time * 0.0012 + blade.phase + offset * 0.08) * 0.18;
  const rollingWind = Math.sin(time * 0.00032 + blade.x * 0.01) * 0.12;
  const gust = gustForce(rootX, screenY);
  const angle = blade.angle + breeze + rollingWind + gust * blade.stiffness;
  const len = blade.length * size * root.scale;
  const curve = angle * len * 0.36;
  const tipX = rootX + Math.sin(angle) * len;
  const tipY = screenY - Math.cos(angle) * len;
  const controlX = rootX + Math.sin(angle * 0.58) * len * 0.34 + curve;
  const controlY = screenY - Math.cos(angle * 0.42) * len * 0.58;

  grassCtx.globalAlpha = blade.alpha;
  grassCtx.strokeStyle = `hsl(${blade.hue + hueShift} 72% ${blade.light}%)`;
  grassCtx.lineWidth = blade.width * size;
  grassCtx.lineCap = "round";
  grassCtx.beginPath();
  grassCtx.moveTo(rootX, screenY);
  grassCtx.quadraticCurveTo(controlX, controlY, tipX, tipY);
  grassCtx.stroke();

  grassCtx.globalAlpha = blade.alpha * 0.32;
  grassCtx.strokeStyle = `hsl(${blade.hue + 18} 92% ${Math.min(66, blade.light + 24)}%)`;
  grassCtx.lineWidth = Math.max(0.28, blade.width * 0.22 * size);
  grassCtx.beginPath();
  grassCtx.moveTo(rootX + blade.width * 0.28, screenY - len * 0.1);
  grassCtx.quadraticCurveTo(controlX + 1.3, controlY, tipX + 0.8, tipY);
  grassCtx.stroke();
  grassCtx.globalAlpha = 1;
}

function drawBlade(blade, time) {
  if (blade.clumpSize <= 1) {
    drawSingleBlade(blade, time, 0, 1, 0);
    return;
  }

  for (let i = 0; i < blade.clumpSize; i += 1) {
    const centered = i - (blade.clumpSize - 1) / 2;
    const size = 0.72 + ((i * 37 + blade.phase * 10) % 31) / 100;
    drawSingleBlade(blade, time, centered * blade.width * 2.4, size, centered * 3);
  }
}

function drawGrass(time = 0) {
  parallaxX += (targetParallaxX - parallaxX) * 0.075;
  parallaxY += (targetParallaxY - parallaxY) * 0.075;
  drawBackdrop(time);

  gusts.forEach((gust) => {
    gust.age += 1;
  });

  while (gusts.length && gusts[0].age > 56) {
    gusts.shift();
  }

  grassBlades.forEach((blade) => drawBlade(blade, time));
  requestAnimationFrame(drawGrass);
}

soundButtons.forEach((button) => {
  button.addEventListener("click", playMeme);
});

window.addEventListener("resize", resizeGrass);
window.addEventListener("pointermove", (event) => {
  targetParallaxX = ((event.clientX / width) - 0.5) * 18;
  targetParallaxY = ((event.clientY / height) - 0.5) * 10;

  if (!lastPointer) {
    lastPointer = { x: event.clientX, y: event.clientY };
    return;
  }

  const vx = event.clientX - lastPointer.x;
  const vy = event.clientY - lastPointer.y;
  const speed = Math.hypot(vx, vy);

  if (speed > 1.2) {
    addGust(event.clientX, event.clientY, vx, vy, 0.72);
  }

  lastPointer = { x: event.clientX, y: event.clientY };
});

resizeGrass();
requestAnimationFrame(drawGrass);
