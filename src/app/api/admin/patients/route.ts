import { NextResponse } from 'next/server';
import { assertAdminRole, getServerSession } from '@/lib/auth';
import {
  CreatePatientSchema,
  PatientUpdateSchema,
} from '@/lib/validation/clinicalSchemas';
import {
  createNewPatientRecord,
  listPatients,
  updatePatientRecord,
} from '@/services/persistenceService';

export async function GET() {
  const session = getServerSession();
  const forbidden = assertAdminRole(session);
  if (forbidden) return forbidden;

  const { source, patients } = await listPatients();
  return NextResponse.json({ ok: true, source, patients });
}

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertAdminRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = CreatePatientSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { persistenceMode, patient } = await createNewPatientRecord({
      ...parsed.data,
      createdBy: session!.displayName,
    });
    const { patients } = await listPatients();
    return NextResponse.json({ ok: true, persistenceMode, patient, patients });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to create patient' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: Request) {
  const session = getServerSession();
  const forbidden = assertAdminRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = PatientUpdateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Validation failed', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const patient = updatePatientRecord(parsed.data);
    const { patients } = await listPatients();
    return NextResponse.json({ ok: true, patient, patients });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update patient' },
      { status: 400 }
    );
  }
}
