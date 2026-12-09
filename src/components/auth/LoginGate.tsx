'use client';

import React, { useEffect, useState } from 'react';
import {
  KeyRound,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  User,
  Zap,
} from 'lucide-react';
import { AuthSession } from '@/lib/auth';
import { CLINICIANS } from '@/data/cohortData';
import { UserRole } from '@/types/clinical';
import { cn } from '@/lib/utils';

interface LoginGateProps {
  onAuthenticated: (session: AuthSession) => void;
}

interface PublicDoctorCard {
  id: string;
  name: string;
  email: string;
  title: string;
  clearance: string;
}

interface PublicPatientCard {
  mrn: string;
  name: string;
  shortDiagnosis: string;
}

export function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [role, setRole] = useState<UserRole>('clinician');
  const [identifier, setIdentifier] = useState('dr.thorne@neurotwin.ai');
  const [secret, setSecret] = useState('neuro2026');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const [doctors, setDoctors] = useState<PublicDoctorCard[]>(
    CLINICIANS.map((c) => ({
      id: c.id,
      name: c.name,
      email:
        c.id === 'dr-thorne'
          ? 'dr.thorne@neurotwin.ai'
          : c.id === 'dr-rostova'
          ? 'dr.rostova@neurotwin.ai'
          : 'dr.vance@neurotwin.ai',
      title: c.title,
      clearance: c.clearance,
    }))
  );
  const [patients, setPatients] = useState<PublicPatientCard[]>([
    { mrn: '0042-LT', name: 'V. Thanuja', shortDiagnosis: 'Left Temporal HGG' },
    { mrn: '0043-RF', name: 'Marcus Chen', shortDiagnosis: 'Right Frontal GBM' },
    { mrn: '0044-RP', name: 'Priya Sharma', shortDiagnosis: 'Right Parietal Oligo' },
  ]);

  useEffect(() => {
    fetch('/api/doctors')
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok) {
          if (Array.isArray(data.doctors) && data.doctors.length > 0) {
            setDoctors(data.doctors);
          }
          if (Array.isArray(data.patients) && data.patients.length > 0) {
            setPatients(data.patients);
          }
        }
      })
      .catch(() => null);
  }, []);

  const submitLogin = async (payload: {
    role: UserRole;
    identifier: string;
    secret?: string;
    quickLogin?: boolean;
  }) => {
    setError(null);
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setError(data.error || 'Authentication failed.');
        return;
      }
      onAuthenticated(data.session);
    } catch {
      setError('Unable to reach authentication service.');
    } finally {
      setLoading(false);
    }
  };

  const switchRole = (nextRole: UserRole) => {
    setRole(nextRole);
    setError(null);
    if (nextRole === 'clinician') {
      setIdentifier(doctors[0]?.email || 'dr.thorne@neurotwin.ai');
      setSecret('neuro2026');
    } else if (nextRole === 'patient') {
      setIdentifier(patients[0]?.mrn.split('-')[0] || '0042');
      setSecret('2026');
    } else {
      setIdentifier('admin@neurotwin.ai');
      setSecret('admin2026');
    }
  };

  return (
    <div className="hud-grid-bg relative flex min-h-screen flex-col items-center justify-center p-4">
      <div className="hud-scanlines fixed inset-0 z-10" />

      <div className="hud-panel relative z-20 w-full max-w-2xl rounded-sm border border-[#00E5FF]/55 p-6 shadow-[0_0_40px_rgba(0,229,255,0.22)]">
        <span className="pointer-events-none absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#00E5FF]" />

        <div className="mb-5 border-b border-cyan-500/25 pb-4 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full border border-[#00E5FF]/60 bg-[#00E5FF]/10 shadow-[0_0_18px_rgba(0,229,255,0.35)]">
            <Lock className="h-6 w-6 text-[#00E5FF]" />
          </div>
          <h1 className="font-mono-hud hud-glow-text text-base font-bold tracking-[0.2em] text-white sm:text-lg">
            HEALTHCARE COMPANION
          </h1>
          <p className="mt-1 font-mono-hud text-[10.5px] tracking-[0.14em] text-[#00E5FF]">
            RBAC ACCESS GATE — CLINICIAN, PATIENT & ADMIN AUTHENTICATION
          </p>
        </div>

        {/* 3 Role Tabs */}
        <div className="mb-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => switchRole('clinician')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-sm border py-2 font-mono-hud text-xs font-bold transition',
              role === 'clinician'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF] shadow-[0_0_14px_rgba(0,229,255,0.22)]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-400 hover:text-slate-200'
            )}
          >
            <Stethoscope className="h-4 w-4" />
            Clinician
          </button>

          <button
            type="button"
            onClick={() => switchRole('patient')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-sm border py-2 font-mono-hud text-xs font-bold transition',
              role === 'patient'
                ? 'border-[#FF9100] bg-[#FF9100]/20 text-[#FF9100] shadow-[0_0_14px_rgba(255,145,0,0.22)]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-400 hover:text-slate-200'
            )}
          >
            <User className="h-4 w-4" />
            Patient
          </button>

          <button
            type="button"
            onClick={() => switchRole('admin')}
            className={cn(
              'flex items-center justify-center gap-1.5 rounded-sm border py-2 font-mono-hud text-xs font-bold transition',
              role === 'admin'
                ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.22)]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-400 hover:text-slate-200'
            )}
          >
            <ShieldAlert className="h-4 w-4" />
            Admin Portal
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitLogin({ role, identifier, secret });
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block font-mono-hud text-[10px] font-bold text-cyan-300">
              {role === 'admin'
                ? 'ADMIN EMAIL (admin@neurotwin.ai)'
                : role === 'clinician'
                ? 'DOCTOR EMAIL OR NAME'
                : 'PATIENT MRN (e.g. 0042, 0043, 0044)'}
            </label>
            <input
              type="text"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-3 py-2 font-mono-hud text-xs text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 font-mono-hud text-[10px] font-bold text-cyan-300">
              <KeyRound className="h-3 w-3" />
              {role === 'patient' ? 'PATIENT ACCESS PIN' : 'PASSWORD'}
            </label>
            <input
              type="password"
              required
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              className="w-full rounded-sm border border-cyan-500/35 bg-[#020814] px-3 py-2 font-mono-hud text-xs text-white outline-none focus:border-[#00E5FF]"
            />
          </div>

          {error && (
            <div className="rounded-sm border border-[#FF2A6D]/70 bg-[#2a0715] px-3 py-2 font-mono-hud text-[10.5px] text-rose-200">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-sm border border-[#00E5FF] bg-gradient-to-r from-[#0072FF]/70 to-[#00E5FF]/40 py-2.5 font-mono-hud text-xs font-bold tracking-widest text-white shadow-[0_0_20px_rgba(0,229,255,0.3)] transition hover:brightness-125 disabled:opacity-60"
          >
            {loading ? 'VERIFYING CLEARANCE...' : '🔐 SIGN IN'}
          </button>
        </form>

        {/* Dynamic Quick Sign-In Cards */}
        <div className="mt-5 border-t border-cyan-500/20 pt-4">
          <p className="mb-2 flex items-center gap-1.5 font-mono-hud text-[10px] font-bold text-slate-400">
            <Zap className="h-3.5 w-3.5 text-[#00E5FF]" />
            QUICK ACCESS ({role.toUpperCase()}):
          </p>

          {role === 'clinician' && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {doctors.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitLogin({
                      role: 'clinician',
                      identifier: doc.email,
                      quickLogin: true,
                    })
                  }
                  className="rounded-sm border border-cyan-500/30 bg-[#041022] px-2 py-2 text-left font-mono-hud transition hover:border-[#00E5FF] hover:bg-[#00E5FF]/15"
                >
                  <p className="truncate text-[10.5px] font-bold text-white">
                    {doc.name}
                  </p>
                  <p className="truncate text-[9px] text-cyan-300">
                    {doc.email}
                  </p>
                  <p className="truncate text-[8.5px] text-slate-400">
                    {doc.clearance}
                  </p>
                </button>
              ))}
            </div>
          )}

          {role === 'patient' && (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {patients.map((p) => (
                <button
                  key={p.mrn}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitLogin({
                      role: 'patient',
                      identifier: p.mrn,
                      quickLogin: true,
                    })
                  }
                  className="rounded-sm border border-[#FF9100]/35 bg-[#041022] px-2 py-2 text-left font-mono-hud transition hover:border-[#FF9100] hover:bg-[#FF9100]/15"
                >
                  <p className="truncate text-[10.5px] font-bold text-white">
                    {p.name}
                  </p>
                  <p className="truncate text-[9px] text-[#FF9100]">
                    MRN {p.mrn} • {p.shortDiagnosis}
                  </p>
                </button>
              ))}
            </div>
          )}

          {role === 'admin' && (
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                submitLogin({
                  role: 'admin',
                  identifier: 'admin@neurotwin.ai',
                  quickLogin: true,
                })
              }
              className="w-full rounded-sm border border-emerald-400/50 bg-emerald-950/30 px-3 py-2 text-left font-mono-hud transition hover:border-emerald-400"
            >
              <p className="text-[11px] font-bold text-emerald-300">
                Hospital System Administrator (admin@neurotwin.ai)
              </p>
              <p className="text-[9.5px] text-slate-300">
                Create & edit Doctors and Patient profiles
              </p>
            </button>
          )}
        </div>

        <div className="mt-4 flex items-center justify-center gap-2 font-mono-hud text-[9.5px] text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>HTTP-Only Signed Session • PostgreSQL RLS • HIPAA/GDPR Enforced</span>
        </div>
      </div>
    </div>
  );
}
