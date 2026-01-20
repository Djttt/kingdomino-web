import React from 'react';
import { X } from 'lucide-react';

interface RulesModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  rules: string[];
}

const RulesModal: React.FC<RulesModalProps> = ({ isOpen, onClose, title, rules }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm animate-fade-in">
      <div className="bg-stone-900 border-2 border-amber-600 rounded-xl w-full max-w-lg shadow-2xl relative flex flex-col max-h-[90vh]">
        <div className="flex justify-between items-center p-4 border-b border-stone-700 bg-stone-950 rounded-t-xl">
          <h2 className="text-xl font-bold text-amber-500 fantasy-font">{title}</h2>
          <button onClick={onClose} className="text-stone-400 hover:text-white transition-colors">
            <X size={24} />
          </button>
        </div>
        
        <div className="p-6 overflow-y-auto text-stone-300 space-y-4">
          <ul className="list-disc pl-5 space-y-3">
            {rules.map((rule, index) => (
              <li key={index} className="leading-relaxed">{rule}</li>
            ))}
          </ul>
        </div>

        <div className="p-4 border-t border-stone-700 bg-stone-950 rounded-b-xl flex justify-end">
          <button 
            onClick={onClose}
            className="px-6 py-2 bg-amber-700 hover:bg-amber-600 text-white rounded-lg font-bold transition-colors"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

export default RulesModal;