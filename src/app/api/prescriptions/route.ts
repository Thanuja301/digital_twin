import { NextResponse } from 'next/server';
import { assertClinicianRole, getServerSession } from '@/lib/auth';
import { PrescriptionSchema } from '@/lib/validation/clinicalSchemas';
import { addPrescriptionForPatient } from '@/services/persistenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = PrescriptionSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid prescription fields', details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const res = await addPrescriptionForPatient(parsed.data.mrn, {
      name: parsed.data.name,
      dosage: parsed.data.dosage,
      schedule: parsed.data.schedule,
      instructions: parsed.data.instructions,
      prescribedBy: session!.displayName,
    });

    return NextResponse.json({ ok: true, ...res });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to save prescription' },
      { status: 400 }
    );
  }
}
