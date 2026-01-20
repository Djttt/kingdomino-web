import { TerrainType, Domino } from './types';
import { Crown, Trees, Droplets, Wheat, Pickaxe, Sprout, Skull, Castle } from 'lucide-react';

export const BOARD_SIZE = 9; // Large enough to accommodate a shifting 5x5 area
export const CENTER_OFFSET = 4; // Center index

// UI Colors for Terrains
export const TERRAIN_CONFIG: Record<TerrainType, { bg: string; border: string; icon: any; color: string }> = {
  [TerrainType.EMPTY]: { bg: 'bg-stone-800', border: 'border-stone-700', icon: null, color: 'text-transparent' },
  [TerrainType.CASTLE]: { bg: 'bg-stone-300', border: 'border-stone-400', icon: Castle, color: 'text-stone-800' },
  [TerrainType.WHEAT]: { bg: 'bg-yellow-400', border: 'border-yellow-600', icon: Wheat, color: 'text-yellow-800' },
  [TerrainType.FOREST]: { bg: 'bg-emerald-900', border: 'border-emerald-700', icon: Trees, color: 'text-emerald-300' },
  [TerrainType.LAKE]: { bg: 'bg-blue-500', border: 'border-blue-700', icon: Droplets, color: 'text-blue-100' },
  [TerrainType.GRASS]: { bg: 'bg-lime-500', border: 'border-lime-700', icon: Sprout, color: 'text-lime-900' },
  [TerrainType.SWAMP]: { bg: 'bg-amber-900', border: 'border-amber-950', icon: Skull, color: 'text-amber-200' },
  [TerrainType.MINE]: { bg: 'bg-slate-700', border: 'border-slate-900', icon: Pickaxe, color: 'text-slate-300' },
};

// Full Kingdomino Base Deck (48 tiles) - generated from kingdomino.csv
export const INITIAL_DECK: Domino[] = [
  { id: 1, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 2, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 3, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 4, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 5, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 6, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 7, left: { terrain: TerrainType.LAKE, crowns: 0 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 8, left: { terrain: TerrainType.LAKE, crowns: 0 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 9, left: { terrain: TerrainType.LAKE, crowns: 0 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 10, left: { terrain: TerrainType.GRASS, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 11, left: { terrain: TerrainType.GRASS, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 12, left: { terrain: TerrainType.SWAMP, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 0 } },
  { id: 13, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 14, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 15, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 16, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 0 } },
  { id: 17, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 18, left: { terrain: TerrainType.FOREST, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 19, left: { terrain: TerrainType.WHEAT, crowns: 1 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 20, left: { terrain: TerrainType.WHEAT, crowns: 1 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 21, left: { terrain: TerrainType.WHEAT, crowns: 1 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 22, left: { terrain: TerrainType.WHEAT, crowns: 1 }, right: { terrain: TerrainType.SWAMP, crowns: 0 } },
  { id: 23, left: { terrain: TerrainType.WHEAT, crowns: 1 }, right: { terrain: TerrainType.MINE, crowns: 0 } },
  { id: 24, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 25, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 26, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 27, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 28, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.LAKE, crowns: 0 } },
  { id: 29, left: { terrain: TerrainType.FOREST, crowns: 1 }, right: { terrain: TerrainType.GRASS, crowns: 0 } },
  { id: 30, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 31, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 32, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 33, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 34, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 35, left: { terrain: TerrainType.LAKE, crowns: 1 }, right: { terrain: TerrainType.FOREST, crowns: 0 } },
  { id: 36, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 1 } },
  { id: 37, left: { terrain: TerrainType.LAKE, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 1 } },
  { id: 38, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 1 } },
  { id: 39, left: { terrain: TerrainType.GRASS, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 1 } },
  { id: 40, left: { terrain: TerrainType.MINE, crowns: 1 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 41, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 2 } },
  { id: 42, left: { terrain: TerrainType.LAKE, crowns: 0 }, right: { terrain: TerrainType.GRASS, crowns: 2 } },
  { id: 43, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 2 } },
  { id: 44, left: { terrain: TerrainType.GRASS, crowns: 0 }, right: { terrain: TerrainType.SWAMP, crowns: 2 } },
  { id: 45, left: { terrain: TerrainType.MINE, crowns: 2 }, right: { terrain: TerrainType.WHEAT, crowns: 0 } },
  { id: 46, left: { terrain: TerrainType.SWAMP, crowns: 0 }, right: { terrain: TerrainType.MINE, crowns: 2 } },
  { id: 47, left: { terrain: TerrainType.SWAMP, crowns: 0 }, right: { terrain: TerrainType.MINE, crowns: 2 } },
  { id: 48, left: { terrain: TerrainType.WHEAT, crowns: 0 }, right: { terrain: TerrainType.MINE, crowns: 3 } },
];
