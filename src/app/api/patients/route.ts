import { NextResponse } from 'next/server';
import {
  assertCanAccessPatient,
  assertClinicianRole,
  getServerSession,
} from '@/lib/auth';
import { ScanSyncSchema } from '@/lib/validation/clinicalSchemas';
import { listPatients, syncScanVolumetrics } from '@/services/persistenceService';

export async function GET() {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'Authentication required' },
      { status: 401 }
    );
  }

  const { source, patients } = await listPatients();

  // Strict RBAC isolation: patients see ONLY their own record; doctors see all patients
  const scopedPatients =
    session.role === 'patient'
      ? patients.filter((p) => p.mrn === session.patientMrn)
      : patients;

  return NextResponse.json({
    ok: true,
    source,
    patients: scopedPatients,
  });
}

export async function POST(req: Request) {
  const session = getServerSession();
  const docErr = assertClinicianRole(session);
  if (docErr) return docErr;

  try {
    const json = await req.json();
    const parsed = ScanSyncSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mrn, segmentation, rcbvPerfusion, weeksPostRt } = parsed.data;
    const accessErr = assertCanAccessPatient(session, mrn);
    if (accessErr) return accessErr;

    const { persistenceMode, patient } = await syncScanVolumetrics(mrn, {
      ...segmentation,
      rcbvPerfusion,
      weeksPostRt,
    });

    return NextResponse.json({
      ok: true,
      persistenceMode,
      mrn: patient.mrn,
      syncedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
