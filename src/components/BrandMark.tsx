import React, { useState } from 'react';
import { CONNECTLY_LOGO_SRC } from '../types/connectly';

interface BrandMarkProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandMarkProps['size']>, string> = {
  sm: 'h-8 w-8 rounded-lg',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-14 w-14 rounded-2xl',
  xl: 'h-24 w-24 rounded-3xl',
};

/**
 * Renders the user-supplied CONNECTLY ribbon logo cleanly on an obsidian frame
 * so the blue-cyan symbol reads sharply on both light and dark canvases.
 * Contains no overlaid text inside the symbol itself.
 */
export const BrandMark: React.FC<BrandMarkProps> = ({ size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-black ring-1 ring-slate-900/10 dark:ring-white/10 flex items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      aria-label="CONNECTLY logo"
    >
      {!failed ? (
        <img
          src={CONNECTLY_LOGO_SRC}
          alt="CONNECTLY"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover scale-110"
        />
      ) : (
        <span className="font-display font-bold text-sky-400 text-lg select-none">C</span>
      )}
    </div>
  );
};
