'use client';

import React, { useState } from 'react';
import { Expand, Layers, UploadCloud } from 'lucide-react';
import { HudPanel } from '@/components/hud/HudPanel';
import { AxialMriCanvas } from '@/components/left/AxialMriCanvas';
import { useTwinStore } from '@/store/useTwinStore';
import { MriSequence } from '@/types/clinical';
import { cn } from '@/lib/utils';

const SEQUENCES: MriSequence[] = ['T1', 'T1ce', 'T2', 'FLAIR'];

export function MriSegmentationPanel() {
  const {
    patients,
    activePatientId,
    mriSequence,
    setMriSequence,
    mriSliceIndex,
    setMriSliceIndex,
    setMriEvaluatorOpen,
    applyUploadedMriToPatient,
  } = useTwinStore();

  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  const patient = patients[activePatientId];
  const seg = patient.segmentation;

  const handleUploadMri = async (file: File) => {
    setUploading(true);
    setUploadStatus(null);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('mrn', patient.mrn);
      const resp = await fetch('/api/scans/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await resp.json();
      if (resp.ok && data.ok && data.patient) {
        applyUploadedMriToPatient(patient.mrn, data.patient);
        const conf = data.prediction.tumorDetected
          ? data.prediction.tumorProbabilityPct
          : data.prediction.normalConfidencePct ?? (100 - data.prediction.tumorProbabilityPct).toFixed(2);
        setUploadStatus(
          `CNN: ${data.prediction.classification} (${conf}% conf)`
        );
      } else {
        setUploadStatus(data.error || 'Upload failed');
      }
    } catch {
      setUploadStatus('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <HudPanel
      title="3D VOLUMETRIC SEGMENTATION (MONAI)"
      headerRight={
        <div className="flex items-center gap-1">
          <label className="flex cursor-pointer items-center gap-1 rounded-sm border border-emerald-400/50 bg-emerald-500/15 px-1.5 py-0.5 font-mono-hud text-[9.5px] font-semibold text-emerald-300 transition hover:bg-emerald-500/25">
            <UploadCloud className="h-3 w-3" />
            {uploading ? 'Scanning...' : 'Upload MRI'}
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,.nii,.gz,image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadMri(f);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={() => setMriEvaluatorOpen(true)}
            className="flex items-center gap-1 rounded-sm border border-[#00E5FF]/50 bg-[#00E5FF]/15 px-2 py-0.5 font-mono-hud text-[9.5px] font-semibold text-[#00E5FF] transition hover:bg-[#00E5FF]/25"
          >
            <Expand className="h-3 w-3" />
            MRI Evaluator
          </button>
        </div>
      }
    >
      {uploadStatus && (
        <div className="mb-1.5 rounded-sm border border-emerald-400/40 bg-emerald-950/30 px-2 py-1 font-mono-hud text-[9.5px] text-emerald-200">
          {uploadStatus}
        </div>
      )}
      {/* 4-Channel NIfTI Sequence Toggle */}
      <div className="mb-2 flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <Layers className="h-3 w-3 text-cyan-400" />
          <span className="font-mono-hud text-[9.5px] text-slate-400">
            NIfTI CH:
          </span>
        </div>
        <div className="flex items-center gap-1">
          {SEQUENCES.map((seq) => (
            <button
              key={seq}
              type="button"
              onClick={() => setMriSequence(seq)}
              className={cn(
                'rounded-sm border px-1.5 py-0.5 font-mono-hud text-[9.5px] font-semibold transition',
                mriSequence === seq
                  ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                  : 'border-cyan-500/20 bg-[#040d1c] text-slate-400 hover:text-slate-200'
              )}
            >
              {seq}
            </button>
          ))}
        </div>
      </div>

      {/* Dual Side-by-Side Axial MRI Slice Viewers (T1ce & T2-FLAIR) */}
      <div className="grid grid-cols-2 gap-2">
        <div className="relative">
          <AxialMriCanvas
            sequence={mriSequence === 'T1' ? 'T1' : 'T1ce'}
            sliceIndex={mriSliceIndex}
            tumorOffset={patient.tumor3dOffset}
            etCm3={seg.etCm3}
            edCm3={seg.edCm3}
            mode="segmentation"
            contourType="t1ce-core"
            uploadedImageUrl={patient.uploadedScanUrl}
            label={`${mriSequence === 'T1' ? 'T1' : 'T1ce'} • ET/TC`}
          />
        </div>
        <div className="relative">
          <AxialMriCanvas
            sequence={mriSequence === 'T2' ? 'T2' : 'FLAIR'}
            sliceIndex={mriSliceIndex}
            tumorOffset={patient.tumor3dOffset}
            etCm3={seg.etCm3}
            edCm3={seg.edCm3}
            mode="segmentation"
            contourType="flair-edema"
            uploadedImageUrl={patient.uploadedScanUrl}
            label={`${mriSequence === 'T2' ? 'T2' : 'T2-FLAIR'} • ED`}
          />
        </div>
      </div>

      {/* Interactive Slice Slider */}
      <div className="mt-2 flex items-center gap-2">
        <span className="font-mono-hud text-[9.5px] text-cyan-300">
          SLICE {mriSliceIndex}/{seg.totalSlices}
        </span>
        <input
          type="range"
          min={15}
          max={seg.totalSlices - 15}
          value={mriSliceIndex}
          onChange={(e) => setMriSliceIndex(Number(e.target.value))}
          aria-label="Axial MRI Slice Slider"
          className="hud-slider flex-1"
        />
      </div>

      {/* Bottom 5-Column Volumetric Telemetry Readout Strip */}
      <div className="mt-2 grid grid-cols-5 gap-1 rounded-sm border border-cyan-500/25 bg-[#040e20]/90 p-1.5 text-center font-mono-hud">
        <div>
          <p className="text-[9px] text-slate-400">ET</p>
          <p className="text-[11px] font-bold text-[#FF2A6D]">
            {seg.etCm3.toFixed(1)} <span className="text-[8.5px]">cm³</span>
          </p>
        </div>
        <div>
          <p className="text-[9px] text-slate-400">TC</p>
          <p className="text-[11px] font-bold text-[#FF7B00]">
            {seg.tcCm3.toFixed(1)} <span className="text-[8.5px]">cm³</span>
          </p>
        </div>
        <div>
          <p className="text-[9px] text-slate-400">ED</p>
          <p className="text-[11px] font-bold text-[#FFD60A]">
            {seg.edCm3.toFixed(1)} <span className="text-[8.5px]">cm³</span>
          </p>
        </div>
        <div>
          <p className="text-[9px] text-slate-400">WT</p>
          <p className="text-[11px] font-bold text-[#00E5FF]">
            {seg.wtCm3.toFixed(1)} <span className="text-[8.5px]">cm³</span>
          </p>
        </div>
        <div>
          <p className="text-[9px] text-slate-400">Dice</p>
          <p className="text-[11px] font-bold text-emerald-400">
            {seg.diceScore.toFixed(3)}
          </p>
        </div>
      </div>
    </HudPanel>
  );
}
