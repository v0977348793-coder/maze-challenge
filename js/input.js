import { INPUT_REPEAT_MS } from "./config.js";

const KEY_TO_DIR = {
  ArrowUp: "up",
  KeyW: "up",
  w: "up",
  W: "up",
  ArrowDown: "down",
  KeyS: "down",
  s: "down",
  S: "down",
  ArrowLeft: "left",
  KeyA: "left",
  a: "left",
  A: "left",
  ArrowRight: "right",
  KeyD: "right",
  d: "right",
  D: "right",
};

/**
 * 統一管理鍵盤（方向鍵 / WASD）、手機虛擬方向鍵、與畫布觸控滑動手勢
 */
export class InputController {
  constructor({ canvas, dpadElement, onMove, onCellClick, onReplay }) {
    this.canvas = canvas;
    this.dpadElement = dpadElement;
    this.onMove = onMove;
    this.onCellClick = onCellClick;
    this.onReplay = onReplay;

    // 追蹤同時按住的多個方向鍵，轉彎放開其中一鍵時仍可順暢移動
    this.heldDirs = [];
    this.repeatTimer = null;
    this.pressedBtn = null;
    this.touchOrigin = null;
    this.lastPointerDownAt = 0;

    this.handleKeyDown = this.handleKeyDown.bind(this);
    this.handleKeyUp = this.handleKeyUp.bind(this);
    this.stopHold = this.stopHold.bind(this);

    this.bindEvents();
  }

  bindEvents() {
    window.addEventListener("keydown", this.handleKeyDown);
    window.addEventListener("keyup", this.handleKeyUp);
    window.addEventListener("blur", this.stopHold);

    // 虛擬方向鍵（支援觸控、滑鼠長按、以及鍵盤/程式觸發 click）
    if (this.dpadElement) {
      const buttons = this.dpadElement.querySelectorAll("[data-dir]");
      buttons.forEach((btn) => {
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this.lastPointerDownAt = performance.now();
          const dir = btn.dataset.dir;
          this.setPressedButton(btn);
          this.pressDirection(dir);
        });

        btn.addEventListener("pointerup", () => this.stopHold());
        btn.addEventListener("pointercancel", () => this.stopHold());
        btn.addEventListener("pointerleave", () => {
          if (this.pressedBtn === btn) {
            this.stopHold();
          }
        });

        // 備援：處理無 pointerdown 的 click（如鍵盤 Enter / 輔助點擊）
        btn.addEventListener("click", (e) => {
          if (performance.now() - this.lastPointerDownAt < 400) {
            return;
          }
          e.preventDefault();
          this.onMove(btn.dataset.dir);
        });
      });

      window.addEventListener("pointerup", this.stopHold);
      window.addEventListener("pointercancel", this.stopHold);
    }

    // 畫布觸控滑動手勢（支援連續滑動不中斷）與桌機鄰格點擊
    if (this.canvas) {
      this.canvas.addEventListener(
        "touchstart",
        (e) => {
          if (e.touches.length !== 1) return;
          const touch = e.touches[0];
          this.touchOrigin = { x: touch.clientX, y: touch.clientY };
        },
        { passive: true }
      );

      this.canvas.addEventListener(
        "touchmove",
        (e) => {
          if (!this.touchOrigin || e.touches.length !== 1) return;
          e.preventDefault(); // 防止手機瀏覽器上下捲動畫面

          const touch = e.touches[0];
          const dx = touch.clientX - this.touchOrigin.x;
          const dy = touch.clientY - this.touchOrigin.y;
          const threshold = 22;

          if (Math.abs(dx) < threshold && Math.abs(dy) < threshold) return;

          const dir =
            Math.abs(dx) > Math.abs(dy)
              ? dx > 0
                ? "right"
                : "left"
              : dy > 0
                ? "down"
                : "up";

          this.onMove(dir);
          // 重設起點，讓手指不用離開螢幕就能連續轉彎
          this.touchOrigin = { x: touch.clientX, y: touch.clientY };
        },
        { passive: false }
      );

      this.canvas.addEventListener("touchend", () => {
        this.touchOrigin = null;
      });

      this.canvas.addEventListener("click", (e) => {
        if (!this.onCellClick) return;
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) return;
        this.onCellClick(
          (e.clientX - rect.left) / rect.width,
          (e.clientY - rect.top) / rect.height
        );
      });
    }
  }

  handleKeyDown(e) {
    // 放行瀏覽器系統快捷鍵（如 Cmd+R 重新整理）
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    // 若焦點在下拉選單或文字輸入框，不搶奪方向鍵
    const tag = document.activeElement?.tagName;
    if (tag === "SELECT" || tag === "INPUT" || tag === "TEXTAREA") {
      return;
    }

    if (e.key === "r" || e.key === "R" || e.code === "KeyR") {
      e.preventDefault();
      this.onReplay?.();
      return;
    }

    const dir = KEY_TO_DIR[e.key] || KEY_TO_DIR[e.code];
    if (!dir) return;

    e.preventDefault();
    if (e.repeat) return; // 由自訂節奏計時器控制移動速度
    this.pressDirection(dir);
  }

  handleKeyUp(e) {
    const dir = KEY_TO_DIR[e.key] || KEY_TO_DIR[e.code];
    if (!dir) return;

    this.heldDirs = this.heldDirs.filter((d) => d !== dir);
    if (this.heldDirs.length === 0) {
      this.clearRepeatTimer();
    }
  }

  pressDirection(dir) {
    if (!dir) return;
    this.heldDirs = this.heldDirs.filter((d) => d !== dir);
    this.heldDirs.push(dir);
    this.onMove(dir);
    this.ensureRepeatTimer();
  }

  ensureRepeatTimer() {
    if (this.repeatTimer !== null) return;
    this.repeatTimer = window.setInterval(() => {
      const currentDir = this.heldDirs[this.heldDirs.length - 1];
      if (currentDir) {
        this.onMove(currentDir);
      }
    }, INPUT_REPEAT_MS);
  }

  stopHold() {
    this.heldDirs = [];
    this.clearRepeatTimer();
    this.setPressedButton(null);
  }

  clearRepeatTimer() {
    if (this.repeatTimer !== null) {
      window.clearInterval(this.repeatTimer);
      this.repeatTimer = null;
    }
  }

  setPressedButton(btn) {
    if (this.pressedBtn && this.pressedBtn !== btn) {
      this.pressedBtn.classList.remove("is-pressed");
    }
    this.pressedBtn = btn;
    if (btn) {
      btn.classList.add("is-pressed");
    }
  }
}
