import { jsPDF } from 'jspdf';
import { PatientProfile } from '@/types/clinical';

/**
 * Generates and downloads an official clinical neuro-oncology Digital Twin report PDF.
 * Also supports server-side audit logging via /api/pdf.
 */
export async function downloadClinicalPdfReport(
  patient: PatientProfile,
  clinicianName: string
): Promise<void> {
  try {
    const resp = await fetch('/api/pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mrn: patient.mrn,
        clinician: clinicianName,
        reportId: patient.latestReport.id,
        downloadBinary: true,
      }),
    });
    if (resp.ok && resp.headers.get('content-type')?.includes('application/pdf')) {
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Clinical_Twin_Report_${patient.mrn}_${patient.name.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    }
  } catch {
    // Offline/client jsPDF fallback continues cleanly below
  }

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Header Banner
  doc.setFillColor(3, 7, 18);
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setDrawColor(0, 229, 255);
  doc.setLineWidth(0.8);
  doc.line(10, 32, pageWidth - 10, 32);

  doc.setTextColor(0, 229, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('HEALTHCARE COMPANION // AI-POWERED CANCER CARE', 14, 14);

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    'MULTIMODAL BRAIN DIGITAL TWIN — OFFICIAL CLINICAL NEURO-ONCOLOGY REPORT',
    14,
    21
  );
  doc.text(
    `Generated: ${new Date().toLocaleString()} | Attending: ${clinicianName}`,
    14,
    27
  );

  // Patient Demographics & Molecular Box
  let y = 42;
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`PATIENT TELEMETRY — MRN: ${patient.mrn}`, 14, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Name: ${patient.name}   |   Age: ${patient.age}   |   KPS: ${patient.kps}   |   Lobe: ${patient.anatomicalLobe}`,
    14,
    y
  );
  y += 5;
  doc.text(`Diagnosis: ${patient.diagnosis}`, 14, y);
  y += 5;
  doc.text(`Treatment Phase: ${patient.treatmentPhase}`, 14, y);
  y += 5;
  doc.text(
    `Molecular Profile: ${patient.molecular.idhStatus} | ${patient.molecular.mgmtStatus} | ${patient.molecular.codeletion1p19q}`,
    14,
    y
  );

  // MONAI 3D SegResNet Volumetrics
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('MONAI 3D SEGRESNET VOLUMETRIC SEGMENTATION & RANO 2.0', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Enhancing Core (ET): ${patient.segmentation.etCm3.toFixed(1)} cm³   |   Necrotic Core (TC): ${patient.segmentation.tcCm3.toFixed(1)} cm³   |   Edema (ED): ${patient.segmentation.edCm3.toFixed(1)} cm³`,
    14,
    y
  );
  y += 5;
  doc.text(
    `Whole Tumor (WT): ${patient.segmentation.wtCm3.toFixed(1)} cm³   |   Dice Score: ${patient.segmentation.diceScore.toFixed(3)}   |   Stereotactic Coords: X:${patient.stereotacticCoords.x} Y:${patient.stereotacticCoords.y} Z:${patient.stereotacticCoords.z}`,
    14,
    y
  );
  y += 5;
  doc.text(
    `RANO 2.0 Guard: ${patient.rano.classification} | rCBV Perfusion: ${patient.rano.rcbvPerfusion.toFixed(2)} (Cutoff: ${patient.rano.rcbvThreshold}) | ${patient.rano.triageLabel}`,
    14,
    y
  );

  // Technical Findings
  y += 10;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('ATTENDING RADIOLOGY / CLINICAL FINDINGS', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const techLines = doc.splitTextToSize(
    patient.latestReport.technicalFindings,
    pageWidth - 28
  );
  doc.text(techLines, 14, y);
  y += techLines.length * 4.8 + 6;

  // Patient Plain-Language Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('PLAIN-LANGUAGE PATIENT SUMMARY (Bio_ClinicalBERT)', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const plainLines = doc.splitTextToSize(
    patient.latestReport.plainLanguageSummary,
    pageWidth - 28
  );
  doc.text(plainLines, 14, y);
  y += plainLines.length * 4.8 + 8;

  // Medications
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('ACTIVE MEDICATIONS & ADHERENCE', 14, y);
  y += 6;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  patient.medications.forEach((med) => {
    doc.text(
      `• ${med.name} (${med.dosage}) — Adherence: ${med.adherencePct.toFixed(1)}% [${med.status}]`,
      14,
      y
    );
    y += 5;
  });

  // Footer Disclaimer
  doc.setDrawColor(148, 163, 184);
  doc.line(14, 276, pageWidth - 14, 276);
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'CLINICAL RESEARCH DISCLAIMER: Investigational AI Decision-Support Digital Twin (non-FDA independent diagnostic device). Protected by RLS & HIPAA/GDPR governance.',
    14,
    282
  );

  doc.save(`Clinical_Twin_Report_${patient.mrn}_${patient.name.replace(/\s+/g, '_')}.pdf`);
}
