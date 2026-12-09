import { NextResponse } from 'next/server';
import { assertClinicianRole, getServerSession } from '@/lib/auth';
import { CreatePatientSchema } from '@/lib/validation/clinicalSchemas';
import { createNewPatientRecord } from '@/services/persistenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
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

    return NextResponse.json({
      ok: true,
      persistenceMode,
      patient,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to create patient' },
      { status: 400 }
    );
  }
}
