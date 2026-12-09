/**
 * 多路線迷宮生成器
 * 1. 先用「遞迴回溯法」挖出 100% 連通有解的基礎迷宮
 * 2. 再隨機打通部分死路內牆（Braiding），創造多條交叉迴圈與替代路徑
 *
 * 網格數值定義：1 = 牆壁，0 = 可走通道
 */

const CARDINAL_STEPS = [
  { dr: -1, dc: 0 },
  { dr: 0, dc: 1 },
  { dr: 1, dc: 0 },
  { dr: 0, dc: -1 },
];

/**
 * 原地打亂陣列順序（Fisher-Yates 洗牌）
 */
function shuffle(items) {
  for (let i = items.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * 檢查座標是否位於迷宮內部可開挖範圍（保留最外圈牆壁）
 */
function isInsidePlayable(row, col, size) {
  return row >= 1 && row < size - 1 && col >= 1 && col < size - 1;
}

/**
 * 計算某個走道格子上下左右有幾個相鄰的走道
 */
function countOpenNeighbors(grid, row, col) {
  let openCount = 0;
  for (const { dr, dc } of CARDINAL_STEPS) {
    if (grid[row + dr]?.[col + dc] === 0) {
      openCount += 1;
    }
  }
  return openCount;
}

/**
 * 產生一張多路線迷宮
 * @param {number} size - 奇數邊長（例如 13, 19, 25）
 * @param {number} braidRatio - 打通死路牆壁的比例（0 ~ 1）
 * @returns {{ grid: number[][], size: number, start: {row:number, col:number}, end: {row:number, col:number}, loopCount: number }}
 */
export function generateMaze(size, braidRatio = 0.2) {
  const safeSize = size % 2 === 1 ? size : size + 1;
  const grid = Array.from({ length: safeSize }, () => Array(safeSize).fill(1));

  const start = { row: 1, col: 1 };
  const end = { row: safeSize - 2, col: safeSize - 2 };

  // --- 第一步：遞迴回溯法（使用堆疊避免深層遞迴爆棧） ---
  grid[start.row][start.col] = 0;
  const stack = [{ row: start.row, col: start.col }];

  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const dirs = shuffle([...CARDINAL_STEPS]);
    let carved = false;

    for (const { dr, dc } of dirs) {
      const nextRow = current.row + dr * 2;
      const nextCol = current.col + dc * 2;

      if (isInsidePlayable(nextRow, nextCol, safeSize) && grid[nextRow][nextCol] === 1) {
        // 打通中間牆壁與目標格
        grid[current.row + dr][current.col + dc] = 0;
        grid[nextRow][nextCol] = 0;
        stack.push({ row: nextRow, col: nextCol });
        carved = true;
        break;
      }
    }

    if (!carved) {
      stack.pop();
    }
  }

  // --- 第二步：打通部分死路形成多路線交叉迴圈 ---
  const deadEnds = [];
  for (let r = 1; r < safeSize - 1; r += 2) {
    for (let c = 1; c < safeSize - 1; c += 2) {
      if (grid[r][c] === 0 && countOpenNeighbors(grid, r, c) === 1) {
        deadEnds.push({ row: r, col: c });
      }
    }
  }

  shuffle(deadEnds);
  // 至少打通 2 個迴圈（若有足夠死路），確保每次對決都有多路線可比較
  const targetLoops = Math.max(2, Math.round(deadEnds.length * braidRatio));
  let loopCount = 0;

  for (const cell of deadEnds) {
    if (loopCount >= targetLoops) break;
    // 若稍早其他打牆已經讓它不再是死路，仍可跳過以保持美觀
    if (countOpenNeighbors(grid, cell.row, cell.col) !== 1) continue;

    const candidates = [];
    for (const { dr, dc } of CARDINAL_STEPS) {
      const wallRow = cell.row + dr;
      const wallCol = cell.col + dc;
      const farRow = cell.row + dr * 2;
      const farCol = cell.col + dc * 2;

      if (
        isInsidePlayable(farRow, farCol, safeSize) &&
        grid[wallRow][wallCol] === 1 &&
        grid[farRow][farCol] === 0
      ) {
        candidates.push({ wallRow, wallCol, neighborOpen: countOpenNeighbors(grid, farRow, farCol) });
      }
    }

    if (candidates.length > 0) {
      // 優先連接到另一個死路或較空曠的路段，形成自然迴圈
      candidates.sort((a, b) => a.neighborOpen - b.neighborOpen);
      const chosen = candidates[0];
      grid[chosen.wallRow][chosen.wallCol] = 0;
      loopCount += 1;
    }
  }

  return {
    grid,
    size: safeSize,
    start,
    end,
    loopCount,
  };
}
