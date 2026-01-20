import React from 'react';
import { Domino } from '../types';
import Tile from './Tile';

interface DraftingProps {
  availableDominos: Domino[];
  onSelect: (domino: Domino) => void;
  selectedDominoIds: number[];
  selectionsRemaining: number;
  maxSelections: number;
  disabledDominoIds?: number[];
  disabled: boolean;
  texts: {
    title: string;
    noTiles: string;
    picksRemaining: string;
  }
}

const Drafting: React.FC<DraftingProps> = ({ availableDominos, onSelect, selectedDominoIds, selectionsRemaining, maxSelections, disabledDominoIds = [], disabled, texts }) => {
  return (
    <div className="flex flex-col gap-4 items-center w-full">
      <h3 className="fantasy-font text-xl text-amber-400">{texts.title}</h3>
      <div className="text-xs text-stone-400">
        {texts.picksRemaining}: {selectionsRemaining} / {maxSelections}
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        {availableDominos.map((domino) => {
          const isSelected = selectedDominoIds.includes(domino.id);
          const isDisabled = disabled || disabledDominoIds.includes(domino.id);
          
          return (
            <div 
              key={domino.id}
              onClick={() => !isDisabled && onSelect(domino)}
              className={`
                flex items-center gap-0.5 p-1 rounded-md border-2 cursor-pointer transition-all transform hover:scale-105
                ${isSelected ? 'border-yellow-400 bg-yellow-500/20 shadow-[0_0_15px_rgba(250,204,21,0.5)]' : 'border-stone-600 bg-stone-800'}
                ${isDisabled ? 'opacity-50 cursor-not-allowed grayscale' : ''}
              `}
            >
              <div className="flex flex-col items-center justify-center mr-2 text-stone-400 font-bold w-6">
                <span className="text-xs">#{domino.id}</span>
              </div>
              <Tile cell={domino.left} size="sm" />
              <Tile cell={domino.right} size="sm" />
            </div>
          );
        })}
      </div>
      {availableDominos.length === 0 && (
         <p className="text-stone-500 italic">{texts.noTiles}</p>
      )}
    </div>
  );
};

export default Drafting;
