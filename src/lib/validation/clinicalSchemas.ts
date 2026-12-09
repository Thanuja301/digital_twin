import { z } from 'zod';

export const PatientMrnSchema = z.string().min(2).max(32);

export const CreatePatientSchema = z.object({
  mrn: z.string().min(2).max(32).regex(/^[A-Za-z0-9-]+$/, 'MRN must be alphanumeric/hyphens'),
  name: z.string().min(2).max(120),
  age: z.number().int().min(1).max(120),
  gender: z.enum(['Female', 'Male', 'Other']).default('Female'),
  diagnosis: z.string().min(3).max(200),
  anatomicalLobe: z.string().min(3).max(120),
  treatmentPhase: z.string().min(3).max(180).default('Initial Evaluation & Baseline MRI'),
  kps: z.number().int().min(10).max(100).default(80),
  idhStatus: z.enum(['IDH1 R132H MUTANT', 'IDH-WILDTYPE']).default('IDH1 R132H MUTANT'),
  mgmtMethylationPct: z.number().min(0).max(100).default(62.0),
  codeletion1p19q: z.enum(['1p/19q NON-CODELETED', '1p/19q CODELETED']).default('1p/19q NON-CODELETED'),
  etCm3: z.number().min(0).max(200).default(12.4),
  tcCm3: z.number().min(0).max(200).default(16.8),
  edCm3: z.number().min(0).max(300).default(22.5),
  rcbvPerfusion: z.number().min(0.2).max(10).default(1.38),
  accessPin: z.string().min(4).max(16).default('2026'),
});

export const ScanSyncSchema = z.object({
  action: z.literal('sync_scan').default('sync_scan'),
  mrn: PatientMrnSchema,
  segmentation: z.object({
    etCm3: z.number().min(0).max(500),
    tcCm3: z.number().min(0).max(500),
    edCm3: z.number().min(0).max(500),
    wtCm3: z.number().min(0).max(800),
    diceScore: z.number().min(0).max(1),
  }),
  rcbvPerfusion: z.number().min(0).max(20).optional(),
  weeksPostRt: z.number().int().min(0).max(500).optional(),
});

export const MriInferenceSchema = z.object({
  mrn: PatientMrnSchema,
  sequence: z.enum(['T1', 'T1ce', 'T2', 'FLAIR']).default('T1ce'),
  sliceIndex: z.number().int().min(1).max(256).default(78),
  model: z.enum(['monai-segresnet-3d', 'resnet18-2d']).default('monai-segresnet-3d'),
});

export const ReportVerificationSchema = z.object({
  mrn: PatientMrnSchema,
  filename: z.string().min(1).max(255).default('uploaded_report.txt'),
  rawText: z.string().min(10, 'Clinical report text must be at least 10 characters.'),
  persistToTwin: z.boolean().default(true),
});

export const AttendingReportSchema = z.object({
  mrn: PatientMrnSchema,
  title: z.string().min(2).max(200).default('Attending Clinical Report'),
  templateType: z
    .enum([
      'Surveillance Brain MRI',
      'Recurrent Disease Progression',
      'Complete Response',
      'Uploaded Clinical Verification',
    ])
    .default('Surveillance Brain MRI'),
  author: z.string().min(2).max(120).default('Dr. Aris Thorne'),
  ranoCategory: z.string().min(2).max(180),
  technicalFindings: z.string().min(10),
  plainLanguageSummary: z.string().optional(),
});

export const PdeSimulationSchema = z.object({
  mrn: PatientMrnSchema,
  diffusivityD: z.number().min(0.001).max(0.1),
  proliferationRho: z.number().min(0.001).max(0.2),
  killRateK: z.number().min(0.001).max(0.2),
  includeLomustine: z.boolean().default(false),
  persist: z.boolean().default(false),
});

export const RanoTriageSchema = z.object({
  mrn: PatientMrnSchema,
  weeksPostRt: z.number().min(0).max(520),
  rcbvPerfusion: z.number().min(0).max(15),
  etChangePct: z.number().min(-100).max(500).default(0),
  midlineShiftMm: z.number().min(0).max(40).default(0),
});

export const MedicationUpdateSchema = z.object({
  mrn: PatientMrnSchema,
  medicationId: z.string().min(1),
  status: z.enum(['Taken', 'Due', 'Missed']),
});

export const SymptomLogSchema = z.object({
  mrn: PatientMrnSchema,
  type: z.enum(['Headache', 'Vision', 'Seizure', 'Fatigue', 'Speech', 'Motor']),
  severity: z.enum(['Mild', 'Moderate', 'Severe']),
  notes: z.string().max(500).optional(),
});

export const PrescriptionSchema = z.object({
  mrn: PatientMrnSchema,
  name: z.string().min(2).max(120),
  dosage: z.string().min(2).max(120),
  schedule: z.string().min(2).max(120),
  instructions: z.string().max(300).optional(),
});

export const AlertAckSchema = z.object({
  alertId: z.string().min(1),
});

export const DoctorCreateSchema = z.object({
  name: z.string().min(2).max(120),
  email: z.string().email(),
  password: z.string().min(4).max(64),
  title: z.string().min(2).max(120),
  specialty: z.string().min(2).max(160),
  clearance: z.string().min(2).max(60).default('LEVEL-4 ATTENDING'),
});

export const DoctorUpdateSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(2).max(120).optional(),
  email: z.string().email().optional(),
  password: z.string().min(4).max(64).optional(),
  title: z.string().min(2).max(120).optional(),
  specialty: z.string().min(2).max(160).optional(),
  clearance: z.string().min(2).max(60).optional(),
});

export const PatientUpdateSchema = z.object({
  mrn: PatientMrnSchema,
  name: z.string().min(2).max(120).optional(),
  age: z.number().int().min(1).max(120).optional(),
  diagnosis: z.string().min(3).max(200).optional(),
  anatomicalLobe: z.string().min(3).max(120).optional(),
  treatmentPhase: z.string().min(3).max(180).optional(),
  kps: z.number().int().min(10).max(100).optional(),
  nextVisit: z.string().min(2).max(180).optional(),
  accessPin: z.string().min(4).max(16).optional(),
  assignedDoctorName: z.string().min(2).max(120).optional(),
});

export const ChatRequestSchema = z.object({
  prompt: z.string().min(1).max(4000),
  engine: z
    .enum(['gpt-4o', 'gpt-4o-mini', 'groq-llama-3.3-70b', 'bio-llm'])
    .default('gpt-4o'),
  mrn: PatientMrnSchema.optional(),
  patient: z.any().optional(),
  apiKeys: z
    .object({
      openai: z.string().optional(),
      groq: z.string().optional(),
    })
    .optional(),
});

export const PdfGenerationSchema = z.object({
  mrn: PatientMrnSchema,
  clinician: z.string().min(2).max(120).default('Dr. Aris Thorne'),
  reportId: z.string().optional(),
  downloadBinary: z.boolean().default(false),
  uploadToStorage: z.boolean().default(false),
});

export const TtsRequestSchema = z.object({
  text: z.string().min(1).max(4000),
  voice: z.enum(['alloy', 'aria', 'nova']).default('aria'),
  apiKey: z.string().optional(),
});
