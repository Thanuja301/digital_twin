'use client';

import React, { useEffect, useState } from 'react';
import { LoginGate } from '@/components/auth/LoginGate';
import { Brain3DViewer } from '@/components/center/Brain3DViewer';
import { AddPatientModal } from '@/components/hud/AddPatientModal';
import { HudFooter } from '@/components/hud/HudFooter';
import { HudHeader } from '@/components/hud/HudHeader';
import { MolecularProfilePanel } from '@/components/left/MolecularProfilePanel';
import { MriEvaluatorModal } from '@/components/left/MriEvaluatorModal';
import { MriSegmentationPanel } from '@/components/left/MriSegmentationPanel';
import { NeuralAttentionPanel } from '@/components/left/NeuralAttentionPanel';
import { AttendingReportModal } from '@/components/right/AttendingReportModal';
import { BiophysicalForecastingPanel } from '@/components/right/BiophysicalForecastingPanel';
import { CareCompanionPanel } from '@/components/right/CareCompanionPanel';
import { RanoPspGuardPanel } from '@/components/right/RanoPspGuardPanel';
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
    activeView,
    setActiveView,
    setUserRole,
    setActiveClinicianId,
    selectPatient,
    hydrateFromBackend,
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
      setActiveView('patient_portal');
    } else if (session.role === 'clinician') {
      setUserRole('clinician');
      if (session.clinicianId) setActiveClinicianId(session.clinicianId);
      if (activeView === 'patient_portal') setActiveView('workstation');
    }
  }, [session, activeView, setUserRole, selectPatient, setActiveView, setActiveClinicianId]);

  const handleAuthenticated = async (nextSession: AuthSession) => {
    // Immediately fetch strictly scoped records for this authenticated user
    try {
      const resp = await fetch('/api/patients');
      const data = await resp.json();
      if (data?.ok && Array.isArray(data.patients)) {
        hydrateFromBackend(data.patients, data.source || 'local-fallback');
      }
    } catch {
      // Fallback handled
    }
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
      {/* Subtle CRT / Cybernetic Scanlines Overlay */}
      <div className="hud-scanlines fixed inset-0 z-10" />

      {/* Top HUD Header, Role/Cohort Controls, Logout & Patient Telemetry Ribbon */}
      <HudHeader session={session} onLogout={handleLogout} />

      {/* Main Content Viewport — Strict RBAC: Doctors NEVER see Patient Portal; Patients ONLY see Read-Only Patient Portal */}
      <main className="relative z-20 flex-1">
        {session.role === 'clinician' && activeView === 'workstation' && (
          <div className="mx-auto grid max-w-[1920px] grid-cols-1 gap-2.5 p-2.5 lg:grid-cols-[26%_46%_28%]">
            <div className="flex flex-col gap-2.5">
              <MriSegmentationPanel />
              <NeuralAttentionPanel />
              <MolecularProfilePanel />
            </div>

            <div className="flex flex-col">
              <Brain3DViewer />
            </div>

            <div className="flex flex-col gap-2.5">
              <RanoPspGuardPanel />
              <BiophysicalForecastingPanel />
              <CareCompanionPanel />
            </div>
          </div>
        )}

        {session.role === 'clinician' && activeView === 'verification_hub' && (
          <VerificationHubView />
        )}

        {session.role === 'patient' && <PatientPortalView />}
      </main>

      {/* Clinician-Only Modals */}
      {session.role === 'clinician' && (
        <>
          <MriEvaluatorModal />
          <AttendingReportModal />
          <AddPatientModal />
        </>
      )}

      {/* Compliance & Clinical Disclaimer Footer */}
      <HudFooter />
    </div>
  );
}
