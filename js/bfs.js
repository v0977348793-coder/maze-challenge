import { DIRECTIONS } from "./config.js";

/**
 * 廣度優先搜尋（BFS）步進式求解器
 * 每次呼叫 step() 只推進 1 格，讓畫面能呈現如水波漣漪般層層擴散的搜尋過程
 */
export class BfsSolver {
  constructor(grid, start, end) {
    this.grid = grid;
    this.size = grid.length;
    this.start = start;
    this.end = end;

    this._queue = [{ row: start.row, col: start.col }];
    this._head = 0;

    this.visited = new Set([this.keyOf(start.row, start.col)]);
    this.parent = new Map([[this.keyOf(start.row, start.col), null]]);

    this.exploredList = [];
    this.shortestPath = [];
    this.found = false;
    this.done = false;
  }

  keyOf(row, col) {
    return `${row},${col}`;
  }

  /**
   * 目前仍在排隊等待探索的前緣格子（供畫布繪製粉色波前）
   */
  get queue() {
    return this._queue.slice(this._head);
  }

  /**
   * 推進 BFS 探索 1 步
   * @param {number} nowMs - 目前時間戳記（用來做探索波紋動畫）
   * @returns {{ status: "searching" | "found" | "done" }}
   */
  step(nowMs) {
    if (this.done) {
      return { status: "done" };
    }

    if (this._head >= this._queue.length) {
      this.done = true;
      return { status: "done" };
    }

    const current = this._queue[this._head];
    this._head += 1;

    this.exploredList.push({
      row: current.row,
      col: current.col,
      exploredAt: nowMs,
    });

    // 若觸及終點，立即回溯出完整最短路徑
    if (current.row === this.end.row && current.col === this.end.col) {
      this.found = true;
      this.done = true;
      this.shortestPath = this.reconstructPath();
      return { status: "found" };
    }

    // 將四周尚未探索的可走鄰居加入佇列尾端
    for (const { dr, dc } of DIRECTIONS) {
      const nextRow = current.row + dr;
      const nextCol = current.col + dc;

      if (
        nextRow < 0 ||
        nextRow >= this.size ||
        nextCol < 0 ||
        nextCol >= this.size
      ) {
        continue;
      }

      if (this.grid[nextRow][nextCol] !== 0) continue;

      const nextKey = this.keyOf(nextRow, nextCol);
      if (this.visited.has(nextKey)) continue;

      this.visited.add(nextKey);
      this.parent.set(nextKey, { row: current.row, col: current.col });
      this._queue.push({ row: nextRow, col: nextCol });
    }

    return { status: "searching" };
  }

  /**
   * 沿著 parent 紀錄從終點倒推回起點，取得唯一最短路徑座標陣列
   */
  reconstructPath() {
    const path = [];
    let cursor = { row: this.end.row, col: this.end.col };

    while (cursor) {
      path.push(cursor);
      cursor = this.parent.get(this.keyOf(cursor.row, cursor.col)) || null;
    }

    path.reverse();
    return path;
  }

  /**
   * 靜態計算整張迷宮的最短路徑（不影響已視覺化的 exploredList，供玩家提前獲勝時結算比對與查看地圖使用）
   */
  static computeOptimalPath(grid, start, end) {
    const size = grid.length;
    const queue = [{ row: start.row, col: start.col }];
    let head = 0;
    const keyOf = (r, c) => `${r},${c}`;
    const visited = new Set([keyOf(start.row, start.col)]);
    const parent = new Map([[keyOf(start.row, start.col), null]]);

    while (head < queue.length) {
      const curr = queue[head++];
      if (curr.row === end.row && curr.col === end.col) {
        const path = [];
        let c = curr;
        while (c) {
          path.push(c);
          c = parent.get(keyOf(c.row, c.col)) || null;
        }
        return path.reverse();
      }

      for (const { dr, dc } of DIRECTIONS) {
        const nr = curr.row + dr;
        const nc = curr.col + dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        if (grid[nr][nc] !== 0) continue;
        const k = keyOf(nr, nc);
        if (visited.has(k)) continue;
        visited.add(k);
        parent.set(k, curr);
        queue.push({ row: nr, col: nc });
      }
    }

    return [];
  }
}
