'use client';

import React from 'react';
import { cn } from '@/lib/utils';

interface HudPanelProps {
  title: string;
  subtitle?: string;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
  accent?: 'cyan' | 'amber' | 'red';
}

export function HudPanel({
  title,
  subtitle,
  headerRight,
  children,
  className,
  bodyClassName,
  accent = 'cyan',
}: HudPanelProps) {
  const bracketColor =
    accent === 'red'
      ? 'border-[#FF2A6D]'
      : accent === 'amber'
      ? 'border-[#FF9100]'
      : 'border-[#00E5FF]';

  const headerGlow =
    accent === 'red'
      ? 'text-[#FF2A6D] border-[#FF2A6D]/30'
      : accent === 'amber'
      ? 'text-[#FF9100] border-[#FF9100]/30'
      : 'text-[#00E5FF] border-[#00E5FF]/25';

  return (
    <section
      className={cn(
        'hud-panel relative flex flex-col overflow-hidden rounded-sm transition-colors',
        accent === 'red' && 'border-[#FF2A6D]/55',
        accent === 'amber' && 'border-[#FF9100]/45',
        className
      )}
    >
      {/* Corner Bracket Reticles */}
      <span
        className={cn(
          'pointer-events-none absolute left-0 top-0 z-20 h-3 w-3 border-l-2 border-t-2',
          bracketColor
        )}
      />
      <span
        className={cn(
          'pointer-events-none absolute right-0 top-0 z-20 h-3 w-3 border-r-2 border-t-2',
          bracketColor
        )}
      />
      <span
        className={cn(
          'pointer-events-none absolute bottom-0 left-0 z-20 h-3 w-3 border-b-2 border-l-2',
          bracketColor
        )}
      />
      <span
        className={cn(
          'pointer-events-none absolute bottom-0 right-0 z-20 h-3 w-3 border-b-2 border-r-2',
          bracketColor
        )}
      />

      {/* Top Header Strip */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-b bg-[#041022]/90 px-3 py-1.5',
          headerGlow
        )}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-mono-hud text-[11px] font-bold tracking-[0.14em] uppercase">
              ▶ {title}
            </span>
          </div>
          {subtitle && (
            <p className="font-mono-hud truncate text-[10px] text-slate-400">
              {subtitle}
            </p>
          )}
        </div>
        {headerRight && (
          <div className="flex items-center gap-1.5">{headerRight}</div>
        )}
      </div>

      {/* Body */}
      <div className={cn('relative flex-1 p-2.5', bodyClassName)}>
        {children}
      </div>
    </section>
  );
}
