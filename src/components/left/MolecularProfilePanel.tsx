'use client';

import React from 'react';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';

export function MolecularProfilePanel() {
  const { patients, activePatientId } = useTwinStore();
  const patient = patients[activePatientId];
  const mol = patient.molecular;

  const helixNodes = [
    {
      y: 22,
      label: mol.idhStatus,
      accent: mol.idhStatus.includes('MUTANT') ? '#00E5FF' : '#FF2A6D',
    },
    {
      y: 52,
      label: mol.mgmtStatus,
      accent: mol.mgmtStatus.includes('UNMETHYLATED') ? '#FF9100' : '#00E5FF',
    },
    {
      y: 82,
      label: mol.codeletion1p19q,
      accent: mol.codeletion1p19q.includes('NON') ? '#FF9100' : '#34d399',
    },
    {
      y: 112,
      label: `KPS: ${patient.kps} • Ki-67: ${mol.ki67Index}`,
      accent: '#00E5FF',
    },
  ];

  return (
    <HudPanel title="MOLECULAR & BIOMARKER PROFILE">
      <div className="grid grid-cols-[108px_1fr] items-center gap-2">
        {/* Glowing Cyan Animated DNA Double-Helix + Genomic Sequence Waveform */}
        <div className="flex flex-col items-center">
          <svg
            viewBox="0 0 110 132"
            className="h-[124px] w-[104px] drop-shadow-[0_0_10px_rgba(0,229,255,0.45)]"
          >
            <defs>
              <linearGradient id="dnaGlow" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00E5FF" />
                <stop offset="100%" stopColor="#0072FF" />
              </linearGradient>
            </defs>

            {/* Rungs & Nodes */}
            {[16, 30, 44, 58, 72, 86, 100, 114].map((y, idx) => {
              const phase = (idx * Math.PI) / 3.2;
              const x1 = 55 + Math.sin(phase) * 26;
              const x2 = 55 - Math.sin(phase) * 26;
              return (
                <g key={y}>
                  <line
                    x1={x1}
                    y1={y}
                    x2={x2}
                    y2={y}
                    stroke="rgba(0,229,255,0.48)"
                    strokeWidth="1.4"
                  />
                  <circle cx={x1} cy={y} r="2.6" fill="#00E5FF" />
                  <circle
                    cx={x2}
                    cy={y}
                    r="2.6"
                    fill={idx % 2 === 0 ? '#FF9100' : '#0072FF'}
                  />
                </g>
              );
            })}

            {/* Helical Strands */}
            <path
              d="M 55 8 C 85 26, 25 50, 55 68 C 85 86, 25 110, 55 126"
              fill="none"
              stroke="url(#dnaGlow)"
              strokeWidth="2.4"
            />
            <path
              d="M 55 8 C 25 26, 85 50, 55 68 C 25 86, 85 110, 55 126"
              fill="none"
              stroke="#00E5FF"
              strokeWidth="1.6"
              strokeOpacity="0.85"
            />
          </svg>

          {/* Genomic Sequence Waveform Telemetry */}
          <div className="mt-1 flex h-6 w-full items-end justify-between gap-0.5 rounded-sm border border-cyan-500/20 bg-[#030b18] px-1.5 py-1">
            {mol.genomicSignal.map((val, i) => (
              <span
                key={i}
                style={{ height: `${Math.max(18, val)}%` }}
                className="w-1 rounded-t-sm bg-gradient-to-t from-[#0072FF] to-[#00E5FF]"
              />
            ))}
          </div>
        </div>

        {/* Callout Leader-Lines Pointing to Helix Nodes */}
        <div className="flex flex-col justify-between gap-2 py-0.5">
          {helixNodes.map((node) => (
            <div
              key={node.label}
              className="relative flex items-center gap-1.5 font-mono-hud"
            >
              <span
                className="h-[1px] w-4 flex-shrink-0"
                style={{ backgroundColor: node.accent }}
              />
              <span
                className="h-1.5 w-1.5 flex-shrink-0 rounded-full"
                style={{
                  backgroundColor: node.accent,
                  boxShadow: `0 0 8px ${node.accent}`,
                }}
              />
              <div className="min-w-0 flex-1 rounded-sm border border-cyan-500/25 bg-[#040e20]/90 px-2 py-1">
                <p
                  className="truncate text-[10px] font-bold tracking-wide"
                  style={{ color: node.accent }}
                >
                  {node.label}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </HudPanel>
  );
}
