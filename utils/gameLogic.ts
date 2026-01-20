import { Grid, TerrainType, Coordinate, Region, Domino, CellData } from '../types';
import { BOARD_SIZE, CENTER_OFFSET } from '../constants';

// Creates an empty 9x9 grid with a castle in the center
export const createInitialGrid = (): Grid => {
  const grid: Grid = Array(BOARD_SIZE).fill(null).map(() => 
    Array(BOARD_SIZE).fill({ terrain: TerrainType.EMPTY, crowns: 0 })
  );
  grid[CENTER_OFFSET][CENTER_OFFSET] = { terrain: TerrainType.CASTLE, crowns: 0 };
  return grid;
};

// Returns coordinates of the second cell based on the first cell and rotation
export const getSecondCellCoords = (r: number, c: number, rotation: number): Coordinate => {
  switch (rotation) {
    case 0: return { r, c: c + 1 }; // Right
    case 90: return { r: r + 1, c }; // Down
    case 180: return { r, c: c - 1 }; // Left
    case 270: return { r: r - 1, c }; // Up
    default: return { r, c: c + 1 };
  }
};

// Checks if a placement is valid
export const checkValidPlacement = (
  grid: Grid, 
  domino: Domino, 
  r: number, 
  c: number, 
  rotation: number
): { valid: boolean; reason?: string } => {
  const p1 = { r, c };
  const p2 = getSecondCellCoords(r, c, rotation);

  // 1. Check Bounds of the array (0-8)
  if (!isInBounds(p1) || !isInBounds(p2)) {
    return { valid: false, reason: "ERR_OUT_OF_BOUNDS" };
  }

  // 2. Check overlap
  if (grid[p1.r][p1.c].terrain !== TerrainType.EMPTY || grid[p2.r][p2.c].terrain !== TerrainType.EMPTY) {
    return { valid: false, reason: "ERR_OVERLAP" };
  }

  // 3. Check 5x5 Kingdom Constraint
  // To do this, we find the min/max rows and cols of ALL non-empty cells PLUS the new ones.
  const occupied = getAllOccupiedCoords(grid);
  occupied.push(p1, p2);
  
  const rows = occupied.map(o => o.r);
  const cols = occupied.map(o => o.c);
  
  const minR = Math.min(...rows);
  const maxR = Math.max(...rows);
  const minC = Math.min(...cols);
  const maxC = Math.max(...cols);

  if (maxR - minR >= 5) return { valid: false, reason: "ERR_5X5_HEIGHT" };
  if (maxC - minC >= 5) return { valid: false, reason: "ERR_5X5_WIDTH" };

  // 4. Check Adjacency & Matching
  // Must touch at least one existing tile.
  // And at least one touched side must MATCH terrain (or be Castle).
  const p1Neighbors = getNeighbors(p1);
  const p2Neighbors = getNeighbors(p2);
  const allNeighbors = [...p1Neighbors, ...p2Neighbors];

  // Filter out the internal connection between p1 and p2 (we only care about external neighbors)
  const validExternalNeighbors = allNeighbors.filter(n => {
    // Exclude p2 from p1's neighbors and vice versa
    if (n.r === p1.r && n.c === p1.c) return false;
    if (n.r === p2.r && n.c === p2.c) return false;
    return grid[n.r][n.c].terrain !== TerrainType.EMPTY;
  });

  if (validExternalNeighbors.length === 0) {
    // Special case: Initial game state, must touch castle (which is already on grid)
    // If grid has only castle, then we must touch castle.
    return { valid: false, reason: "ERR_TOUCH_EXISTING" };
  }

  // Check matching rule
  let hasMatch = false;

  // Check neighbors of P1 (must match domino.left)
  for (const n of p1Neighbors) {
    if (n.r === p2.r && n.c === p2.c) continue; // Skip self-connection
    const neighborCell = grid[n.r][n.c];
    if (neighborCell.terrain === TerrainType.EMPTY) continue;
    
    if (neighborCell.terrain === TerrainType.CASTLE || neighborCell.terrain === domino.left.terrain) {
      hasMatch = true;
      break;
    }
  }

  // Check neighbors of P2 (must match domino.right)
  if (!hasMatch) {
    for (const n of p2Neighbors) {
      if (n.r === p1.r && n.c === p1.c) continue; // Skip self-connection
      const neighborCell = grid[n.r][n.c];
      if (neighborCell.terrain === TerrainType.EMPTY) continue;
      
      if (neighborCell.terrain === TerrainType.CASTLE || neighborCell.terrain === domino.right.terrain) {
        hasMatch = true;
        break;
      }
    }
  }

  if (!hasMatch) {
    return { valid: false, reason: "ERR_NO_MATCH" };
  }

  return { valid: true };
};

export const placeDomino = (grid: Grid, domino: Domino, r: number, c: number, rotation: number): Grid => {
  const newGrid = grid.map(row => row.map(cell => ({ ...cell }))); // Deep copy
  const p1 = { r, c };
  const p2 = getSecondCellCoords(r, c, rotation);
  
  newGrid[p1.r][p1.c] = domino.left;
  newGrid[p2.r][p2.c] = domino.right;
  
  return newGrid;
};

// Calculate total score using Flood Fill
export const calculateScore = (grid: Grid): { total: number; regions: Region[] } => {
  const visited = new Set<string>();
  const regions: Region[] = [];
  let totalScore = 0;

  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      const key = `${r},${c}`;
      const cell = grid[r][c];

      if (cell.terrain === TerrainType.EMPTY || visited.has(key)) continue;

      // Start Flood Fill
      const regionTerrain = cell.terrain;
      const stack: Coordinate[] = [{ r, c }];
      const regionCells: Coordinate[] = [];
      let crowns = 0;

      while (stack.length > 0) {
        const current = stack.pop()!;
        const k = `${current.r},${current.c}`;
        
        if (visited.has(k)) continue;
        visited.add(k);
        regionCells.push(current);
        
        const currentCell = grid[current.r][current.c];
        crowns += currentCell.crowns;

        const neighbors = getNeighbors(current);
        for (const n of neighbors) {
          if (isInBounds(n) && !visited.has(`${n.r},${n.c}`) && grid[n.r][n.c].terrain === regionTerrain) {
            stack.push(n);
          }
        }
      }

      const score = regionCells.length * crowns;
      totalScore += score;
      regions.push({
        terrain: regionTerrain,
        cells: regionCells,
        crowns,
        score
      });
    }
  }

  return { total: totalScore, regions };
};


// Helpers
const isInBounds = (p: Coordinate) => p.r >= 0 && p.r < BOARD_SIZE && p.c >= 0 && p.c < BOARD_SIZE;

const getAllOccupiedCoords = (grid: Grid): Coordinate[] => {
  const coords: Coordinate[] = [];
  for (let r = 0; r < BOARD_SIZE; r++) {
    for (let c = 0; c < BOARD_SIZE; c++) {
      if (grid[r][c].terrain !== TerrainType.EMPTY) {
        coords.push({ r, c });
      }
    }
  }
  return coords;
};

const getNeighbors = (p: Coordinate): Coordinate[] => {
  return [
    { r: p.r - 1, c: p.c },
    { r: p.r + 1, c: p.c },
    { r: p.r, c: p.c - 1 },
    { r: p.r, c: p.c + 1 },
  ].filter(isInBounds);
};
