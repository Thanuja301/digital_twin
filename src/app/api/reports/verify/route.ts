import { NextResponse } from 'next/server';
import { assertClinicianRole, getServerSession } from '@/lib/auth';
import { ReportVerificationSchema } from '@/lib/validation/clinicalSchemas';
import { analyzeClinicalDocumentWithBert } from '@/services/clinicalNlpService';
import { insertClinicalReport } from '@/services/persistenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = ReportVerificationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mrn, filename, rawText, persistToTwin } = parsed.data;
    const outcome = await analyzeClinicalDocumentWithBert(rawText, filename);

    if (!outcome.accepted) {
      return NextResponse.json(
        {
          ok: false,
          accepted: false,
          outcome,
        },
        { status: 422 }
      );
    }

    let persistenceMode: string | undefined;
    if (persistToTwin) {
      const saved = await insertClinicalReport(
        mrn,
        {
          title: outcome.detectedType,
          templateType: 'Uploaded Clinical Verification',
          author: `${session!.displayName} (Verification Hub)`,
          ranoCategory: outcome.ranoClassification,
          technicalFindings: rawText,
          plainLanguageSummary: outcome.plainLanguageSummary,
          entities: outcome.entities,
        },
        outcome.triageLevel
      );
      persistenceMode = saved.persistenceMode;
    }

    return NextResponse.json({
      ok: true,
      accepted: true,
      persistenceMode,
      outcome,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
