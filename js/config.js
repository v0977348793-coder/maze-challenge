/**
 * 遊戲全域設定：難度規格、迷宮迴圈比例、AI 節奏與粉紫夢幻配色主題
 */

export const DIFFICULTIES = {
  easy: {
    label: "甜蜜新手",
    size: 13,
    braidRatio: 0.22, // 打通 22% 死路內牆形成多路線迴圈
    bfsIntervalMs: 115, // BFS 每探索 1 格的間隔
    aiMoveIntervalMs: 155, // AI 找到路徑後沿捷徑移動每步間隔
  },
  medium: {
    label: "夢幻挑戰",
    size: 19,
    braidRatio: 0.2,
    bfsIntervalMs: 72,
    aiMoveIntervalMs: 120,
  },
  hard: {
    label: "星光極限",
    size: 25,
    braidRatio: 0.18,
    bfsIntervalMs: 42,
    aiMoveIntervalMs: 92,
  },
};

export const THEME = {
  floor: "#FFF9FD",
  floorGridDot: "#F5D0FE",
  wall: "#7E4EAC",
  wallHighlight: "#9B6BC7",
  wallShadow: "#63388E",
  startFill: "#A7F3D0",
  startStroke: "#10B981",
  endFill: "#FDE68A",
  endStroke: "#F59E0B",
  exploredFill: "rgba(216, 180, 254, 0.52)",
  exploredBorder: "rgba(192, 132, 252, 0.72)",
  frontierFill: "rgba(244, 114, 182, 0.45)",
  playerTrail: "rgba(244, 114, 182, 0.28)",
  shortestPathLine: "#EC4899",
  shortestPathGlow: "rgba(245, 158, 11, 0.45)",
};

export const INPUT_REPEAT_MS = 115;

export const DIRECTIONS = [
  { key: "up", dr: -1, dc: 0 },
  { key: "right", dr: 0, dc: 1 },
  { key: "down", dr: 1, dc: 0 },
  { key: "left", dr: 0, dc: -1 },
];
