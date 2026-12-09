'use client';

import React, { useEffect, useState } from 'react';
import { Brain, CheckCircle2, RefreshCw, UploadCloud, X, Zap } from 'lucide-react';
import { AxialMriCanvas } from '@/components/left/AxialMriCanvas';
import { useTwinStore } from '@/store/useTwinStore';

interface TrainedDatasetMeta {
  trained_at: string;
  dataset: {
    total_images: number;
    tumor_positive_yes: number;
    tumor_negative_no: number;
    sample_yes_files: string[];
    sample_no_files: string[];
  };
  holdout_metrics: {
    accuracy: number;
    sensitivity: number;
    specificity: number;
    roc_auc: number;
    pr_auc: number;
  };
  nifti_volumes_0042?: Record<
    string,
    { filename: string; shape: number[]; voxel_spacing_mm: number[] }
  >;
}

export function MriEvaluatorModal() {
  const {
    isMriEvaluatorOpen,
    setMriEvaluatorOpen,
    patients,
    activePatientId,
    mriSequence,
    mriSliceIndex,
    setMriSliceIndex,
    gradCamOpacity,
    setGradCamOpacity,
    gradCamMode,
    syncCurrentScanToDb,
    applyUploadedMriToPatient,
  } = useTwinStore();

  const [syncedNotice, setSyncedNotice] = useState(false);
  const [trainedMeta, setTrainedMeta] = useState<TrainedDatasetMeta | null>(null);
  const [retraining, setRetraining] = useState(false);
  const [uploadingMri, setUploadingMri] = useState(false);
  const [uploadPredMsg, setUploadPredMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isMriEvaluatorOpen) return;
    fetch('/api/scans')
      .then((r) => r.json())
      .then((d) => {
        if (d?.ok && d?.holdout_metrics) setTrainedMeta(d);
      })
      .catch(() => null);
  }, [isMriEvaluatorOpen]);

  if (!isMriEvaluatorOpen) return null;

  const patient = patients[activePatientId];
  const seg = patient.segmentation;
  const metrics = seg.resnetMetrics;

  const handleSync = async () => {
    await syncCurrentScanToDb();
    setSyncedNotice(true);
    setTimeout(() => setSyncedNotice(false), 3000);
  };

  const handleRetrain = async () => {
    setRetraining(true);
    try {
      const resp = await fetch('/api/scans', { method: 'POST' });
      const data = await resp.json();
      if (data?.ok && data?.holdout_metrics) {
        setTrainedMeta(data);
      }
    } finally {
      setRetraining(false);
    }
  };

  const handleUploadMriFile = async (file: File) => {
    setUploadingMri(true);
    setUploadPredMsg(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mrn', patient.mrn);
      const resp = await fetch('/api/scans/upload', { method: 'POST', body: fd });
      const data = await resp.json();
      if (resp.ok && data.ok && data.patient) {
        applyUploadedMriToPatient(patient.mrn, data.patient);
        setUploadPredMsg(
          `Uploaded & Classified by BrainMriCNN: ${data.prediction.classification} (${data.prediction.tumorProbabilityPct}%)`
        );
      } else {
        setUploadPredMsg(data.error || 'Upload failed');
      }
    } catch {
      setUploadPredMsg('Upload failed');
    } finally {
      setUploadingMri(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-panel relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-sm border border-[#00E5FF]/60 p-4 shadow-[0_0_35px_rgba(0,229,255,0.28)]">
        {/* Header */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/25 pb-2.5">
          <div>
            <h2 className="font-mono-hud hud-glow-text text-sm font-bold tracking-[0.16em] text-[#00E5FF]">
              ▶ MULTI-VIEW MRI EVALUATOR (mri_evaluator) — {patient.name} ({patient.mrn})
            </h2>
            <p className="font-mono-hud text-[10.5px] text-slate-400">
              Simultaneous 3-View Diagnostic Inspection: Original MRI • Neural Attention Heatmap • Grad-CAM Anatomical Saliency
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMriEvaluatorOpen(false)}
            className="rounded-sm border border-cyan-500/35 bg-[#061326] p-1.5 text-slate-300 hover:border-cyan-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ResNet-18 Holdout Metrics Badge */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-emerald-400/35 bg-emerald-950/25 px-3 py-1.5 font-mono-hud text-[10.5px]">
          <span className="font-bold text-emerald-300">
            ResNet-18 Holdout Validation Metrics:
          </span>
          <div className="flex flex-wrap items-center gap-3 text-slate-200">
            <span>
              Accuracy: <strong className="text-[#00E5FF]">{metrics.accuracy}%</strong>
            </span>
            <span>|</span>
            <span>
              Sensitivity: <strong className="text-emerald-400">{metrics.sensitivity.toFixed(1)}%</strong>
            </span>
            <span>|</span>
            <span>
              Specificity: <strong className="text-amber-300">{metrics.specificity}%</strong>
            </span>
            <span>|</span>
            <span>
              ROC-AUC: <strong className="text-[#00E5FF]">{metrics.rocAuc}</strong>
            </span>
            <span>|</span>
            <span>
              PR-AUC: <strong className="text-[#00E5FF]">{metrics.prAuc}</strong>
            </span>
          </div>
        </div>

        {/* Simultaneous 3-View Side-by-Side Layout */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded-sm border border-cyan-500/30 bg-[#040d1d] p-2">
            <p className="mb-1.5 font-mono-hud text-[10.5px] font-bold text-cyan-300">
              1. ORIGINAL BRAIN MRI ({mriSequence})
            </p>
            <AxialMriCanvas
              sequence={mriSequence}
              sliceIndex={mriSliceIndex}
              tumorOffset={patient.tumor3dOffset}
              etCm3={seg.etCm3}
              edCm3={seg.edCm3}
              mode="original"
              uploadedImageUrl={patient.uploadedScanUrl}
              label={`SLICE ${mriSliceIndex}`}
            />
          </div>

          <div className="rounded-sm border border-cyan-500/30 bg-[#040d1d] p-2">
            <p className="mb-1.5 font-mono-hud text-[10.5px] font-bold text-[#FF9100]">
              2. NEURAL ATTENTION HEATMAP
            </p>
            <AxialMriCanvas
              sequence={mriSequence}
              sliceIndex={mriSliceIndex}
              tumorOffset={patient.tumor3dOffset}
              etCm3={seg.etCm3}
              edCm3={seg.edCm3}
              mode="heatmap"
              gradCamMode={gradCamMode}
              label="JET SALIENCY FIELD"
            />
          </div>

          <div className="rounded-sm border border-cyan-500/30 bg-[#040d1d] p-2">
            <p className="mb-1.5 font-mono-hud text-[10.5px] font-bold text-[#FF2A6D]">
              3. GRAD-CAM ANATOMICAL SALIENCY OVERLAY
            </p>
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
              label={`${patient.anatomicalLobe}`}
            />
          </div>
        </div>

        {/* Live Trained Dataset & NIfTI Artifact Telemetry (data/sample_scans + database/trained_models.json) */}
        {trainedMeta && (
          <div className="mt-3 rounded-sm border border-cyan-500/30 bg-[#040d1d] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono-hud text-[10px]">
              <div className="flex items-center gap-2">
                <Brain className="h-3.5 w-3.5 text-[#00E5FF]" />
                <span className="font-bold text-[#00E5FF]">
                  TRAINED LOCAL DATASET ({trainedMeta.dataset.total_images} MRI SCANS: {trainedMeta.dataset.tumor_positive_yes} YES / {trainedMeta.dataset.tumor_negative_no} NO)
                </span>
              </div>
              <div className="flex items-center gap-3 text-slate-300">
                <span>
                  PyTorch+Sklearn Holdout Acc:{' '}
                  <strong className="text-emerald-300">
                    {trainedMeta.holdout_metrics.accuracy}%
                  </strong>{' '}
                  (Sens {trainedMeta.holdout_metrics.sensitivity}%, AUC{' '}
                  {trainedMeta.holdout_metrics.roc_auc})
                </span>
                <button
                  type="button"
                  disabled={retraining}
                  onClick={handleRetrain}
                  className="inline-flex items-center gap-1 rounded-sm border border-[#FF9100]/60 bg-[#FF9100]/15 px-2 py-0.5 text-[9.5px] font-bold text-[#FF9100] hover:bg-[#FF9100]/25 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${retraining ? 'animate-spin' : ''}`} />
                  {retraining ? 'Training...' : 'Retrain on data/'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
              {trainedMeta.dataset.sample_yes_files.slice(0, 4).map((f) => (
                <div key={f} className="rounded-sm border border-[#FF2A6D]/40 bg-[#030712] p-1 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/scans?image=${encodeURIComponent(f)}`}
                    alt={f}
                    className="h-14 w-full rounded-sm object-cover"
                  />
                  <p className="mt-0.5 truncate font-mono-hud text-[8px] text-[#FF2A6D]">
                    TUMOR ({f.replace('yes/', '')})
                  </p>
                </div>
              ))}
              {trainedMeta.dataset.sample_no_files.slice(0, 4).map((f) => (
                <div key={f} className="rounded-sm border border-emerald-400/40 bg-[#030712] p-1 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/scans?image=${encodeURIComponent(f)}`}
                    alt={f}
                    className="h-14 w-full rounded-sm object-cover"
                  />
                  <p className="mt-0.5 truncate font-mono-hud text-[8px] text-emerald-300">
                    NORMAL ({f.replace('no/', '')})
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Controls & Sync Action */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-cyan-500/20 pt-3">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 font-mono-hud text-[10.5px] text-slate-300">
              <span>Slice ({mriSliceIndex}):</span>
              <input
                type="range"
                min={15}
                max={seg.totalSlices - 15}
                value={mriSliceIndex}
                onChange={(e) => setMriSliceIndex(Number(e.target.value))}
                className="hud-slider w-32"
              />
            </label>

            <label className="flex items-center gap-2 font-mono-hud text-[10.5px] text-slate-300">
              <span>Overlay Blend ({Math.round(gradCamOpacity * 100)}%):</span>
              <input
                type="range"
                min={0.15}
                max={1}
                step={0.05}
                value={gradCamOpacity}
                onChange={(e) => setGradCamOpacity(Number(e.target.value))}
                className="hud-slider w-32"
              />
            </label>
          </div>

          <div className="flex items-center gap-2">
            {uploadPredMsg && (
              <span className="font-mono-hud text-[10px] text-emerald-300">
                {uploadPredMsg}
              </span>
            )}
            {syncedNotice && (
              <span className="inline-flex items-center gap-1 font-mono-hud text-[10.5px] text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Synced to Digital Twin DB
              </span>
            )}
            <label className="flex cursor-pointer items-center gap-1.5 rounded-sm border border-emerald-400/70 bg-emerald-500/15 px-3 py-1.5 font-mono-hud text-[11px] font-bold text-emerald-300 transition hover:bg-emerald-500/25">
              <UploadCloud className="h-3.5 w-3.5" />
              {uploadingMri ? 'Running BrainMriCNN...' : '📤 Upload MRI Scan Image'}
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,.nii,.gz,image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadMriFile(f);
                  e.target.value = '';
                }}
              />
            </label>
            <button
              type="button"
              onClick={handleSync}
              className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-3 py-1.5 font-mono-hud text-[11px] font-bold text-[#00E5FF] shadow-[0_0_15px_rgba(0,229,255,0.28)] transition hover:bg-[#00E5FF]/30"
            >
              <Zap className="h-3.5 w-3.5" />
              ⚡ Sync Scan to Digital Twin DB
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
