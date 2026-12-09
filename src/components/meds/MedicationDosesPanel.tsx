'use client';

import React, { useState } from 'react';
import { BellRing, CheckCircle2, Clock, Pill, PlusCircle, ShieldAlert } from 'lucide-react';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';
import { MedicationStatus } from '@/types/clinical';
import { cn } from '@/lib/utils';

export function MedicationDosesPanel({
  canPrescribe = false,
}: {
  canPrescribe?: boolean;
}) {
  const {
    patients,
    activePatientId,
    toggleMedicationStatus,
    prescribeMedication,
  } = useTwinStore();

  const patient = patients[activePatientId] || Object.values(patients)[0];
  const dueOrMissed = patient.medications.filter(
    (m) => m.status === 'Due' || m.status === 'Missed'
  );

  const [medName, setMedName] = useState('');
  const [dosage, setDosage] = useState('');
  const [schedule, setSchedule] = useState('');
  const [instructions, setInstructions] = useState('');
  const [savingRx, setSavingRx] = useState(false);
  const [rxFeedback, setRxFeedback] = useState<string | null>(null);

  const handlePrescribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!medName.trim() || !dosage.trim() || !schedule.trim()) return;
    setSavingRx(true);
    setRxFeedback(null);
    const ok = await prescribeMedication({
      name: medName.trim(),
      dosage: dosage.trim(),
      schedule: schedule.trim(),
      instructions: instructions.trim() || undefined,
    });
    setSavingRx(false);
    if (ok) {
      setRxFeedback(`Prescribed ${medName.trim()} (${dosage.trim()}) — synced to ${patient.name}'s Medications & Doses page.`);
      setMedName('');
      setDosage('');
      setSchedule('');
      setInstructions('');
    } else {
      setRxFeedback('Failed to save prescription.');
    }
  };

  return (
    <div className="space-y-4">
      {/* Prominent Medicine Dose Alarm Sign when any dose is NOT taken (Due or Missed) */}
      {dueOrMissed.length > 0 && (
        <div className="animate-emergency-flash flex flex-wrap items-center justify-between gap-3 rounded-sm border-2 border-[#FF9100] bg-[#2a1504]/95 px-4 py-3 font-mono-hud">
          <div className="flex items-center gap-3">
            <BellRing className="h-6 w-6 flex-shrink-0 animate-bounce text-[#FF9100]" />
            <div>
              <p className="text-xs font-bold tracking-wider text-[#FF9100]">
                🔔 MEDICINE DOSE ALARM: {dueOrMissed.length} SCHEDULED DOSE{dueOrMissed.length > 1 ? 'S' : ''} NOT YET TAKEN
              </p>
              <p className="mt-0.5 text-[11px] text-amber-100">
                Pending: {dueOrMissed.map((m) => `${m.name} (${m.dosage} @ ${m.schedule})`).join(' • ')}
              </p>
            </div>
          </div>
          <span className="rounded-sm border border-[#FF9100] bg-[#FF9100]/25 px-2.5 py-1 text-[10px] font-bold text-white">
            ALARM ACTIVE
          </span>
        </div>
      )}

      {/* Medications & Doses List */}
      <HudPanel
        title={`ACTIVE MEDICATIONS & DOSAGE SCHEDULE — ${patient.name.toUpperCase()} (${patient.mrn})`}
        accent={dueOrMissed.length > 0 ? 'amber' : 'cyan'}
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {patient.medications.map((med) => {
            const unTaken = med.status === 'Due' || med.status === 'Missed';
            return (
              <div
                key={med.id}
                className={cn(
                  'rounded-sm border p-3 transition',
                  unTaken
                    ? 'border-[#FF9100]/75 bg-[#1b1005]/90 shadow-[0_0_16px_rgba(255,145,0,0.2)]'
                    : 'border-cyan-500/30 bg-[#040e20]/95'
                )}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono-hud">
                      {unTaken ? (
                        <BellRing className="h-4 w-4 animate-pulse text-[#FF9100]" />
                      ) : (
                        <Pill className="h-4 w-4 text-[#00E5FF]" />
                      )}
                      <h3 className="text-xs font-bold text-white">{med.name}</h3>
                    </div>
                    <p className="mt-1 font-mono-hud text-[11px] font-bold text-[#00E5FF]">
                      DOSE: {med.dosage}
                    </p>
                    <p className="mt-0.5 flex items-center gap-1 font-mono-hud text-[10px] text-slate-300">
                      <Clock className="h-3 w-3 text-cyan-400" />
                      SCHEDULE: {med.schedule}
                    </p>
                    {med.instructions && (
                      <p className="mt-1 text-[11px] text-slate-300">
                        Instructions: {med.instructions}
                      </p>
                    )}
                    {med.prescribedBy && (
                      <p className="mt-0.5 font-mono-hud text-[9.5px] text-emerald-300">
                        Prescribed by: {med.prescribedBy}
                      </p>
                    )}
                  </div>

                  {/* Dose Intake Controls */}
                  <div className="flex flex-col items-end gap-1.5 font-mono-hud">
                    <span className="text-[10px] font-bold text-cyan-300">
                      Adherence: {med.adherencePct.toFixed(1)}%
                    </span>
                    <div className="flex items-center gap-1">
                      {(['Taken', 'Due', 'Missed'] as MedicationStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => toggleMedicationStatus(med.id, st)}
                          className={cn(
                            'rounded-sm border px-2 py-1 text-[9.5px] font-bold transition',
                            med.status === st && st === 'Taken'
                              ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                              : med.status === st && st === 'Due'
                              ? 'border-[#FF9100] bg-[#FF9100]/25 text-[#FF9100]'
                              : med.status === st && st === 'Missed'
                              ? 'border-[#FF2A6D] bg-[#FF2A6D]/25 text-[#FF2A6D]'
                              : 'border-cyan-500/25 bg-[#030a18] text-slate-400 hover:text-white'
                          )}
                        >
                          {st === 'Taken' ? '✓ Taken' : st === 'Due' ? '⏰ Not Taken (Due)' : '✕ Missed'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#07152b]">
                  <div
                    className={cn(
                      'h-full rounded-full transition-all',
                      unTaken
                        ? 'bg-gradient-to-r from-[#FF9100] to-[#FFD60A]'
                        : 'bg-gradient-to-r from-[#0072FF] to-[#00E5FF]'
                    )}
                    style={{ width: `${med.adherencePct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </HudPanel>

      {/* Doctor-Only New Prescription Writer */}
      {canPrescribe && (
        <HudPanel
          title={`WRITE NEW PRESCRIPTION FOR ${patient.name.toUpperCase()} (${patient.mrn})`}
          subtitle="Authorized Attending Prescription Order — Instantly synced to patient's Medications & Doses page"
        >
          <form onSubmit={handlePrescribe} className="space-y-3 font-mono-hud text-[11px]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="block">
                <span className="text-[10px] text-cyan-300">MEDICATION NAME</span>
                <input
                  required
                  value={medName}
                  onChange={(e) => setMedName(e.target.value)}
                  placeholder="e.g. Levetiracetam (Keppra)"
                  className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-2 text-white outline-none focus:border-[#00E5FF]"
                />
              </label>

              <label className="block">
                <span className="text-[10px] text-cyan-300">DOSAGE & ROUTE</span>
                <input
                  required
                  value={dosage}
                  onChange={(e) => setDosage(e.target.value)}
                  placeholder="e.g. 500 mg PO BID"
                  className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-2 text-white outline-none focus:border-[#00E5FF]"
                />
              </label>

              <label className="block">
                <span className="text-[10px] text-cyan-300">SCHEDULE / TIMING</span>
                <input
                  required
                  value={schedule}
                  onChange={(e) => setSchedule(e.target.value)}
                  placeholder="e.g. 08:00 AM & 08:00 PM"
                  className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-2 text-white outline-none focus:border-[#00E5FF]"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[10px] text-cyan-300">PATIENT INSTRUCTIONS</span>
              <input
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="e.g. Take with food; do not skip evening dose."
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-2.5 py-2 text-white outline-none focus:border-[#00E5FF]"
              />
            </label>

            {rxFeedback && (
              <div className="flex items-center gap-2 rounded-sm border border-emerald-400/50 bg-emerald-950/25 px-3 py-2 text-emerald-200">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                <span>{rxFeedback}</span>
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-[10px] text-amber-300">
                <ShieldAlert className="h-3.5 w-3.5" />
                New prescriptions default to &ldquo;Due&rdquo; so the patient receives a dose alarm until taken.
              </span>
              <button
                type="submit"
                disabled={savingRx}
                className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-4 py-2 font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30 disabled:opacity-50"
              >
                <PlusCircle className="h-4 w-4" />
                {savingRx ? 'Prescribing...' : 'Issue Prescription to Patient'}
              </button>
            </div>
          </form>
        </HudPanel>
      )}
    </div>
  );
}
