'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  Brain,
  CheckCircle2,
  FileText,
  ShieldAlert,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { HudPanel } from '@/components/hud/HudPanel';
import { SAMPLE_CLINICAL_SCENARIOS, SampleScenario } from '@/data/cohortData';
import {
  DocumentVerificationOutcome,
  verifyAndAnalyzeClinicalDocument,
} from '@/lib/reportAnalyzer';
import { useTwinStore } from '@/store/useTwinStore';
import { cn } from '@/lib/utils';

interface MriUploadAnalysis {
  filename: string;
  uploadedScanUrl: string;
  prediction: {
    tumorDetected: boolean;
    tumorProbabilityPct: number;
    normalConfidencePct?: number;
    classification: string;
    estimatedVolumetrics: {
      etCm3: number;
      tcCm3: number;
      edCm3: number;
      wtCm3: number;
    };
  };
}

function isMriImageFile(file: File): boolean {
  const lower = file.name.toLowerCase();
  return (
    file.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|bmp|tif|tiff|gif|nii|nii\.gz)$/.test(lower)
  );
}

export function VerificationHubView() {
  const {
    patients,
    activePatientId,
    applyVerifiedDocument,
    applyUploadedMriToPatient,
    setActiveView,
    setClinicianPage,
  } = useTwinStore();
  const patient = patients[activePatientId];

  const [scenarios, setScenarios] = useState<SampleScenario[]>(
    SAMPLE_CLINICAL_SCENARIOS
  );
  const [sampleSource, setSampleSource] = useState('data/sample_reports');
  const [filename, setFilename] = useState(
    SAMPLE_CLINICAL_SCENARIOS[0].filename
  );
  const [reportText, setReportText] = useState(
    SAMPLE_CLINICAL_SCENARIOS[0].content
  );
  const [isDragging, setIsDragging] = useState(false);
  const [result, setResult] = useState<DocumentVerificationOutcome | null>(
    null
  );
  const [mriResult, setMriResult] = useState<MriUploadAnalysis | null>(null);
  const [stagedMriFile, setStagedMriFile] = useState<File | null>(null);

  const [isVerifying, setIsVerifying] = useState(false);

  useEffect(() => {
    fetch('/api/reports/samples')
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && Array.isArray(data.scenarios) && data.scenarios.length > 0) {
          setScenarios(data.scenarios);
          setSampleSource(data.source || 'data/sample_reports');
          setFilename(data.scenarios[0].filename);
          setReportText(data.scenarios[0].content);
        }
      })
      .catch(() => null);
  }, []);

  const uploadAndAnalyzeMri = async (file: File) => {
    setIsVerifying(true);
    setResult(null);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('mrn', patient.mrn);
      const resp = await fetch('/api/scans/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await resp.json();
      if (resp.ok && data.ok && data.patient) {
        applyUploadedMriToPatient(patient.mrn, data.patient);
        setMriResult({
          filename: file.name,
          uploadedScanUrl: data.uploadedScanUrl,
          prediction: data.prediction,
        });
      } else {
        setResult({
          accepted: false,
          rejectionReason: data.error || `Failed to process MRI file "${file.name}".`,
          guidance:
            'Ensure the file is a valid brain MRI scan (.jpg, .jpeg, .png, .webp, .tif, .nii, .nii.gz).',
          detectedType: 'MRI Upload Error',
          ranoClassification: 'Error',
          triageLevel: 'MODERATE',
          triageLabel: 'Error',
          emergencyAlert: false,
          extractedMetrics: {},
          entities: [],
          plainLanguageSummary: '',
        });
      }
    } catch {
      setResult({
        accepted: false,
        rejectionReason: 'Network error while uploading MRI scan.',
        guidance: 'Retry uploading the MRI image.',
        detectedType: 'MRI Upload Error',
        ranoClassification: 'Error',
        triageLevel: 'MODERATE',
        triageLabel: 'Error',
        emergencyAlert: false,
        extractedMetrics: {},
        entities: [],
        plainLanguageSummary: '',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleFile = async (file: File) => {
    setFilename(file.name);
    setResult(null);
    setMriResult(null);

    if (isMriImageFile(file)) {
      setStagedMriFile(file);
      setReportText(
        `[MRI SCAN STAGED FOR PYTORCH BrainMriCNN INFERENCE]\nFilename: ${file.name}\nSize: ${(file.size / 1024).toFixed(1)} KB\nTarget Patient: ${patient.name} (${patient.mrn})\n\nAnalyzing image automatically or click "🚀 Run Uploaded Reports" to run CNN classification...`
      );
      await uploadAndAnalyzeMri(file);
      return;
    }

    setStagedMriFile(null);
    const text = await file.text();
    setReportText(text);
  };

  const handleRunReports = async () => {
    if (stagedMriFile) {
      await uploadAndAnalyzeMri(stagedMriFile);
      return;
    }
    setMriResult(null);
    setIsVerifying(true);
    try {
      const resp = await fetch('/api/reports/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mrn: patient.mrn,
          filename,
          rawText: reportText,
          persistToTwin: true,
        }),
      });
      const data = await resp.json();
      if (data?.outcome) {
        setResult(data.outcome);
        if (data.outcome.accepted) {
          applyVerifiedDocument(reportText, data.outcome);
        }
        return;
      }
    } catch {
      // Fallback to local verification analyzer
    } finally {
      setIsVerifying(false);
    }

    const outcome = verifyAndAnalyzeClinicalDocument(reportText, filename);
    setResult(outcome);
    if (outcome.accepted) {
      applyVerifiedDocument(reportText, outcome);
    }
  };

  const loadInvalidTestSample = () => {
    setFilename('software_engineer_resume_2026.txt');
    setReportText(
      'CURRICULUM VITAE\nName: Alex Rivera\nWork Experience: Senior Full Stack Software Engineer, Bachelor of Science in Computer Science.\nInvoice #4821 — Bill To: TechCorp — Subtotal: $1,200.00 — Certificate of Completion.'
    );
    setStagedMriFile(null);
    setMriResult(null);
    setResult(null);
  };

  return (
    <div className="mx-auto max-w-[1920px] space-y-3 p-3">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Uploader & Sample Scenarios (7 cols) */}
        <div className="lg:col-span-7 space-y-3">
          <HudPanel
            title="STRICT CLINICAL DOCUMENT VERIFICATION HUB (report_verification_hub)"
            subtitle={`Target Twin Cohort: ${patient.name} (${patient.mrn}) • Radiology (Brain MRI, CT, PET) & Neuro-Pathology Only`}
          >
            {/* Drag and Drop Uploader */}
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) handleFile(dropped);
              }}
              className={cn(
                'flex cursor-pointer flex-col items-center justify-center rounded-sm border-2 border-dashed p-5 text-center transition',
                isDragging
                  ? 'border-[#00E5FF] bg-[#00E5FF]/15'
                  : 'border-cyan-500/35 bg-[#030b19]/90 hover:border-[#00E5FF]/70'
              )}
            >
              <UploadCloud className="mb-2 h-8 w-8 text-[#00E5FF]" />
              <p className="font-mono-hud text-xs font-bold text-white">
                Drag & Drop Radiology Report (.txt/.md) OR Brain MRI Scan (.jpg/.png/.webp/.nii.gz)
              </p>
              <p className="mt-1 font-mono-hud text-[10px] text-slate-400">
                Supports Reports & Brain MRI Images • Active file:{' '}
                <span className="text-[#00E5FF]">{filename}</span>
              </p>
              <input
                type="file"
                accept=".txt,.md,.json,.csv,.pdf,.jpg,.jpeg,.png,.webp,.bmp,.tif,.tiff,.nii,.gz,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = '';
                }}
              />
            </label>

            {/* One-Click Sample Loader for 4 Standard Clinical Scenarios */}
            <div className="mt-3">
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono-hud text-[10px] font-bold text-cyan-300">
                  ONE-CLICK STANDARD CLINICAL SCENARIOS ({sampleSource}):
                </span>
                <button
                  type="button"
                  onClick={loadInvalidTestSample}
                  className="rounded-sm border border-rose-500/40 bg-rose-950/25 px-2 py-0.5 font-mono-hud text-[9.5px] text-rose-300 hover:border-rose-400"
                >
                  Test Non-Medical Rejection (Resume/Invoice)
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {scenarios.map((sc) => (
                  <button
                    key={sc.filename}
                    type="button"
                    onClick={() => {
                      setFilename(sc.filename);
                      setReportText(sc.content);
                      setStagedMriFile(null);
                      setMriResult(null);
                      setResult(null);
                    }}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-sm border px-2.5 py-2 text-left font-mono-hud transition',
                      filename === sc.filename
                        ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-white'
                        : 'border-cyan-500/25 bg-[#040e20] text-slate-300 hover:border-cyan-400/60'
                    )}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[10.5px] font-bold">
                        {sc.label}
                      </p>
                      <p className="truncate text-[9px] text-slate-400">
                        {sc.filename}
                      </p>
                    </div>
                    <span
                      className={cn(
                        'flex-shrink-0 rounded px-1.5 py-0.5 text-[8.5px] font-bold',
                        sc.badge.includes('CRITICAL')
                          ? 'bg-[#FF2A6D]/25 text-[#FF2A6D]'
                          : sc.badge.includes('HIGH')
                            ? 'bg-[#FF9100]/25 text-[#FF9100]'
                            : sc.badge.includes('MILD')
                              ? 'bg-emerald-500/25 text-emerald-300'
                              : 'bg-cyan-500/25 text-cyan-300'
                      )}
                    >
                      {sc.badge}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Report Payload Editor */}
            <div className="mt-3">
              <label className="mb-1 flex items-center gap-1.5 font-mono-hud text-[10px] font-bold text-cyan-300">
                <FileText className="h-3.5 w-3.5" />
                CLINICAL DOCUMENT PAYLOAD PREVIEW
              </label>
              <textarea
                rows={8}
                value={reportText}
                onChange={(e) => setReportText(e.target.value)}
                className="w-full rounded-sm border border-cyan-500/35 bg-[#020814] p-2.5 font-mono-hud text-[11px] leading-relaxed text-slate-100 outline-none focus:border-[#00E5FF]"
              />
            </div>

            {/* Primary Action Button — Standardized Exact Label */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono-hud text-[10px] text-slate-400">
                Strict Validation Gate blocks resumes, invoices, diplomas & non-medical certificates.
              </span>
              <button
                type="button"
                disabled={isVerifying}
                onClick={handleRunReports}
                className="rounded-sm border border-[#00E5FF] bg-gradient-to-r from-[#0072FF]/60 to-[#00E5FF]/35 px-5 py-2 font-mono-hud text-xs font-bold tracking-wider text-white shadow-[0_0_20px_rgba(0,229,255,0.35)] transition hover:brightness-125 disabled:opacity-60"
              >
                {isVerifying ? '⏳ Verifying Report...' : '🚀 Run Uploaded Reports'}
              </button>
            </div>
          </HudPanel>
        </div>

        {/* Right: Verification Gate Output & Bio_ClinicalBERT Telemetry (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <HudPanel
            title="VERIFICATION GATE & DIGITAL TWIN INGESTION"
            accent={
              result && !result.accepted
                ? 'red'
                : result?.emergencyAlert
                  ? 'red'
                  : 'cyan'
            }
          >
            {mriResult ? (
              <div className="space-y-3 font-mono-hud">
                <div
                  className={cn(
                    'rounded-sm border p-3',
                    mriResult.prediction.tumorDetected
                      ? 'border-[#FF2A6D]/70 bg-[#2a0715]/85'
                      : 'border-emerald-400/60 bg-emerald-950/25'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={cn(
                        'inline-flex items-center gap-1.5 text-xs font-bold',
                        mriResult.prediction.tumorDetected
                          ? 'text-[#FF2A6D]'
                          : 'text-emerald-300'
                      )}
                    >
                      <Brain className="h-4 w-4" />
                      {mriResult.prediction.tumorDetected
                        ? `LESION DETECTED (${mriResult.filename})`
                        : `NORMAL / HEALTHY SCAN (${mriResult.filename})`}
                    </span>
                    <span className="rounded bg-black/40 px-2 py-0.5 text-[9.5px] font-bold text-[#00E5FF]">
                      {mriResult.prediction.tumorDetected
                        ? `${mriResult.prediction.tumorProbabilityPct}% TUMOR CONF`
                        : `${mriResult.prediction.normalConfidencePct ??
                        (100 - mriResult.prediction.tumorProbabilityPct).toFixed(2)
                        }% HEALTHY CONF`}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-white">
                    {mriResult.prediction.classification}
                  </p>
                </div>

                <div className="flex justify-center rounded-sm border border-cyan-500/30 bg-[#020814] p-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mriResult.uploadedScanUrl}
                    alt={mriResult.filename}
                    className="max-h-52 rounded-sm object-contain"
                  />
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">ET</p>
                    <p className="text-xs font-bold text-[#FF2A6D]">
                      {mriResult.prediction.estimatedVolumetrics.etCm3} cm³
                    </p>
                  </div>
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">TC</p>
                    <p className="text-xs font-bold text-[#FF7B00]">
                      {mriResult.prediction.estimatedVolumetrics.tcCm3} cm³
                    </p>
                  </div>
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">ED</p>
                    <p className="text-xs font-bold text-[#FFD60A]">
                      {mriResult.prediction.estimatedVolumetrics.edCm3} cm³
                    </p>
                  </div>
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">WT</p>
                    <p className="text-xs font-bold text-[#00E5FF]">
                      {mriResult.prediction.estimatedVolumetrics.wtCm3} cm³
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('workstation');
                    setClinicianPage('mri');
                  }}
                  className="w-full rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 py-2 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25"
                >
                  View Uploaded MRI in MRI & Grad-CAM Page →
                </button>
              </div>
            ) : !result ? (
              <div className="flex min-h-[420px] flex-col items-center justify-center text-center font-mono-hud">
                <ShieldCheck className="mb-3 h-12 w-12 text-cyan-400/60" />
                <p className="text-xs font-bold text-cyan-200">
                  AWAITING VERIFICATION RUN
                </p>
                <p className="mt-1 max-w-sm text-[10.5px] text-slate-400">
                  Select one of the 4 clinical scenarios or drop a Radiology / Pathology file, then click{' '}
                  <strong className="text-[#00E5FF]">
                    🚀 Run Uploaded Reports
                  </strong>{' '}
                  to validate, extract entities, and sync with the Patient Digital Twin.
                </p>
              </div>
            ) : !result.accepted ? (
              <div className="space-y-3 font-mono-hud">
                <div className="rounded-sm border-2 border-[#FF2A6D] bg-[#2a0715]/90 p-3">
                  <div className="flex items-center gap-2 text-[#FF2A6D]">
                    <AlertOctagon className="h-5 w-5" />
                    <h3 className="text-xs font-bold tracking-wider">
                      DOCUMENT REJECTED BY STRICT VERIFICATION GATE
                    </h3>
                  </div>
                  <p className="mt-2 text-[11px] text-rose-100">
                    {result.rejectionReason}
                  </p>
                </div>

                <div className="rounded-sm border border-amber-400/40 bg-[#051226] p-3">
                  <p className="text-[10px] font-bold text-[#FF9100]">
                    CLINICAL GUIDANCE:
                  </p>
                  <p className="mt-1 text-[11px] text-slate-200">
                    {result.guidance}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 font-mono-hud">
                <div
                  className={cn(
                    'rounded-sm border p-3',
                    result.emergencyAlert
                      ? 'animate-emergency-flash border-[#FF2A6D] bg-[#2a0715]/90'
                      : 'border-emerald-400/50 bg-emerald-950/25'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white">
                      {result.emergencyAlert ? (
                        <ShieldAlert className="h-4 w-4 text-[#FF2A6D]" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      )}
                      {result.detectedType}
                    </span>
                    <span className="rounded bg-black/40 px-2 py-0.5 text-[9.5px] font-bold text-[#00E5FF]">
                      {result.triageLabel}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] font-bold text-amber-300">
                    {result.ranoClassification}
                  </p>
                </div>

                {/* Extracted Metrics */}
                <div className="grid grid-cols-3 gap-2">
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">rCBV Perfusion</p>
                    <p className="text-xs font-bold text-[#00E5FF]">
                      {result.extractedMetrics.rcbv ??
                        patient.rano.rcbvPerfusion}
                    </p>
                  </div>
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">ET Volume</p>
                    <p className="text-xs font-bold text-[#FF2A6D]">
                      {result.extractedMetrics.etCm3 ??
                        patient.segmentation.etCm3}{' '}
                      cm³
                    </p>
                  </div>
                  <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2">
                    <p className="text-[9px] text-slate-400">Whole Tumor</p>
                    <p className="text-xs font-bold text-amber-300">
                      {result.extractedMetrics.wtCm3 ??
                        patient.segmentation.wtCm3}{' '}
                      cm³
                    </p>
                  </div>
                </div>

                {/* Bio_ClinicalBERT Entities */}
                <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2.5">
                  <p className="mb-1.5 text-[9.5px] font-bold text-[#00E5FF]">
                    Bio_ClinicalBERT EXTRACTED ENTITIES:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {result.entities.map((ent, idx) => (
                      <span
                        key={idx}
                        className="rounded-sm border border-cyan-400/40 bg-cyan-500/10 px-2 py-0.5 text-[9.5px] text-cyan-100"
                      >
                        [{ent.label}] {ent.text}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Plain-Language Summary */}
                <div className="rounded-sm border border-cyan-500/25 bg-[#040e20] p-2.5">
                  <p className="mb-1 text-[9.5px] font-bold text-emerald-300">
                    PLAIN-LANGUAGE PATIENT TRANSLATION:
                  </p>
                  <p className="font-sans text-xs leading-relaxed text-slate-200">
                    {result.plainLanguageSummary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setActiveView('workstation');
                    setClinicianPage('overview');
                  }}
                  className="w-full rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 py-2 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25"
                >
                  View Updated Telemetry in Digital Twin Overview →
                </button>
              </div>
            )}
          </HudPanel>
        </div>
      </div>
    </div>
  );
}
