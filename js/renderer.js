import { THEME } from "./config.js";

/**
 * Canvas 繪圖引擎：負責迷宮地形、BFS 波紋視覺化、最短路徑與可愛角色繪製
 */
export class MazeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.displaySize = 400;
  }

  /**
   * 依外框尺寸與螢幕 DPR 調整畫布解析度，確保線條清晰不模糊
   */
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const dpr = window.devicePixelRatio || 1;
    this.displaySize = Math.min(rect.width, rect.height);
    const pixelSize = Math.round(this.displaySize * dpr);

    if (this.canvas.width !== pixelSize || this.canvas.height !== pixelSize) {
      this.canvas.width = pixelSize;
      this.canvas.height = pixelSize;
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /**
   * 繪製完整遊戲畫面
   */
  render(state, nowMs) {
    const { maze, bfs, player, ai, showBfsOverlay, winner } = state;
    if (!maze) return;

    const ctx = this.ctx;
    const size = this.displaySize;
    const cellSize = size / maze.size;

    ctx.clearRect(0, 0, size, size);

    // 1. 畫出整體地板底色
    ctx.fillStyle = THEME.floor;
    ctx.fillRect(0, 0, size, size);

    // 2. 畫出 BFS 已探索格子與等待佇列前緣（當開關開啟或比賽結束時）
    if (bfs && showBfsOverlay) {
      this.drawBfsExploration(ctx, bfs, cellSize, nowMs);
    }

    // 3. 畫出玩家（粉紅小兔）的淡淡粉色足跡
    this.drawPlayerTrail(ctx, player.trail, cellSize);

    // 4. 畫出起點與星光終點
    this.drawStartAndEnd(ctx, maze.start, maze.end, cellSize, nowMs);

    // 5. 畫出圓潤莓果粉紫牆壁
    this.drawWalls(ctx, maze.grid, maze.size, cellSize);

    // 6. 若已找到最短路徑，畫出發光捷徑連線
    if (bfs && bfs.shortestPath.length > 1 && (showBfsOverlay || winner)) {
      this.drawShortestPath(ctx, bfs.shortestPath, cellSize, nowMs);
    }

    // 7. 畫出玩家（粉紅小兔子）與 AI（藍紫色小精靈）
    const sameCell =
      player.pos.row === ai.pos.row && player.pos.col === ai.pos.col;

    const aiOffset = sameCell
      ? { x: cellSize * 0.16, y: -cellSize * 0.14, scale: 0.82 }
      : { x: 0, y: 0, scale: 1 };

    const playerOffset = sameCell
      ? { x: -cellSize * 0.16, y: cellSize * 0.14, scale: 0.82 }
      : { x: 0, y: 0, scale: 1 };

    this.drawAiSprite(ctx, ai.pos, cellSize, nowMs, aiOffset, ai.phase);
    this.drawPlayerBunny(ctx, player, cellSize, nowMs, playerOffset);
  }

  drawWalls(ctx, grid, gridSize, cellSize) {
    const pad = Math.max(0.5, cellSize * 0.05);
    const radius = Math.max(2, cellSize * 0.24);

    for (let r = 0; r < gridSize; r += 1) {
      for (let c = 0; c < gridSize; c += 1) {
        if (grid[r][c] !== 1) continue;

        const x = c * cellSize + pad;
        const y = r * cellSize + pad;
        const w = cellSize - pad * 2;
        const h = cellSize - pad * 2;

        // 柔和立體底色
        ctx.fillStyle = THEME.wall;
        this.roundRect(ctx, x, y, w, h, radius);
        ctx.fill();

        // 上緣淡淡亮邊增加可愛積木立體感
        ctx.fillStyle = THEME.wallHighlight;
        this.roundRect(ctx, x + w * 0.1, y + h * 0.08, w * 0.8, Math.max(2, h * 0.2), radius * 0.6);
        ctx.fill();
      }
    }
  }

  drawBfsExploration(ctx, bfs, cellSize, nowMs) {
    const pad = Math.max(1, cellSize * 0.08);
    const radius = Math.max(2, cellSize * 0.22);

    // 已探索格子（帶波紋彈跳縮放）
    for (const item of bfs.exploredList) {
      const age = Math.min(1, (nowMs - item.exploredAt) / 220);
      const scale = 0.55 + 0.45 * this.easeOutBack(age);
      const cx = (item.col + 0.5) * cellSize;
      const cy = (item.row + 0.5) * cellSize;
      const boxSize = (cellSize - pad * 2) * scale;

      ctx.fillStyle = THEME.exploredFill;
      this.roundRect(ctx, cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize, radius);
      ctx.fill();

      ctx.strokeStyle = THEME.exploredBorder;
      ctx.lineWidth = Math.max(0.8, cellSize * 0.04);
      ctx.stroke();
    }

    // 佇列前緣（即將檢查的粉紅波前）
    if (!bfs.found) {
      for (const node of bfs.queue) {
        const cx = (node.col + 0.5) * cellSize;
        const cy = (node.row + 0.5) * cellSize;
        const boxSize = cellSize * 0.64;
        ctx.fillStyle = THEME.frontierFill;
        this.roundRect(ctx, cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize, radius);
        ctx.fill();
      }
    }
  }

  drawPlayerTrail(ctx, trail, cellSize) {
    ctx.fillStyle = THEME.playerTrail;
    const r = Math.max(2, cellSize * 0.16);
    for (const step of trail) {
      const cx = (step.col + 0.5) * cellSize;
      const cy = (step.row + 0.5) * cellSize;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawStartAndEnd(ctx, start, end, cellSize, nowMs) {
    // 起點：薄荷綠軟墊
    const sx = start.col * cellSize + cellSize * 0.1;
    const sy = start.row * cellSize + cellSize * 0.1;
    const sw = cellSize * 0.8;
    ctx.fillStyle = THEME.startFill;
    ctx.strokeStyle = THEME.startStroke;
    ctx.lineWidth = Math.max(1.2, cellSize * 0.06);
    this.roundRect(ctx, sx, sy, sw, sw, cellSize * 0.24);
    ctx.fill();
    ctx.stroke();

    // 終點：金黃星星呼吸發光
    const ex = (end.col + 0.5) * cellSize;
    const ey = (end.row + 0.5) * cellSize;
    const pulse = 1 + Math.sin(nowMs * 0.005) * 0.08;

    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(pulse, pulse);

    ctx.fillStyle = THEME.endFill;
    ctx.strokeStyle = THEME.endStroke;
    ctx.lineWidth = Math.max(1.2, cellSize * 0.06);
    this.roundRect(ctx, -cellSize * 0.4, -cellSize * 0.4, cellSize * 0.8, cellSize * 0.8, cellSize * 0.24);
    ctx.fill();
    ctx.stroke();

    // 畫小星星
    this.drawStar(ctx, 0, 0, 5, cellSize * 0.28, cellSize * 0.13, "#F59E0B", "#FFFBEB");
    ctx.restore();
  }

  drawShortestPath(ctx, path, cellSize, nowMs) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // 外層金色柔光
    ctx.beginPath();
    path.forEach((p, idx) => {
      const x = (p.col + 0.5) * cellSize;
      const y = (p.row + 0.5) * cellSize;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.strokeStyle = THEME.shortestPathGlow;
    ctx.lineWidth = Math.max(4, cellSize * 0.34);
    ctx.stroke();

    // 內層桃粉實線
    ctx.strokeStyle = THEME.shortestPathLine;
    ctx.lineWidth = Math.max(2, cellSize * 0.15);
    ctx.setLineDash([cellSize * 0.28, cellSize * 0.18]);
    ctx.lineDashOffset = -(nowMs * 0.03);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * 繪製玩家角色：可愛粉紅小兔子
   */
  drawPlayerBunny(ctx, player, cellSize, nowMs, offset) {
    const cx = (player.pos.col + 0.5) * cellSize + offset.x + (player.bumpX || 0) * cellSize * 0.22;
    const cy = (player.pos.row + 0.5) * cellSize + offset.y + (player.bumpY || 0) * cellSize * 0.22;
    const hop = Math.sin(nowMs * 0.008) * cellSize * 0.03;
    const r = cellSize * 0.32 * offset.scale;

    ctx.save();
    ctx.translate(cx, cy + hop);

    // 粉紅微光外圈
    ctx.fillStyle = "rgba(244, 63, 94, 0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
    ctx.fill();

    // 左耳與右耳
    const drawEar = (tilt, ex) => {
      ctx.save();
      ctx.translate(ex, -r * 0.72);
      ctx.rotate(tilt);
      ctx.fillStyle = "#FDA4AF";
      ctx.strokeStyle = "#E11D48";
      ctx.lineWidth = Math.max(1, r * 0.12);
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.36, r * 0.26, r * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 內耳粉紅
      ctx.fillStyle = "#FFE4E6";
      ctx.beginPath();
      ctx.ellipse(0, -r * 0.34, r * 0.13, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawEar(-0.22, -r * 0.36);
    drawEar(0.22, r * 0.36);

    // 圓潤臉部
    ctx.fillStyle = "#FFF1F2";
    ctx.strokeStyle = "#F43F5E";
    ctx.lineWidth = Math.max(1.2, r * 0.14);
    ctx.beginPath();
    ctx.arc(0, r * 0.08, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 可愛腮紅
    ctx.fillStyle = "rgba(251, 113, 133, 0.55)";
    ctx.beginPath();
    ctx.arc(-r * 0.45, r * 0.2, r * 0.18, 0, Math.PI * 2);
    ctx.arc(r * 0.45, r * 0.2, r * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // 眼睛
    ctx.fillStyle = "#4A1D42";
    ctx.beginPath();
    ctx.arc(-r * 0.3, -r * 0.02, Math.max(1.2, r * 0.12), 0, Math.PI * 2);
    ctx.arc(r * 0.3, -r * 0.02, Math.max(1.2, r * 0.12), 0, Math.PI * 2);
    ctx.fill();

    // 亮晶晶眼白點
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(-r * 0.33, -r * 0.06, Math.max(0.6, r * 0.045), 0, Math.PI * 2);
    ctx.arc(r * 0.27, -r * 0.06, Math.max(0.6, r * 0.045), 0, Math.PI * 2);
    ctx.fill();

    // 小紅鼻
    ctx.fillStyle = "#FB7185";
    ctx.beginPath();
    ctx.arc(0, r * 0.16, Math.max(1, r * 0.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /**
   * 繪製 AI 角色：可愛藍紫色小精靈
   */
  drawAiSprite(ctx, pos, cellSize, nowMs, offset, phase) {
    const cx = (pos.col + 0.5) * cellSize + offset.x;
    const cy = (pos.row + 0.5) * cellSize + offset.y;
    const floatY = Math.sin(nowMs * 0.007 + 1.2) * cellSize * 0.05;
    const flap = Math.sin(nowMs * 0.018) * 0.28;
    const r = cellSize * 0.31 * offset.scale;

    ctx.save();
    ctx.translate(cx, cy + floatY);

    // 精靈藍紫光環（搜尋中閃爍較明顯）
    ctx.fillStyle = phase === "searching" ? "rgba(99, 102, 241, 0.28)" : "rgba(139, 92, 246, 0.22)";
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.36, 0, Math.PI * 2);
    ctx.fill();

    // 小翅膀（左右透明淡藍紫）
    const drawWing = (side) => {
      ctx.save();
      ctx.translate(side * r * 0.55, -r * 0.05);
      ctx.rotate(side * (0.35 + flap));
      ctx.fillStyle = "rgba(224, 231, 255, 0.88)";
      ctx.strokeStyle = "#818CF8";
      ctx.lineWidth = Math.max(0.9, r * 0.1);
      ctx.beginPath();
      ctx.ellipse(side * r * 0.36, 0, r * 0.44, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    };

    drawWing(-1);
    drawWing(1);

    // 頭頂星光天線
    ctx.strokeStyle = "#6366F1";
    ctx.lineWidth = Math.max(1, r * 0.12);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.72);
    ctx.lineTo(0, -r * 1.08);
    ctx.stroke();
    this.drawStar(ctx, 0, -r * 1.15, 4, r * 0.24, r * 0.1, "#A5B4FC", "#EEF2FF");

    // 圓潤水滴/精靈身體
    const grad = ctx.createLinearGradient(0, -r, 0, r);
    grad.addColorStop(0, "#A5B4FC");
    grad.addColorStop(1, "#7C3AED");
    ctx.fillStyle = grad;
    ctx.strokeStyle = "#4F46E5";
    ctx.lineWidth = Math.max(1.2, r * 0.13);
    ctx.beginPath();
    ctx.arc(0, r * 0.05, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 精靈大眼睛
    ctx.fillStyle = "#1E1B4B";
    ctx.beginPath();
    ctx.arc(-r * 0.28, 0, Math.max(1.2, r * 0.13), 0, Math.PI * 2);
    ctx.arc(r * 0.28, 0, Math.max(1.2, r * 0.13), 0, Math.PI * 2);
    ctx.fill();

    // 星星眼亮點
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.arc(-r * 0.32, -r * 0.05, Math.max(0.7, r * 0.055), 0, Math.PI * 2);
    ctx.arc(r * 0.24, -r * 0.05, Math.max(0.7, r * 0.055), 0, Math.PI * 2);
    ctx.fill();

    // 可愛微笑
    ctx.strokeStyle = "#EEF2FF";
    ctx.lineWidth = Math.max(0.9, r * 0.09);
    ctx.beginPath();
    ctx.arc(0, r * 0.18, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();

    ctx.restore();
  }

  drawStar(ctx, cx, cy, spikes, outerR, innerR, strokeColor, fillColor) {
    let rot = (Math.PI / 2) * 3;
    const step = Math.PI / spikes;
    ctx.beginPath();
    ctx.moveTo(cx, cy - outerR);
    for (let i = 0; i < spikes; i += 1) {
      ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      rot += step;
      ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
      rot += step;
    }
    ctx.closePath();
    ctx.fillStyle = fillColor;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = Math.max(1, outerR * 0.16);
    ctx.fill();
    ctx.stroke();
  }

  roundRect(ctx, x, y, width, height, radius) {
    const r = Math.min(radius, width / 2, height / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + width, y, x + width, y + height, r);
    ctx.arcTo(x + width, y + height, x, y + height, r);
    ctx.arcTo(x, y + height, x, y, r);
    ctx.arcTo(x, y, x + width, y, r);
    ctx.closePath();
  }

  easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }
}
