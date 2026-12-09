import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { MriInferenceSchema } from '@/lib/validation/clinicalSchemas';
import { runMriInferencePipeline } from '@/services/inferenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  try {
    const json = await req.json();
    const parsed = MriInferenceSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const forbidden = assertCanAccessPatient(session, parsed.data.mrn);
    if (forbidden) return forbidden;

    const result = await runMriInferencePipeline(parsed.data);
    return NextResponse.json({ ok: true, ...result });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
