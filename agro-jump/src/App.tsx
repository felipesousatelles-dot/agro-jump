import { useEffect, useRef, useState, useCallback } from "react";

type GameState = "start" | "playing" | "gameover";

interface GameObject {
  x: number;
  y: number;
  width: number;
  height: number;
  type: string;
  id: number;
}

const GROUND_HEIGHT = 80;
const PLAYER_WIDTH = 54;
const PLAYER_HEIGHT = 64;
const PLAYER_X = 90;
const JUMP_VELOCITY = -16;
const GRAVITY = 0.65;
const OBSTACLE_SPEED_INITIAL = 4.5;
const ITEM_SPEED_INITIAL = 3.2;

let idCounter = 0;
function nextId() { return ++idCounter; }

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameStateRef = useRef<GameState>("start");
  const [gameState, setGameState] = useState<GameState>("start");
  const [score, setScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);

  const animFrameRef = useRef<number>(0);
  const stateRef = useRef({
    playerY: 0,
    playerVY: 0,
    isOnGround: true,
    obstacles: [] as GameObject[],
    items: [] as GameObject[],
    score: 0,
    tick: 0,
    obstacleTimer: 0,
    itemTimer: 0,
    speed: OBSTACLE_SPEED_INITIAL,
    clouds: [] as { x: number; y: number; w: number; speed: number }[],
    sunY: 0,
    particles: [] as { x: number; y: number; vx: number; vy: number; life: number; color: string }[],
  });

  const getCanvasSize = useCallback(() => {
    const w = Math.min(window.innerWidth, 900);
    const h = Math.min(window.innerHeight, 600);
    return { w, h };
  }, []);

  const getGroundY = useCallback((h: number) => h - GROUND_HEIGHT, []);

  const resetState = useCallback((h: number) => {
    const groundY = getGroundY(h);
    const s = stateRef.current;
    s.playerY = groundY - PLAYER_HEIGHT;
    s.playerVY = 0;
    s.isOnGround = true;
    s.obstacles = [];
    s.items = [];
    s.score = 0;
    s.tick = 0;
    s.obstacleTimer = 0;
    s.itemTimer = 0;
    s.speed = OBSTACLE_SPEED_INITIAL;
    s.particles = [];
    s.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (i * 220) + 60,
      y: 30 + Math.random() * 80,
      w: 80 + Math.random() * 80,
      speed: 0.3 + Math.random() * 0.4,
    }));
    s.sunY = 50;
  }, [getGroundY]);

  const jump = useCallback(() => {
    const s = stateRef.current;
    if (gameStateRef.current === "playing" && s.isOnGround) {
      s.playerVY = JUMP_VELOCITY;
      s.isOnGround = false;
    }
  }, []);

  const startGame = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { h } = getCanvasSize();
    resetState(h);
    setScore(0);
    gameStateRef.current = "playing";
    setGameState("playing");
  }, [getCanvasSize, resetState]);

  const handleInput = useCallback((e: MouseEvent | TouchEvent) => {
    e.preventDefault();
    if (gameStateRef.current === "playing") {
      jump();
    }
  }, [jump]);

  // Draw helpers
  function drawSoyling(ctx: CanvasRenderingContext2D, x: number, y: number, tick: number) {
    const bob = Math.sin(tick * 0.15) * 1.5;
    const legPhase = tick * 0.25;

    // Shadow
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,0.15)";
    ctx.beginPath();
    ctx.ellipse(x + PLAYER_WIDTH / 2, y + PLAYER_HEIGHT + 4, 22, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y + bob);

    // Legs
    ctx.fillStyle = "#5a7a2e";
    // Left leg
    ctx.beginPath();
    ctx.roundRect(8 + Math.sin(legPhase) * 5, PLAYER_HEIGHT - 14, 10, 16, 4);
    ctx.fill();
    // Right leg
    ctx.beginPath();
    ctx.roundRect(34 - Math.sin(legPhase) * 5, PLAYER_HEIGHT - 14, 10, 16, 4);
    ctx.fill();

    // Stem/body
    const grad = ctx.createLinearGradient(0, 0, PLAYER_WIDTH, PLAYER_HEIGHT);
    grad.addColorStop(0, "#6abf3c");
    grad.addColorStop(1, "#4a8a20");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(10, 20, PLAYER_WIDTH - 20, PLAYER_HEIGHT - 20, 12);
    ctx.fill();

    // Leaf left
    ctx.fillStyle = "#7ed644";
    ctx.beginPath();
    ctx.save();
    ctx.translate(0, 28);
    ctx.rotate(-0.4 + Math.sin(tick * 0.1) * 0.05);
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Leaf right
    ctx.fillStyle = "#7ed644";
    ctx.beginPath();
    ctx.save();
    ctx.translate(PLAYER_WIDTH, 28);
    ctx.rotate(0.4 - Math.sin(tick * 0.1) * 0.05);
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Head (round bean shape)
    const headGrad = ctx.createRadialGradient(PLAYER_WIDTH / 2 - 4, 10, 2, PLAYER_WIDTH / 2, 14, 22);
    headGrad.addColorStop(0, "#9de84e");
    headGrad.addColorStop(1, "#4f9e22");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.ellipse(PLAYER_WIDTH / 2, 14, 20, 18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#1a3d08";
    ctx.beginPath();
    ctx.ellipse(PLAYER_WIDTH / 2 - 6, 11, 3.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(PLAYER_WIDTH / 2 + 6, 11, 3.5, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eye shine
    ctx.fillStyle = "rgba(255,255,255,0.7)";
    ctx.beginPath();
    ctx.ellipse(PLAYER_WIDTH / 2 - 5, 9, 1.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(PLAYER_WIDTH / 2 + 7, 9, 1.5, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = "#1a3d08";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(PLAYER_WIDTH / 2, 16, 7, 0.2, Math.PI - 0.2);
    ctx.stroke();

    ctx.restore();
  }

  function drawDustCloud(ctx: CanvasRenderingContext2D, obj: GameObject, tick: number) {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2;
    ctx.save();
    // Swirling dust
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2 + tick * 0.04;
      const rx = cx + Math.cos(angle) * 14;
      const ry = cy + Math.sin(angle) * 10;
      const grad = ctx.createRadialGradient(rx, ry, 0, rx, ry, 18);
      grad.addColorStop(0, "rgba(180,130,70,0.75)");
      grad.addColorStop(1, "rgba(180,130,70,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(rx, ry, 18, 14, angle, 0, Math.PI * 2);
      ctx.fill();
    }
    // Label
    ctx.fillStyle = "#6b3d10";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ Erosão", cx, obj.y - 5);
    ctx.restore();
  }

  function drawOilPuddle(ctx: CanvasRenderingContext2D, obj: GameObject, tick: number) {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height * 0.7;
    ctx.save();
    // Puddle base
    const g = ctx.createRadialGradient(cx - 6, cy - 4, 2, cx, cy, obj.width / 2);
    g.addColorStop(0, "#3a3a3a");
    g.addColorStop(0.5, "#1a1a1a");
    g.addColorStop(1, "rgba(10,10,10,0.7)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy, obj.width / 2, obj.height * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rainbow sheen
    const shimmer = ctx.createLinearGradient(obj.x, cy - 8, obj.x + obj.width, cy + 8);
    shimmer.addColorStop(0, "rgba(180,0,255,0.25)");
    shimmer.addColorStop(0.3, "rgba(0,200,255,0.25)");
    shimmer.addColorStop(0.6, "rgba(255,200,0,0.2)");
    shimmer.addColorStop(1, "rgba(255,0,100,0.25)");
    ctx.fillStyle = shimmer;
    ctx.beginPath();
    ctx.ellipse(cx, cy - 2, obj.width / 2 - 4, obj.height * 0.2, Math.sin(tick * 0.05) * 0.2, 0, Math.PI * 2);
    ctx.fill();
    // Label
    ctx.fillStyle = "#1a1a1a";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠ Óleo", cx, obj.y - 5);
    ctx.restore();
  }

  function drawWaterDrop(ctx: CanvasRenderingContext2D, obj: GameObject, tick: number) {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2 + Math.sin(tick * 0.1) * 5;
    ctx.save();
    // Glow
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 28);
    glow.addColorStop(0, "rgba(80,200,255,0.3)");
    glow.addColorStop(1, "rgba(80,200,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, 28, 0, Math.PI * 2);
    ctx.fill();
    // Drop shape
    ctx.beginPath();
    ctx.moveTo(cx, cy - 20);
    ctx.bezierCurveTo(cx + 14, cy - 5, cx + 16, cy + 8, cx, cy + 18);
    ctx.bezierCurveTo(cx - 16, cy + 8, cx - 14, cy - 5, cx, cy - 20);
    const dg = ctx.createLinearGradient(cx - 14, cy - 20, cx + 14, cy + 18);
    dg.addColorStop(0, "#a0e8ff");
    dg.addColorStop(0.4, "#38b6e8");
    dg.addColorStop(1, "#1a7aaa");
    ctx.fillStyle = dg;
    ctx.fill();
    // Shine
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(cx - 3, cy - 8, 4, 7, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Label
    ctx.fillStyle = "#0a5a8a";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("+10", cx, obj.y - 8);
    ctx.restore();
  }

  function drawLeaf(ctx: CanvasRenderingContext2D, obj: GameObject, tick: number) {
    const cx = obj.x + obj.width / 2;
    const cy = obj.y + obj.height / 2 + Math.sin(tick * 0.12 + obj.id) * 6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(tick * 0.08 + obj.id) * 0.2);
    // Glow
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, 30);
    glow.addColorStop(0, "rgba(120,220,60,0.35)");
    glow.addColorStop(1, "rgba(120,220,60,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    // Leaf body
    const lg = ctx.createLinearGradient(-16, -10, 16, 14);
    lg.addColorStop(0, "#b0ed50");
    lg.addColorStop(0.5, "#5aaa18");
    lg.addColorStop(1, "#3a7a0a");
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.bezierCurveTo(18, -14, 20, 8, 0, 18);
    ctx.bezierCurveTo(-20, 8, -18, -14, 0, -18);
    ctx.fill();
    // Midrib
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 14);
    ctx.stroke();
    ctx.restore();
    // Label
    ctx.fillStyle = "#2a6a05";
    ctx.font = "bold 11px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("+10", cx, obj.y - 8);
  }

  function drawGround(ctx: CanvasRenderingContext2D, w: number, h: number, tick: number) {
    const groundY = h - GROUND_HEIGHT;
    // Dirt layer
    const dirtGrad = ctx.createLinearGradient(0, groundY, 0, h);
    dirtGrad.addColorStop(0, "#8B5E3C");
    dirtGrad.addColorStop(0.3, "#7a4e2c");
    dirtGrad.addColorStop(1, "#5a3318");
    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, groundY, w, GROUND_HEIGHT);
    // Grass strip
    const grassGrad = ctx.createLinearGradient(0, groundY - 14, 0, groundY + 4);
    grassGrad.addColorStop(0, "#5ab825");
    grassGrad.addColorStop(1, "#3d8a12");
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, groundY - 10, w, 14);
    // Grass tufts (animated offset)
    const offset = (tick * 2) % 48;
    ctx.fillStyle = "#72d430";
    for (let gx = -offset; gx < w + 48; gx += 48) {
      ctx.beginPath();
      ctx.moveTo(gx, groundY - 10);
      ctx.lineTo(gx + 6, groundY - 22);
      ctx.lineTo(gx + 12, groundY - 10);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(gx + 20, groundY - 10);
      ctx.lineTo(gx + 26, groundY - 19);
      ctx.lineTo(gx + 32, groundY - 10);
      ctx.fill();
    }
  }

  function drawSky(ctx: CanvasRenderingContext2D, w: number, h: number) {
    const skyGrad = ctx.createLinearGradient(0, 0, 0, h - GROUND_HEIGHT);
    skyGrad.addColorStop(0, "#87CEEB");
    skyGrad.addColorStop(0.6, "#c8eaff");
    skyGrad.addColorStop(1, "#e8f8ff");
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, w, h - GROUND_HEIGHT + 10);
  }

  function drawSun(ctx: CanvasRenderingContext2D, w: number, tick: number) {
    const sx = w - 80;
    const sy = 60;
    ctx.save();
    // Rays
    ctx.strokeStyle = "rgba(255,215,0,0.55)";
    ctx.lineWidth = 3;
    for (let r = 0; r < 8; r++) {
      const angle = (r / 8) * Math.PI * 2 + tick * 0.008;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(angle) * 28, sy + Math.sin(angle) * 28);
      ctx.lineTo(sx + Math.cos(angle) * 44, sy + Math.sin(angle) * 44);
      ctx.stroke();
    }
    // Sun body
    const sg = ctx.createRadialGradient(sx - 4, sy - 4, 2, sx, sy, 26);
    sg.addColorStop(0, "#fff7a0");
    sg.addColorStop(0.5, "#FFD700");
    sg.addColorStop(1, "#E8A000");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(sx, sy, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
    ctx.save();
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    const blobs = [
      { dx: 0, dy: 0, rx: w * 0.32, ry: w * 0.22 },
      { dx: w * 0.22, dy: -w * 0.12, rx: w * 0.28, ry: w * 0.2 },
      { dx: w * 0.46, dy: -w * 0.05, rx: w * 0.26, ry: w * 0.18 },
      { dx: w * 0.68, dy: 0, rx: w * 0.22, ry: w * 0.16 },
    ];
    for (const b of blobs) {
      ctx.beginPath();
      ctx.ellipse(x + b.dx, y + b.dy, b.rx, b.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawParticles(ctx: CanvasRenderingContext2D, particles: typeof stateRef.current.particles) {
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = p.life;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5 * p.life, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  const gameLoop = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = getCanvasSize();
    canvas.width = w;
    canvas.height = h;

    const s = stateRef.current;
    const groundY = getGroundY(h);

    if (gameStateRef.current === "playing") {
      s.tick++;

      // Increase speed over time
      s.speed = OBSTACLE_SPEED_INITIAL + s.tick * 0.002;
      const itemSpeed = ITEM_SPEED_INITIAL + s.tick * 0.001;

      // Physics
      s.playerVY += GRAVITY;
      s.playerY += s.playerVY;
      if (s.playerY >= groundY - PLAYER_HEIGHT) {
        s.playerY = groundY - PLAYER_HEIGHT;
        s.playerVY = 0;
        s.isOnGround = true;
      }

      // Spawn obstacles
      s.obstacleTimer++;
      const spawnInterval = Math.max(70, 130 - s.tick * 0.08);
      if (s.obstacleTimer >= spawnInterval) {
        s.obstacleTimer = 0;
        const types = ["dust", "dust", "oil"];
        const t = types[Math.floor(Math.random() * types.length)];
        const ow = t === "dust" ? 70 : 80;
        const oh = t === "dust" ? 60 : 38;
        s.obstacles.push({
          x: w + 20, y: groundY - oh,
          width: ow, height: oh,
          type: t, id: nextId(),
        });
      }

      // Spawn items
      s.itemTimer++;
      const itemInterval = Math.max(90, 160 - s.tick * 0.05);
      if (s.itemTimer >= itemInterval) {
        s.itemTimer = 0;
        const itemTypes = ["water", "leaf"];
        const t = itemTypes[Math.floor(Math.random() * itemTypes.length)];
        const iy = groundY - 60 - Math.random() * (h * 0.38);
        s.items.push({
          x: w + 20, y: iy,
          width: 44, height: 44,
          type: t, id: nextId(),
        });
      }

      // Move obstacles
      s.obstacles = s.obstacles.filter(o => {
        o.x -= s.speed;
        return o.x + o.width > -20;
      });

      // Move items
      s.items = s.items.filter(item => {
        item.x -= itemSpeed;
        return item.x + item.width > -20;
      });

      // Move clouds
      for (const c of s.clouds) {
        c.x -= c.speed;
        if (c.x + c.w < 0) {
          c.x = w + 40;
          c.y = 25 + Math.random() * 85;
          c.w = 80 + Math.random() * 80;
        }
      }

      // Update particles
      for (const p of s.particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 0.035;
      }
      s.particles = s.particles.filter(p => p.life > 0);

      // Collision with obstacles
      const pLeft = PLAYER_X + 8;
      const pRight = PLAYER_X + PLAYER_WIDTH - 8;
      const pTop = s.playerY + 10;
      const pBottom = s.playerY + PLAYER_HEIGHT - 4;

      for (const o of s.obstacles) {
        if (pRight > o.x + 8 && pLeft < o.x + o.width - 8 && pBottom > o.y + 8 && pTop < o.y + o.height - 8) {
          // Hit!
          setFinalScore(s.score);
          gameStateRef.current = "gameover";
          setGameState("gameover");
          break;
        }
      }

      // Collect items
      s.items = s.items.filter(item => {
        if (pRight > item.x + 4 && pLeft < item.x + item.width - 4 && pBottom > item.y + 4 && pTop < item.y + item.height - 4) {
          s.score += 10;
          setScore(s.score);
          // Spawn collect particles
          for (let i = 0; i < 8; i++) {
            s.particles.push({
              x: item.x + item.width / 2,
              y: item.y + item.height / 2,
              vx: (Math.random() - 0.5) * 5,
              vy: (Math.random() - 0.5) * 5 - 2,
              life: 1,
              color: item.type === "water" ? "#38b6e8" : "#7ed644",
            });
          }
          return false;
        }
        return true;
      });

      // Score from surviving
      if (s.tick % 6 === 0) {
        s.score++;
        setScore(s.score);
      }
    }

    // ---- DRAW ----
    drawSky(ctx, w, h);
    drawSun(ctx, w, s.tick);

    for (const c of s.clouds) {
      drawCloud(ctx, c.x, c.y, c.w);
    }

    // Draw items
    for (const item of s.items) {
      if (item.type === "water") drawWaterDrop(ctx, item, s.tick);
      else drawLeaf(ctx, item, s.tick);
    }

    // Draw obstacles
    for (const o of s.obstacles) {
      if (o.type === "dust") drawDustCloud(ctx, o, s.tick);
      else drawOilPuddle(ctx, o, s.tick);
    }

    drawGround(ctx, w, h, s.tick);
    drawSoyling(ctx, PLAYER_X, s.playerY, s.tick);
    drawParticles(ctx, s.particles);

    // Score HUD
    if (gameStateRef.current === "playing") {
      ctx.save();
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.roundRect(12, 10, 170, 44, 10);
      ctx.fill();
      ctx.fillStyle = "#FFD700";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("🌱 PONTOS", 24, 28);
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 22px sans-serif";
      ctx.fillText(String(s.score), 24, 48);
      ctx.restore();
    }

    animFrameRef.current = requestAnimationFrame(gameLoop);
  }, [getCanvasSize, getGroundY]);

  // Screens drawn on canvas for start/gameover
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (gameState === "playing") return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { w, h } = getCanvasSize();
    canvas.width = w;
    canvas.height = h;

    const s = stateRef.current;

    drawSky(ctx, w, h);
    drawSun(ctx, w, 0);
    for (const c of s.clouds) drawCloud(ctx, c.x, c.y, c.w);
    drawGround(ctx, w, h, 0);
    drawSoyling(ctx, PLAYER_X, getGroundY(h) - PLAYER_HEIGHT, 0);
  }, [gameState, getCanvasSize, getGroundY]);

  // Start animation loop
  useEffect(() => {
    animFrameRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [gameLoop]);

  // Input events
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.addEventListener("click", handleInput, { passive: false });
    canvas.addEventListener("touchstart", handleInput, { passive: false });
    return () => {
      canvas.removeEventListener("click", handleInput);
      canvas.removeEventListener("touchstart", handleInput);
    };
  }, [handleInput]);

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Space" || e.code === "ArrowUp") {
        e.preventDefault();
        jump();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [jump]);

  // Initialize clouds on mount
  useEffect(() => {
    const { w, h } = getCanvasSize();
    const s = stateRef.current;
    const groundY = getGroundY(h);
    s.playerY = groundY - PLAYER_HEIGHT;
    s.clouds = Array.from({ length: 5 }, (_, i) => ({
      x: (i * 220) + 60,
      y: 30 + Math.random() * 80,
      w: 80 + Math.random() * 80,
      speed: 0.3 + Math.random() * 0.4,
    }));
  }, [getCanvasSize, getGroundY]);

  return (
    <div
      style={{
        width: "100vw",
        height: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: "#1a2e0a",
        overflow: "hidden",
        userSelect: "none",
      }}
    >
      <div style={{ position: "relative", width: "min(900px, 100vw)", height: "min(600px, 100vh)" }}>
        <canvas
          ref={canvasRef}
          style={{ display: "block", width: "100%", height: "100%", borderRadius: "0px" }}
        />

        {/* START SCREEN */}
        {gameState === "start" && (
          <div
            style={{
              position: "absolute", inset: 0,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              background: "rgba(10,30,5,0.72)",
              backdropFilter: "blur(2px)",
            }}
          >
            <div style={{
              background: "linear-gradient(135deg, rgba(30,70,10,0.97) 0%, rgba(20,50,8,0.97) 100%)",
              border: "2px solid #5ab825",
              borderRadius: 20,
              padding: "36px 48px",
              textAlign: "center",
              maxWidth: 420,
              boxShadow: "0 0 60px rgba(90,184,37,0.25), 0 8px 32px rgba(0,0,0,0.6)",
            }}>
              <div style={{ fontSize: 56, marginBottom: 4 }}>🌱</div>
              <h1 style={{
                color: "#FFD700", fontSize: 28, fontWeight: 900, margin: "0 0 4px",
                textShadow: "0 2px 12px rgba(255,215,0,0.4)",
                fontFamily: "sans-serif", letterSpacing: 1,
              }}>
                AGRO-JUMP
              </h1>
              <p style={{ color: "#9de84e", fontSize: 13, margin: "0 0 20px", fontFamily: "sans-serif" }}>
                O Salto da Sustentabilidade
              </p>
              <div style={{
                color: "#c8e8a0", fontSize: 13, lineHeight: 1.7,
                marginBottom: 28, fontFamily: "sans-serif",
                borderTop: "1px solid rgba(90,184,37,0.3)",
                borderBottom: "1px solid rgba(90,184,37,0.3)",
                padding: "14px 0",
              }}>
                <div>🖱️ <strong>Clique</strong> ou <strong>Toque</strong> para pular</div>
                <div>⌨️ <strong>Espaço</strong> / <strong>↑</strong> também funciona</div>
                <div style={{ marginTop: 8 }}>
                  <span style={{ color: "#38b6e8" }}>💧 Gotas de Água</span> e{" "}
                  <span style={{ color: "#7ed644" }}>🍃 Bioinsumos</span> = +10 pts
                </div>
                <div>
                  <span style={{ color: "#d4a060" }}>💨 Erosão</span> e{" "}
                  <span style={{ color: "#888" }}>🛢 Óleo</span> = Game Over!
                </div>
              </div>
              <button
                onClick={startGame}
                style={{
                  background: "linear-gradient(135deg, #5ab825 0%, #3d8a12 100%)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 12,
                  padding: "14px 44px",
                  fontSize: 18,
                  fontWeight: 800,
                  cursor: "pointer",
                  letterSpacing: 1,
                  fontFamily: "sans-serif",
                  boxShadow: "0 4px 20px rgba(90,184,37,0.5)",
                  transition: "transform 0.1s, box-shadow 0.1s",
                }}
                onMouseEnter={e => {
                  (e.target as HTMLButtonElement).style.transform = "scale(1.05)";
                  (e.target as HTMLButtonElement).style.boxShadow = "0 6px 28px rgba(90,184,37,0.7)";
                }}
                onMouseLeave={e => {
                  (e.target as HTMLButtonElement).style.transform = "scale(1)";
                  (e.target as HTMLButtonElement).style.boxShadow = "0 4px 20px rgba(90,184,37,0.5)";
                }}
              >
                🌾 Iniciar Jogo
              </button>
            </div>
          </div>
        )}

        {/* GAME OVER SCREEN */}
        {gameState === "gameover" && (
          <div
            style={{
              position: "absolute", inset: 0,
              display: "flex", flexDirection: "column",
              alignItems: "center", justifyContent: "center",
              background: "rgba(10,20,5,0.78)",
              backdropFilter: "blur(2px)",
            }}
          >
            <div style={{
              background: "linear-gradient(135deg, rgba(30,60,10,0.98) 0%, rgba(20,40,8,0.98) 100%)",
              border: "2px solid #e8a000",
              borderRadius: 20,
              padding: "36px 48px",
              textAlign: "center",
              maxWidth: 380,
              boxShadow: "0 0 60px rgba(232,160,0,0.2), 0 8px 32px rgba(0,0,0,0.7)",
            }}>
              <div style={{ fontSize: 50, marginBottom: 8 }}>🥀</div>
              <h2 style={{
                color: "#e05c3a", fontSize: 28, fontWeight: 900, margin: "0 0 6px",
                fontFamily: "sans-serif", textShadow: "0 2px 12px rgba(220,80,40,0.5)",
              }}>
                FIM DE JOGO
              </h2>
              <p style={{ color: "#c8e8a0", fontSize: 14, margin: "0 0 20px", fontFamily: "sans-serif" }}>
                O campo precisa de você! Tente novamente.
              </p>
              <div style={{
                background: "rgba(255,215,0,0.1)",
                border: "1px solid rgba(255,215,0,0.3)",
                borderRadius: 12,
                padding: "18px 24px",
                marginBottom: 24,
              }}>
                <div style={{ color: "#FFD700", fontSize: 13, fontFamily: "sans-serif", marginBottom: 4 }}>
                  🏆 PONTUAÇÃO FINAL
                </div>
                <div style={{
                  color: "#fff", fontSize: 52, fontWeight: 900,
                  fontFamily: "sans-serif", lineHeight: 1,
                  textShadow: "0 0 20px rgba(255,215,0,0.6)",
                }}>
                  {finalScore}
                </div>
              </div>
              <button
                onClick={startGame}
                style={{
                  background: "linear-gradient(135deg, #5ab825 0%, #3d8a12 100%)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 12,
                  padding: "14px 40px",
                  fontSize: 17,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "sans-serif",
                  letterSpacing: 1,
                  boxShadow: "0 4px 20px rgba(90,184,37,0.5)",
                  transition: "transform 0.1s",
                }}
                onMouseEnter={e => {
                  (e.target as HTMLButtonElement).style.transform = "scale(1.05)";
                }}
                onMouseLeave={e => {
                  (e.target as HTMLButtonElement).style.transform = "scale(1)";
                }}
              >
                🌱 Jogar Novamente
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
