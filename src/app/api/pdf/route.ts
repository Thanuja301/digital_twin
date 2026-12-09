import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { PdfGenerationSchema } from '@/lib/validation/clinicalSchemas';
import { generateServerClinicalPdf } from '@/services/pdfServerService';

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  try {
    const json = await req.json();
    const parsed = PdfGenerationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mrn, downloadBinary, uploadToStorage } = parsed.data;
    const forbidden = assertCanAccessPatient(session, mrn);
    if (forbidden) return forbidden;

    const actingClinician =
      session.role === 'clinician' ? session.displayName : 'Attending Neuro-Oncologist';

    const { bytes, storagePath } = await generateServerClinicalPdf({
      mrn,
      clinician: actingClinician,
      uploadToStorage,
    });

    if (downloadBinary) {
      return new NextResponse(Buffer.from(bytes), {
        status: 200,
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="Clinical_Twin_Report_${mrn}.pdf"`,
          'X-Pdf-Engine': 'pdf-lib-server',
        },
      });
    }

    return NextResponse.json({
      ok: true,
      endpoint: 'pdf_generator',
      engine: 'pdf-lib',
      mrn,
      byteLength: bytes.byteLength,
      storagePath,
      generatedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
