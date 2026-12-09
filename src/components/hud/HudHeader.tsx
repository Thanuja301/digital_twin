'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  Bell,
  BellRing,
  Brain,
  CheckCircle2,
  Cpu,
  Download,
  HeartPulse,
  LogOut,
  MessageSquare,
  Pill,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { AuthSession } from '@/lib/auth';
import { CLINICIANS } from '@/data/cohortData';
import { useTwinStore } from '@/store/useTwinStore';
import { downloadClinicalPdfReport } from '@/lib/pdfGenerator';
import { ClinicianPageId, PatientCohortId, PatientPageId } from '@/types/clinical';
import { cn } from '@/lib/utils';

interface HudHeaderProps {
  session?: AuthSession | null;
  onLogout?: () => void;
}

const CLINICIAN_PAGES: { id: ClinicianPageId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'Overview & 3D Brain', icon: <Brain className="h-3.5 w-3.5" /> },
  { id: 'mri', label: 'MRI & Grad-CAM', icon: <Cpu className="h-3.5 w-3.5" /> },
  { id: 'forecasting', label: 'Forecasting & RANO', icon: <Activity className="h-3.5 w-3.5" /> },
  { id: 'prescriptions', label: 'Prescriptions & Alerts', icon: <Pill className="h-3.5 w-3.5" /> },
  { id: 'companion', label: 'AI Companion & Reports', icon: <MessageSquare className="h-3.5 w-3.5" /> },
  { id: 'verification_hub', label: 'Verify Reports & Scans', icon: <ShieldCheck className="h-3.5 w-3.5" /> },
];

const PATIENT_PAGES: { id: PatientPageId; label: string; icon: React.ReactNode }[] = [
  { id: 'overview', label: 'My Health Overview', icon: <Activity className="h-3.5 w-3.5" /> },
  { id: 'brain', label: '3D Brain & Trends', icon: <Brain className="h-3.5 w-3.5" /> },
  { id: 'medications', label: 'Medications & Doses', icon: <Pill className="h-3.5 w-3.5" /> },
  { id: 'symptoms', label: 'Symptom Logger', icon: <HeartPulse className="h-3.5 w-3.5" /> },
  { id: 'chat', label: 'Care Companion Chat', icon: <MessageSquare className="h-3.5 w-3.5" /> },
];

export function HudHeader({ session, onLogout }: HudHeaderProps) {
  const {
    activeClinicianId,
    clinicianPage,
    setClinicianPage,
    patientPage,
    setPatientPage,
    activePatientId,
    selectPatient,
    patients,
    doctorAlerts,
    acknowledgeAlert,
  } = useTwinStore();

  const patientList = Object.values(patients);
  const patient = patients[activePatientId] || patientList[0];
  const clinician =
    CLINICIANS.find((c) => c.id === activeClinicianId) || CLINICIANS[0];

  const pendingAlerts = doctorAlerts.filter((a) => !a.acknowledged);
  const dueOrMissedMeds = patient
    ? patient.medications.filter((m) => m.status === 'Due' || m.status === 'Missed')
    : [];

  const handleDownloadPdf = async () => {
    if (!patient) return;
    await downloadClinicalPdfReport(
      patient,
      session?.role === 'clinician' ? session.displayName : clinician.name
    );
  };

  return (
    <header className="relative z-30 border-b border-cyan-400/25 bg-[#030712]/95 backdrop-blur-md">
      {/* Clean Top Header Bar — Strictly "HEALTHCARE COMPANION" without radar reticles/clutter */}
      <div className="relative mx-auto flex max-w-[1920px] items-center justify-between gap-3 px-4 py-2">
        <div className="flex items-center gap-2">
          {session && (
            <div className="flex items-center gap-2 rounded border border-emerald-400/40 bg-emerald-950/25 px-2.5 py-1 font-mono-hud text-[10px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="font-bold text-emerald-200">
                {session.displayName}
              </span>
              <span className="text-slate-400">
                ({session.role === 'admin'
                  ? 'ADMIN PORTAL'
                  : session.role === 'clinician'
                  ? `${session.emailOrMrn} • ${session.clinicianTitle || 'ATTENDING'}`
                  : `MRN ${session.patientMrn}`})
              </span>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="ml-1 inline-flex items-center gap-1 rounded-sm border border-rose-500/45 bg-rose-950/35 px-1.5 py-0.5 text-[9px] font-bold text-rose-200 hover:border-rose-400"
                >
                  <LogOut className="h-2.5 w-2.5" />
                  Logout
                </button>
              )}
            </div>
          )}
        </div>

        <h1 className="font-mono-hud hud-glow-text text-center text-base font-bold tracking-[0.22em] text-white sm:text-lg">
          HEALTHCARE COMPANION
        </h1>

        <div className="flex items-center gap-2">
          {/* Patient Dose Alarm Pill */}
          {session?.role === 'patient' && dueOrMissedMeds.length > 0 && (
            <button
              type="button"
              onClick={() => setPatientPage('medications')}
              className="animate-emergency-flash flex items-center gap-1.5 rounded-sm border border-[#FF9100] bg-[#FF9100]/20 px-2.5 py-1 font-mono-hud text-[10px] font-bold text-[#FF9100]"
            >
              <BellRing className="h-3.5 w-3.5 animate-bounce" />
              DOSE ALARM ({dueOrMissedMeds.length} NOT TAKEN)
            </button>
          )}

          {/* Doctor Critical Alert Bell */}
          {session?.role === 'clinician' && (
            <button
              type="button"
              onClick={() => setClinicianPage('prescriptions')}
              className={cn(
                'flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono-hud text-[10px] font-bold transition',
                pendingAlerts.length > 0
                  ? 'animate-emergency-flash border-[#FF2A6D] bg-[#FF2A6D]/20 text-[#FF2A6D]'
                  : 'border-cyan-500/30 bg-[#061326] text-slate-300'
              )}
            >
              <Bell className="h-3.5 w-3.5" />
              {pendingAlerts.length > 0
                ? `${pendingAlerts.length} CRITICAL ALERT${pendingAlerts.length > 1 ? 'S' : ''}`
                : 'ALERTS: 0'}
            </button>
          )}
        </div>
      </div>

      {/* Page-Style Navigation Bar + Cohort Controls (Admin has own portal bar; Doctor has NO Add Patient option) */}
      {session?.role !== 'admin' && (
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 border-t border-cyan-500/15 bg-[#040c1b]/90 px-3 py-1.5">
          {session?.role === 'clinician' ? (
            <nav className="flex flex-wrap items-center gap-1">
              {CLINICIAN_PAGES.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setClinicianPage(pg.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold transition',
                    clinicianPage === pg.id
                      ? 'border-[#00E5FF] bg-[#00E5FF]/18 text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.22)]'
                      : 'border-cyan-500/20 bg-[#061326]/70 text-slate-300 hover:border-cyan-400/50'
                  )}
                >
                  {pg.icon}
                  {pg.label}
                </button>
              ))}
            </nav>
          ) : (
            <nav className="flex flex-wrap items-center gap-1">
              {PATIENT_PAGES.map((pg) => (
                <button
                  key={pg.id}
                  type="button"
                  onClick={() => setPatientPage(pg.id)}
                  className={cn(
                    'flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold transition',
                    patientPage === pg.id
                      ? 'border-[#00E5FF] bg-[#00E5FF]/18 text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.22)]'
                      : 'border-cyan-500/20 bg-[#061326]/70 text-slate-300 hover:border-cyan-400/50'
                  )}
                >
                  {pg.icon}
                  {pg.label}
                </button>
              ))}
            </nav>
          )}

          {/* Right: Dynamic Cohort Selector (Clinician Only — Add Patient Removed per Admin RBAC) */}
          {session?.role === 'clinician' && (
            <div className="flex items-center gap-2 rounded border border-[#00E5FF]/45 bg-[#061326] px-2.5 py-1 shadow-[0_0_12px_rgba(0,229,255,0.12)]">
              <Users className="h-3.5 w-3.5 text-[#00E5FF]" />
              <span className="font-mono-hud text-[10px] font-bold tracking-wider text-[#00E5FF]">
                COHORT ({patientList.length}):
              </span>
              <select
                aria-label="Patient Cohort Selector"
                value={activePatientId}
                onChange={(e) => selectPatient(e.target.value as PatientCohortId)}
                className="bg-transparent font-mono-hud text-[11px] font-semibold text-white outline-none"
              >
                {patientList.map((p) => (
                  <option
                    key={p.mrn}
                    value={p.mrn}
                    className="bg-[#061326] text-slate-100"
                  >
                    Patient {p.mrn}: {p.name} (Age {p.age}, {p.shortDiagnosis})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      {/* Patient Telemetry Ribbon */}
      {session?.role !== 'admin' && patient && (
        <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 border-y border-[#00E5FF]/40 bg-gradient-to-r from-[#061326]/95 via-[#091e3a]/90 to-[#061326]/95 px-3 py-1.5 shadow-[0_0_18px_rgba(0,229,255,0.12)]">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-hud text-[11px] tracking-wide">
            <span>
              <span className="text-cyan-400/80">PATIENT:</span>{' '}
              <strong className="text-white uppercase">{patient.name}</strong>
            </span>
            <span className="text-cyan-500/50">|</span>
            <span>
              <span className="text-cyan-400/80">AGE:</span>{' '}
              <strong className="text-white">{patient.age}</strong>
            </span>
            <span className="text-cyan-500/50">|</span>
            <span>
              <span className="text-cyan-400/80">MRN:</span>{' '}
              <strong className="text-[#00E5FF]">{patient.mrn}</strong>
            </span>
            <span className="text-cyan-500/50">|</span>
            <span>
              <span className="text-cyan-400/80">DX:</span>{' '}
              <strong className="text-white">{patient.diagnosis}</strong>
            </span>
            <span className="text-cyan-500/50">|</span>
            <span>
              <span className="text-cyan-400/80">IDH:</span>{' '}
              <strong className="text-emerald-300">
                {patient.molecular.idhStatus.includes('MUTANT')
                  ? 'MUTANT'
                  : 'WILDTYPE'}
              </strong>{' '}
              <span className="text-cyan-400">•</span>{' '}
              <span className="text-cyan-400/80">MGMT:</span>{' '}
              <strong className="text-amber-300">
                {patient.molecular.mgmtStatus.includes('UNMETHYLATED')
                  ? 'UNMETHYLATED'
                  : 'METHYLATED'}
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold text-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.2)] transition hover:bg-[#00E5FF]/25"
            >
              <Download className="h-3.5 w-3.5" />
              📥 Download Official Clinical Report (PDF)
            </button>

            {session?.role === 'clinician' && (
              <button
                type="button"
                onClick={() => setClinicianPage('verification_hub')}
                className="flex items-center gap-1.5 rounded-sm border border-[#FF9100]/60 bg-[#FF9100]/15 px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold text-[#FF9100] shadow-[0_0_12px_rgba(255,145,0,0.18)] transition hover:bg-[#FF9100]/25"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                🛡️ Upload & Verify Reports
              </button>
            )}
          </div>
        </div>
      )}

      {/* Critical Patient Symptom Alert Notifications for Doctors */}
      {session?.role === 'clinician' && pendingAlerts.length > 0 && (
        <div className="animate-emergency-flash mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 border-b-2 bg-[#2a0715]/95 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-5 w-5 flex-shrink-0 animate-bounce text-[#FF2A6D]" />
            <div>
              <p className="font-mono-hud hud-red-glow text-xs font-bold tracking-wider text-[#FF2A6D]">
                CRITICAL PATIENT ALERT: {pendingAlerts[0].patientName} (MRN {pendingAlerts[0].mrn}) logged {pendingAlerts[0].severity.toUpperCase()} {pendingAlerts[0].symptomType.toUpperCase()}
              </p>
              <p className="font-mono-hud text-[10.5px] text-rose-200">
                {pendingAlerts[0].notes} • Logged at {pendingAlerts[0].timestamp}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 font-mono-hud text-[10px]">
            <button
              type="button"
              onClick={() => {
                selectPatient(pendingAlerts[0].mrn);
                setClinicianPage('prescriptions');
              }}
              className="rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-2.5 py-1 font-bold text-[#00E5FF]"
            >
              View Patient
            </button>
            <button
              type="button"
              onClick={() => acknowledgeAlert(pendingAlerts[0].id)}
              className="inline-flex items-center gap-1 rounded-sm border border-emerald-400/70 bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-300"
            >
              <CheckCircle2 className="h-3 w-3" />
              Acknowledge
            </button>
          </div>
        </div>
      )}

      {/* Dynamic STAT Emergency Clinical Banner */}
      {patient?.rano.emergencyAlert && (
        <div className="animate-emergency-flash mx-auto flex max-w-[1920px] items-center justify-between gap-3 border-b-2 bg-[#2a0715]/95 px-4 py-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="h-5 w-5 flex-shrink-0 animate-bounce text-[#FF2A6D]" />
            <div>
              <p className="font-mono-hud hud-red-glow text-xs font-bold tracking-wider text-[#FF2A6D]">
                {patient.rano.emergencyHeadline ||
                  'STAT EMERGENCY ESCALATION: CRITICAL NEUROLOGICAL ALERT'}
              </p>
              <p className="font-mono-hud text-[10.5px] text-rose-200">
                Activate immediate Neurosurgery STAT consult, IV Dexamethasone 10 mg bolus protocol, and emergency airway/ICP precautions.
              </p>
            </div>
          </div>
          <span className="rounded border border-[#FF2A6D] bg-[#FF2A6D]/25 px-2.5 py-1 font-mono-hud text-[10px] font-bold text-white">
            RED FLAG • STAT
          </span>
        </div>
      )}
    </header>
  );
}
