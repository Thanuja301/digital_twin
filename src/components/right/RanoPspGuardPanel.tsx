'use client';

import React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';
import { cn } from '@/lib/utils';

export function RanoPspGuardPanel() {
  const { patients, activePatientId } = useTwinStore();
  const patient = patients[activePatientId];
  const rano = patient.rano;

  const triageBadgeStyle =
    rano.triageLevel === 'CRITICAL'
      ? 'border-[#FF2A6D] bg-[#FF2A6D]/20 text-[#FF2A6D] animate-emergency-flash'
      : rano.triageLevel === 'MILD'
      ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-300'
      : 'border-[#FF9100]/75 bg-[#FF9100]/15 text-[#FF9100]';

  const panelAccent =
    rano.triageLevel === 'CRITICAL'
      ? 'red'
      : rano.triageLevel === 'MODERATE'
      ? 'amber'
      : 'cyan';

  return (
    <HudPanel
      title="RANO 2.0 & PsP GUARD"
      subtitle="Pseudoprogression (PsP) vs Recurrence risk analyzer"
      accent={panelAccent}
    >
      <div className="grid grid-cols-[1.25fr_1fr] items-center gap-2.5">
        {/* Left: Dual-Curve Threshold Chart */}
        <div className="h-[132px] w-full rounded-sm border border-cyan-500/20 bg-[#030b19]/90 p-1">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={rano.curveData}
              margin={{ top: 8, right: 8, left: -24, bottom: 0 }}
            >
              <CartesianGrid stroke="rgba(0,229,255,0.08)" strokeDasharray="3 3" />
              <XAxis
                dataKey="week"
                tick={{ fill: '#94a3b8', fontSize: 9 }}
                tickFormatter={(v) => `${v}w`}
              />
              <YAxis tick={{ fill: '#94a3b8', fontSize: 9 }} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#041022',
                  border: '1px solid rgba(0,229,255,0.45)',
                  fontSize: '10px',
                  fontFamily: 'monospace',
                }}
              />
              <ReferenceLine
                x={12}
                stroke="#00E5FF"
                strokeDasharray="4 3"
                label={{
                  value: '12w',
                  fill: '#00E5FF',
                  fontSize: 9,
                  position: 'top',
                }}
              />
              <Line
                type="monotone"
                dataKey="pspProbability"
                name="PsP Window (%)"
                stroke="#00E5FF"
                strokeWidth={2}
                dot={false}
              />
              <Line
                type="monotone"
                dataKey="recurrenceProbability"
                name="Recurrence Risk (%)"
                stroke="#FF9100"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Right Telemetry Block */}
        <div className="flex flex-col gap-1.5 font-mono-hud text-[10px]">
          <div className="rounded-sm border border-cyan-500/20 bg-[#040e20] px-2 py-1">
            <span className="text-slate-400">WINDOW:</span>{' '}
            <strong className="text-[#00E5FF]">
              {rano.weeksPostRt}-week post-RT window
            </strong>
          </div>

          <div className="rounded-sm border border-cyan-500/20 bg-[#040e20] px-2 py-1">
            <span className="text-slate-400">rCBV Perfusion:</span>{' '}
            <strong
              className={
                rano.rcbvPerfusion > rano.rcbvThreshold
                  ? 'text-[#FF2A6D]'
                  : 'text-emerald-300'
              }
            >
              {rano.rcbvPerfusion.toFixed(2)}
            </strong>{' '}
            <span className="text-[9px] text-slate-400">
              (cutoff {rano.rcbvThreshold})
            </span>
          </div>

          <div className="rounded-sm border border-cyan-500/20 bg-[#040e20] px-2 py-1">
            <p className="font-bold text-white leading-tight">
              {rano.classification}
            </p>
            <p className="text-[9.5px] text-slate-400">
              {rano.recurrenceRiskLabel}
            </p>
          </div>

          <div
            className={cn(
              'rounded-sm border px-2 py-1 text-center text-[10px] font-bold tracking-wider',
              triageBadgeStyle
            )}
          >
            {rano.triageLabel}
          </div>
        </div>
      </div>
    </HudPanel>
  );
}
