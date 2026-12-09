'use client';

import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  ShieldCheck,
  Stethoscope,
  UserPlus,
  Users,
} from 'lucide-react';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';
import { DoctorAccount, PatientProfile } from '@/types/clinical';
import { cn } from '@/lib/utils';

export function AdminPortalView() {
  const { hydrateFromBackend } = useTwinStore();
  const [tab, setTab] = useState<'doctors' | 'patients'>('doctors');

  const [doctors, setDoctors] = useState<DoctorAccount[]>([]);
  const [patients, setPatients] = useState<PatientProfile[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Doctor create/edit form state
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [docName, setDocName] = useState('');
  const [docEmail, setDocEmail] = useState('');
  const [docPassword, setDocPassword] = useState('neuro2026');
  const [docTitle, setDocTitle] = useState('Attending Neuro-Oncologist');
  const [docSpecialty, setDocSpecialty] = useState('Neuro-Oncology & Digital Twin');
  const [docClearance, setDocClearance] = useState('LEVEL-4 ATTENDING');

  // Patient create/edit form state
  const [editingPatMrn, setEditingPatMrn] = useState<string | null>(null);
  const [patMrn, setPatMrn] = useState('0045-LF');
  const [patName, setPatName] = useState('');
  const [patAge, setPatAge] = useState(42);
  const [patGender, setPatGender] = useState<'Female' | 'Male' | 'Other'>('Female');
  const [patDiagnosis, setPatDiagnosis] = useState('Astrocytoma Grade 3 (Left Frontal)');
  const [patLobe, setPatLobe] = useState('LEFT FRONTAL LOBE');
  const [patStage, setPatStage] = useState('Active Chemoradiation');
  const [patKps, setPatKps] = useState(80);
  const [patPin, setPatPin] = useState('2026');
  const [patNextVisit, setPatNextVisit] = useState('Dec 22, 2026 • 10:00 AM');
  const [patAssignedDoc, setPatAssignedDoc] = useState('Dr. Aris Thorne');

  const loadAdminData = async () => {
    try {
      const [dRes, pRes] = await Promise.all([
        fetch('/api/admin/doctors').then((r) => r.json()),
        fetch('/api/admin/patients').then((r) => r.json()),
      ]);
      if (dRes?.ok && Array.isArray(dRes.doctors)) setDoctors(dRes.doctors);
      if (pRes?.ok && Array.isArray(pRes.patients)) {
        setPatients(pRes.patients);
        hydrateFromBackend(pRes.patients, pRes.source || 'local-fallback');
      }
    } catch {
      // Ignored
    }
  };

  useEffect(() => {
    loadAdminData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetDoctorForm = () => {
    setEditingDocId(null);
    setDocName('');
    setDocEmail('');
    setDocPassword('neuro2026');
    setDocTitle('Attending Neuro-Oncologist');
    setDocSpecialty('Neuro-Oncology & Digital Twin');
    setDocClearance('LEVEL-4 ATTENDING');
  };

  const startEditDoctor = (d: DoctorAccount) => {
    setEditingDocId(d.id);
    setDocName(d.name);
    setDocEmail(d.email);
    setDocPassword(d.password);
    setDocTitle(d.title);
    setDocSpecialty(d.specialty);
    setDocClearance(d.clearance);
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleSaveDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const method = editingDocId ? 'PATCH' : 'POST';
    const body = editingDocId
      ? {
          id: editingDocId,
          name: docName,
          email: docEmail,
          password: docPassword,
          title: docTitle,
          specialty: docSpecialty,
          clearance: docClearance,
        }
      : {
          name: docName,
          email: docEmail,
          password: docPassword,
          title: docTitle,
          specialty: docSpecialty,
          clearance: docClearance,
        };

    const resp = await fetch('/api/admin/doctors', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      setErrorMsg(data.error || 'Failed to save doctor.');
      return;
    }
    setDoctors(data.doctors);
    setStatusMsg(
      editingDocId
        ? `Updated doctor ${data.doctor.name} (${data.doctor.email}). Changes are active on Login Gate immediately.`
        : `Created new doctor ${data.doctor.name} (${data.doctor.email}).`
    );
    resetDoctorForm();
  };

  const resetPatientForm = () => {
    setEditingPatMrn(null);
    setPatMrn(`00${45 + patients.length}-LF`);
    setPatName('');
    setPatAge(42);
    setPatGender('Female');
    setPatDiagnosis('Astrocytoma Grade 3 (Left Frontal)');
    setPatLobe('LEFT FRONTAL LOBE');
    setPatStage('Active Chemoradiation');
    setPatKps(80);
    setPatPin('2026');
    setPatNextVisit('Dec 22, 2026 • 10:00 AM');
    setPatAssignedDoc(doctors[0]?.name || 'Dr. Aris Thorne');
  };

  const startEditPatient = (p: PatientProfile) => {
    setEditingPatMrn(p.mrn);
    setPatMrn(p.mrn);
    setPatName(p.name);
    setPatAge(p.age);
    setPatDiagnosis(p.shortDiagnosis || p.diagnosis);
    setPatLobe(p.anatomicalLobe);
    setPatStage(p.treatmentPhase);
    setPatKps(p.kps);
    setPatPin(p.accessPin || '2026');
    setPatNextVisit(p.nextVisit);
    setPatAssignedDoc(p.assignedDoctorName || doctors[0]?.name || 'Dr. Aris Thorne');
    setStatusMsg(null);
    setErrorMsg(null);
  };

  const handleSavePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const method = editingPatMrn ? 'PATCH' : 'POST';
    const payload = editingPatMrn
      ? {
          mrn: editingPatMrn,
          name: patName,
          age: Number(patAge),
          diagnosis: patDiagnosis,
          anatomicalLobe: patLobe,
          treatmentPhase: patStage,
          kps: Number(patKps),
          nextVisit: patNextVisit,
          accessPin: patPin,
          assignedDoctorName: patAssignedDoc,
        }
      : {
          mrn: patMrn,
          name: patName,
          age: Number(patAge),
          gender: patGender,
          diagnosis: patDiagnosis,
          anatomicalLobe: patLobe,
          treatmentPhase: patStage,
          kps: Number(patKps),
          accessPin: patPin,
        };

    const resp = await fetch('/api/admin/patients', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      setErrorMsg(data.error || 'Failed to save patient.');
      return;
    }
    setPatients(data.patients);
    hydrateFromBackend(data.patients, data.persistenceMode || 'local-fallback');
    setStatusMsg(
      editingPatMrn
        ? `Updated patient ${data.patient.name} (MRN ${data.patient.mrn}).`
        : `Added new patient ${data.patient.name} (MRN ${data.patient.mrn}). Visible to all doctors.`
    );
    resetPatientForm();
  };

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4">
      {/* Admin Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-sm border border-[#FF9100]/55 bg-[#1b1005]/90 px-4 py-3 font-mono-hud">
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="h-5 w-5 text-[#FF9100]" />
          <div>
            <p className="text-xs font-bold tracking-wider text-[#FF9100]">
              SYSTEM ADMINISTRATOR PORTAL — DOCTORS & PATIENTS DIRECTORY
            </p>
            <p className="text-[10.5px] text-amber-100/80">
              Only the Administrator can create or edit Doctor accounts and Patient records.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('doctors')}
            className={cn(
              'flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-bold transition',
              tab === 'doctors'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-300'
            )}
          >
            <Stethoscope className="h-3.5 w-3.5" />
            Manage Doctors ({doctors.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('patients')}
            className={cn(
              'flex items-center gap-1.5 rounded-sm border px-3 py-1.5 text-xs font-bold transition',
              tab === 'patients'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-300'
            )}
          >
            <Users className="h-3.5 w-3.5" />
            Manage Patients ({patients.length})
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-sm border border-emerald-400/60 bg-emerald-950/30 px-4 py-2 font-mono-hud text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-sm border border-[#FF2A6D] bg-[#2a0715] px-4 py-2 font-mono-hud text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: DOCTORS MANAGEMENT */}
      {tab === 'doctors' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <HudPanel title="AUTHORIZED DOCTORS REGISTRY">
              <div className="space-y-2.5 font-mono-hud text-xs">
                {doctors.map((d) => (
                  <div
                    key={d.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-cyan-500/25 bg-[#030b19] p-3"
                  >
                    <div>
                      <p className="font-bold text-white">{d.name}</p>
                      <p className="text-[10.5px] text-[#00E5FF]">
                        {d.email} • Password: <span className="text-amber-300">{d.password}</span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {d.title} • {d.specialty} • {d.clearance}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditDoctor(d)}
                      className="flex items-center gap-1 rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-2.5 py-1 text-[10.5px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit Doctor
                    </button>
                  </div>
                ))}
              </div>
            </HudPanel>
          </div>

          <div className="lg:col-span-5">
            <HudPanel
              title={editingDocId ? 'EDIT DOCTOR CREDENTIALS & PROFILE' : 'CREATE NEW DOCTOR ACCOUNT'}
              accent="amber"
            >
              <form onSubmit={handleSaveDoctor} className="space-y-2.5 font-mono-hud text-[11px]">
                <label className="block">
                  <span className="text-[10px] text-cyan-300">DOCTOR FULL NAME</span>
                  <input
                    required
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="Dr. Kavya Rao"
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">LOGIN EMAIL</span>
                  <input
                    type="email"
                    required
                    value={docEmail}
                    onChange={(e) => setDocEmail(e.target.value)}
                    placeholder="dr.kavya@neurotwin.ai"
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">LOGIN PASSWORD</span>
                  <input
                    required
                    value={docPassword}
                    onChange={(e) => setDocPassword(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">CLINICAL TITLE</span>
                  <input
                    required
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">SPECIALTY</span>
                  <input
                    required
                    value={docSpecialty}
                    onChange={(e) => setDocSpecialty(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">CLEARANCE BADGE</span>
                  <input
                    required
                    value={docClearance}
                    onChange={(e) => setDocClearance(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
                  />
                </label>

                <div className="flex justify-end gap-2 pt-2">
                  {editingDocId && (
                    <button
                      type="button"
                      onClick={resetDoctorForm}
                      className="rounded-sm border border-slate-600 px-3 py-1.5 text-slate-300"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-4 py-1.5 font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {editingDocId ? 'Update Doctor' : 'Create Doctor'}
                  </button>
                </div>
              </form>
            </HudPanel>
          </div>
        </div>
      )}

      {/* TAB 2: PATIENTS MANAGEMENT */}
      {tab === 'patients' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <HudPanel title="REGISTERED PATIENTS DIRECTORY">
              <div className="space-y-2.5 font-mono-hud text-xs">
                {patients.map((p) => (
                  <div
                    key={p.mrn}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-sm border border-cyan-500/25 bg-[#030b19] p-3"
                  >
                    <div>
                      <p className="font-bold text-white">
                        {p.name} <span className="text-[#00E5FF]">(MRN {p.mrn})</span>
                      </p>
                      <p className="text-[10.5px] text-slate-300">
                        Age {p.age} • {p.shortDiagnosis} • KPS {p.kps}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {p.treatmentPhase} • PIN: <span className="text-amber-300">{p.accessPin || '2026'}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEditPatient(p)}
                      className="flex items-center gap-1 rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-2.5 py-1 text-[10.5px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit Patient
                    </button>
                  </div>
                ))}
              </div>
            </HudPanel>
          </div>

          <div className="lg:col-span-5">
            <HudPanel
              title={editingPatMrn ? `EDIT PATIENT (${editingPatMrn})` : 'CREATE NEW PATIENT RECORD'}
              accent="amber"
            >
              <form onSubmit={handleSavePatient} className="space-y-2.5 font-mono-hud text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">MRN ID</span>
                    <input
                      required
                      disabled={Boolean(editingPatMrn)}
                      value={patMrn}
                      onChange={(e) => setPatMrn(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none disabled:opacity-60"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">PORTAL ACCESS PIN</span>
                    <input
                      required
                      value={patPin}
                      onChange={(e) => setPatPin(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <label className="col-span-2 block">
                    <span className="text-[10px] text-cyan-300">PATIENT FULL NAME</span>
                    <input
                      required
                      value={patName}
                      onChange={(e) => setPatName(e.target.value)}
                      placeholder="e.g. Aarav Mehta"
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">AGE</span>
                    <input
                      type="number"
                      required
                      min={1}
                      max={120}
                      value={patAge}
                      onChange={(e) => setPatAge(Number(e.target.value))}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">DIAGNOSIS</span>
                  <input
                    required
                    value={patDiagnosis}
                    onChange={(e) => setPatDiagnosis(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2">
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">ANATOMICAL LOBE</span>
                    <select
                      value={patLobe}
                      onChange={(e) => setPatLobe(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2 py-1.5 text-white outline-none"
                    >
                      <option value="LEFT TEMPORAL LOBE">LEFT TEMPORAL LOBE</option>
                      <option value="LEFT FRONTAL LOBE">LEFT FRONTAL LOBE</option>
                      <option value="RIGHT FRONTAL LOBE">RIGHT FRONTAL LOBE</option>
                      <option value="RIGHT PARIETAL LOBE">RIGHT PARIETAL LOBE</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">KPS SCORE</span>
                    <input
                      type="number"
                      min={10}
                      max={100}
                      step={10}
                      value={patKps}
                      onChange={(e) => setPatKps(Number(e.target.value))}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="text-[10px] text-cyan-300">TREATMENT PHASE</span>
                  <input
                    required
                    value={patStage}
                    onChange={(e) => setPatStage(e.target.value)}
                    className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                  />
                </label>

                {editingPatMrn && (
                  <label className="block">
                    <span className="text-[10px] text-cyan-300">NEXT CLINICAL VISIT</span>
                    <input
                      value={patNextVisit}
                      onChange={(e) => setPatNextVisit(e.target.value)}
                      className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-1.5 text-white outline-none"
                    />
                  </label>
                )}

                <div className="flex justify-end gap-2 pt-2">
                  {editingPatMrn && (
                    <button
                      type="button"
                      onClick={resetPatientForm}
                      className="rounded-sm border border-slate-600 px-3 py-1.5 text-slate-300"
                    >
                      Cancel Edit
                    </button>
                  )}
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-4 py-1.5 font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    {editingPatMrn ? 'Update Patient' : 'Create Patient'}
                  </button>
                </div>
              </form>
            </HudPanel>
          </div>
        </div>
      )}
    </div>
  );
}
