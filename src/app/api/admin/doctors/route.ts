import { NextResponse } from 'next/server';
import { assertAdminRole, getServerSession } from '@/lib/auth';
import {
  DoctorCreateSchema,
  DoctorUpdateSchema,
} from '@/lib/validation/clinicalSchemas';
import {
  createDoctorAccount,
  listDoctors,
  updateDoctorAccount,
} from '@/services/persistenceService';

export async function GET() {
  const session = getServerSession();
  const forbidden = assertAdminRole(session);
  if (forbidden) return forbidden;

  return NextResponse.json({
    ok: true,
    doctors: listDoctors(),
  });
}

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertAdminRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = DoctorCreateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid doctor data', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const doctor = createDoctorAccount(parsed.data);
    return NextResponse.json({ ok: true, doctor, doctors: listDoctors() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to create doctor' },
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
    const parsed = DoctorUpdateSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid doctor update', details: parsed.error.flatten() },
        { status: 400 }
      );
    }
    const doctor = updateDoctorAccount(parsed.data);
    return NextResponse.json({ ok: true, doctor, doctors: listDoctors() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to update doctor' },
      { status: 400 }
    );
  }
}
