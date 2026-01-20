import React from 'react';
import { CellData, TerrainType } from '../types';
import { TERRAIN_CONFIG } from '../constants';

interface TileProps {
  cell: CellData;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  isGhost?: boolean;
}

const Tile: React.FC<TileProps> = ({ cell, size = 'md', className = '', isGhost = false }) => {
  const config = TERRAIN_CONFIG[cell.terrain] || TERRAIN_CONFIG[TerrainType.EMPTY];
  
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10 md:w-14 md:h-14',
    lg: 'w-16 h-16'
  };

  const Icon = config.icon;

  return (
    <div 
      className={`
        ${sizeClasses[size]} 
        ${config.bg} 
        ${config.border} 
        border-2 
        relative
        flex items-center justify-center 
        rounded-sm
        transition-all duration-200
        ${isGhost ? 'opacity-50 scale-95' : 'opacity-100'}
        ${className}
      `}
    >
      {Icon && (
        <Icon 
          className={`
            ${config.color} 
            ${size === 'sm' ? 'w-4 h-4' : 'w-6 h-6 md:w-8 md:h-8'}
            drop-shadow-sm
          `} 
        />
      )}
      
      {/* Crown Indicators */}
      {cell.crowns > 0 && (
        <div className="absolute top-0 right-0 p-0.5 flex gap-0.5">
           {Array.from({ length: cell.crowns }).map((_, i) => (
             <div key={i} className="w-1.5 h-1.5 md:w-2 md:h-2 rounded-full bg-yellow-400 border border-yellow-600 shadow-sm" />
           ))}
        </div>
      )}
    </div>
  );
};

export default Tile;
