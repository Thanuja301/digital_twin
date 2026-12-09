'use client';

import React, { useState } from 'react';
import { UserPlus, X } from 'lucide-react';
import { useTwinStore } from '@/store/useTwinStore';

export function AddPatientModal() {
  const {
    isAddPatientModalOpen,
    setAddPatientModalOpen,
    addPatientToStore,
  } = useTwinStore();

  const [mrn, setMrn] = useState('0045-LF');
  const [name, setName] = useState('');
  const [age, setAge] = useState(46);
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other'>('Female');
  const [diagnosis, setDiagnosis] = useState('Astrocytoma Grade 3 (Left Frontal)');
  const [anatomicalLobe, setAnatomicalLobe] = useState('LEFT FRONTAL LOBE');
  const [idhStatus, setIdhStatus] = useState<'IDH1 R132H MUTANT' | 'IDH-WILDTYPE'>('IDH1 R132H MUTANT');
  const [mgmtMethylationPct, setMgmtMethylationPct] = useState(64.5);
  const [codeletion1p19q, setCodeletion1p19q] = useState<'1p/19q NON-CODELETED' | '1p/19q CODELETED'>('1p/19q NON-CODELETED');
  const [kps, setKps] = useState(80);
  const [etCm3, setEtCm3] = useState(14.2);
  const [tcCm3, setTcCm3] = useState(19.5);
  const [edCm3, setEdCm3] = useState(26.0);
  const [rcbvPerfusion, setRcbvPerfusion] = useState(1.36);
  const [accessPin, setAccessPin] = useState('2026');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!isAddPatientModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const resp = await fetch('/api/patients/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mrn: mrn.trim(),
          name: name.trim(),
          age: Number(age),
          gender,
          diagnosis: diagnosis.trim(),
          anatomicalLobe: anatomicalLobe.trim(),
          kps: Number(kps),
          idhStatus,
          mgmtMethylationPct: Number(mgmtMethylationPct),
          codeletion1p19q,
          etCm3: Number(etCm3),
          tcCm3: Number(tcCm3),
          edCm3: Number(edCm3),
          rcbvPerfusion: Number(rcbvPerfusion),
          accessPin: accessPin.trim() || '2026',
        }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Failed to register patient.');
        return;
      }
      addPatientToStore(data.patient);
      setAddPatientModalOpen(false);
    } catch {
      setError('Unable to reach hospital registry API.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-2xl rounded-sm border border-[#00E5FF]/60 p-4 shadow-[0_0_35px_rgba(0,229,255,0.28)]">
        <div className="mb-3 flex items-center justify-between border-b border-cyan-500/25 pb-2">
          <div>
            <h2 className="font-mono-hud flex items-center gap-2 text-sm font-bold tracking-[0.14em] text-[#00E5FF]">
              <UserPlus className="h-4 w-4" />
              REGISTER NEW PATIENT TO DIGITAL TWIN COHORT
            </h2>
            <p className="font-mono-hud text-[10px] text-slate-400">
              Authorized Hospital Staff Only • Visible to all Doctors • Scoped Patient Portal Login Enabled
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAddPatientModalOpen(false)}
            className="rounded-sm border border-cyan-500/35 bg-[#061326] p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 font-mono-hud text-[11px]">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="block">
              <span className="text-[10px] text-cyan-300">MRN ID</span>
              <input
                required
                value={mrn}
                onChange={(e) => setMrn(e.target.value)}
                placeholder="0045-LF"
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[10px] text-cyan-300">PATIENT FULL NAME</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Mehta"
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none focus:border-[#00E5FF]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] text-cyan-300">AGE</span>
              <input
                type="number"
                required
                min={1}
                max={120}
                value={age}
                onChange={(e) => setAge(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">GENDER</span>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Female' | 'Male' | 'Other')}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1.5 text-white outline-none"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">KPS SCORE</span>
              <input
                type="number"
                min={10}
                max={100}
                step={10}
                value={kps}
                onChange={(e) => setKps(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">PORTAL PIN</span>
              <input
                required
                value={accessPin}
                onChange={(e) => setAccessPin(e.target.value)}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="text-[10px] text-cyan-300">DIAGNOSIS</span>
              <input
                required
                value={diagnosis}
                onChange={(e) => setDiagnosis(e.target.value)}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">ANATOMICAL LOBE</span>
              <select
                value={anatomicalLobe}
                onChange={(e) => setAnatomicalLobe(e.target.value)}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1.5 text-white outline-none"
              >
                <option value="LEFT TEMPORAL LOBE">LEFT TEMPORAL LOBE</option>
                <option value="LEFT FRONTAL LOBE">LEFT FRONTAL LOBE</option>
                <option value="RIGHT FRONTAL LOBE">RIGHT FRONTAL LOBE</option>
                <option value="RIGHT PARIETAL LOBE">RIGHT PARIETAL LOBE</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <label className="block">
              <span className="text-[10px] text-cyan-300">IDH STATUS</span>
              <select
                value={idhStatus}
                onChange={(e) => setIdhStatus(e.target.value as 'IDH1 R132H MUTANT' | 'IDH-WILDTYPE')}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1.5 text-white outline-none"
              >
                <option value="IDH1 R132H MUTANT">IDH1 R132H MUTANT</option>
                <option value="IDH-WILDTYPE">IDH-WILDTYPE</option>
              </select>
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">MGMT METHYLATION (%)</span>
              <input
                type="number"
                step="0.1"
                min={0}
                max={100}
                value={mgmtMethylationPct}
                onChange={(e) => setMgmtMethylationPct(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-cyan-300">1p/19q STATUS</span>
              <select
                value={codeletion1p19q}
                onChange={(e) => setCodeletion1p19q(e.target.value as '1p/19q NON-CODELETED' | '1p/19q CODELETED')}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1.5 text-white outline-none"
              >
                <option value="1p/19q NON-CODELETED">1p/19q NON-CODELETED</option>
                <option value="1p/19q CODELETED">1p/19q CODELETED</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <label className="block">
              <span className="text-[10px] text-[#FF2A6D]">ET (cm³)</span>
              <input
                type="number"
                step="0.1"
                value={etCm3}
                onChange={(e) => setEtCm3(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[#FF7B00]">TC (cm³)</span>
              <input
                type="number"
                step="0.1"
                value={tcCm3}
                onChange={(e) => setTcCm3(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[#FFD60A]">ED (cm³)</span>
              <input
                type="number"
                step="0.1"
                value={edCm3}
                onChange={(e) => setEdCm3(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1 text-white outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[10px] text-[#00E5FF]">rCBV Perfusion</span>
              <input
                type="number"
                step="0.01"
                value={rcbvPerfusion}
                onChange={(e) => setRcbvPerfusion(Number(e.target.value))}
                className="mt-1 w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2 py-1 text-white outline-none"
              />
            </label>
          </div>

          {error && (
            <div className="rounded-sm border border-[#FF2A6D] bg-[#2a0715] px-3 py-1.5 text-rose-200">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-cyan-500/20 pt-3">
            <button
              type="button"
              onClick={() => setAddPatientModalOpen(false)}
              className="rounded-sm border border-slate-600 px-3 py-1.5 text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-sm border border-[#00E5FF] bg-[#00E5FF]/20 px-4 py-1.5 font-bold text-[#00E5FF] hover:bg-[#00E5FF]/30 disabled:opacity-60"
            >
              {saving ? 'Registering...' : '✅ Save Patient to Digital Twin DB'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
