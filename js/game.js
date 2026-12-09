import { DIFFICULTIES, DIRECTIONS } from "./config.js";
import { generateMaze } from "./maze.js";
import { BfsSolver } from "./bfs.js";
import { MazeRenderer } from "./renderer.js";
import { InputController } from "./input.js";

class MazeChallengeGame {
  constructor() {
    this.dom = {
      canvas: document.getElementById("maze-canvas"),
      dpad: document.querySelector(".dpad"),
      difficultySelect: document.getElementById("difficulty-select"),
      toggleBfs: document.getElementById("toggle-bfs"),
      btnStart: document.getElementById("btn-start"),
      btnReplay: document.getElementById("btn-replay"),
      btnNewMaze: document.getElementById("btn-new-maze"),
      stageHint: document.getElementById("stage-hint"),
      playerTimer: document.getElementById("player-timer"),
      playerSteps: document.getElementById("player-steps"),
      aiStatus: document.getElementById("ai-status"),
      aiExplored: document.getElementById("ai-explored"),
      modal: document.getElementById("result-modal"),
      modalEmoji: document.getElementById("modal-emoji"),
      modalTitle: document.getElementById("modal-title"),
      modalSubtitle: document.getElementById("modal-subtitle"),
      statTime: document.getElementById("stat-time"),
      statPlayerSteps: document.getElementById("stat-player-steps"),
      statShortestSteps: document.getElementById("stat-shortest-steps"),
      statAiExplored: document.getElementById("stat-ai-explored"),
      modalBtnReplay: document.getElementById("modal-btn-replay"),
      modalBtnNew: document.getElementById("modal-btn-new"),
      modalBtnInspect: document.getElementById("modal-btn-inspect"),
    };

    this.renderer = new MazeRenderer(this.dom.canvas);
    this.input = new InputController({
      canvas: this.dom.canvas,
      dpadElement: this.dom.dpad,
      onMove: (dir) => this.handlePlayerMove(dir),
      onCellClick: (nx, ny) => this.handleCanvasCellClick(nx, ny),
      onReplay: () => this.resetRound(),
    });

    this.state = {
      difficultyKey: this.dom.difficultySelect.value || "medium",
      status: "idle", // "idle" | "running" | "finished"
      winner: null, // "player" | "ai" | "draw" | null
      showBfsOverlay: this.dom.toggleBfs.checked,
      maze: null,
      bfs: null,
      player: null,
      ai: null,
      startTimeMs: 0,
      elapsedMs: 0,
      lastFrameMs: 0,
      bfsAccMs: 0,
      aiMoveAccMs: 0,
    };

    this.bindUiEvents();
    this.createNewMaze();

    window.addEventListener("resize", () => this.renderer.resize());
    this.renderer.resize();
    requestAnimationFrame((t) => this.loop(t));
  }

  bindUiEvents() {
    this.dom.difficultySelect.addEventListener("change", () => {
      this.state.difficultyKey = this.dom.difficultySelect.value;
      this.dom.difficultySelect.blur();
      this.createNewMaze();
    });

    this.dom.toggleBfs.addEventListener("change", () => {
      this.state.showBfsOverlay = this.dom.toggleBfs.checked;
      this.dom.toggleBfs.blur();
    });

    this.dom.btnStart.addEventListener("click", () => {
      this.dom.btnStart.blur();
      if (this.state.status === "idle") {
        this.startRace();
      } else if (this.state.status === "finished") {
        this.resetRound();
        this.startRace();
      }
    });

    this.dom.btnReplay.addEventListener("click", () => {
      this.dom.btnReplay.blur();
      this.resetRound();
    });

    this.dom.btnNewMaze.addEventListener("click", () => {
      this.dom.btnNewMaze.blur();
      this.createNewMaze();
    });

    this.dom.modalBtnReplay.addEventListener("click", () => {
      this.hideModal();
      this.resetRound();
    });

    this.dom.modalBtnNew.addEventListener("click", () => {
      this.hideModal();
      this.createNewMaze();
    });

    this.dom.modalBtnInspect.addEventListener("click", () => {
      this.hideModal();
    });

    this.dom.modal.addEventListener("click", (e) => {
      if (e.target === this.dom.modal) {
        this.hideModal();
      }
    });
  }

  get config() {
    return DIFFICULTIES[this.state.difficultyKey] || DIFFICULTIES.medium;
  }

  /**
   * 產生全新多路線迷宮並重置賽局
   */
  createNewMaze() {
    const { size, braidRatio } = this.config;
    this.state.maze = generateMaze(size, braidRatio);
    this.resetRound();
  }

  /**
   * 保留同一張迷宮，將小兔、小精靈、BFS 紀錄與計時完全歸零
   */
  resetRound() {
    const { maze } = this.state;
    if (!maze) return;

    this.hideModal();
    this.input.stopHold();
    this.state.status = "idle";
    this.state.winner = null;
    this.state.startTimeMs = 0;
    this.state.elapsedMs = 0;
    this.state.bfsAccMs = 0;
    this.state.aiMoveAccMs = 0;

    this.state.bfs = new BfsSolver(maze.grid, maze.start, maze.end);
    this.state.player = {
      pos: { row: maze.start.row, col: maze.start.col },
      steps: 0,
      trail: [{ row: maze.start.row, col: maze.start.col }],
      bumpX: 0,
      bumpY: 0,
    };
    this.state.ai = {
      pos: { row: maze.start.row, col: maze.start.col },
      phase: "idle", // "idle" | "searching" | "running" | "finished"
      pathIndex: 0,
    };

    this.updateHud();
    this.updateButtons();
  }

  /**
   * 同時啟動玩家與 AI 競賽
   */
  startRace() {
    if (this.state.status !== "idle") return;
    const now = performance.now();
    this.state.status = "running";
    this.state.startTimeMs = now;
    this.state.elapsedMs = 0;
    this.state.ai.phase = "searching";
    this.state.bfsAccMs = 0;
    this.state.aiMoveAccMs = 0;

    this.updateHud();
    this.updateButtons();
  }

  /**
   * 處理玩家移動（若尚未開始，按下第一步時自動啟動對決）
   */
  handlePlayerMove(dirKey) {
    if (this.state.status === "finished") return;
    if (this.state.status === "idle") {
      this.startRace();
    }

    const dir = DIRECTIONS.find((d) => d.key === dirKey);
    if (!dir) return;

    const { maze, player } = this.state;
    const nextRow = player.pos.row + dir.dr;
    const nextCol = player.pos.col + dir.dc;

    // 檢查是否撞牆或超出邊界
    if (
      nextRow < 0 ||
      nextRow >= maze.size ||
      nextCol < 0 ||
      nextCol >= maze.size ||
      maze.grid[nextRow][nextCol] === 1
    ) {
      player.bumpX = dir.dc;
      player.bumpY = dir.dr;
      return;
    }

    player.pos = { row: nextRow, col: nextCol };
    player.steps += 1;
    player.trail.push({ row: nextRow, col: nextCol });
    this.updateHud();

    // 檢查玩家是否抵達終點
    if (nextRow === maze.end.row && nextCol === maze.end.col) {
      this.finishRace("player");
    }
  }

  /**
   * 支援滑鼠/觸控點擊小兔上下左右相鄰的格子直接移動
   */
  handleCanvasCellClick(normX, normY) {
    const { maze, player, status } = this.state;
    if (!maze || !player || status === "finished") return;

    const targetCol = Math.floor(normX * maze.size);
    const targetRow = Math.floor(normY * maze.size);
    const dr = targetRow - player.pos.row;
    const dc = targetCol - player.pos.col;

    if (Math.abs(dr) + Math.abs(dc) !== 1) return;
    const dir = DIRECTIONS.find((d) => d.dr === dr && d.dc === dc);
    if (dir) {
      this.handlePlayerMove(dir.key);
    }
  }

  /**
   * 遊戲主動畫迴圈
   */
  loop(nowMs) {
    const dt = this.state.lastFrameMs ? Math.min(nowMs - this.state.lastFrameMs, 100) : 16;
    this.state.lastFrameMs = nowMs;

    // 撞牆小兔彈跳衰減
    if (this.state.player) {
      this.state.player.bumpX *= 0.72;
      this.state.player.bumpY *= 0.72;
      if (Math.abs(this.state.player.bumpX) < 0.02) this.state.player.bumpX = 0;
      if (Math.abs(this.state.player.bumpY) < 0.02) this.state.player.bumpY = 0;
    }

    if (this.state.status === "running") {
      this.state.elapsedMs = nowMs - this.state.startTimeMs;
      this.updateAi(dt, nowMs);
      this.updateHud();
    }

    this.renderer.render(this.state, nowMs);
    requestAnimationFrame((t) => this.loop(t));
  }

  /**
   * 更新 AI 的兩階段行為：BFS 探索 -> 沿最短路徑衝刺
   */
  updateAi(dt, nowMs) {
    const { ai, bfs, maze } = this.state;
    const { bfsIntervalMs, aiMoveIntervalMs } = this.config;

    if (ai.phase === "searching") {
      this.state.bfsAccMs += dt;
      while (this.state.bfsAccMs >= bfsIntervalMs && ai.phase === "searching") {
        this.state.bfsAccMs -= bfsIntervalMs;
        const result = bfs.step(nowMs);
        if (result.status === "found") {
          ai.phase = "running";
          ai.pathIndex = 0;
          this.state.aiMoveAccMs = 0;
        } else if (result.status === "done") {
          ai.phase = "finished";
        }
      }
    }

    if (ai.phase === "running") {
      this.state.aiMoveAccMs += dt;
      while (this.state.aiMoveAccMs >= aiMoveIntervalMs && ai.phase === "running") {
        this.state.aiMoveAccMs -= aiMoveIntervalMs;
        ai.pathIndex += 1;
        if (ai.pathIndex >= bfs.shortestPath.length) {
          ai.pathIndex = bfs.shortestPath.length - 1;
        }
        ai.pos = bfs.shortestPath[ai.pathIndex];

        if (ai.pos.row === maze.end.row && ai.pos.col === maze.end.col) {
          ai.phase = "finished";
          this.finishRace("ai");
          break;
        }
      }
    }
  }

  /**
   * 結束本局並決定勝負
   */
  finishRace(whoArrived) {
    if (this.state.status === "finished") return;

    const { maze, player, ai, bfs } = this.state;
    const playerAtEnd =
      player.pos.row === maze.end.row && player.pos.col === maze.end.col;
    const aiAtEnd =
      ai.pos.row === maze.end.row && ai.pos.col === maze.end.col;

    let winner = whoArrived;
    if (playerAtEnd && aiAtEnd) {
      winner = "draw";
    }

    this.state.status = "finished";
    this.state.winner = winner;
    this.state.elapsedMs = performance.now() - this.state.startTimeMs;
    this.input.stopHold();

    // 若玩家在 AI 搜尋完之前就贏了，補算真正最短路徑供結算與查看地圖對照
    if (bfs.shortestPath.length === 0) {
      bfs.shortestPath = BfsSolver.computeOptimalPath(maze.grid, maze.start, maze.end);
    }

    this.updateHud();
    this.updateButtons();
    this.showResultModal(winner);
  }

  updateHud() {
    const { status, elapsedMs, player, bfs, ai } = this.state;

    this.dom.playerTimer.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
    this.dom.playerSteps.textContent = String(player.steps);
    this.dom.aiExplored.textContent = String(bfs.exploredList.length);

    if (ai.phase === "idle") {
      this.dom.aiStatus.textContent = "準備出發";
    } else if (ai.phase === "searching") {
      this.dom.aiStatus.textContent = "BFS 搜尋中";
    } else if (ai.phase === "running") {
      this.dom.aiStatus.textContent = "沿捷徑衝刺!";
    } else {
      this.dom.aiStatus.textContent =
        this.state.winner === "ai" || this.state.winner === "draw"
          ? "已抵達終點"
          : "搜尋結束";
    }

    if (status === "idle") {
      this.dom.stageHint.classList.remove("hidden");
    } else {
      this.dom.stageHint.classList.add("hidden");
    }
  }

  updateButtons() {
    const { status } = this.state;
    if (status === "running") {
      this.dom.btnStart.disabled = true;
      this.dom.btnStart.textContent = "⚔ 對決進行中";
      this.dom.btnStart.style.opacity = "0.72";
    } else if (status === "finished") {
      this.dom.btnStart.disabled = false;
      this.dom.btnStart.textContent = "▶ 再戰一局";
      this.dom.btnStart.style.opacity = "1";
    } else {
      this.dom.btnStart.disabled = false;
      this.dom.btnStart.textContent = "▶ 開始對決";
      this.dom.btnStart.style.opacity = "1";
    }
  }

  showResultModal(winner) {
    const { elapsedMs, player, bfs } = this.state;
    const shortestSteps = Math.max(0, bfs.shortestPath.length - 1);

    if (winner === "player") {
      this.dom.modalEmoji.textContent = "🐰👑";
      this.dom.modalTitle.textContent = "粉紅小兔獲勝！";
      this.dom.modalSubtitle.textContent =
        player.steps <= shortestSteps
          ? "太厲害了！你走出跟 BFS 一樣完美的零多餘步數捷徑！"
          : "恭喜搶先藍紫色小精靈一步抵達星光終點！";
    } else if (winner === "ai") {
      this.dom.modalEmoji.textContent = "🧚✨";
      this.dom.modalTitle.textContent = "藍紫小精靈獲勝！";
      this.dom.modalSubtitle.textContent =
        "小精靈靠著 BFS 找到了最短路徑搶先達陣，再試一次贏過它吧！";
    } else {
      this.dom.modalEmoji.textContent = "🤝💖";
      this.dom.modalTitle.textContent = "完美平手！";
      this.dom.modalSubtitle.textContent = "粉紅小兔與藍紫小精靈同時閃亮抵達終點！";
    }

    this.dom.statTime.textContent = `${(elapsedMs / 1000).toFixed(1)}s`;
    this.dom.statPlayerSteps.textContent = `${player.steps} 步`;
    this.dom.statShortestSteps.textContent = `${shortestSteps} 步`;
    this.dom.statAiExplored.textContent = `${bfs.exploredList.length} 格`;

    this.dom.modal.classList.remove("hidden");
  }

  hideModal() {
    this.dom.modal.classList.add("hidden");
  }
}

window.addEventListener("DOMContentLoaded", () => {
  new MazeChallengeGame();
});
