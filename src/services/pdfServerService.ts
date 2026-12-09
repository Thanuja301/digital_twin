import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getPatientByMrn, uploadPdfToStorage } from '@/services/persistenceService';
import { PatientCohortId } from '@/types/clinical';

function wrapText(text: string, maxChars = 90): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    if ((current + ' ' + word).trim().length > maxChars) {
      if (current) lines.push(current);
      current = word;
    } else {
      current = (current + ' ' + word).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an institutional clinical neuro-oncology PDF using pdf-lib.
 */
export async function generateServerClinicalPdf(params: {
  mrn: PatientCohortId;
  clinician: string;
  uploadToStorage?: boolean;
}) {
  const { patient } = await getPatientByMrn(params.mrn);
  const pdfDoc = await PDFDocument.create();
  const page = pdfDoc.addPage([595.28, 841.89]); // A4
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);

  const { width, height } = page.getSize();

  // Header Banner
  page.drawRectangle({
    x: 0,
    y: height - 88,
    width,
    height: 88,
    color: rgb(0.012, 0.027, 0.071),
  });
  page.drawText('HEALTHCARE COMPANION // AI-POWERED CANCER CARE', {
    x: 36,
    y: height - 34,
    size: 14,
    font: fontBold,
    color: rgb(0, 0.898, 1),
  });
  page.drawText(
    'MULTIMODAL BRAIN DIGITAL TWIN — INSTITUTIONAL CLINICAL REPORT',
    {
      x: 36,
      y: height - 52,
      size: 9.5,
      font: fontRegular,
      color: rgb(0.88, 0.92, 0.96),
    }
  );
  page.drawText(
    `Generated: ${new Date().toISOString()} | Attending: ${params.clinician}`,
    {
      x: 36,
      y: height - 70,
      size: 8.5,
      font: fontRegular,
      color: rgb(0.65, 0.78, 0.9),
    }
  );

  let y = height - 118;
  const drawSectionHeader = (title: string) => {
    page.drawText(title, {
      x: 36,
      y,
      size: 11,
      font: fontBold,
      color: rgb(0.04, 0.12, 0.25),
    });
    y -= 16;
  };
  const drawLine = (text: string, size = 9.5) => {
    page.drawText(text, {
      x: 36,
      y,
      size,
      font: fontRegular,
      color: rgb(0.15, 0.2, 0.28),
    });
    y -= 14;
  };

  drawSectionHeader(`PATIENT TELEMETRY — MRN: ${patient.mrn}`);
  drawLine(
    `Name: ${patient.name} | Age: ${patient.age} | KPS: ${patient.kps} | Lobe: ${patient.anatomicalLobe}`
  );
  drawLine(`Diagnosis: ${patient.diagnosis}`);
  drawLine(`Treatment Phase: ${patient.treatmentPhase}`);
  drawLine(
    `Molecular: ${patient.molecular.idhStatus} | ${patient.molecular.mgmtStatus} | ${patient.molecular.codeletion1p19q}`
  );

  y -= 8;
  drawSectionHeader('MONAI 3D SEGRESNET VOLUMETRICS & RANO 2.0');
  drawLine(
    `ET: ${patient.segmentation.etCm3.toFixed(1)} cm3 | TC: ${patient.segmentation.tcCm3.toFixed(1)} cm3 | ED: ${patient.segmentation.edCm3.toFixed(1)} cm3 | WT: ${patient.segmentation.wtCm3.toFixed(1)} cm3 | Dice: ${patient.segmentation.diceScore.toFixed(3)}`
  );
  drawLine(
    `RANO 2.0 Guard: ${patient.rano.classification} | rCBV: ${patient.rano.rcbvPerfusion.toFixed(2)} (Cutoff ${patient.rano.rcbvThreshold}) | ${patient.rano.triageLabel}`
  );

  y -= 8;
  drawSectionHeader('ATTENDING TECHNICAL FINDINGS');
  for (const line of wrapText(patient.latestReport.technicalFindings, 92)) {
    drawLine(line, 9);
  }

  y -= 8;
  drawSectionHeader('PLAIN-LANGUAGE SUMMARY (Bio_ClinicalBERT)');
  for (const line of wrapText(patient.latestReport.plainLanguageSummary, 92)) {
    drawLine(line, 9);
  }

  y -= 8;
  drawSectionHeader('ACTIVE MEDICATIONS & ADHERENCE');
  for (const med of patient.medications) {
    drawLine(
      `- ${med.name} (${med.dosage}): ${med.adherencePct.toFixed(1)}% [${med.status}]`,
      9
    );
  }

  page.drawText(
    'DISCLAIMER: Investigational AI Decision-Support Digital Twin (non-FDA independent diagnostic device). Protected by PostgreSQL RLS & HIPAA/GDPR.',
    {
      x: 36,
      y: 34,
      size: 7.5,
      font: fontRegular,
      color: rgb(0.42, 0.48, 0.56),
    }
  );

  const bytes = await pdfDoc.save();
  let storagePath: string | null = null;
  if (params.uploadToStorage) {
    storagePath = await uploadPdfToStorage(
      params.mrn,
      `Clinical_Report_${patient.mrn}.pdf`,
      bytes
    );
  }

  return { bytes, storagePath, patient };
}
