import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { CLINICIANS } from '@/data/cohortData';
import { DoctorAccount, PatientCohortId, PatientProfile, UserRole } from '@/types/clinical';

export const SESSION_COOKIE_NAME = 'hc_twin_session';

export interface AuthSession {
  authenticated: true;
  role: UserRole;
  displayName: string;
  emailOrMrn: string;
  clinicianId?: string;
  clinicianTitle?: string;
  clinicianClearance?: string;
  patientMrn?: PatientCohortId;
  issuedAt: number;
}

const DEFAULT_DOCTORS: DoctorAccount[] = CLINICIANS.map((c) => ({
  id: c.id,
  name: c.name,
  email:
    c.id === 'dr-thorne'
      ? 'dr.thorne@neurotwin.ai'
      : c.id === 'dr-rostova'
        ? 'dr.rostova@neurotwin.ai'
        : 'dr.vance@neurotwin.ai',
  password: process.env.CLINICIAN_DEMO_PASSWORD || 'neuro2026',
  title: c.title,
  specialty: c.specialty,
  clearance: c.clearance,
}));

const DEFAULT_PATIENT_ACCOUNTS: Array<{
  mrn: PatientCohortId;
  shortMrn: string;
  name: string;
  pin: string;
}> = [
    { mrn: '0042-LT', shortMrn: '0042', name: 'V. Thanuja', pin: '2026' },
    { mrn: '0043-RF', shortMrn: '0043', name: 'Marcus Chen', pin: '2026' },
    { mrn: '0044-RP', shortMrn: '0044', name: 'Priya Sharma', pin: '2026' },
  ];

function readDynamicLocalDb(): {
  patients?: Record<string, PatientProfile>;
  doctors?: DoctorAccount[];
} | null {
  for (const p of [
    path.join(os.tmpdir(), 'hc_local_twin_db.json'),
    path.join(process.cwd(), 'database', 'local_twin_db.json'),
  ]) {
    try {
      if (fs.existsSync(p)) {
        return JSON.parse(fs.readFileSync(p, 'utf8'));
      }
    } catch {
      // Try next path
    }
  }
  return null;
}

function getDynamicDoctors(): DoctorAccount[] {
  const db = readDynamicLocalDb();
  if (db?.doctors && db.doctors.length > 0) return db.doctors;
  return DEFAULT_DOCTORS;
}

function getPatientAccountsFromDb() {
  const list = [...DEFAULT_PATIENT_ACCOUNTS];
  const db = readDynamicLocalDb();
  const patients = db?.patients;
  if (patients) {
    for (const p of Object.values(patients)) {
      const idx = list.findIndex((x) => x.mrn.toLowerCase() === p.mrn.toLowerCase());
      const entry = {
        mrn: p.mrn,
        shortMrn: p.mrn.split('-')[0],
        name: p.name,
        pin: p.accessPin || '2026',
      };
      if (idx >= 0) list[idx] = entry;
      else list.push(entry);
    }
  }
  return list;
}

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET ||
    process.env.SUPABASE_KEY ||
    'hc-brain-twin-local-hmac-secret-2026'
  );
}

export function signSessionToken(session: AuthSession): string {
  const payload = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string | undefined): AuthSession | null {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payload)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed?.authenticated && parsed?.role) {
      return parsed as AuthSession;
    }
  } catch {
    return null;
  }
  return null;
}

export function getServerSession(): AuthSession | null {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function assertCanAccessPatient(
  session: AuthSession | null,
  targetMrn: string
): NextResponse | null {
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }
  if (session.role === 'patient' && session.patientMrn !== targetMrn) {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: Patients can only access their own Digital Twin record.' },
      { status: 403 }
    );
  }
  return null;
}

export function assertClinicianRole(session: AuthSession | null): NextResponse | null {
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }
  if (session.role !== 'clinician') {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: Authorized clinician role required.' },
      { status: 403 }
    );
  }
  return null;
}

export function assertAdminRole(session: AuthSession | null): NextResponse | null {
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }
  if (session.role !== 'admin') {
    return NextResponse.json(
      { ok: false, error: 'Forbidden: System Administrator clearance required.' },
      { status: 403 }
    );
  }
  return null;
}

export function authenticateUser(params: {
  role: UserRole;
  identifier: string;
  secret?: string;
  quickLogin?: boolean;
}): AuthSession | null {
  const cleanId = params.identifier.trim().toLowerCase();

  if (params.role === 'admin') {
    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@neurotwin.ai').toLowerCase();
    const adminPass = process.env.ADMIN_DEMO_PASSWORD || 'admin2026';
    if (cleanId !== 'admin' && cleanId !== adminEmail) return null;
    if (!params.quickLogin && params.secret !== adminPass) return null;
    return {
      authenticated: true,
      role: 'admin',
      displayName: 'Hospital System Administrator',
      emailOrMrn: adminEmail,
      issuedAt: Date.now(),
    };
  }

  if (params.role === 'clinician') {
    const doctors = getDynamicDoctors();
    const doc = doctors.find(
      (c) =>
        c.id.toLowerCase() === cleanId ||
        c.email.toLowerCase() === cleanId ||
        c.name.toLowerCase() === cleanId
    );
    if (!doc) return null;
    if (!params.quickLogin && params.secret !== doc.password) {
      return null;
    }
    return {
      authenticated: true,
      role: 'clinician',
      displayName: doc.name,
      emailOrMrn: doc.email,
      clinicianId: doc.id,
      clinicianTitle: doc.title,
      clinicianClearance: doc.clearance,
      issuedAt: Date.now(),
    };
  }

  const patients = getPatientAccountsFromDb();
  const pat = patients.find(
    (p) =>
      p.mrn.toLowerCase() === cleanId ||
      p.shortMrn.toLowerCase() === cleanId ||
      p.name.toLowerCase() === cleanId
  );
  if (!pat) return null;
  if (!params.quickLogin && params.secret !== pat.pin) {
    return null;
  }
  return {
    authenticated: true,
    role: 'patient',
    displayName: pat.name,
    emailOrMrn: pat.mrn,
    patientMrn: pat.mrn,
    issuedAt: Date.now(),
  };
}
