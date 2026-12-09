import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { PatientCohortId, PatientProfile, UserRole } from '@/types/clinical';

export const SESSION_COOKIE_NAME = 'hc_twin_session';

export interface AuthSession {
  authenticated: true;
  role: UserRole;
  displayName: string;
  emailOrMrn: string;
  clinicianId?: string;
  patientMrn?: PatientCohortId;
  issuedAt: number;
}

const CLINICIAN_ACCOUNTS = [
  {
    id: 'dr-thorne',
    email: 'dr.thorne@neurotwin.ai',
    name: 'Dr. Aris Thorne',
    password: process.env.CLINICIAN_DEMO_PASSWORD || 'neuro2026',
  },
  {
    id: 'dr-rostova',
    email: 'dr.rostova@neurotwin.ai',
    name: 'Dr. Elena Rostova',
    password: process.env.CLINICIAN_DEMO_PASSWORD || 'neuro2026',
  },
  {
    id: 'dr-vance',
    email: 'dr.vance@neurotwin.ai',
    name: 'Dr. Marcus Vance',
    password: process.env.CLINICIAN_DEMO_PASSWORD || 'neuro2026',
  },
];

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

function getPatientAccountsFromDb() {
  const list = [...DEFAULT_PATIENT_ACCOUNTS];
  try {
    const dbPath = path.join(process.cwd(), 'database', 'local_twin_db.json');
    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      const patients = parsed?.patients as Record<string, PatientProfile> | undefined;
      if (patients) {
        for (const p of Object.values(patients)) {
          if (!list.some((x) => x.mrn.toLowerCase() === p.mrn.toLowerCase())) {
            list.push({
              mrn: p.mrn,
              shortMrn: p.mrn.split('-')[0],
              name: p.name,
              pin: p.accessPin || '2026',
            });
          }
        }
      }
    }
  } catch {
    // Fallback to defaults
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
      { ok: false, error: 'Forbidden: Authorized hospital staff / clinician role required.' },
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

  if (params.role === 'clinician') {
    const doc = CLINICIAN_ACCOUNTS.find(
      (c) => c.id === cleanId || c.email.toLowerCase() === cleanId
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
