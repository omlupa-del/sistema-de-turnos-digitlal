import React from 'react';

interface HospitalLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
  className?: string;
}

export const HospitalLogo: React.FC<HospitalLogoProps> = ({ 
  size = 'md', 
  showTagline = true,
  className = '' 
}) => {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      <div className="flex items-center gap-3">
        {/* Octagonal blue hospital cross emblem */}
        <div className={`relative rounded-xl bg-[#005CB9] flex items-center justify-center shadow-sm shrink-0 ${
          size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10'
        }`}>
          <div className="w-[58%] h-[24%] bg-white rounded-xs absolute shadow-xs"></div>
          <div className="h-[58%] w-[24%] bg-white rounded-xs absolute shadow-xs"></div>
        </div>

        {/* Text */}
        <div className="leading-none text-left">
          <div className="text-[11px] uppercase font-bold tracking-wider text-[#005CB9]">
            Hospital
          </div>
          <div className={`font-black text-slate-900 tracking-tight leading-tight ${
            size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-sm' : 'text-base'
          }`}>
            Eva Perón
          </div>
          <div className="text-[10px] text-slate-500 font-medium">
            Punta Alta
          </div>
        </div>
      </div>

      {/* Script tagline from the official graphic */}
      {showTagline && (
        <div className="hidden sm:block text-right">
          <span className="text-xs sm:text-sm font-serif italic text-[#005CB9] font-medium tracking-wide">
            Tu salud es nuestra prioridad
          </span>
        </div>
      )}
    </div>
  );
};
