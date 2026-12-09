'use client';

import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, HeartPulse } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { HudPanel } from '@/components/hud/HudPanel';
import { useTwinStore } from '@/store/useTwinStore';
import { SymptomSeverity, SymptomType } from '@/types/clinical';
import { cn } from '@/lib/utils';

const SYMPTOMS: SymptomType[] = [
  'Headache',
  'Vision',
  'Seizure',
  'Fatigue',
  'Speech',
  'Motor',
];

export function SymptomTrackerPanel({
  viewerRole,
}: {
  viewerRole: 'patient' | 'clinician';
}) {
  const { patients, activePatientId, logSymptom } = useTwinStore();
  const patient = patients[activePatientId] || Object.values(patients)[0];

  const [selectedType, setSelectedType] = useState<SymptomType>('Headache');
  const [severity, setSeverity] = useState<SymptomSeverity>('Mild');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    logSymptom(selectedType, severity, notes.trim() || undefined);
    const isCritical =
      severity === 'Severe' ||
      selectedType === 'Seizure' ||
      (severity === 'Moderate' &&
        (selectedType === 'Speech' || selectedType === 'Motor' || selectedType === 'Vision'));

    setFeedback(
      isCritical
        ? `CRITICAL SYMPTOM LOGGED (${severity} ${selectedType}) — Attending doctor alert notification triggered immediately.`
        : `Logged ${severity} ${selectedType} — synced to both Patient & Doctor telemetry.`
    );
    setNotes('');
    setSubmitting(false);
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Left: Symptom Logger Form */}
      <div className="lg:col-span-6">
        <HudPanel
          title={
            viewerRole === 'patient'
              ? 'LOG MY SYMPTOMS (SYNCED TO MY DOCTOR)'
              : `PATIENT SYMPTOM ENTRY — ${patient.name.toUpperCase()}`
          }
          subtitle="Severe symptoms or seizures immediately send a critical alert notification to attending doctors"
        >
          <form onSubmit={handleSubmit} className="space-y-3 font-mono-hud text-[11px]">
            <div>
              <p className="mb-1.5 text-[10px] text-cyan-300">1. SELECT SYMPTOM TYPE</p>
              <div className="grid grid-cols-3 gap-2">
                {SYMPTOMS.map((sym) => (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setSelectedType(sym)}
                    className={cn(
                      'rounded-sm border py-2 text-[11px] font-bold transition',
                      selectedType === sym
                        ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                        : 'border-cyan-500/25 bg-[#030b19] text-slate-300 hover:border-cyan-400/50'
                    )}
                  >
                    {sym}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-[10px] text-cyan-300">2. SELECT SEVERITY LEVEL</p>
              <div className="grid grid-cols-3 gap-2">
                {(['Mild', 'Moderate', 'Severe'] as SymptomSeverity[]).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverity(sev)}
                    className={cn(
                      'rounded-sm border py-2 text-[11px] font-bold transition',
                      severity === sev
                        ? sev === 'Severe'
                          ? 'border-[#FF2A6D] bg-[#FF2A6D]/25 text-[#FF2A6D]'
                          : sev === 'Moderate'
                          ? 'border-[#FF9100] bg-[#FF9100]/25 text-[#FF9100]'
                          : 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                        : 'border-cyan-500/25 bg-[#030b19] text-slate-400'
                    )}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="text-[10px] text-cyan-300">3. SYMPTOM NOTES (OPTIONAL)</span>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Describe onset time, duration, or triggers..."
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#020814] p-2.5 text-white outline-none focus:border-[#00E5FF]"
              />
            </label>

            {(severity === 'Severe' || selectedType === 'Seizure') && (
              <div className="flex items-center gap-2 rounded-sm border border-[#FF2A6D]/60 bg-[#2a0715] px-3 py-2 text-[10.5px] text-rose-200">
                <AlertTriangle className="h-4 w-4 flex-shrink-0 text-[#FF2A6D]" />
                <span>
                  This entry is flagged as CRITICAL and will immediately notify your attending neuro-oncologist.
                </span>
              </div>
            )}

            {feedback && (
              <div className="flex items-center gap-2 rounded-sm border border-emerald-400/50 bg-emerald-950/30 px-3 py-2 text-[10.5px] text-emerald-200">
                <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-400" />
                <span>{feedback}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 py-2.5 font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30"
            >
              <HeartPulse className="h-4 w-4" />
              Submit Symptom Log
            </button>
          </form>
        </HudPanel>
      </div>

      {/* Right: Sparkline Trend + Timestamped History */}
      <div className="space-y-4 lg:col-span-6">
        <HudPanel title="7-DAY SYMPTOM WAVEFORM TREND">
          <div className="h-[180px] w-full rounded-sm border border-cyan-500/20 bg-[#030b19] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={patient.symptomSparkline}
                margin={{ top: 8, right: 10, left: -20, bottom: 0 }}
              >
                <CartesianGrid stroke="rgba(0,229,255,0.08)" strokeDasharray="3 3" />
                <XAxis dataKey="day" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <YAxis domain={[0, 10]} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#041022',
                    border: '1px solid rgba(0,229,255,0.45)',
                    fontSize: '10px',
                    fontFamily: 'monospace',
                  }}
                />
                <Line type="monotone" dataKey="Headache" stroke="#00E5FF" strokeWidth={2} />
                <Line type="monotone" dataKey="Seizure" stroke="#FF2A6D" strokeWidth={2} />
                <Line type="monotone" dataKey="Fatigue" stroke="#FFD60A" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </HudPanel>

        <HudPanel title="SHARED SYMPTOM HISTORY LOG">
          <div className="max-h-56 space-y-2 overflow-y-auto font-mono-hud text-[10.5px]">
            {patient.symptomLogs.map((log) => (
              <div
                key={log.id}
                className={cn(
                  'flex items-start justify-between gap-2 rounded-sm border p-2',
                  log.severity === 'Severe'
                    ? 'border-[#FF2A6D]/60 bg-[#2a0715]/70'
                    : log.severity === 'Moderate'
                    ? 'border-[#FF9100]/45 bg-[#1b1005]/70'
                    : 'border-cyan-500/25 bg-[#030b19]'
                )}
              >
                <div>
                  <span
                    className={cn(
                      'font-bold',
                      log.severity === 'Severe'
                        ? 'text-[#FF2A6D]'
                        : log.severity === 'Moderate'
                        ? 'text-[#FF9100]'
                        : 'text-[#00E5FF]'
                    )}
                  >
                    {log.type} ({log.severity})
                  </span>
                  <p className="mt-0.5 text-slate-300">{log.notes}</p>
                </div>
                <span className="flex-shrink-0 text-[9.5px] text-slate-400">
                  {log.timestamp}
                </span>
              </div>
            ))}
          </div>
        </HudPanel>
      </div>
    </div>
  );
}
