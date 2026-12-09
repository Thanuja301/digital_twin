export type UserRole = 'clinician' | 'patient' | 'admin';

export interface DoctorAccount {
  id: string;
  name: string;
  email: string;
  password: string;
  title: string;
  specialty: string;
  clearance: string;
}

export type ClinicianPageId =
  | 'overview'
  | 'mri'
  | 'forecasting'
  | 'prescriptions'
  | 'companion'
  | 'verification_hub';

export type PatientPageId =
  | 'overview'
  | 'brain'
  | 'medications'
  | 'symptoms'
  | 'chat';

export interface DoctorAlert {
  id: string;
  mrn: PatientCohortId;
  patientName: string;
  symptomType: SymptomType;
  severity: SymptomSeverity;
  notes: string;
  timestamp: string;
  acknowledged: boolean;
}

export type ActiveWorkspaceView =
  | 'workstation'
  | 'verification_hub'
  | 'patient_portal';

export type PatientCohortId = string;

export type MriSequence = 'T1' | 'T1ce' | 'T2' | 'FLAIR';

export type CameraPreset =
  | 'perspective'
  | 'anterior'
  | 'superior'
  | 'left'
  | 'right'
  | 'posterior';

export type ChatEngine =
  | 'gpt-4o'
  | 'gpt-4o-mini'
  | 'groq-llama-3.3-70b'
  | 'bio-llm';

export type TriageLevel = 'MILD' | 'MODERATE' | 'CRITICAL';

export type MedicationStatus = 'Taken' | 'Due' | 'Missed';

export type SymptomType =
  | 'Headache'
  | 'Vision'
  | 'Seizure'
  | 'Fatigue'
  | 'Speech'
  | 'Motor';

export type SymptomSeverity = 'Mild' | 'Moderate' | 'Severe';

export interface ClinicianProfile {
  id: string;
  name: string;
  title: string;
  specialty: string;
  clearance: string;
}

export interface MolecularProfile {
  idhStatus: string;
  idhVariant: string;
  mgmtStatus: string;
  mgmtMethylationPct: number;
  codeletion1p19q: string;
  tertPromoter: string;
  atrxStatus: string;
  ki67Index: string;
  genomicSignal: number[];
}

export interface VolumetricSegmentation {
  etCm3: number;
  tcCm3: number;
  edCm3: number;
  wtCm3: number;
  diceScore: number;
  sliceIndex: number;
  totalSlices: number;
  resnetMetrics: {
    accuracy: number;
    sensitivity: number;
    specificity: number;
    rocAuc: number;
    prAuc: number;
  };
}

export interface RanoAssessment {
  weeksPostRt: number;
  pspThresholdWeeks: number;
  rcbvPerfusion: number;
  rcbvThreshold: number;
  classification: string;
  recurrenceRiskLabel: string;
  triageLevel: TriageLevel;
  triageLabel: string;
  emergencyAlert: boolean;
  emergencyHeadline?: string;
  curveData: {
    week: number;
    pspProbability: number;
    recurrenceProbability: number;
  }[];
}

export interface PdeParameters {
  diffusivityD: number; // cm^2/day (0.002 - 0.030)
  proliferationRho: number; // 1/day (0.010 - 0.060)
  killRateK: number; // 1/day (0.015 - 0.075)
  includeLomustine: boolean;
}

export interface MedicationItem {
  id: string;
  name: string;
  shortName: string;
  dosage: string;
  schedule: string;
  instructions?: string;
  prescribedBy?: string;
  adherencePct: number;
  status: MedicationStatus;
}

export interface SymptomLogEntry {
  id: string;
  type: SymptomType;
  severity: SymptomSeverity;
  timestamp: string;
  notes?: string;
}

export interface SymptomSparkPoint {
  day: string;
  Headache: number;
  Seizure: number;
  Fatigue: number;
}

export interface TimelinePoint {
  label: string;
  week: number;
  etCm3: number;
  wtCm3: number;
  adherencePct: number;
  kps: number;
  ranoStatus: string;
}

export interface BioClinicalEntity {
  text: string;
  label: 'ANATOMY' | 'FINDING' | 'BIOMARKER' | 'METRIC' | 'TREATMENT';
  confidence: number;
}

export interface ClinicalReportRecord {
  id: string;
  title: string;
  templateType:
  | 'Surveillance Brain MRI'
  | 'Recurrent Disease Progression'
  | 'Complete Response'
  | 'Uploaded Clinical Verification';
  author: string;
  createdAt: string;
  ranoCategory: string;
  technicalFindings: string;
  plainLanguageSummary: string;
  entities: BioClinicalEntity[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  engine: ChatEngine;
  timestamp: string;
  confidence?: number;
  citations?: {
    source: string;
    section: string;
    excerpt: string;
  }[];
}

export interface PatientProfile {
  mrn: PatientCohortId;
  name: string;
  age: number;
  diagnosis: string;
  shortDiagnosis: string;
  anatomicalLobe: string;
  treatmentPhase: string;
  kps: number;
  nextVisit: string;
  stereotacticCoords: {
    x: number;
    y: number;
    z: number;
  };
  /** Normalized 3D position inside the brain mesh (-1..1 scale) */
  tumor3dOffset: [number, number, number];
  uploadedScanUrl?: string;
  accessPin?: string;
  assignedDoctorId?: string;
  assignedDoctorName?: string;
  segmentation: VolumetricSegmentation;
  molecular: MolecularProfile;
  rano: RanoAssessment;
  pdeDefaults: PdeParameters;
  medications: MedicationItem[];
  symptomSparkline: SymptomSparkPoint[];
  symptomLogs: SymptomLogEntry[];
  timeline: TimelinePoint[];
  latestReport: ClinicalReportRecord;
  reportHistory: ClinicalReportRecord[];
}
