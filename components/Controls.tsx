import React from 'react';
import { RotateCw, RotateCcw, X } from 'lucide-react';

interface ControlsProps {
  onRotateCW: () => void;
  onRotateCCW: () => void;
  onDiscard: () => void;
  rotation: number;
  texts: {
    rotation: string;
    actions: string;
    discard: string;
    rotateLeft: string;
    rotateRight: string;
  }
}

const Controls: React.FC<ControlsProps> = ({ onRotateCW, onRotateCCW, onDiscard, rotation, texts }) => {
  return (
    <div className="flex items-center gap-4 bg-stone-800 p-4 rounded-xl border border-stone-700 shadow-lg">
      <div className="flex flex-col items-center">
        <span className="text-xs text-stone-400 mb-1">{texts.rotation} ({rotation}°)</span>
        <div className="flex gap-2">
            <button 
                onClick={onRotateCCW}
                className="p-3 bg-stone-700 hover:bg-stone-600 rounded-full text-white transition-colors active:scale-95"
                title={texts.rotateLeft}
            >
                <RotateCcw size={20} />
            </button>
            <button 
                onClick={onRotateCW}
                className="p-3 bg-blue-600 hover:bg-blue-500 rounded-full text-white transition-colors active:scale-95 shadow-lg shadow-blue-900/50"
                title={texts.rotateRight}
            >
                <RotateCw size={20} />
            </button>
        </div>
      </div>

      <div className="h-10 w-px bg-stone-600 mx-2"></div>

      <div className="flex flex-col items-center">
        <span className="text-xs text-stone-400 mb-1">{texts.actions}</span>
         <button 
            onClick={onDiscard}
            className="px-4 py-2 bg-red-900/50 hover:bg-red-900 border border-red-800 text-red-200 rounded-lg text-sm transition-colors flex items-center gap-2"
        >
            <X size={16} /> {texts.discard}
        </button>
      </div>
    </div>
  );
};

export default Controls;
