export enum TerrainType {
  EMPTY = 'EMPTY',
  CASTLE = 'CASTLE',
  WHEAT = 'WHEAT',
  FOREST = 'FOREST',
  LAKE = 'LAKE',
  GRASS = 'GRASS',
  SWAMP = 'SWAMP',
  MINE = 'MINE',
}

export interface CellData {
  terrain: TerrainType;
  crowns: number;
}

// A domino consists of two cells.
// We represent it as an object with two sides.
export interface Domino {
  id: number;
  left: CellData;
  right: CellData;
  rotation?: number; // 0, 90, 180, 270
}

export type Grid = CellData[][];

export interface Player {
  id: number;
  name: string;
  color: string;
  score: number;
  grid: Grid;
  isCpu: boolean;
}

export interface Coordinate {
  r: number;
  c: number;
}

export interface PlacedDomino {
  dominoId: number;
  r1: number;
  c1: number;
  r2: number;
  c2: number;
}

// For flood fill scoring
export interface Region {
  terrain: TerrainType;
  cells: Coordinate[];
  crowns: number;
  score: number;
}

export enum GamePhase {
  DRAFTING = 'DRAFTING',
  PLACING = 'PLACING',
  GAME_OVER = 'GAME_OVER',
}
