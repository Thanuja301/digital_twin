'use server';

import {
  AttendingReportSchema,
  MedicationUpdateSchema,
  ReportVerificationSchema,
  SymptomLogSchema,
} from '@/lib/validation/clinicalSchemas';
import { analyzeClinicalDocumentWithBert } from '@/services/clinicalNlpService';
import {
  insertClinicalReport,
  insertSymptomLog,
  updateMedicationStatus,
} from '@/services/persistenceService';

export async function verifyClinicalDocumentAction(input: {
  mrn: '0042-LT' | '0043-RF' | '0044-RP';
  filename: string;
  rawText: string;
}) {
  const parsed = ReportVerificationSchema.parse({
    ...input,
    persistToTwin: true,
  });
  const outcome = await analyzeClinicalDocumentWithBert(
    parsed.rawText,
    parsed.filename
  );
  if (outcome.accepted) {
    await insertClinicalReport(
      parsed.mrn,
      {
        title: outcome.detectedType,
        templateType: 'Uploaded Clinical Verification',
        author: 'Verification Hub (Server Action)',
        ranoCategory: outcome.ranoClassification,
        technicalFindings: parsed.rawText,
        plainLanguageSummary: outcome.plainLanguageSummary,
        entities: outcome.entities,
      },
      outcome.triageLevel
    );
  }
  return outcome;
}

export async function logMedicationAction(input: {
  mrn: '0042-LT' | '0043-RF' | '0044-RP';
  medicationId: string;
  status: 'Taken' | 'Due' | 'Missed';
}) {
  const parsed = MedicationUpdateSchema.parse(input);
  return updateMedicationStatus(parsed.mrn, parsed.medicationId, parsed.status);
}

export async function logSymptomAction(input: {
  mrn: '0042-LT' | '0043-RF' | '0044-RP';
  type: 'Headache' | 'Vision' | 'Seizure' | 'Fatigue' | 'Speech' | 'Motor';
  severity: 'Mild' | 'Moderate' | 'Severe';
  notes?: string;
}) {
  const parsed = SymptomLogSchema.parse(input);
  return insertSymptomLog(parsed.mrn, parsed.type, parsed.severity, parsed.notes);
}

export async function submitAttendingReportAction(input: {
  mrn: '0042-LT' | '0043-RF' | '0044-RP';
  title: string;
  templateType:
    | 'Surveillance Brain MRI'
    | 'Recurrent Disease Progression'
    | 'Complete Response'
    | 'Uploaded Clinical Verification';
  author: string;
  ranoCategory: string;
  technicalFindings: string;
  plainLanguageSummary?: string;
}) {
  const parsed = AttendingReportSchema.parse(input);
  const nlp = await analyzeClinicalDocumentWithBert(
    parsed.technicalFindings,
    `${parsed.templateType}.txt`
  );
  return insertClinicalReport(
    parsed.mrn,
    {
      title: parsed.title,
      templateType: parsed.templateType,
      author: parsed.author,
      ranoCategory: parsed.ranoCategory,
      technicalFindings: parsed.technicalFindings,
      plainLanguageSummary:
        parsed.plainLanguageSummary ||
        nlp.plainLanguageSummary ||
        'Signed by attending physician.',
      entities: nlp.entities,
    },
    nlp.triageLevel
  );
}
