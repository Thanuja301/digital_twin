'use client';

import React, { useState } from 'react';
import {
  KeyRound,
  Lock,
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

export function LoginGate({ onAuthenticated }: LoginGateProps) {
  const [role, setRole] = useState<UserRole>('clinician');
  const [identifier, setIdentifier] = useState('dr.thorne@neurotwin.ai');
  const [secret, setSecret] = useState('neuro2026');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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
      setIdentifier('dr.thorne@neurotwin.ai');
      setSecret('neuro2026');
    } else {
      setIdentifier('0042');
      setSecret('2026');
    }
  };

  return (
    <div className="hud-grid-bg relative flex min-h-screen flex-col items-center justify-center p-4">
      <div className="hud-scanlines fixed inset-0 z-10" />

      <div className="hud-panel relative z-20 w-full max-w-xl rounded-sm border border-[#00E5FF]/55 p-6 shadow-[0_0_40px_rgba(0,229,255,0.22)]">
        {/* Corner Brackets */}
        <span className="pointer-events-none absolute left-0 top-0 h-4 w-4 border-l-2 border-t-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute right-0 top-0 h-4 w-4 border-r-2 border-t-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#00E5FF]" />
        <span className="pointer-events-none absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#00E5FF]" />

        {/* Header */}
        <div className="mb-5 border-b border-cyan-500/25 pb-4 text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full border border-[#00E5FF]/60 bg-[#00E5FF]/10 shadow-[0_0_18px_rgba(0,229,255,0.35)]">
            <Lock className="h-6 w-6 text-[#00E5FF]" />
          </div>
          <h1 className="font-mono-hud hud-glow-text text-base font-bold tracking-[0.18em] text-white sm:text-lg">
            HEALTHCARE COMPANION <span className="text-[#00E5FF]">{"//"}</span> ACCESS GATE
          </h1>
          <p className="mt-1 font-mono-hud text-[10.5px] tracking-[0.16em] text-[#00E5FF]">
            MULTIMODAL BRAIN DIGITAL TWIN — RBAC AUTHENTICATION REQUIRED
          </p>
        </div>

        {/* Role Selector */}
        <div className="mb-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => switchRole('clinician')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-sm border py-2 font-mono-hud text-xs font-bold transition',
              role === 'clinician'
                ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF] shadow-[0_0_14px_rgba(0,229,255,0.22)]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-400 hover:text-slate-200'
            )}
          >
            <Stethoscope className="h-4 w-4" />
            🩺 Clinician Portal
          </button>

          <button
            type="button"
            onClick={() => switchRole('patient')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-sm border py-2 font-mono-hud text-xs font-bold transition',
              role === 'patient'
                ? 'border-[#FF9100] bg-[#FF9100]/20 text-[#FF9100] shadow-[0_0_14px_rgba(255,145,0,0.22)]'
                : 'border-cyan-500/25 bg-[#040d1d] text-slate-400 hover:text-slate-200'
            )}
          >
            <User className="h-4 w-4" />
            👤 Patient Portal
          </button>
        </div>

        {/* Credential Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitLogin({ role, identifier, secret });
          }}
          className="space-y-3"
        >
          <div>
            <label className="mb-1 block font-mono-hud text-[10px] font-bold text-cyan-300">
              {role === 'clinician'
                ? 'CLINICIAN EMAIL / SPECIALIST ID'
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
              {role === 'clinician' ? 'ACCESS PASSWORD' : 'PATIENT ACCESS PIN'}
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
            {loading ? 'VERIFYING CLEARANCE...' : '🔐 SIGN IN TO DIGITAL TWIN'}
          </button>
        </form>

        {/* 1-Click Quick Sign-In Options */}
        <div className="mt-5 border-t border-cyan-500/20 pt-4">
          <p className="mb-2 flex items-center gap-1.5 font-mono-hud text-[10px] font-bold text-slate-400">
            <Zap className="h-3.5 w-3.5 text-[#00E5FF]" />
            1-CLICK VERIFIED DEMO ACCESS ({role === 'clinician' ? 'ATTENDING STAFF' : 'PATIENT COHORT'}):
          </p>

          {role === 'clinician' ? (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {CLINICIANS.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  disabled={loading}
                  onClick={() =>
                    submitLogin({
                      role: 'clinician',
                      identifier: doc.id,
                      quickLogin: true,
                    })
                  }
                  className="rounded-sm border border-cyan-500/30 bg-[#041022] px-2 py-2 text-left font-mono-hud transition hover:border-[#00E5FF] hover:bg-[#00E5FF]/15"
                >
                  <p className="truncate text-[10.5px] font-bold text-white">
                    {doc.name}
                  </p>
                  <p className="truncate text-[9px] text-cyan-300">
                    {doc.clearance}
                  </p>
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
              {[
                { mrn: '0042-LT', name: 'V. Thanuja', dx: 'Left Temporal HGG' },
                { mrn: '0043-RF', name: 'Marcus Chen', dx: 'Right Frontal GBM' },
                { mrn: '0044-RP', name: 'Priya Sharma', dx: 'Right Parietal Oligo' },
              ].map((p) => (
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
                    MRN {p.mrn} • {p.dx}
                  </p>
                </button>
              ))}
            </div>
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
