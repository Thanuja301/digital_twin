import { NextResponse } from 'next/server';
import { assertClinicianRole, getServerSession } from '@/lib/auth';
import { AttendingReportSchema } from '@/lib/validation/clinicalSchemas';
import { analyzeClinicalDocumentWithBert } from '@/services/clinicalNlpService';
import { insertClinicalReport } from '@/services/persistenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = AttendingReportSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      mrn,
      title,
      templateType,
      ranoCategory,
      technicalFindings,
      plainLanguageSummary,
    } = parsed.data;

    // Enforce authenticated doctor identity — prevent cross-doctor impersonation
    const verifiedAuthor = session!.displayName;

    const nlp = await analyzeClinicalDocumentWithBert(
      technicalFindings,
      `${templateType}.txt`
    );

    const { persistenceMode, report } = await insertClinicalReport(
      mrn,
      {
        title,
        templateType,
        author: verifiedAuthor,
        ranoCategory,
        technicalFindings,
        plainLanguageSummary:
          plainLanguageSummary ||
          nlp.plainLanguageSummary ||
          'Clinical findings signed by attending physician.',
        entities: nlp.entities,
      },
      nlp.triageLevel
    );

    return NextResponse.json({
      ok: true,
      persistenceMode,
      nlpBackend: nlp.nlpBackend,
      report,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
