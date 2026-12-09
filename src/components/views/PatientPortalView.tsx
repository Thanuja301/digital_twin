'use client';

import React from 'react';
import {
  Activity,
  Calendar,
  Download,
  HeartPulse,
  Pill,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Brain3DViewer } from '@/components/center/Brain3DViewer';
import { HudPanel } from '@/components/hud/HudPanel';
import { MedicationDosesPanel } from '@/components/meds/MedicationDosesPanel';
import { CareCompanionPanel } from '@/components/right/CareCompanionPanel';
import { SymptomTrackerPanel } from '@/components/symptoms/SymptomTrackerPanel';
import { CLINICIANS } from '@/data/cohortData';
import { playAudioSummary, stopAudioSummary } from '@/lib/audioTts';
import { downloadClinicalPdfReport } from '@/lib/pdfGenerator';
import { useTwinStore } from '@/store/useTwinStore';
import { cn } from '@/lib/utils';

export function PatientPortalView() {
  const {
    patients,
    activePatientId,
    activeClinicianId,
    patientPage,
    isAudioPlaying,
    setAudioPlaying,
  } = useTwinStore();

  const patient = patients[activePatientId] || Object.values(patients)[0];
  const clinician =
    CLINICIANS.find((c) => c.id === activeClinicianId) || CLINICIANS[0];

  const avgAdherence =
    patient.medications.reduce((acc, m) => acc + m.adherencePct, 0) /
    Math.max(1, patient.medications.length);

  const handleToggleAudio = async () => {
    if (isAudioPlaying) {
      stopAudioSummary();
      setAudioPlaying(false);
      return;
    }
    await playAudioSummary(
      patient.latestReport.plainLanguageSummary,
      () => setAudioPlaying(true),
      () => setAudioPlaying(false)
    );
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4">
      {/* Page 1: My Health Overview */}
      {patientPage === 'overview' && (
        <div className="space-y-4">
          <div
            className={cn(
              'flex flex-wrap items-center justify-between gap-3 rounded-sm border px-4 py-3 font-mono-hud',
              patient.rano.emergencyAlert
                ? 'animate-emergency-flash border-[#FF2A6D] bg-[#2a0715]/90'
                : 'border-[#00E5FF]/50 bg-[#06152c]/90 shadow-[0_0_15px_rgba(0,229,255,0.16)]'
            )}
          >
            <div>
              <p className="text-xs font-bold text-[#00E5FF]">
                PERSONAL DIGITAL TWIN STATUS — {patient.name.toUpperCase()} ({patient.mrn})
              </p>
              <p className="mt-0.5 text-[11px] text-slate-200">
                {patient.rano.classification} • {patient.treatmentPhase}
              </p>
            </div>
            <button
              type="button"
              onClick={() => downloadClinicalPdfReport(patient, clinician.name)}
              className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-3 py-1.5 text-[11px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30"
            >
              <Download className="h-3.5 w-3.5" />
              📥 Download Official Clinical Report (PDF)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <HudPanel title="TUMOR VOLUME (WHOLE)">
              <div className="flex items-center justify-between font-mono-hud">
                <div>
                  <p className="text-2xl font-bold text-[#00E5FF]">
                    {patient.segmentation.wtCm3.toFixed(1)} cm³
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Active Core (ET): {patient.segmentation.etCm3.toFixed(1)} cm³
                  </p>
                </div>
                <Activity className="h-8 w-8 text-[#00E5FF]/60" />
              </div>
            </HudPanel>

            <HudPanel title="MEDICATION ADHERENCE">
              <div className="flex items-center justify-between font-mono-hud">
                <div>
                  <p className="text-2xl font-bold text-emerald-400">
                    {avgAdherence.toFixed(1)}%
                  </p>
                  <p className="text-[10px] text-slate-400">
                    {patient.medications.length} active prescriptions
                  </p>
                </div>
                <Pill className="h-8 w-8 text-emerald-400/60" />
              </div>
            </HudPanel>

            <HudPanel title="RECENT SYMPTOMS">
              <div className="flex items-center justify-between font-mono-hud">
                <div>
                  <p className="text-2xl font-bold text-[#FF9100]">
                    {patient.symptomLogs.length} Logged
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Latest: {patient.symptomLogs[0]?.type || 'None'} (
                    {patient.symptomLogs[0]?.severity || 'Mild'})
                  </p>
                </div>
                <HeartPulse className="h-8 w-8 text-[#FF9100]/60" />
              </div>
            </HudPanel>

            <HudPanel title="NEXT CLINICAL VISIT">
              <div className="flex items-center justify-between font-mono-hud">
                <div>
                  <p className="text-xs font-bold text-white">
                    {patient.nextVisit}
                  </p>
                  <p className="mt-1 text-[10px] text-cyan-300">
                    Attending: {patient.assignedDoctorName || clinician.name}
                  </p>
                </div>
                <Calendar className="h-8 w-8 flex-shrink-0 text-cyan-400/60" />
              </div>
            </HudPanel>
          </div>

          <HudPanel
            title="MY LATEST SCAN REPORT (READ-ONLY)"
            headerRight={
              <button
                type="button"
                onClick={handleToggleAudio}
                className="flex items-center gap-1 rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-2.5 py-0.5 font-mono-hud text-[10px] font-bold text-[#00E5FF]"
              >
                {isAudioPlaying ? (
                  <>
                    <VolumeX className="h-3 w-3" /> Stop Audio Summary
                  </>
                ) : (
                  <>
                    <Volume2 className="h-3 w-3" /> 🔊 Listen to Audio Summary
                  </>
                )}
              </button>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-sm border border-cyan-500/25 bg-[#030b19] p-4">
                <p className="mb-2 font-mono-hud text-[10px] font-bold text-cyan-400">
                  CLINICAL / TECHNICAL RADIOLOGY FINDINGS
                </p>
                <p className="font-mono-hud text-xs leading-relaxed text-slate-300">
                  {patient.latestReport.technicalFindings}
                </p>
              </div>
              <div className="rounded-sm border border-emerald-400/35 bg-emerald-950/20 p-4">
                <p className="mb-2 font-mono-hud text-[10px] font-bold text-emerald-300">
                  PLAIN-LANGUAGE TRANSLATION (PATIENT-FRIENDLY)
                </p>
                <p className="text-sm leading-relaxed text-slate-100">
                  {patient.latestReport.plainLanguageSummary}
                </p>
              </div>
            </div>
          </HudPanel>
        </div>
      )}

      {/* Page 2: 3D Brain & Longitudinal Trends */}
      {patientPage === 'brain' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Brain3DViewer compact />
          </div>

          <div className="space-y-4 lg:col-span-6">
            <HudPanel title="TUMOR VOLUME TRAJECTORY (ET & WT cm³)">
              <div className="h-[220px] rounded-sm border border-cyan-500/20 bg-[#030b19] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={patient.timeline}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid stroke="rgba(0,229,255,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#041022',
                        border: '1px solid rgba(0,229,255,0.45)',
                        fontSize: '10px',
                      }}
                    />
                    <Line type="monotone" dataKey="wtCm3" name="Whole Tumor (cm³)" stroke="#00E5FF" strokeWidth={2} />
                    <Line type="monotone" dataKey="etCm3" name="Enhancing Core (cm³)" stroke="#FF2A6D" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </HudPanel>

            <HudPanel title="MEDICATION ADHERENCE HISTORY (%)">
              <div className="h-[200px] rounded-sm border border-cyan-500/20 bg-[#030b19] p-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={patient.timeline}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid stroke="rgba(0,229,255,0.08)" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <YAxis domain={[60, 100]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#041022',
                        border: '1px solid rgba(0,229,255,0.45)',
                        fontSize: '10px',
                      }}
                    />
                    <Bar dataKey="adherencePct" name="Adherence %" fill="#00E5FF" radius={[2, 2, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </HudPanel>
          </div>
        </div>
      )}

      {/* Page 3: Medications & Doses (with Dose Alarm Sign) */}
      {patientPage === 'medications' && (
        <MedicationDosesPanel canPrescribe={false} />
      )}

      {/* Page 4: Patient Symptom Logger (reflected to both Patient & Doctor) */}
      {patientPage === 'symptoms' && (
        <SymptomTrackerPanel viewerRole="patient" />
      )}

      {/* Page 5: Care Companion GPT Chatbot (Attending Report Writer Removed) */}
      {patientPage === 'chat' && (
        <CareCompanionPanel readOnlyPortal hideTelemetryStrip />
      )}
    </div>
  );
}
