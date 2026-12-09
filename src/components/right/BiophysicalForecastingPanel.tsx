'use client';

import React, { useMemo } from 'react';
import katex from 'katex';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HudPanel } from '@/components/hud/HudPanel';
import { simulateFisherKolmogorov } from '@/lib/biophysics';
import { useTwinStore } from '@/store/useTwinStore';

export function BiophysicalForecastingPanel() {
  const { patients, activePatientId, pdeParams, updatePdeParams } =
    useTwinStore();
  const patient = patients[activePatientId];

  const trajectories = useMemo(
    () =>
      simulateFisherKolmogorov(
        patient.segmentation.wtCm3,
        patient.kps,
        patient.molecular.mgmtMethylationPct,
        pdeParams
      ),
    [
      patient.segmentation.wtCm3,
      patient.kps,
      patient.molecular.mgmtMethylationPct,
      pdeParams,
    ]
  );

  const equationHtml = useMemo(
    () =>
      katex.renderToString(
        String.raw`\frac{\partial c}{\partial t} = \nabla \cdot (D \nabla c) + \rho \cdot c(1 - c) - k_{\text{kill}} \cdot c`,
        { throwOnError: false }
      ),
    []
  );

  return (
    <HudPanel
      title="BIOPHYSICAL IN-SILICO FORECASTING"
      subtitle="Fisher-Kolmogorov PDE Simulation (30–180d Horizons)"
      headerRight={
        <label className="flex cursor-pointer items-center gap-1 rounded-sm border border-emerald-400/40 bg-emerald-950/30 px-1.5 py-0.5 font-mono-hud text-[9px] text-emerald-300">
          <input
            type="checkbox"
            checked={pdeParams.includeLomustine}
            onChange={(e) =>
              updatePdeParams({ includeLomustine: e.target.checked })
            }
            className="accent-emerald-400"
          />
          + Lomustine
        </label>
      }
    >
      {/* Rendered Fisher-Kolmogorov Equation Strip */}
      <div
        className="mb-2 flex items-center justify-center overflow-x-auto rounded-sm border border-cyan-500/20 bg-[#030a18] px-2 py-1 text-[11px] text-cyan-200"
        dangerouslySetInnerHTML={{ __html: equationHtml }}
      />

      {/* Dual Side-by-Side Recharts Line Graphs */}
      <div className="grid grid-cols-2 gap-2">
        {/* Chart 1: Tumor Volume (cm^3) */}
        <div className="rounded-sm border border-cyan-500/20 bg-[#030b19]/90 p-1.5">
          <p className="mb-1 font-mono-hud text-[9.5px] font-bold text-[#00E5FF]">
            Tumor Volume (cm³)
          </p>
          <div className="h-[112px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trajectories}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="rgba(0,229,255,0.08)"
                  strokeDasharray="2 2"
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#94a3b8', fontSize: 8.5 }}
                  tickFormatter={(d) => `${d}d`}
                />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 8.5 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#041022',
                    border: '1px solid rgba(0,229,255,0.45)',
                    fontSize: '9.5px',
                    fontFamily: 'monospace',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="standardTmzVol"
                  name="Standard TMZ"
                  stroke="#00E5FF"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="doseDenseTmzVol"
                  name="Dose-Dense TMZ"
                  stroke="#FF9100"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="treatmentHoldVol"
                  name="Treatment Hold"
                  stroke="#FF2A6D"
                  strokeWidth={2}
                  dot={false}
                />
                {pdeParams.includeLomustine && (
                  <Line
                    type="monotone"
                    dataKey="lomustineVol"
                    name="Lomustine"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Karnofsky Performance Scale (KPS) */}
        <div className="rounded-sm border border-cyan-500/20 bg-[#030b19]/90 p-1.5">
          <p className="mb-1 font-mono-hud text-[9.5px] font-bold text-[#FF9100]">
            Karnofsky Scale (KPS)
          </p>
          <div className="h-[112px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={trajectories}
                margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
              >
                <CartesianGrid
                  stroke="rgba(0,229,255,0.08)"
                  strokeDasharray="2 2"
                />
                <XAxis
                  dataKey="day"
                  tick={{ fill: '#94a3b8', fontSize: 8.5 }}
                  tickFormatter={(d) => `${d}d`}
                />
                <YAxis
                  domain={[20, 100]}
                  tick={{ fill: '#94a3b8', fontSize: 8.5 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#041022',
                    border: '1px solid rgba(0,229,255,0.45)',
                    fontSize: '9.5px',
                    fontFamily: 'monospace',
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="standardTmzKps"
                  name="Standard TMZ"
                  stroke="#00E5FF"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="doseDenseTmzKps"
                  name="Dose-Dense TMZ"
                  stroke="#FF9100"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="treatmentHoldKps"
                  name="Treatment Hold"
                  stroke="#FF2A6D"
                  strokeWidth={2}
                  dot={false}
                />
                {pdeParams.includeLomustine && (
                  <Line
                    type="monotone"
                    dataKey="lomustineKps"
                    name="Lomustine"
                    stroke="#34d399"
                    strokeWidth={1.8}
                    strokeDasharray="4 2"
                    dot={false}
                  />
                )}
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Legend & Interactive PDE Parameter Sliders */}
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[9px]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[#00E5FF]">● Standard TMZ</span>
          <span className="text-[#FF9100]">● Dose-Dense TMZ</span>
          <span className="text-[#FF2A6D]">● Treatment Hold</span>
          {pdeParams.includeLomustine && (
            <span className="text-emerald-400">● Lomustine</span>
          )}
        </div>
      </div>

      <div className="mt-1.5 grid grid-cols-3 gap-2 font-mono-hud text-[9px]">
        <label className="rounded-sm border border-cyan-500/20 bg-[#040d1d] px-1.5 py-1">
          <div className="flex justify-between text-slate-300">
            <span>D (Diff)</span>
            <span className="text-[#00E5FF]">
              {pdeParams.diffusivityD.toFixed(3)}
            </span>
          </div>
          <input
            type="range"
            min={0.002}
            max={0.03}
            step={0.001}
            value={pdeParams.diffusivityD}
            onChange={(e) =>
              updatePdeParams({ diffusivityD: Number(e.target.value) })
            }
            className="hud-slider mt-1 w-full"
          />
        </label>

        <label className="rounded-sm border border-cyan-500/20 bg-[#040d1d] px-1.5 py-1">
          <div className="flex justify-between text-slate-300">
            <span>ρ (Prolif)</span>
            <span className="text-[#FF9100]">
              {pdeParams.proliferationRho.toFixed(3)}
            </span>
          </div>
          <input
            type="range"
            min={0.01}
            max={0.06}
            step={0.002}
            value={pdeParams.proliferationRho}
            onChange={(e) =>
              updatePdeParams({ proliferationRho: Number(e.target.value) })
            }
            className="hud-slider mt-1 w-full"
          />
        </label>

        <label className="rounded-sm border border-cyan-500/20 bg-[#040d1d] px-1.5 py-1">
          <div className="flex justify-between text-slate-300">
            <span>k_kill</span>
            <span className="text-emerald-400">
              {pdeParams.killRateK.toFixed(3)}
            </span>
          </div>
          <input
            type="range"
            min={0.015}
            max={0.075}
            step={0.002}
            value={pdeParams.killRateK}
            onChange={(e) =>
              updatePdeParams({ killRateK: Number(e.target.value) })
            }
            className="hud-slider mt-1 w-full"
          />
        </label>
      </div>
    </HudPanel>
  );
}
