'use client';

import React from 'react';
import {
  AlertTriangle,
  Download,
  LogOut,
  ShieldCheck,
  UserPlus,
  Users,
  Cpu,
} from 'lucide-react';
import { AuthSession } from '@/lib/auth';
import { CLINICIANS } from '@/data/cohortData';
import { useTwinStore } from '@/store/useTwinStore';
import { downloadClinicalPdfReport } from '@/lib/pdfGenerator';
import { PatientCohortId } from '@/types/clinical';
import { cn } from '@/lib/utils';

function RadarReticle({ side }: { side: 'left' | 'right' }) {
  return (
    <div
      className={cn(
        'pointer-events-none hidden lg:flex items-center gap-2',
        side === 'right' && 'flex-row-reverse'
      )}
    >
      {/* Circular Radar HUD Reticle */}
      <div className="relative h-12 w-12 flex-shrink-0">
        <svg viewBox="0 0 64 64" className="h-full w-full">
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="rgba(0,229,255,0.35)"
            strokeWidth="1"
            strokeDasharray="4 3"
            className="origin-center animate-radar-slow"
          />
          <circle
            cx="32"
            cy="32"
            r="20"
            fill="none"
            stroke="rgba(0,114,255,0.65)"
            strokeWidth="1.5"
            strokeDasharray="12 6"
            className="origin-center animate-radar-reverse"
          />
          <circle
            cx="32"
            cy="32"
            r="10"
            fill="rgba(0,229,255,0.08)"
            stroke="#00E5FF"
            strokeWidth="1"
          />
          <line x1="32" y1="2" x2="32" y2="12" stroke="#00E5FF" strokeWidth="1.2" />
          <line x1="32" y1="52" x2="32" y2="62" stroke="#00E5FF" strokeWidth="1.2" />
          <line x1="2" y1="32" x2="12" y2="32" stroke="#00E5FF" strokeWidth="1.2" />
          <line x1="52" y1="32" x2="62" y2="32" stroke="#00E5FF" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="2.5" fill="#00E5FF" />
        </svg>
      </div>

      {/* Angular Circuit Vents */}
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4].map((idx) => (
          <div
            key={idx}
            className={cn(
              'h-5 w-1.5 skew-x-[-24deg] border border-cyan-400/50 bg-cyan-400/20',
              side === 'right' && 'skew-x-[24deg]',
              idx === 1 && 'opacity-95',
              idx === 2 && 'opacity-75',
              idx === 3 && 'opacity-50',
              idx === 4 && 'opacity-30'
            )}
          />
        ))}
      </div>
    </div>
  );
}

interface HudHeaderProps {
  session?: AuthSession | null;
  onLogout?: () => void;
}

export function HudHeader({ session, onLogout }: HudHeaderProps) {
  const {
    userRole,
    activeClinicianId,
    setActiveClinicianId,
    activeView,
    setActiveView,
    activePatientId,
    selectPatient,
    patients,
    dbSyncStatus,
    setAddPatientModalOpen,
  } = useTwinStore();

  const patientList = Object.values(patients);
  const patient = patients[activePatientId] || patientList[0];
  const clinician =
    CLINICIANS.find((c) => c.id === activeClinicianId) || CLINICIANS[0];

  const subtitle =
    userRole === 'patient' || activeView === 'patient_portal'
      ? 'MULTIMODAL BRAIN DIGITAL TWIN - PATIENT PORTAL'
      : 'MULTIMODAL BRAIN DIGITAL TWIN - CLINICAL WORKSTATION';

  const handleDownloadPdf = async () => {
    await downloadClinicalPdfReport(patient, clinician.name);
  };

  return (
    <header className="relative z-30 border-b border-cyan-400/25 bg-[#030712]/95 backdrop-blur-md">
      {/* Top Angular HUD Header Bar */}
      <div className="relative mx-auto flex max-w-[1920px] items-center justify-between gap-3 px-3 pt-2 pb-1.5">
        <RadarReticle side="left" />

        {/* Centered Angular Title Bevel */}
        <div className="hud-header-bevel relative mx-auto flex flex-1 max-w-4xl flex-col items-center justify-center border-b-2 border-t border-cyan-400/50 bg-gradient-to-b from-[#081b36]/95 to-[#040d1d]/95 px-6 py-1.5 shadow-[0_0_25px_rgba(0,229,255,0.18)]">
          <h1 className="font-mono-hud hud-glow-text text-center text-sm font-bold tracking-[0.2em] text-white sm:text-base lg:text-lg">
            HEALTHCARE COMPANION <span className="text-[#00E5FF]">{"//"}</span>{' '}
            AI-POWERED CANCER CARE
          </h1>
          <p className="font-mono-hud text-center text-[10px] font-semibold tracking-[0.22em] text-[#00E5FF] sm:text-[11px]">
            {subtitle}
          </p>
          <div className="mt-1 flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-hud text-[9.5px] tracking-wider text-cyan-200/85">
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
              SYSTEM: ONLINE
            </span>
            <span className="text-cyan-500/60">•</span>
            <span>MONAI 3D SegResNet</span>
            <span className="text-cyan-500/60">•</span>
            <span>RANO 2.0 PROTOCOL</span>
            <span className="text-cyan-500/60">•</span>
            <span>GPT-4o COMPANION</span>
            <span className="text-cyan-500/60">•</span>
            <span className="text-[#00E5FF]">DB: {dbSyncStatus}</span>
          </div>
        </div>

        <RadarReticle side="right" />
      </div>

      {/* Role & Authentication Gate Bar (doctor_login & RBAC) + Navigation + Cohort Selector */}
      <div className="mx-auto flex max-w-[1920px] flex-wrap items-center justify-between gap-2 border-t border-cyan-500/15 bg-[#040c1b]/90 px-3 py-1.5">
        {/* Left: Active Auth Badge + Role Switch & Clinician Selector */}
        <div className="flex flex-wrap items-center gap-2">
          {session && (
            <div className="flex items-center gap-2 rounded border border-emerald-400/40 bg-emerald-950/25 px-2 py-1 font-mono-hud text-[10px]">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              <span className="font-bold text-emerald-200">
                {session.displayName}
              </span>
              <span className="text-slate-400">
                ({session.role === 'clinician' ? 'CLINICIAN' : `MRN ${session.patientMrn}`})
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

          {session?.role === 'clinician' && (
            <div className="flex items-center gap-1.5 rounded border border-[#0072FF]/45 bg-[#061326]/90 px-2 py-1">
              <span className="font-mono-hud text-[10px] text-cyan-400">
                STAFF LOGIN:
              </span>
              <select
                aria-label="Clinician Specialist Login"
                value={activeClinicianId}
                onChange={(e) => setActiveClinicianId(e.target.value)}
                className="bg-transparent font-mono-hud text-[10.5px] font-semibold text-white outline-none"
              >
                {CLINICIANS.map((doc) => (
                  <option
                    key={doc.id}
                    value={doc.id}
                    className="bg-[#061326] text-slate-100"
                  >
                    {doc.name} ({doc.title})
                  </option>
                ))}
              </select>
              <span className="hidden xl:inline rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono-hud text-[9px] text-cyan-300">
                {clinician.clearance}
              </span>
            </div>
          )}
        </div>

        {/* Center: Sub-View Navigation Tabs (Doctors ONLY see Workstation + Verification Hub; Patients ONLY see Read-Only Patient Portal) */}
        {session?.role === 'clinician' ? (
          <nav className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setActiveView('workstation')}
              className={cn(
                'flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold transition',
                activeView === 'workstation'
                  ? 'border-[#00E5FF] bg-[#00E5FF]/15 text-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.2)]'
                  : 'border-cyan-500/20 bg-[#061326]/70 text-slate-300 hover:border-cyan-400/50'
              )}
            >
              <Cpu className="h-3.5 w-3.5" />
              Unified Digital Twin Workstation
            </button>

            <button
              type="button"
              onClick={() => setActiveView('verification_hub')}
              className={cn(
                'flex items-center gap-1.5 rounded-sm border px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold transition',
                activeView === 'verification_hub'
                  ? 'border-[#FF9100] bg-[#FF9100]/15 text-[#FF9100] shadow-[0_0_10px_rgba(255,145,0,0.2)]'
                  : 'border-cyan-500/20 bg-[#061326]/70 text-slate-300 hover:border-amber-400/50'
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Clinical Document Verification Hub
            </button>
          </nav>
        ) : (
          <div className="font-mono-hud text-[10.5px] font-bold text-[#00E5FF]">
            READ-ONLY PATIENT PORTAL • SCOPED TO MRN {session?.patientMrn}
          </div>
        )}

        {/* Right: Dynamic Cohort Selector + Staff-Only Add New Patient Button */}
        {session?.role === 'clinician' && (
          <div className="flex flex-wrap items-center gap-2">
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

            <button
              type="button"
              onClick={() => setAddPatientModalOpen(true)}
              className="flex items-center gap-1 rounded-sm border border-emerald-400/60 bg-emerald-500/15 px-2.5 py-1 font-mono-hud text-[10.5px] font-bold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <UserPlus className="h-3.5 w-3.5" />
              + Add Patient
            </button>
          </div>
        )}
      </div>

      {/* Full-Width Patient Telemetry Ribbon */}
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

          {session?.role !== 'patient' && (
            <button
              type="button"
              onClick={() => setActiveView('verification_hub')}
              className="flex items-center gap-1.5 rounded-sm border border-[#FF9100]/60 bg-[#FF9100]/15 px-2.5 py-1 font-mono-hud text-[10.5px] font-semibold text-[#FF9100] shadow-[0_0_12px_rgba(255,145,0,0.18)] transition hover:bg-[#FF9100]/25"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              🛡️ Upload & Verify Reports
            </button>
          )}
        </div>
      </div>

      {/* Dynamic STAT Emergency Escalation Banner */}
      {patient.rano.emergencyAlert && (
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
