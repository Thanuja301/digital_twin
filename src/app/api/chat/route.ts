import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { ChatRequestSchema } from '@/lib/validation/clinicalSchemas';
import { runCareCompanionGraphRag } from '@/services/graphRagService';
import {
  getPatientByMrn,
  logChatConversation,
} from '@/services/persistenceService';
import { PatientProfile } from '@/types/clinical';

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, reply: 'Authentication required to access Care Companion.', confidence: 0 },
      { status: 401 }
    );
  }

  try {
    const json = await req.json();
    const parsed = ChatRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { prompt, engine, mrn, patient, apiKeys } = parsed.data;
    const targetMrn =
      session.role === 'patient'
        ? session.patientMrn!
        : mrn || (patient as PatientProfile | undefined)?.mrn || '0042-LT';

    const forbidden = assertCanAccessPatient(session, targetMrn);
    if (forbidden) return forbidden;

    const resolvedPatient: PatientProfile =
      session.role === 'patient'
        ? (await getPatientByMrn(session.patientMrn!)).patient
        : (patient as PatientProfile) || (await getPatientByMrn(targetMrn)).patient;

    const result = await runCareCompanionGraphRag({
      prompt,
      engine,
      patient: resolvedPatient,
      apiKeys,
    });

    await logChatConversation(targetMrn, 'user', prompt, engine);
    await logChatConversation(targetMrn, 'assistant', result.reply, result.providerUsed);

    return NextResponse.json(result);
  } catch {
    return NextResponse.json(
      { reply: 'Unable to process clinical prompt.', confidence: 0 },
      { status: 400 }
    );
  }
}
