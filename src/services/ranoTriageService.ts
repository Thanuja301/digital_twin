import { TriageLevel } from '@/types/clinical';

export interface RanoTriageResult {
  classification: string;
  recurrenceRiskLabel: string;
  triageLevel: TriageLevel;
  triageLabel: string;
  emergencyAlert: boolean;
  emergencyHeadline?: string;
  pspProbabilityPct: number;
  recurrenceRiskPct: number;
  recommendation: string;
}

/**
 * Evaluates RANO 2.0 criteria, 12-week post-RT pseudoprogression window,
 * DSC-MRI rCBV perfusion cutoff (1.75), and acute herniation red flags.
 */
export function evaluateRanoTriage(input: {
  weeksPostRt: number;
  rcbvPerfusion: number;
  etChangePct: number;
  midlineShiftMm: number;
}): RanoTriageResult {
  const { weeksPostRt, rcbvPerfusion, etChangePct, midlineShiftMm } = input;

  if (midlineShiftMm >= 5) {
    return {
      classification: 'CRITICAL: Acute Mass Effect / Herniation',
      recurrenceRiskLabel: 'Immediate neurosurgical risk',
      triageLevel: 'CRITICAL',
      triageLabel: 'Triage: CRITICAL / STAT ESCALATION',
      emergencyAlert: true,
      emergencyHeadline: `STAT RED FLAG: ${midlineShiftMm.toFixed(1)} mm Midline Shift — Immediate Neurosurgery & IV Dexamethasone Bolus`,
      pspProbabilityPct: 10,
      recurrenceRiskPct: 92,
      recommendation:
        'Immediate ER/ICU escalation, neurosurgical decompression consult, and high-dose IV Dexamethasone (10 mg bolus).',
    };
  }

  if (rcbvPerfusion > 1.75 || (weeksPostRt > 12 && etChangePct >= 25)) {
    return {
      classification: 'RANO Progressive Disease (PD)',
      recurrenceRiskLabel: 'Elevated recurrence risk',
      triageLevel: 'CRITICAL',
      triageLabel: 'Triage: HIGH / ESCALATE',
      emergencyAlert: false,
      pspProbabilityPct: 18,
      recurrenceRiskPct: 84,
      recommendation:
        'Convene Multidisciplinary Tumor Board for second-line Lomustine, Bevacizumab, TTFields, or clinical trial enrollment.',
    };
  }

  if (weeksPostRt <= 12 && rcbvPerfusion <= 1.75) {
    return {
      classification: 'Stable / Probable PsP',
      recurrenceRiskLabel: 'Low recurrence risk',
      triageLevel: 'MODERATE',
      triageLabel: 'Triage: MODERATE / MONITOR',
      emergencyAlert: false,
      pspProbabilityPct: 76,
      recurrenceRiskPct: 24,
      recommendation:
        'Within 12-week post-RT window with rCBV < 1.75. Continue current adjuvant Temozolomide and repeat MRI in 6–8 weeks.',
    };
  }

  return {
    classification: 'RANO Stable / Durable Response',
    recurrenceRiskLabel: 'Minimal recurrence risk',
    triageLevel: 'MILD',
    triageLabel: 'Triage: MILD / ROUTINE',
    emergencyAlert: false,
    pspProbabilityPct: 15,
    recurrenceRiskPct: 14,
    recommendation: 'Continue routine surveillance MRI schedule and supportive care.',
  };
}
