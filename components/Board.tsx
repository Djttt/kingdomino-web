import React, { useState } from 'react';
import { Grid, Domino, TerrainType } from '../types';
import Tile from './Tile';
import { checkValidPlacement, getSecondCellCoords } from '../utils/gameLogic';
import { BOARD_SIZE } from '../constants';

interface BoardProps {
  grid: Grid;
  currentDomino: Domino | null;
  rotation: number; // 0, 90, 180, 270
  onPlace: (r: number, c: number) => void;
  isPlacing: boolean;
}

const Board: React.FC<BoardProps> = ({ grid, currentDomino, rotation, onPlace, isPlacing }) => {
  const [hoverPos, setHoverPos] = useState<{ r: number; c: number } | null>(null);

  const handleMouseEnter = (r: number, c: number) => {
    if (isPlacing) setHoverPos({ r, c });
  };

  const handleMouseLeave = () => {
    setHoverPos(null);
  };

  // Pre-calculate validity for the hover effect
  let isValid = false;
  let ghostP2 = null;

  if (isPlacing && currentDomino && hoverPos) {
    const check = checkValidPlacement(grid, currentDomino, hoverPos.r, hoverPos.c, rotation);
    isValid = check.valid;
    ghostP2 = getSecondCellCoords(hoverPos.r, hoverPos.c, rotation);
  }

  return (
    <div 
      className="grid gap-1 p-2 bg-stone-800 rounded-lg shadow-2xl border-4 border-stone-600 overflow-auto"
      style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, min-content)` }}
      onMouseLeave={handleMouseLeave}
    >
      {grid.map((row, r) => (
        row.map((cell, c) => {
          // Determine if we should show a ghost tile here
          let showGhostLeft = false;
          let showGhostRight = false;
          
          if (isPlacing && hoverPos) {
            if (hoverPos.r === r && hoverPos.c === c) showGhostLeft = true;
            if (ghostP2 && ghostP2.r === r && ghostP2.c === c) showGhostRight = true;
          }

          const isGhost = showGhostLeft || showGhostRight;
          const ghostValid = isValid; // If invalid, maybe show red border? 

          return (
            <div 
              key={`${r}-${c}`} 
              onClick={() => isPlacing && onPlace(r, c)}
              onMouseEnter={() => handleMouseEnter(r, c)}
              className={`relative ${isPlacing ? 'cursor-pointer' : 'cursor-default'}`}
            >
              {/* Base existing tile */}
              <Tile cell={cell} />

              {/* Ghost Overlay */}
              {showGhostLeft && currentDomino && (
                <div className={`absolute inset-0 z-10 ${ghostValid ? '' : 'bg-red-500/30'}`}>
                  <Tile cell={currentDomino.left} isGhost={true} />
                </div>
              )}
              {showGhostRight && currentDomino && (
                <div className={`absolute inset-0 z-10 ${ghostValid ? '' : 'bg-red-500/30'}`}>
                   <Tile cell={currentDomino.right} isGhost={true} />
                </div>
              )}
              
              {/* Center Marker for debugging 5x5 visually (Optional) */}
              {/* {r === 4 && c === 4 && <div className="absolute inset-0 border-2 border-white opacity-20 pointer-events-none"></div>} */}
            </div>
          );
        })
      ))}
    </div>
  );
};

export default Board;
