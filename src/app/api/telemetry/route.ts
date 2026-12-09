import { NextResponse } from 'next/server';
import {
  assertCanAccessPatient,
  assertClinicianRole,
  getServerSession,
} from '@/lib/auth';
import {
  MedicationUpdateSchema,
  SymptomLogSchema,
} from '@/lib/validation/clinicalSchemas';
import {
  getAuditLog,
  insertSymptomLog,
  updateMedicationStatus,
} from '@/services/persistenceService';

export async function GET() {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  return NextResponse.json({
    ok: true,
    auditTrail: getAuditLog().slice(0, 50),
  });
}

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, error: 'Authentication required' },
      { status: 401 }
    );
  }

  try {
    const json = await req.json();
    const targetMrn =
      session.role === 'patient' ? session.patientMrn! : String(json.mrn || '0042-LT');

    const forbidden = assertCanAccessPatient(session, targetMrn);
    if (forbidden) return forbidden;

    if (json.kind === 'medication') {
      const parsed = MedicationUpdateSchema.safeParse({
        ...json,
        mrn: targetMrn,
      });
      if (!parsed.success) {
        return NextResponse.json(
          { ok: false, errors: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const res = await updateMedicationStatus(
        targetMrn,
        parsed.data.medicationId,
        parsed.data.status
      );
      return NextResponse.json({ ok: true, ...res });
    }

    if (json.kind === 'symptom') {
      const parsed = SymptomLogSchema.safeParse({
        ...json,
        mrn: targetMrn,
      });
      if (!parsed.success) {
        return NextResponse.json(
          { ok: false, errors: parsed.error.flatten() },
          { status: 400 }
        );
      }
      const res = await insertSymptomLog(
        targetMrn,
        parsed.data.type,
        parsed.data.severity,
        parsed.data.notes
      );
      return NextResponse.json({ ok: true, ...res });
    }

    return NextResponse.json(
      { ok: false, error: 'Specify kind: "medication" or "symptom"' },
      { status: 400 }
    );
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
