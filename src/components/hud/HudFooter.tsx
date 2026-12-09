'use client';

import React from 'react';
import { Lock, ShieldAlert } from 'lucide-react';

export function HudFooter() {
  return (
    <footer className="relative z-20 mt-2 border-t border-cyan-500/25 bg-[#030712]/95 px-4 py-2">
      <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 font-mono-hud text-[10px] text-slate-400">
        <div className="flex items-center gap-2">
          <ShieldAlert className="h-3.5 w-3.5 text-[#FF9100]" />
          <span>
            CLINICAL RESEARCH DISCLAIMER: Investigational AI Decision-Support Digital Twin (non-FDA independent diagnostic device). All outputs require attending neuro-oncologist verification.
          </span>
        </div>
        <div className="flex items-center gap-3 text-cyan-300/80">
          <span className="inline-flex items-center gap-1">
            <Lock className="h-3 w-3 text-[#00E5FF]" />
            PostgreSQL RLS Enforced
          </span>
          <span>•</span>
          <span>HIPAA / GDPR Governance Active</span>
        </div>
      </div>
    </footer>
  );
}
