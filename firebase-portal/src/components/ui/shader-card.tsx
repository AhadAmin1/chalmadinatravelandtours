import type { ReactNode } from 'react';
import { cn } from '../../lib/utils';

export interface ShaderCardProps {
  children: ReactNode;
  className?: string;
  innerClassName?: string;
  variant?: 'dark' | 'light';
  primaryColor?: [number, number, number];
  secondaryColor?: [number, number, number];
  accentColor?: [number, number, number];
  intensity?: number;
  speed?: number;
}

export function ShaderCard({
  children,
  className,
  innerClassName,
  variant = 'light',
}: ShaderCardProps) {
  const isLight = variant === 'light';

  return (
    <div
      className={cn(
        'rounded-2xl border transition-all duration-200',
        isLight
          ? 'bg-white text-slate-900 border-slate-200/90 shadow-xs hover:border-secondary/50 hover:shadow-md'
          : 'bg-slate-900 text-white border-slate-800 shadow-sm hover:border-emerald-500/40',
        className
      )}
    >
      <div className={cn('h-full flex flex-col justify-between gap-4', innerClassName)}>
        {children}
      </div>
    </div>
  );
}
