import {
  ClinicianProfile,
  PatientCohortId,
  PatientProfile,
} from '@/types/clinical';

export const CLINICIANS: ClinicianProfile[] = [
  {
    id: 'dr-thorne',
    name: 'Dr. Aris Thorne',
    title: 'Attending Neuro-Oncologist',
    specialty: 'Glioma Precision Oncology & RANO 2.0',
    clearance: 'LEVEL-4 ATTENDING',
  },
  {
    id: 'dr-rostova',
    name: 'Dr. Elena Rostova',
    title: 'Director of Neuroradiology',
    specialty: '3D MONAI Volumetrics & Perfusion MRI',
    clearance: 'LEVEL-4 IMAGING LEAD',
  },
  {
    id: 'dr-vance',
    name: 'Dr. Marcus Vance',
    title: 'Stereotactic Neurosurgeon',
    specialty: 'Functional Mapping & Resection Planning',
    clearance: 'LEVEL-4 SURGICAL',
  },
];

function buildRanoCurve(peakPsp: number, recurrenceSlope: number) {
  const weeks = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24];
  return weeks.map((week) => {
    const pspProbability = Math.max(
      5,
      Math.round(
        peakPsp * Math.exp(-Math.pow((week - 7.5) / 5.2, 2)) * 10
      ) / 10
    );
    const recurrenceProbability = Math.min(
      95,
      Math.round((12 + week * recurrenceSlope + (week > 12 ? (week - 12) * 1.4 : 0)) * 10) / 10
    );
    return { week, pspProbability, recurrenceProbability };
  });
}

export const INITIAL_PATIENTS: Record<PatientCohortId, PatientProfile> = {
  '0042-LT': {
    mrn: '0042-LT',
    name: 'V. Thanuja',
    age: 24,
    diagnosis: 'HIGH-GRADE GLIOMA (LEFT TEMPORAL)',
    shortDiagnosis: 'Left Temporal High-Grade Glioma',
    anatomicalLobe: 'LEFT TEMPORAL LOBE',
    treatmentPhase: 'Active Chemoradiation (Week 12 Post-RT)',
    kps: 80,
    nextVisit: 'Dec 18, 2026 • 09:30 AM (Neuro-Oncology Clinic)',
    stereotacticCoords: { x: -34, y: 12, z: -18 },
    tumor3dOffset: [-0.52, -0.14, 0.08],
    segmentation: {
      etCm3: 18.4,
      tcCm3: 24.1,
      edCm3: 32.6,
      wtCm3: 75.1,
      diceScore: 0.914,
      sliceIndex: 78,
      totalSlices: 155,
      resnetMetrics: {
        accuracy: 89.47,
        sensitivity: 100.0,
        specificity: 73.33,
        rocAuc: 0.9652,
        prAuc: 0.9755,
      },
    },
    molecular: {
      idhStatus: 'IDH1 R132H MUTANT',
      idhVariant: 'c.395G>A (p.Arg132His)',
      mgmtStatus: 'MGMT PROMOTER METHYLATED (74.2%)',
      mgmtMethylationPct: 74.2,
      codeletion1p19q: '1p/19q NON-CODELETED',
      tertPromoter: 'Wildtype',
      atrxStatus: 'Loss of Nuclear Expression',
      ki67Index: '18.5%',
      genomicSignal: [22, 48, 86, 64, 92, 54, 78, 36, 88, 70, 95, 62, 45, 81, 58, 90],
    },
    rano: {
      weeksPostRt: 12,
      pspThresholdWeeks: 12,
      rcbvPerfusion: 1.42,
      rcbvThreshold: 1.75,
      classification: 'Stable / Probable PsP',
      recurrenceRiskLabel: 'Low recurrence risk',
      triageLevel: 'MODERATE',
      triageLabel: 'Triage: MODERATE / MONITOR',
      emergencyAlert: false,
      curveData: buildRanoCurve(78, 1.15),
    },
    pdeDefaults: {
      diffusivityD: 0.011,
      proliferationRho: 0.024,
      killRateK: 0.038,
      includeLomustine: false,
    },
    medications: [
      {
        id: 'med-tmz-42',
        name: 'Temozolomide (TMZ)',
        shortName: 'TMZ',
        dosage: '150 mg/m² PO Daily (5/28 Cycle)',
        schedule: '20:00 Evening Fasting',
        adherencePct: 94.2,
        status: 'Taken',
      },
      {
        id: 'med-dex-42',
        name: 'Dexamethasone',
        shortName: 'Dexamethasone',
        dosage: '2 mg PO BID (Taper Protocol)',
        schedule: '08:00 & 14:00 With Food',
        adherencePct: 100.0,
        status: 'Taken',
      },
    ],
    symptomSparkline: [
      { day: 'D-6', Headache: 2, Seizure: 0, Fatigue: 3 },
      { day: 'D-5', Headache: 3, Seizure: 0, Fatigue: 4 },
      { day: 'D-4', Headache: 2, Seizure: 0, Fatigue: 3 },
      { day: 'D-3', Headache: 1, Seizure: 0, Fatigue: 3 },
      { day: 'D-2', Headache: 2, Seizure: 0, Fatigue: 2 },
      { day: 'D-1', Headache: 1, Seizure: 0, Fatigue: 2 },
      { day: 'Today', Headache: 2, Seizure: 0, Fatigue: 2 },
    ],
    symptomLogs: [
      {
        id: 'sym-1',
        type: 'Headache',
        severity: 'Mild',
        timestamp: '2026-12-09 08:15',
        notes: 'Mild morning pressure, resolved after hydration.',
      },
      {
        id: 'sym-2',
        type: 'Fatigue',
        severity: 'Mild',
        timestamp: '2026-12-08 16:40',
        notes: 'Post-radiation mild afternoon drowsiness.',
      },
    ],
    timeline: [
      { label: 'Pre-Op', week: -4, etCm3: 24.8, wtCm3: 89.4, adherencePct: 100, kps: 80, ranoStatus: 'Baseline' },
      { label: 'Post-Op', week: 0, etCm3: 11.2, wtCm3: 48.0, adherencePct: 98, kps: 80, ranoStatus: 'Post-Resection' },
      { label: 'Wk 4 RT', week: 4, etCm3: 15.6, wtCm3: 64.2, adherencePct: 96, kps: 80, ranoStatus: 'Post-RT' },
      { label: 'Wk 8', week: 8, etCm3: 19.1, wtCm3: 76.8, adherencePct: 93, kps: 80, ranoStatus: 'Suspected PsP' },
      { label: 'Wk 12', week: 12, etCm3: 18.4, wtCm3: 75.1, adherencePct: 94.2, kps: 80, ranoStatus: 'Probable PsP' },
    ],
    latestReport: {
      id: 'rep-0042-1',
      title: '12-Week Post-Chemoradiation Surveillance MRI',
      templateType: 'Surveillance Brain MRI',
      author: 'Dr. Aris Thorne',
      createdAt: '2026-12-09 10:30',
      ranoCategory: 'RANO 2.0: Stable / Probable Pseudoprogression (PsP)',
      technicalFindings:
        'Axial T1ce and T2-FLAIR sequences demonstrate a left temporal lobe lesion (coords -34, +12, -18) with Enhancing Core (ET) 18.4 cm³, Necrotic Core (TC) 24.1 cm³, and Perilesional Edema (ED) 32.6 cm³ (Whole Tumor 75.1 cm³). DSC perfusion yields rCBV = 1.42 (< 1.75 cutoff) inside the 12-week post-RT window, consistent with treatment-related pseudoprogression. IDH1 R132H mutant, MGMT promoter methylated (74.2%), 1p/19q non-codeleted.',
      plainLanguageSummary:
        'Your latest brain scan shows mild swelling and brightness in the left temporal area (around the ear/temple side). Because your radiation treatment finished 12 weeks ago and the blood-flow scan (rCBV 1.42) is calm and below the danger level, this looks like normal healing irritation ("pseudoprogression") rather than the tumor growing back. Your tumor markers (IDH-mutant and MGMT methylated at 74.2%) also show your tumor responds well to your current temozolomide pill.',
      entities: [
        { text: 'left temporal lobe', label: 'ANATOMY', confidence: 0.99 },
        { text: '18.4 cm³ Enhancing Core', label: 'METRIC', confidence: 0.97 },
        { text: 'rCBV = 1.42', label: 'METRIC', confidence: 0.98 },
        { text: 'pseudoprogression', label: 'FINDING', confidence: 0.96 },
        { text: 'IDH1 R132H mutant', label: 'BIOMARKER', confidence: 0.99 },
        { text: 'MGMT methylated (74.2%)', label: 'BIOMARKER', confidence: 0.99 },
        { text: 'Temozolomide', label: 'TREATMENT', confidence: 0.98 },
      ],
    },
    reportHistory: [],
  },

  '0043-RF': {
    mrn: '0043-RF',
    name: 'Marcus Chen',
    age: 58,
    diagnosis: 'GLIOBLASTOMA (RIGHT FRONTAL)',
    shortDiagnosis: 'Right Frontal Glioblastoma',
    anatomicalLobe: 'RIGHT FRONTAL LOBE',
    treatmentPhase: 'Post-Surgical Adjuvant TMZ (Cycle 4)',
    kps: 70,
    nextVisit: 'Dec 14, 2026 • 11:00 AM (Multidisciplinary Tumor Board)',
    stereotacticCoords: { x: 32, y: 38, z: 24 },
    tumor3dOffset: [0.46, 0.34, 0.48],
    segmentation: {
      etCm3: 26.8,
      tcCm3: 33.4,
      edCm3: 46.2,
      wtCm3: 106.4,
      diceScore: 0.902,
      sliceIndex: 96,
      totalSlices: 155,
      resnetMetrics: {
        accuracy: 89.47,
        sensitivity: 100.0,
        specificity: 73.33,
        rocAuc: 0.9652,
        prAuc: 0.9755,
      },
    },
    molecular: {
      idhStatus: 'IDH-WILDTYPE',
      idhVariant: 'Wildtype (WHO CNS Grade 4)',
      mgmtStatus: 'MGMT PROMOTER UNMETHYLATED (8.4%)',
      mgmtMethylationPct: 8.4,
      codeletion1p19q: '1p/19q NON-CODELETED',
      tertPromoter: 'C228T Mutant',
      atrxStatus: 'Retained',
      ki67Index: '42.0%',
      genomicSignal: [78, 91, 42, 85, 96, 62, 34, 94, 88, 72, 97, 50, 89, 93, 66, 98],
    },
    rano: {
      weeksPostRt: 18,
      pspThresholdWeeks: 12,
      rcbvPerfusion: 2.38,
      rcbvThreshold: 1.75,
      classification: 'RANO Progressive Disease (PD)',
      recurrenceRiskLabel: 'Elevated recurrence risk',
      triageLevel: 'CRITICAL',
      triageLabel: 'Triage: HIGH / ESCALATE',
      emergencyAlert: false,
      curveData: buildRanoCurve(42, 2.85),
    },
    pdeDefaults: {
      diffusivityD: 0.019,
      proliferationRho: 0.042,
      killRateK: 0.022,
      includeLomustine: true,
    },
    medications: [
      {
        id: 'med-tmz-43',
        name: 'Temozolomide (TMZ)',
        shortName: 'TMZ',
        dosage: '200 mg/m² PO Daily (5/28 Cycle 4)',
        schedule: '21:00 Evening',
        adherencePct: 86.5,
        status: 'Due',
      },
      {
        id: 'med-dex-43',
        name: 'Dexamethasone',
        shortName: 'Dexamethasone',
        dosage: '4 mg PO TID',
        schedule: '08:00 / 13:00 / 18:00',
        adherencePct: 95.0,
        status: 'Taken',
      },
    ],
    symptomSparkline: [
      { day: 'D-6', Headache: 4, Seizure: 0, Fatigue: 5 },
      { day: 'D-5', Headache: 5, Seizure: 1, Fatigue: 5 },
      { day: 'D-4', Headache: 5, Seizure: 0, Fatigue: 6 },
      { day: 'D-3', Headache: 6, Seizure: 0, Fatigue: 6 },
      { day: 'D-2', Headache: 6, Seizure: 1, Fatigue: 7 },
      { day: 'D-1', Headache: 7, Seizure: 0, Fatigue: 7 },
      { day: 'Today', Headache: 6, Seizure: 0, Fatigue: 6 },
    ],
    symptomLogs: [
      {
        id: 'sym-43-1',
        type: 'Headache',
        severity: 'Moderate',
        timestamp: '2026-12-09 07:30',
        notes: 'Frontal pressure worse in early morning.',
      },
      {
        id: 'sym-43-2',
        type: 'Motor',
        severity: 'Moderate',
        timestamp: '2026-12-08 14:15',
        notes: 'Mild left hand grip weakness noted.',
      },
    ],
    timeline: [
      { label: 'Pre-Op', week: -4, etCm3: 34.0, wtCm3: 118.2, adherencePct: 100, kps: 80, ranoStatus: 'Baseline' },
      { label: 'Post-Op', week: 0, etCm3: 14.5, wtCm3: 62.0, adherencePct: 95, kps: 80, ranoStatus: 'Subtotal Resection' },
      { label: 'Wk 6', week: 6, etCm3: 18.2, wtCm3: 78.4, adherencePct: 91, kps: 70, ranoStatus: 'Post-RT' },
      { label: 'Wk 12', week: 12, etCm3: 22.4, wtCm3: 92.1, adherencePct: 88, kps: 70, ranoStatus: 'Equivocal' },
      { label: 'Wk 18', week: 18, etCm3: 26.8, wtCm3: 106.4, adherencePct: 86.5, kps: 70, ranoStatus: 'Progressive Disease' },
    ],
    latestReport: {
      id: 'rep-0043-1',
      title: 'Cycle 4 Surveillance & Perfusion MRI',
      templateType: 'Recurrent Disease Progression',
      author: 'Dr. Elena Rostova',
      createdAt: '2026-12-08 15:20',
      ranoCategory: 'RANO 2.0: Progressive Disease (PD)',
      technicalFindings:
        'Right frontal lobe nodular enhancement increased >25% in perpendicular diameters (ET 26.8 cm³, WT 106.4 cm³) at 18 weeks post-RT with elevated rCBV = 2.38 (> 1.75 cutoff). Molecular profile confirms IDH-wildtype glioblastoma with unmethylated MGMT (8.4%). Recommend tumor board review for Lomustine / TTFields or clinical trial enrollment.',
      plainLanguageSummary:
        'Your scan at 18 weeks shows a spot of new growth and higher blood flow (2.38) in the right frontal lobe. Because your tumor has an unmethylated MGMT marker, standard temozolomide pills may not be slowing it down enough. Your doctors are reviewing stronger next-step options like Lomustine or targeted therapies at this week’s care meeting.',
      entities: [
        { text: 'Right frontal lobe', label: 'ANATOMY', confidence: 0.99 },
        { text: '26.8 cm³ Enhancing Core', label: 'METRIC', confidence: 0.98 },
        { text: 'rCBV = 2.38', label: 'METRIC', confidence: 0.98 },
        { text: 'IDH-wildtype glioblastoma', label: 'BIOMARKER', confidence: 0.99 },
        { text: 'unmethylated MGMT', label: 'BIOMARKER', confidence: 0.97 },
        { text: 'Lomustine', label: 'TREATMENT', confidence: 0.95 },
      ],
    },
    reportHistory: [],
  },

  '0044-RP': {
    mrn: '0044-RP',
    name: 'Priya Sharma',
    age: 41,
    diagnosis: 'OLIGODENDROGLIOMA (RIGHT PARIETAL)',
    shortDiagnosis: 'Right Parietal Oligodendroglioma',
    anatomicalLobe: 'RIGHT PARIETAL LOBE',
    treatmentPhase: 'Surveillance Post-PCV (Month 14)',
    kps: 90,
    nextVisit: 'Jan 12, 2027 • 10:15 AM (Routine Surveillance)',
    stereotacticCoords: { x: 28, y: -26, z: 34 },
    tumor3dOffset: [0.42, 0.42, -0.34],
    segmentation: {
      etCm3: 3.1,
      tcCm3: 8.6,
      edCm3: 11.4,
      wtCm3: 23.1,
      diceScore: 0.931,
      sliceIndex: 102,
      totalSlices: 155,
      resnetMetrics: {
        accuracy: 89.47,
        sensitivity: 100.0,
        specificity: 73.33,
        rocAuc: 0.9652,
        prAuc: 0.9755,
      },
    },
    molecular: {
      idhStatus: 'IDH1 R132H MUTANT',
      idhVariant: 'c.395G>A (p.Arg132His)',
      mgmtStatus: 'MGMT PROMOTER METHYLATED (88.6%)',
      mgmtMethylationPct: 88.6,
      codeletion1p19q: '1p/19q CODELETED',
      tertPromoter: 'C250T Mutant',
      atrxStatus: 'Retained',
      ki67Index: '6.2%',
      genomicSignal: [18, 32, 54, 41, 60, 38, 49, 24, 58, 44, 62, 35, 29, 52, 39, 55],
    },
    rano: {
      weeksPostRt: 56,
      pspThresholdWeeks: 12,
      rcbvPerfusion: 0.94,
      rcbvThreshold: 1.75,
      classification: 'Complete / Durable Partial Response',
      recurrenceRiskLabel: 'Minimal recurrence risk',
      triageLevel: 'MILD',
      triageLabel: 'Triage: MILD / ROUTINE',
      emergencyAlert: false,
      curveData: buildRanoCurve(16, 0.45),
    },
    pdeDefaults: {
      diffusivityD: 0.005,
      proliferationRho: 0.014,
      killRateK: 0.048,
      includeLomustine: false,
    },
    medications: [
      {
        id: 'med-lev-44',
        name: 'Levetiracetam (Keppra)',
        shortName: 'TMZ (Post-PCV Hold)',
        dosage: '500 mg PO BID (Seizure Prophylaxis)',
        schedule: '08:00 & 20:00',
        adherencePct: 98.8,
        status: 'Taken',
      },
      {
        id: 'med-dex-44',
        name: 'Dexamethasone',
        shortName: 'Dexamethasone',
        dosage: 'Discontinued (0 mg)',
        schedule: 'Completed Taper',
        adherencePct: 100.0,
        status: 'Taken',
      },
    ],
    symptomSparkline: [
      { day: 'D-6', Headache: 1, Seizure: 0, Fatigue: 1 },
      { day: 'D-5', Headache: 0, Seizure: 0, Fatigue: 1 },
      { day: 'D-4', Headache: 1, Seizure: 0, Fatigue: 1 },
      { day: 'D-3', Headache: 0, Seizure: 0, Fatigue: 1 },
      { day: 'D-2', Headache: 0, Seizure: 0, Fatigue: 0 },
      { day: 'D-1', Headache: 1, Seizure: 0, Fatigue: 1 },
      { day: 'Today', Headache: 0, Seizure: 0, Fatigue: 1 },
    ],
    symptomLogs: [
      {
        id: 'sym-44-1',
        type: 'Fatigue',
        severity: 'Mild',
        timestamp: '2026-12-07 19:00',
        notes: 'Energy near baseline; resumed light yoga.',
      },
    ],
    timeline: [
      { label: 'Pre-Op', week: -4, etCm3: 11.4, wtCm3: 54.0, adherencePct: 100, kps: 80, ranoStatus: 'Baseline' },
      { label: 'Post-PCV 1', week: 12, etCm3: 6.8, wtCm3: 38.2, adherencePct: 98, kps: 90, ranoStatus: 'Minor Response' },
      { label: 'Post-PCV 3', week: 28, etCm3: 4.5, wtCm3: 29.5, adherencePct: 99, kps: 90, ranoStatus: 'Partial Response' },
      { label: 'Mo 10', week: 42, etCm3: 3.4, wtCm3: 24.8, adherencePct: 98.5, kps: 90, ranoStatus: 'Partial Response' },
      { label: 'Mo 14', week: 56, etCm3: 3.1, wtCm3: 23.1, adherencePct: 98.8, kps: 90, ranoStatus: 'Durable Response' },
    ],
    latestReport: {
      id: 'rep-0044-1',
      title: '14-Month Post-PCV Surveillance MRI',
      templateType: 'Complete Response',
      author: 'Dr. Marcus Vance',
      createdAt: '2026-12-06 14:00',
      ranoCategory: 'RANO 2.0: Partial / Durable Response',
      technicalFindings:
        'Right parietal resection cavity shows stable minimal enhancement (ET 3.1 cm³, WT 23.1 cm³) with hypoperfusion (rCBV = 0.94). IDH1 R132H mutant, 1p/19q codeleted oligodendroglioma with durable response post-PCV chemotherapy. Continue quarterly surveillance.',
      plainLanguageSummary:
        'Wonderful news: your 14-month scan remains quiet and stable with minimal swelling (23.1 cm³) and calm blood flow (0.94). Your tumor genetics (IDH-mutant and 1p/19q codeleted) are associated with long-term stability. Keep taking your daily seizure prevention medication and enjoy normal activities.',
      entities: [
        { text: 'Right parietal', label: 'ANATOMY', confidence: 0.99 },
        { text: 'ET 3.1 cm³', label: 'METRIC', confidence: 0.98 },
        { text: 'rCBV = 0.94', label: 'METRIC', confidence: 0.97 },
        { text: '1p/19q codeleted', label: 'BIOMARKER', confidence: 0.99 },
        { text: 'PCV chemotherapy', label: 'TREATMENT', confidence: 0.96 },
      ],
    },
    reportHistory: [],
  },
};

export interface SampleScenario {
  filename: string;
  label: string;
  badge: string;
  content: string;
}

export const SAMPLE_CLINICAL_SCENARIOS: SampleScenario[] = [
  {
    filename: '01_pseudoprogression_radiation_necrosis.txt',
    label: '01: Pseudoprogression / Radiation Necrosis',
    badge: 'MODERATE • PsP',
    content: `RADIOLOGY CONSULTATION REPORT - BRAIN MRI WITH & WITHOUT CONTRAST
Patient Cohort: Surveillance High-Grade Glioma | Modality: 3T MRI + DSC Perfusion
Indication: 10 weeks post-concurrent chemoradiation (60 Gy + TMZ)

FINDINGS:
Interval increase in patchy peripheral contrast enhancement along the left temporal resection margin measuring 18.9 cm3 (Enhancing Core) with surrounding T2-FLAIR hyperintensity (33.4 cm3). Dynamic susceptibility contrast (DSC) perfusion demonstrates low relative cerebral blood volume (rCBV = 1.38, below 1.75 threshold) and elevated ADC diffusion values suggestive of treatment-related radiation necrosis / pseudoprogression rather than true tumor progression. No midline shift or uncal herniation.

IMPRESSION:
Probable Pseudoprogression (PsP) within the 12-week post-RT window per RANO 2.0 criteria. Continue current adjuvant Temozolomide; repeat short-interval MRI in 6-8 weeks.`,
  },
  {
    filename: '02_recurrent_high_grade_progression.txt',
    label: '02: Recurrent High-Grade Progression',
    badge: 'HIGH • RANO PD',
    content: `NEURO-ONCOLOGY MRI & PERFUSION EVALUATION
Modality: Brain MRI T1ce / FLAIR / DSC Perfusion | Timepoint: 20 weeks post-RT

FINDINGS:
New nodular solid enhancement extending into the corpus callosum and right frontal white matter, with Enhancing Core volume increasing by 34% to 28.6 cm3 and Whole Tumor burden 112.0 cm3. DSC perfusion demonstrates marked hyperperfusion (rCBV = 2.64, exceeding 1.75 recurrence cutoff) with restricted diffusion on DWI/ADC.

IMPRESSION:
True Recurrent High-Grade Glioma Progression (RANO 2.0 Progressive Disease). Recommend urgent multidisciplinary tumor board review for second-line Lomustine, Bevacizumab, or clinical trial enrollment.`,
  },
  {
    filename: '03_complete_treatment_response.txt',
    label: '03: Complete Treatment Response',
    badge: 'MILD • RANO CR',
    content: `FOLLOW-UP BRAIN MRI SURVEILLANCE REPORT
Modality: 3T Brain MRI with Gadolinium | Timepoint: Month 12 Post-Adjuvant Therapy

FINDINGS:
Complete resolution of measurable nodular contrast-enhancing lesion (ET < 0.5 cm3; residual cavity gliosis only). Perilesional T2-FLAIR edema decreased substantially to 9.2 cm3. DSC perfusion normal (rCBV = 0.88). Ventricles symmetric, midline structures intact, KPS 90.

IMPRESSION:
Complete Treatment Response (RANO 2.0 CR). No evidence of active neoplastic progression or mass effect. Continue routine surveillance imaging.`,
  },
  {
    filename: '04_acute_mass_effect_herniation.txt',
    label: '04: Acute Mass Effect & Herniation (STAT)',
    badge: 'CRITICAL • STAT',
    content: `STAT EMERGENCY NEURORADIOLOGY ALERT - BRAIN MRI / CT
Indication: Acute onset severe headache, vomiting, and right-sided hemiparesis.

FINDINGS:
Markedly increased necrotic mass and vasogenic perilesional edema (WT 138.4 cm3) exerting severe mass effect with 9.5 mm rightward midline shift, effacement of the ambient cistern, and impending uncal herniation with early obstructive hydrocephalus. Elevated rCBV = 2.91.

IMPRESSION:
CRITICAL RED FLAG: Acute mass effect and impending uncal herniation. STAT neurosurgical evaluation, immediate high-dose IV Dexamethasone bolus (10 mg IV), and emergency ICU / ER escalation required.`,
  },
];
