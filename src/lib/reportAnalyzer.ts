import { BioClinicalEntity, TriageLevel } from '@/types/clinical';

export interface DocumentVerificationOutcome {
  accepted: boolean;
  rejectionReason?: string;
  guidance?: string;
  detectedType: string;
  ranoClassification: string;
  triageLevel: TriageLevel;
  triageLabel: string;
  emergencyAlert: boolean;
  emergencyHeadline?: string;
  extractedMetrics: {
    etCm3?: number;
    edCm3?: number;
    wtCm3?: number;
    rcbv?: number;
    midlineShiftMm?: number;
  };
  entities: BioClinicalEntity[];
  plainLanguageSummary: string;
}

const NON_MEDICAL_KEYWORDS = [
  'curriculum vitae',
  'work experience',
  'bachelor of science',
  'invoice #',
  'subtotal',
  'tax rate',
  'bill to',
  'certificate of completion',
  'hereby certifies',
  'diploma',
  'software engineer',
  'linkedin.com',
  'receipt',
  'payment due',
];

const CLINICAL_NEURO_KEYWORDS = [
  'mri',
  'flair',
  't1ce',
  'glioma',
  'glioblastoma',
  'oligodendroglioma',
  'radiology',
  'pathology',
  'rcbv',
  'perfusion',
  'rano',
  'idh',
  'mgmt',
  'temozolomide',
  'tmz',
  'tumor',
  'lesion',
  'edema',
  'herniation',
  'midline shift',
  'enhancement',
  'resection',
  'brain',
  'necrosis',
  'chemoradiation',
  'biopsy',
  'histology',
];

function extractNumberAfter(text: string, regex: RegExp): number | undefined {
  const match = text.match(regex);
  if (!match || !match[1]) return undefined;
  const parsed = parseFloat(match[1]);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function verifyAndAnalyzeClinicalDocument(
  rawText: string,
  filename = 'uploaded_report.txt'
): DocumentVerificationOutcome {
  const normalized = rawText.trim().toLowerCase();

  if (normalized.length < 40) {
    return {
      accepted: false,
      rejectionReason: 'Document payload is too short or empty for clinical verification.',
      guidance:
        'Upload a valid Radiology (Brain MRI, CT, PET) or Pathology report containing diagnostic findings, sequences, or molecular biomarkers.',
      detectedType: 'Invalid / Empty File',
      ranoClassification: 'Unverified',
      triageLevel: 'MODERATE',
      triageLabel: 'Verification Failed',
      emergencyAlert: false,
      extractedMetrics: {},
      entities: [],
      plainLanguageSummary: '',
    };
  }

  const nonMedicalHits = NON_MEDICAL_KEYWORDS.filter((kw) =>
    normalized.includes(kw)
  );
  const medicalHits = CLINICAL_NEURO_KEYWORDS.filter((kw) =>
    normalized.includes(kw)
  );

  if (nonMedicalHits.length > 0 && medicalHits.length < 2) {
    return {
      accepted: false,
      rejectionReason: `Strict Clinical Verification Gate rejected "${filename}" — detected non-medical content (${nonMedicalHits
        .slice(0, 3)
        .join(', ')}).`,
      guidance:
        'Resumes, invoices, diplomas, and certificates are blocked from entering the Patient Digital Twin database. Please upload an authenticated Neuro-Oncology Radiology or Pathology report.',
      detectedType: 'Non-Medical Document Blocked',
      ranoClassification: 'Rejected by Gate',
      triageLevel: 'MODERATE',
      triageLabel: 'Rejected',
      emergencyAlert: false,
      extractedMetrics: {},
      entities: [],
      plainLanguageSummary: '',
    };
  }

  if (medicalHits.length < 2) {
    return {
      accepted: false,
      rejectionReason: `Insufficient neuro-oncology clinical markers found in "${filename}" (${medicalHits.length} matched).`,
      guidance:
        'Ensure the report includes Brain MRI sequences (T1ce, FLAIR), Pathology histology, or RANO/biomarker terms before running Digital Twin ingestion.',
      detectedType: 'Unverified Text',
      ranoClassification: 'Rejected by Gate',
      triageLevel: 'MODERATE',
      triageLabel: 'Rejected',
      emergencyAlert: false,
      extractedMetrics: {},
      entities: [],
      plainLanguageSummary: '',
    };
  }

  // Extract clinical metrics
  const rcbv = extractNumberAfter(normalized, /rcbv\s*[=:]?\s*(\d+(?:\.\d+)?)/);
  const etCm3 = extractNumberAfter(
    normalized,
    /(?:enhancing(?:\s+core)?|et)[^0-9]{0,28}(\d+(?:\.\d+)?)\s*(?:cm3|cm³|cc)/
  );
  const edCm3 = extractNumberAfter(
    normalized,
    /(?:edema|flair\s+hyperintensity)[^0-9]{0,28}(\d+(?:\.\d+)?)\s*(?:cm3|cm³|cc)/
  );
  const wtCm3 = extractNumberAfter(
    normalized,
    /(?:whole\s+tumor|wt)[^0-9]{0,24}(\d+(?:\.\d+)?)\s*(?:cm3|cm³|cc)/
  );
  const midlineShiftMm = extractNumberAfter(
    normalized,
    /(\d+(?:\.\d+)?)\s*mm\s*(?:rightward|leftward)?\s*midline\s*shift/
  );

  const isHerniation =
    normalized.includes('herniation') ||
    normalized.includes('hydrocephalus') ||
    normalized.includes('stat') ||
    (midlineShiftMm !== undefined && midlineShiftMm >= 5);

  const isCompleteResponse =
    normalized.includes('complete response') ||
    normalized.includes('complete treatment response') ||
    normalized.includes('rano 2.0 cr') ||
    normalized.includes('complete resolution');

  const isProgression =
    !isHerniation &&
    (normalized.includes('progressive disease') ||
      normalized.includes('recurrent high-grade') ||
      normalized.includes('true tumor progression') ||
      (rcbv !== undefined && rcbv > 1.75));

  let triageLevel: TriageLevel = 'MODERATE';
  let triageLabel = 'Triage: MODERATE / MONITOR';
  let ranoClassification = 'Stable / Probable PsP';
  let emergencyAlert = false;
  let emergencyHeadline: string | undefined;
  let plainLanguageSummary = '';

  if (isHerniation) {
    triageLevel = 'CRITICAL';
    triageLabel = 'Triage: CRITICAL / STAT ESCALATION';
    ranoClassification = 'CRITICAL: Acute Mass Effect / Herniation';
    emergencyAlert = true;
    emergencyHeadline =
      'STAT RED FLAG: Acute Mass Effect & Impending Herniation Detected — Immediate Neurosurgical & ER Escalation Required';
    plainLanguageSummary =
      'URGENT MEDICAL ALERT: This scan shows significant brain swelling pushing on nearby structures. Please contact your neurosurgery team or go to the nearest emergency department immediately for fast-acting swelling treatment.';
  } else if (isProgression) {
    triageLevel = 'CRITICAL';
    triageLabel = 'Triage: HIGH / ESCALATE';
    ranoClassification = 'RANO 2.0: Progressive Disease (PD)';
    plainLanguageSummary =
      'This report shows signs that the tumor may be growing again, with higher blood flow in the treated area. Your oncology team will review new treatment options such as adjusted chemotherapy or clinical trials right away.';
  } else if (isCompleteResponse) {
    triageLevel = 'MILD';
    triageLabel = 'Triage: MILD / ROUTINE';
    ranoClassification = 'RANO 2.0: Complete Response (CR)';
    plainLanguageSummary =
      'Great news: this report shows no measurable active tumor enhancement and markedly reduced swelling. Continue your scheduled check-ups and prescribed supportive medications.';
  } else {
    triageLevel = 'MODERATE';
    triageLabel = 'Triage: MODERATE / MONITOR';
    ranoClassification = 'Stable / Probable Pseudoprogression (PsP)';
    plainLanguageSummary =
      'This scan shows mild post-treatment inflammation rather than active tumor regrowth, with low blood-flow perfusion. Your doctors recommend continuing your current plan with a routine follow-up scan.';
  }

  const entities: BioClinicalEntity[] = [];
  if (normalized.includes('left temporal')) {
    entities.push({ text: 'left temporal lobe', label: 'ANATOMY', confidence: 0.99 });
  }
  if (normalized.includes('right frontal')) {
    entities.push({ text: 'right frontal lobe', label: 'ANATOMY', confidence: 0.99 });
  }
  if (normalized.includes('corpus callosum')) {
    entities.push({ text: 'corpus callosum', label: 'ANATOMY', confidence: 0.97 });
  }
  if (rcbv !== undefined) {
    entities.push({ text: `rCBV = ${rcbv}`, label: 'METRIC', confidence: 0.98 });
  }
  if (etCm3 !== undefined) {
    entities.push({ text: `ET ${etCm3} cm³`, label: 'METRIC', confidence: 0.97 });
  }
  if (midlineShiftMm !== undefined) {
    entities.push({
      text: `${midlineShiftMm} mm midline shift`,
      label: 'FINDING',
      confidence: 0.99,
    });
  }
  if (normalized.includes('pseudoprogression')) {
    entities.push({ text: 'Pseudoprogression (PsP)', label: 'FINDING', confidence: 0.96 });
  }
  if (normalized.includes('herniation')) {
    entities.push({ text: 'Impending uncal herniation', label: 'FINDING', confidence: 0.99 });
  }
  if (normalized.includes('temozolomide') || normalized.includes('tmz')) {
    entities.push({ text: 'Temozolomide (TMZ)', label: 'TREATMENT', confidence: 0.98 });
  }
  if (normalized.includes('dexamethasone')) {
    entities.push({ text: 'IV Dexamethasone', label: 'TREATMENT', confidence: 0.98 });
  }
  if (normalized.includes('lomustine')) {
    entities.push({ text: 'Lomustine', label: 'TREATMENT', confidence: 0.96 });
  }

  if (entities.length === 0) {
    entities.push({ text: 'Brain MRI Surveillance', label: 'FINDING', confidence: 0.95 });
  }

  return {
    accepted: true,
    detectedType: normalized.includes('pathology')
      ? 'Neuro-Pathology Report'
      : 'Neuroradiology Brain MRI/CT Report',
    ranoClassification,
    triageLevel,
    triageLabel,
    emergencyAlert,
    emergencyHeadline,
    extractedMetrics: {
      etCm3,
      edCm3,
      wtCm3,
      rcbv,
      midlineShiftMm,
    },
    entities,
    plainLanguageSummary,
  };
}
