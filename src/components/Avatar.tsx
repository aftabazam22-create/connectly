import React, { useState } from 'react';

interface AvatarProps {
  src?: string | null;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_MAP: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'h-7 w-7 text-[11px]',
  sm: 'h-9 w-9 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
  xl: 'h-24 w-24 text-3xl',
};

export const Avatar: React.FC<AvatarProps> = ({ src, name, size = 'md', className = '' }) => {
  const [failed, setFailed] = useState(false);
  const initial = (name || '?').trim().charAt(0).toUpperCase();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`rounded-full object-cover shrink-0 bg-slate-200 dark:bg-slate-800 ${SIZE_MAP[size]} ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      className={`rounded-full shrink-0 bg-sky-600/15 dark:bg-sky-500/20 text-sky-700 dark:text-sky-300 font-display font-semibold flex items-center justify-center select-none ${SIZE_MAP[size]} ${className}`}
    >
      {initial}
    </div>
  );
};
