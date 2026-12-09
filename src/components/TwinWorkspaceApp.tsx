'use client';

import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2 } from 'lucide-react';
import { LoginGate } from '@/components/auth/LoginGate';
import { Brain3DViewer } from '@/components/center/Brain3DViewer';
import { HudFooter } from '@/components/hud/HudFooter';
import { HudHeader } from '@/components/hud/HudHeader';
import { HudPanel } from '@/components/hud/HudPanel';
import { MolecularProfilePanel } from '@/components/left/MolecularProfilePanel';
import { MriEvaluatorModal } from '@/components/left/MriEvaluatorModal';
import { MriSegmentationPanel } from '@/components/left/MriSegmentationPanel';
import { NeuralAttentionPanel } from '@/components/left/NeuralAttentionPanel';
import { MedicationDosesPanel } from '@/components/meds/MedicationDosesPanel';
import { AttendingReportModal } from '@/components/right/AttendingReportModal';
import { BiophysicalForecastingPanel } from '@/components/right/BiophysicalForecastingPanel';
import { CareCompanionPanel } from '@/components/right/CareCompanionPanel';
import { RanoPspGuardPanel } from '@/components/right/RanoPspGuardPanel';
import { SymptomTrackerPanel } from '@/components/symptoms/SymptomTrackerPanel';
import { AdminPortalView } from '@/components/views/AdminPortalView';
import { PatientPortalView } from '@/components/views/PatientPortalView';
import { VerificationHubView } from '@/components/views/VerificationHubView';
import { AuthSession } from '@/lib/auth';
import { useTwinStore } from '@/store/useTwinStore';
import { PatientProfile } from '@/types/clinical';

interface TwinWorkspaceAppProps {
  initialSession: AuthSession | null;
  initialPatients: PatientProfile[];
  initialDbSource: string;
}

export function TwinWorkspaceApp({
  initialSession,
  initialPatients,
  initialDbSource,
}: TwinWorkspaceAppProps) {
  const [session, setSession] = useState<AuthSession | null>(initialSession);

  const {
    clinicianPage,
    setClinicianPage,
    setUserRole,
    setActiveClinicianId,
    selectPatient,
    hydrateFromBackend,
    doctorAlerts,
    acknowledgeAlert,
    refreshTwinState,
  } = useTwinStore();

  useEffect(() => {
    if (initialPatients.length > 0) {
      hydrateFromBackend(initialPatients, initialDbSource);
    }
  }, [initialPatients, initialDbSource, hydrateFromBackend]);

  useEffect(() => {
    if (!session) return;
    if (session.role === 'patient' && session.patientMrn) {
      setUserRole('patient');
      selectPatient(session.patientMrn);
    } else if (session.role === 'clinician') {
      setUserRole('clinician');
      if (session.clinicianId) setActiveClinicianId(session.clinicianId);
      setClinicianPage('overview');
    } else if (session.role === 'admin') {
      setUserRole('admin');
    }

    if (session.role !== 'admin') {
      refreshTwinState(session.role);
    }
    const interval = setInterval(() => {
      if (session.role !== 'admin') refreshTwinState(session.role);
    }, 6000);
    return () => clearInterval(interval);
  }, [session, setUserRole, selectPatient, setActiveClinicianId, refreshTwinState]);

  const handleAuthenticated = async (nextSession: AuthSession) => {
    await refreshTwinState(nextSession.role);
    setSession(nextSession);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setSession(null);
  };

  if (!session) {
    return <LoginGate onAuthenticated={handleAuthenticated} />;
  }

  return (
    <div className="hud-grid-bg relative flex min-h-screen flex-col">
      <div className="hud-scanlines fixed inset-0 z-10" />

      {/* Top Clean Header, Page Navigation & Patient Telemetry Ribbon */}
      <HudHeader session={session} onLogout={handleLogout} />

      {/* Page-Style Content Viewport */}
      <main className="relative z-20 flex-1">
        {session.role === 'clinician' && (
          <div className="mx-auto max-w-7xl p-4">
            {/* Page 1: Overview & 3D Brain */}
            {clinicianPage === 'overview' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <Brain3DViewer />
                </div>
                <div className="space-y-4 lg:col-span-5">
                  <MolecularProfilePanel />
                  <RanoPspGuardPanel />
                </div>
              </div>
            )}

            {/* Page 2: MRI Segmentation & Grad-CAM */}
            {clinicianPage === 'mri' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <MriSegmentationPanel />
                <NeuralAttentionPanel />
              </div>
            )}

            {/* Page 3: Biophysical Forecasting & RANO */}
            {clinicianPage === 'forecasting' && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <RanoPspGuardPanel />
                </div>
                <div className="lg:col-span-7">
                  <BiophysicalForecastingPanel />
                </div>
              </div>
            )}

            {/* Page 4: Prescriptions, Critical Patient Alerts & Symptom Monitoring */}
            {clinicianPage === 'prescriptions' && (
              <div className="space-y-4">
                <HudPanel
                  title="DOCTOR CRITICAL SYMPTOM ALERTS INBOX"
                  accent={doctorAlerts.some((a) => !a.acknowledged) ? 'red' : 'cyan'}
                >
                  {doctorAlerts.length === 0 ? (
                    <p className="font-mono-hud text-xs text-slate-400">
                      No critical patient symptom alerts at this time.
                    </p>
                  ) : (
                    <div className="space-y-2 font-mono-hud text-xs">
                      {doctorAlerts.map((al) => (
                        <div
                          key={al.id}
                          className={`flex flex-wrap items-center justify-between gap-2 rounded-sm border p-2.5 ${al.acknowledged
                            ? 'border-cyan-500/20 bg-[#030b19] text-slate-400'
                            : 'border-[#FF2A6D] bg-[#2a0715]/80 text-white'
                            }`}
                        >
                          <div className="flex items-center gap-2">
                            <BellRing
                              className={`h-4 w-4 ${al.acknowledged ? 'text-slate-500' : 'text-[#FF2A6D]'
                                }`}
                            />
                            <div>
                              <p className="font-bold">
                                {al.patientName} (MRN {al.mrn}) — {al.severity} {al.symptomType}
                              </p>
                              <p className="text-[10.5px] text-slate-300">
                                {al.notes} • {al.timestamp}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 text-[10px]">
                            <button
                              type="button"
                              onClick={() => selectPatient(al.mrn)}
                              className="rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-2 py-1 font-bold text-[#00E5FF]"
                            >
                              Select Patient
                            </button>
                            {!al.acknowledged ? (
                              <button
                                type="button"
                                onClick={() => acknowledgeAlert(al.id)}
                                className="inline-flex items-center gap-1 rounded-sm border border-emerald-400/60 bg-emerald-500/20 px-2 py-1 font-bold text-emerald-300"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                Acknowledge
                              </button>
                            ) : (
                              <span className="text-emerald-400">✓ Acknowledged</span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </HudPanel>

                <MedicationDosesPanel canPrescribe />
                <SymptomTrackerPanel viewerRole="clinician" />
              </div>
            )}

            {/* Page 5: AI Care Companion & Attending Reports */}
            {clinicianPage === 'companion' && (
              <CareCompanionPanel hideTelemetryStrip />
            )}

            {/* Page 6: Clinical Document & MRI Verification Hub */}
            {clinicianPage === 'verification_hub' && <VerificationHubView />}
          </div>
        )}

        {session.role === 'patient' && <PatientPortalView />}

        {session.role === 'admin' && <AdminPortalView />}
      </main>

      {/* Clinician-Only Modals (Add Patient Modal Removed from Doctor View) */}
      {session.role === 'clinician' && (
        <>
          <MriEvaluatorModal />
          <AttendingReportModal />
        </>
      )}

      <HudFooter />
    </div>
  );
}
