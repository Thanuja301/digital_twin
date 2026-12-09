'use client';

import React from 'react';
import { HudPanel } from '@/components/hud/HudPanel';
import { AxialMriCanvas } from '@/components/left/AxialMriCanvas';
import { useTwinStore } from '@/store/useTwinStore';
import { cn } from '@/lib/utils';

export function NeuralAttentionPanel() {
  const {
    patients,
    activePatientId,
    mriSequence,
    mriSliceIndex,
    gradCamMode,
    setGradCamMode,
    gradCamOpacity,
    setGradCamOpacity,
  } = useTwinStore();

  const patient = patients[activePatientId];
  const seg = patient.segmentation;

  return (
    <HudPanel
      title="NEURAL ATTENTION & GRAD-CAM"
      headerRight={
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setGradCamMode('resnet18-2d')}
            className={cn(
              'rounded-sm border px-1.5 py-0.5 font-mono-hud text-[9px] font-semibold transition',
              gradCamMode === 'resnet18-2d'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                : 'border-cyan-500/20 bg-[#040d1c] text-slate-400'
            )}
          >
            2D ResNet-18
          </button>
          <button
            type="button"
            onClick={() => setGradCamMode('segresnet-3d')}
            className={cn(
              'rounded-sm border px-1.5 py-0.5 font-mono-hud text-[9px] font-semibold transition',
              gradCamMode === 'segresnet-3d'
                ? 'border-[#FF9100] bg-[#FF9100]/20 text-[#FF9100]'
                : 'border-cyan-500/20 bg-[#040d1c] text-slate-400'
            )}
          >
            3D SegResNet
          </button>
        </div>
      }
    >
      <div className="grid grid-cols-[1fr_115px] items-center gap-2.5">
        <AxialMriCanvas
          sequence={mriSequence}
          sliceIndex={mriSliceIndex}
          tumorOffset={patient.tumor3dOffset}
          etCm3={seg.etCm3}
          edCm3={seg.edCm3}
          mode="gradcam"
          heatmapOpacity={gradCamOpacity}
          gradCamMode={gradCamMode}
          uploadedImageUrl={patient.uploadedScanUrl}
          label={
            gradCamMode === 'resnet18-2d'
              ? 'GRAD-CAM SALIENCY'
              : '3D ATTENTION MAP'
          }
          className="h-[142px] object-contain"
        />

        {/* Controls & Saliency Scale */}
        <div className="flex flex-col justify-between gap-2 font-mono-hud">
          <div className="rounded-sm border border-cyan-500/25 bg-[#040d1d] p-1.5">
            <p className="text-[9px] text-cyan-400">FOCUS REGION</p>
            <p className="text-[10px] font-bold text-white leading-tight">
              {patient.anatomicalLobe}
            </p>
            <p className="mt-1 text-[9px] text-slate-400">
              ROC-AUC:{' '}
              <span className="text-emerald-400 font-bold">
                {seg.resnetMetrics.rocAuc}
              </span>
            </p>
          </div>

          <div className="rounded-sm border border-cyan-500/25 bg-[#040d1d] p-1.5">
            <div className="flex items-center justify-between text-[9px]">
              <span className="text-slate-400">BLEND</span>
              <span className="text-[#00E5FF] font-bold">
                {Math.round(gradCamOpacity * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={gradCamOpacity}
              onChange={(e) => setGradCamOpacity(Number(e.target.value))}
              aria-label="Grad-CAM Heatmap Opacity"
              className="hud-slider mt-1 w-full"
            />
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 via-yellow-400 to-[#FF2A6D]" />
            <div className="mt-0.5 flex justify-between text-[8px] text-slate-400">
              <span>LOW</span>
              <span>HIGH</span>
            </div>
          </div>
        </div>
      </div>
    </HudPanel>
  );
}
