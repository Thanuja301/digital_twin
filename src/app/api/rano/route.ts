import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { RanoTriageSchema } from '@/lib/validation/clinicalSchemas';
import { evaluateRanoTriage } from '@/services/ranoTriageService';

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  try {
    const json = await req.json();
    const parsed = RanoTriageSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const forbidden = assertCanAccessPatient(session, parsed.data.mrn);
    if (forbidden) return forbidden;

    const triage = evaluateRanoTriage(parsed.data);
    return NextResponse.json({
      ok: true,
      mrn: parsed.data.mrn,
      triage,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
