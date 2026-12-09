import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CLINICIANS, INITIAL_PATIENTS } from '@/data/cohortData';
import {
  ClinicalReportRecord,
  DoctorAccount,
  DoctorAlert,
  MedicationItem,
  MedicationStatus,
  PatientCohortId,
  PatientProfile,
  PdeParameters,
  SymptomLogEntry,
  SymptomSeverity,
  SymptomType,
} from '@/types/clinical';
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from '@/lib/supabase/server';

const REPO_DB_DIR = path.join(process.cwd(), 'database');
const TMP_DB_PATH = path.join(os.tmpdir(), 'hc_local_twin_db.json');

function getReadableLocalDbPath(): string {
  const repoPath = path.join(REPO_DB_DIR, 'local_twin_db.json');
  if (fs.existsSync(TMP_DB_PATH)) return TMP_DB_PATH;
  if (fs.existsSync(repoPath)) return repoPath;
  return TMP_DB_PATH;
}

interface LocalTwinDbShape {
  patients: Record<PatientCohortId, PatientProfile>;
  doctors: DoctorAccount[];
  alerts: DoctorAlert[];
  auditLog: Array<{ action: string; mrn: string; timestamp: string; details?: string }>;
  updatedAt: string;
}

const DEFAULT_DOCTORS: DoctorAccount[] = CLINICIANS.map((c) => ({
  id: c.id,
  name: c.name,
  email:
    c.id === 'dr-thorne'
      ? 'dr.thorne@neurotwin.ai'
      : c.id === 'dr-rostova'
      ? 'dr.rostova@neurotwin.ai'
      : 'dr.vance@neurotwin.ai',
  password: process.env.CLINICIAN_DEMO_PASSWORD || 'neuro2026',
  title: c.title,
  specialty: c.specialty,
  clearance: c.clearance,
}));

const globalForTwinDb = globalThis as unknown as {
  __twinDiskCache?: LocalTwinDbShape;
};

function toSchemaMrn(mrn: PatientCohortId): string {
  return mrn.split('-')[0]; // '0042-LT' -> '0042'
}

function readLocalDb(): LocalTwinDbShape {
  if (globalForTwinDb.__twinDiskCache?.patients) {
    return globalForTwinDb.__twinDiskCache;
  }
  try {
    const dbPath = getReadableLocalDbPath();
    if (fs.existsSync(dbPath)) {
      const parsed = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
      if (parsed?.patients) {
        if (!Array.isArray(parsed.alerts)) parsed.alerts = [];
        if (!Array.isArray(parsed.doctors) || parsed.doctors.length === 0) {
          parsed.doctors = structuredClone(DEFAULT_DOCTORS);
        }
        globalForTwinDb.__twinDiskCache = parsed as LocalTwinDbShape;
        return globalForTwinDb.__twinDiskCache;
      }
    }
  } catch {
    // Re-seed if malformed
  }
  const initial: LocalTwinDbShape = {
    patients: structuredClone(INITIAL_PATIENTS),
    doctors: structuredClone(DEFAULT_DOCTORS),
    alerts: [],
    auditLog: [],
    updatedAt: new Date().toISOString(),
  };
  writeLocalDb(initial);
  return initial;
}

function writeLocalDb(db: LocalTwinDbShape) {
  db.updatedAt = new Date().toISOString();
  globalForTwinDb.__twinDiskCache = db;
  // Write to os.tmpdir() (/tmp on Vercel) first, and repo database/ when writable locally
  for (const targetPath of [
    TMP_DB_PATH,
    ...(process.env.VERCEL ? [] : [path.join(REPO_DB_DIR, 'local_twin_db.json')]),
  ]) {
    try {
      const dir = path.dirname(targetPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(targetPath, JSON.stringify(db, null, 2), 'utf8');
    } catch {
      // Read-only filesystem safeguard (Vercel /var/task)
    }
  }
}

function appendAudit(db: LocalTwinDbShape, action: string, mrn: string, details?: string) {
  db.auditLog.unshift({
    action,
    mrn,
    timestamp: new Date().toISOString(),
    details,
  });
  db.auditLog = db.auditLog.slice(0, 100);
  writeLocalDb(db);
}

async function resolveSupabasePatientId(mrn: PatientCohortId): Promise<string | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;
  const schemaMrn = toSchemaMrn(mrn);
  const { data } = await supabase
    .from('patients')
    .select('patient_id')
    .in('mrn', [schemaMrn, mrn])
    .limit(1)
    .maybeSingle();
  return data?.patient_id ?? null;
}

export async function listPatients(): Promise<{
  source: 'supabase' | 'database/local_twin_db.json';
  patients: PatientProfile[];
}> {
  const db = readLocalDb();
  const fallback = Object.values(db.patients);

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      if (supabase) {
        const { data, error } = await supabase
          .from('patients')
          .select('patient_id, mrn, full_name, age, diagnosis_type, diagnosis_location, treatment_stage, baseline_kps');
        if (!error && data && data.length > 0) {
          const merged = fallback.map((p) => {
            const shortMrn = toSchemaMrn(p.mrn);
            const row = data.find((r) => r.mrn === shortMrn || r.mrn === p.mrn);
            if (!row) return p;
            return {
              ...p,
              name: row.full_name ?? p.name,
              age: row.age ?? p.age,
              diagnosis: row.diagnosis_type ?? p.diagnosis,
              anatomicalLobe: row.diagnosis_location ?? p.anatomicalLobe,
              treatmentPhase: row.treatment_stage ?? p.treatmentPhase,
              kps: row.baseline_kps ?? p.kps,
            };
          });
          return { source: 'supabase', patients: merged };
        }
      }
    } catch {
      // Fallback cleanly to database/local_twin_db.json
    }
  }

  return { source: 'database/local_twin_db.json', patients: fallback };
}

export async function getPatientByMrn(mrn: PatientCohortId): Promise<{
  source: 'supabase' | 'database/local_twin_db.json';
  patient: PatientProfile;
}> {
  const db = readLocalDb();
  const base = db.patients[mrn];

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      if (supabase) {
        const shortMrn = toSchemaMrn(mrn);
        const { data } = await supabase
          .from('patients')
          .select('*')
          .in('mrn', [shortMrn, mrn])
          .limit(1)
          .maybeSingle();
        if (data) {
          return {
            source: 'supabase',
            patient: {
              ...base,
              name: data.full_name ?? base.name,
              age: data.age ?? base.age,
              kps: data.baseline_kps ?? base.kps,
            },
          };
        }
      }
    } catch {
      // Fallback
    }
  }
  return { source: 'database/local_twin_db.json', patient: base };
}

export async function syncScanVolumetrics(
  mrn: PatientCohortId,
  payload: {
    etCm3: number;
    tcCm3: number;
    edCm3: number;
    wtCm3: number;
    diceScore: number;
    rcbvPerfusion?: number;
    weeksPostRt?: number;
  }
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  patient.segmentation = {
    ...patient.segmentation,
    etCm3: payload.etCm3,
    tcCm3: payload.tcCm3,
    edCm3: payload.edCm3,
    wtCm3: payload.wtCm3,
    diceScore: payload.diceScore,
  };
  if (payload.rcbvPerfusion !== undefined) {
    patient.rano.rcbvPerfusion = payload.rcbvPerfusion;
  }

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const { error } = await supabase.from('mri_scans').insert({
          patient_id: patientUuid,
          scan_date: new Date().toISOString().slice(0, 10),
          wt_vol_cm3: payload.wtCm3,
          tc_vol_cm3: payload.tcCm3,
          et_vol_cm3: payload.etCm3,
          edema_vol_cm3: payload.edCm3,
          dice_score: payload.diceScore,
          estimated_rcbv: payload.rcbvPerfusion ?? patient.rano.rcbvPerfusion,
          mask_storage_path: `data/sample_scans/${toSchemaMrn(mrn)}_followup_scan_t1ce.nii.gz`,
        });
        if (!error) persistenceMode = 'supabase';
      }
    } catch {
      // Local persistence already updated
    }
  }

  appendAudit(db, 'sync_scan', mrn, `WT=${payload.wtCm3} cm3 (${persistenceMode})`);
  return { persistenceMode, patient };
}

export async function insertClinicalReport(
  mrn: PatientCohortId,
  report: Omit<ClinicalReportRecord, 'id' | 'createdAt'>,
  triageLevel: 'MILD' | 'MODERATE' | 'CRITICAL' = 'MODERATE'
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  const saved: ClinicalReportRecord = {
    ...report,
    id: `rep-${Date.now()}`,
    createdAt: new Date().toISOString(),
  };

  patient.reportHistory = [patient.latestReport, ...patient.reportHistory];
  patient.latestReport = saved;

  const severityTag =
    triageLevel === 'CRITICAL'
      ? 'Critical'
      : triageLevel === 'MILD'
        ? 'Mild'
        : 'Moderate';

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const { error } = await supabase.from('clinical_reports').insert({
          patient_id: patientUuid,
          uploaded_by: 'Clinician',
          report_date: new Date().toISOString().slice(0, 10),
          raw_text: saved.technicalFindings,
          parsed_entities: {
            ranoCategory: saved.ranoCategory,
            entities: saved.entities,
            author: saved.author,
          },
          plain_language_summary: saved.plainLanguageSummary,
          severity_tag: severityTag,
        });
        if (!error) persistenceMode = 'supabase';
      }
    } catch {
      // Local persistence retained
    }
  }

  appendAudit(db, 'insert_clinical_report', mrn, `${saved.title} (${persistenceMode})`);
  return { persistenceMode, report: saved };
}

export async function updateMedicationStatus(
  mrn: PatientCohortId,
  medicationId: string,
  status: MedicationStatus
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  patient.medications = patient.medications.map((m) => {
    if (m.id !== medicationId) return m;
    const delta = status === 'Taken' ? 0.6 : status === 'Missed' ? -2.4 : 0;
    return {
      ...m,
      status,
      adherencePct: Math.max(
        50,
        Math.min(100, Math.round((m.adherencePct + delta) * 10) / 10)
      ),
    };
  });

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const updatedMed = patient.medications.find((m) => m.id === medicationId);
        if (updatedMed) {
          const { error } = await supabase.from('medications').insert({
            patient_id: patientUuid,
            med_name: updatedMed.name,
            dosage: updatedMed.dosage,
            frequency: updatedMed.schedule,
            instructions: 'Digital Twin Synced Adherence',
            prescribed_by: 'Dr. Aris Thorne',
            status,
            adherence_notes: `Adherence ${updatedMed.adherencePct}%`,
            last_updated_by: 'Doctor',
          });
          if (!error) persistenceMode = 'supabase';
        }
      }
    } catch {
      // Local retained
    }
  }

  appendAudit(db, 'update_medication', mrn, `${medicationId} -> ${status}`);
  return { persistenceMode, medications: patient.medications };
}

export async function insertSymptomLog(
  mrn: PatientCohortId,
  type: SymptomType,
  severity: SymptomSeverity,
  notes?: string
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  const entry: SymptomLogEntry = {
    id: `sym-${Date.now()}`,
    type,
    severity,
    timestamp: new Date().toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }),
    notes: notes || `Logged ${severity} ${type}`,
  };
  patient.symptomLogs = [entry, ...patient.symptomLogs];

  // Update sparkline waveform
  const sevVal = severity === 'Severe' ? 8 : severity === 'Moderate' ? 5 : 2;
  const spark = [...patient.symptomSparkline];
  if (spark.length > 0) {
    const last = { ...spark[spark.length - 1] };
    if (type === 'Headache') last.Headache = sevVal;
    if (type === 'Seizure') last.Seizure = sevVal;
    if (type === 'Fatigue') last.Fatigue = sevVal;
    spark[spark.length - 1] = last;
    patient.symptomSparkline = spark;
  }

  // Trigger Doctor Critical Alert when patient logs critical symptoms
  const isCriticalSymptom =
    severity === 'Severe' ||
    type === 'Seizure' ||
    (severity === 'Moderate' && (type === 'Speech' || type === 'Motor' || type === 'Vision'));

  let createdAlert: DoctorAlert | null = null;
  if (isCriticalSymptom) {
    createdAlert = {
      id: `alert-${Date.now()}`,
      mrn,
      patientName: patient.name,
      symptomType: type,
      severity,
      notes: entry.notes || '',
      timestamp: entry.timestamp,
      acknowledged: false,
    };
    db.alerts = [createdAlert, ...(db.alerts || [])].slice(0, 50);
    patient.rano = {
      ...patient.rano,
      triageLevel: 'CRITICAL',
      triageLabel: 'Triage: CRITICAL / PATIENT ALERT',
      emergencyAlert: true,
      emergencyHeadline: `CRITICAL PATIENT SYMPTOM ALERT (${patient.name} • ${mrn}): ${severity.toUpperCase()} ${type.toUpperCase()}`,
    };
  }

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const { error } = await supabase.from('symptom_logs').insert({
          patient_id: patientUuid,
          symptom_type: type,
          severity,
          notes: entry.notes,
        });
        if (!error) persistenceMode = 'supabase';
      }
    } catch {
      // Local retained
    }
  }

  appendAudit(db, 'insert_symptom_log', mrn, `${type} (${severity})`);
  return { persistenceMode, entry, patient, alert: createdAlert };
}

export async function addPrescriptionForPatient(
  mrn: PatientCohortId,
  input: {
    name: string;
    dosage: string;
    schedule: string;
    instructions?: string;
    prescribedBy: string;
  }
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  if (!patient) throw new Error('Patient not found');

  const med: MedicationItem = {
    id: `med-${Date.now()}`,
    name: input.name,
    shortName: input.name.split('(')[0].trim().slice(0, 20),
    dosage: input.dosage,
    schedule: input.schedule,
    instructions: input.instructions || 'Take exactly as prescribed by your attending neuro-oncologist.',
    prescribedBy: input.prescribedBy,
    adherencePct: 100.0,
    status: 'Due',
  };

  patient.medications = [med, ...patient.medications];

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const { error } = await supabase.from('medications').insert({
          patient_id: patientUuid,
          med_name: med.name,
          dosage: med.dosage,
          frequency: med.schedule,
          instructions: med.instructions,
          prescribed_by: input.prescribedBy,
          status: 'Due',
          adherence_notes: 'Newly prescribed',
          last_updated_by: 'Doctor',
        });
        if (!error) persistenceMode = 'supabase';
      }
    } catch {
      // Local retained
    }
  }

  appendAudit(db, 'add_prescription', mrn, `${med.name} ${med.dosage} by ${input.prescribedBy}`);
  return { persistenceMode, medication: med, patient };
}

export function getDoctorAlerts(): DoctorAlert[] {
  return readLocalDb().alerts || [];
}

export function acknowledgeDoctorAlert(alertId: string): DoctorAlert[] {
  const db = readLocalDb();
  db.alerts = (db.alerts || []).map((a) =>
    a.id === alertId ? { ...a, acknowledged: true } : a
  );
  writeLocalDb(db);
  return db.alerts;
}

export async function saveCounterfactualSimulation(
  mrn: PatientCohortId,
  params: PdeParameters,
  regimen: string,
  horizonDays: number,
  predictedVolumeCm3: number,
  predictedKps: number
) {
  const db = readLocalDb();
  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  const interventionType =
    regimen.toLowerCase().includes('lomustine')
      ? 'LOMUSTINE'
      : regimen.toLowerCase().includes('hold')
        ? 'HOLD_TMZ'
        : regimen.toLowerCase().includes('dense')
          ? 'DOSE_DENSE'
          : 'SOC_TMZ';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      const patientUuid = await resolveSupabasePatientId(mrn);
      if (supabase && patientUuid) {
        const { error } = await supabase.from('counterfactual_simulations').insert({
          patient_id: patientUuid,
          simulation_name: `Fisher-Kolmogorov ${regimen}`,
          intervention_type: interventionType,
          forecast_horizon_days: horizonDays,
          predicted_trajectory: {
            diffusivityD: params.diffusivityD,
            proliferationRho: params.proliferationRho,
            killRateK: params.killRateK,
            predictedVolumeCm3,
            predictedKps,
          },
        });
        if (!error) persistenceMode = 'supabase';
      }
    } catch {
      // Local retained
    }
  }

  appendAudit(db, 'counterfactual_simulation', mrn, `${regimen} @ ${horizonDays}d`);
  return { persistenceMode };
}

export async function logChatConversation(
  mrn: PatientCohortId,
  role: 'user' | 'assistant',
  content: string,
  modelUsed: string
) {
  if (!isSupabaseConfigured) return;
  try {
    const supabase = createSupabaseAdminClient();
    const patientUuid = await resolveSupabasePatientId(mrn);
    if (supabase && patientUuid) {
      await supabase.from('chat_conversations').insert({
        patient_id: patientUuid,
        role,
        content,
        model_used: modelUsed,
      });
    }
  } catch {
    // Non-blocking audit
  }
}

export async function uploadPdfToStorage(
  mrn: PatientCohortId,
  filename: string,
  bytes: Uint8Array
): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const supabase = createSupabaseAdminClient();
    if (!supabase) return null;
    const pathKey = `${mrn}/${Date.now()}_${filename}`;
    const { error } = await supabase.storage
      .from('clinical-pdfs')
      .upload(pathKey, bytes, { contentType: 'application/pdf', upsert: true });
    return error ? null : pathKey;
  } catch {
    return null;
  }
}

export function getAuditLog() {
  return readLocalDb().auditLog;
}

export async function createNewPatientRecord(input: {
  mrn: string;
  name: string;
  age: number;
  gender: 'Female' | 'Male' | 'Other';
  diagnosis: string;
  anatomicalLobe: string;
  treatmentPhase: string;
  kps: number;
  idhStatus: 'IDH1 R132H MUTANT' | 'IDH-WILDTYPE';
  mgmtMethylationPct: number;
  codeletion1p19q: '1p/19q NON-CODELETED' | '1p/19q CODELETED';
  etCm3: number;
  tcCm3: number;
  edCm3: number;
  rcbvPerfusion: number;
  accessPin: string;
  createdBy: string;
}) {
  const db = readLocalDb();
  if (db.patients[input.mrn]) {
    throw new Error(`Patient MRN ${input.mrn} already exists.`);
  }

  const wtCm3 = Math.round((input.etCm3 + input.tcCm3 + input.edCm3) * 10) / 10;
  const lobeLower = input.anatomicalLobe.toLowerCase();
  const tumor3dOffset: [number, number, number] = lobeLower.includes('right')
    ? lobeLower.includes('parietal')
      ? [0.42, 0.4, -0.32]
      : [0.46, 0.32, 0.45]
    : [-0.5, -0.12, 0.1];

  const stereotacticCoords = lobeLower.includes('right')
    ? { x: 30, y: 24, z: 18 }
    : { x: -34, y: 12, z: -16 };

  const mgmtStatus =
    input.mgmtMethylationPct >= 30
      ? `MGMT PROMOTER METHYLATED (${input.mgmtMethylationPct.toFixed(1)}%)`
      : `MGMT PROMOTER UNMETHYLATED (${input.mgmtMethylationPct.toFixed(1)}%)`;

  const triageLevel =
    input.rcbvPerfusion > 1.75
      ? 'CRITICAL'
      : input.etCm3 < 4
        ? 'MILD'
        : 'MODERATE';

  const newPatient: PatientProfile = {
    mrn: input.mrn,
    name: input.name,
    age: input.age,
    diagnosis: input.diagnosis.toUpperCase(),
    shortDiagnosis: input.diagnosis,
    anatomicalLobe: input.anatomicalLobe.toUpperCase(),
    treatmentPhase: input.treatmentPhase,
    kps: input.kps,
    nextVisit: 'Scheduled Follow-Up • Next 14 Days',
    stereotacticCoords,
    tumor3dOffset,
    accessPin: input.accessPin,
    segmentation: {
      etCm3: input.etCm3,
      tcCm3: input.tcCm3,
      edCm3: input.edCm3,
      wtCm3,
      diceScore: 0.912,
      sliceIndex: 78,
      totalSlices: 155,
      resnetMetrics: {
        accuracy: 86.27,
        sensitivity: 93.55,
        specificity: 75.0,
        rocAuc: 0.9452,
        prAuc: 0.9655,
      },
    },
    molecular: {
      idhStatus: input.idhStatus,
      idhVariant: input.idhStatus.includes('MUTANT')
        ? 'c.395G>A (p.Arg132His)'
        : 'Wildtype',
      mgmtStatus,
      mgmtMethylationPct: input.mgmtMethylationPct,
      codeletion1p19q: input.codeletion1p19q,
      tertPromoter: 'Pending',
      atrxStatus: input.idhStatus.includes('MUTANT') ? 'Loss' : 'Retained',
      ki67Index: input.idhStatus.includes('MUTANT') ? '14.0%' : '36.0%',
      genomicSignal: [28, 52, 74, 61, 83, 49, 69, 44, 79, 64, 88, 57, 41, 75, 53, 81],
    },
    rano: {
      weeksPostRt: 8,
      pspThresholdWeeks: 12,
      rcbvPerfusion: input.rcbvPerfusion,
      rcbvThreshold: 1.75,
      classification:
        input.rcbvPerfusion > 1.75
          ? 'RANO Progressive Disease (PD)'
          : 'Stable / Baseline Monitoring',
      recurrenceRiskLabel:
        input.rcbvPerfusion > 1.75
          ? 'Elevated recurrence risk'
          : 'Low recurrence risk',
      triageLevel,
      triageLabel:
        triageLevel === 'CRITICAL'
          ? 'Triage: HIGH / ESCALATE'
          : triageLevel === 'MILD'
            ? 'Triage: MILD / ROUTINE'
            : 'Triage: MODERATE / MONITOR',
      emergencyAlert: false,
      curveData: [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 24].map((week) => ({
        week,
        pspProbability: Math.round(68 * Math.exp(-Math.pow((week - 7.5) / 5.2, 2)) * 10) / 10,
        recurrenceProbability: Math.min(95, Math.round((14 + week * 1.2) * 10) / 10),
      })),
    },
    pdeDefaults: {
      diffusivityD: 0.011,
      proliferationRho: 0.024,
      killRateK: 0.036,
      includeLomustine: input.mgmtMethylationPct < 30,
    },
    medications: [
      {
        id: `med-tmz-${input.mrn}`,
        name: 'Temozolomide (TMZ)',
        shortName: 'TMZ',
        dosage: '150 mg/m² PO Daily',
        schedule: '20:00 Evening',
        adherencePct: 100.0,
        status: 'Taken',
      },
    ],
    symptomSparkline: [
      { day: 'D-6', Headache: 2, Seizure: 0, Fatigue: 2 },
      { day: 'D-5', Headache: 2, Seizure: 0, Fatigue: 2 },
      { day: 'D-4', Headache: 1, Seizure: 0, Fatigue: 2 },
      { day: 'D-3', Headache: 2, Seizure: 0, Fatigue: 1 },
      { day: 'D-2', Headache: 1, Seizure: 0, Fatigue: 2 },
      { day: 'D-1', Headache: 1, Seizure: 0, Fatigue: 1 },
      { day: 'Today', Headache: 1, Seizure: 0, Fatigue: 1 },
    ],
    symptomLogs: [
      {
        id: `sym-${Date.now()}`,
        type: 'Headache',
        severity: 'Mild',
        timestamp: new Date().toISOString().slice(0, 16).replace('T', ' '),
        notes: 'Baseline intake assessment.',
      },
    ],
    timeline: [
      {
        label: 'Baseline',
        week: 0,
        etCm3: input.etCm3,
        wtCm3,
        adherencePct: 100,
        kps: input.kps,
        ranoStatus: 'Baseline',
      },
    ],
    latestReport: {
      id: `rep-${Date.now()}`,
      title: 'Initial Neuro-Oncology Digital Twin Intake',
      templateType: 'Surveillance Brain MRI',
      author: input.createdBy,
      createdAt: new Date().toISOString(),
      ranoCategory:
        input.rcbvPerfusion > 1.75
          ? 'RANO 2.0: Progressive Disease (PD)'
          : 'RANO 2.0: Baseline / Surveillance',
      technicalFindings: `Initial MRI intake for ${input.name} (${input.mrn}) demonstrating ${input.diagnosis} in the ${input.anatomicalLobe}. MONAI 3D SegResNet baseline: ET ${input.etCm3} cm³, TC ${input.tcCm3} cm³, ED ${input.edCm3} cm³, WT ${wtCm3} cm³, rCBV ${input.rcbvPerfusion}.`,
      plainLanguageSummary: `Welcome to your Brain Digital Twin care summary, ${input.name}. Your baseline MRI scan shows a treated area in the ${input.anatomicalLobe.toLowerCase()} with total measured volume ${wtCm3} cm³. Your care team will track changes carefully at every check-up.`,
      entities: [
        { text: input.anatomicalLobe, label: 'ANATOMY', confidence: 0.99 },
        { text: `ET ${input.etCm3} cm³`, label: 'METRIC', confidence: 0.98 },
        { text: input.idhStatus, label: 'BIOMARKER', confidence: 0.98 },
      ],
    },
    reportHistory: [],
  };

  db.patients[input.mrn] = newPatient;

  let persistenceMode: 'supabase' | 'database/local_twin_db.json' =
    'database/local_twin_db.json';

  if (isSupabaseConfigured) {
    try {
      const supabase = createSupabaseAdminClient();
      if (supabase) {
        const { data: inserted } = await supabase
          .from('patients')
          .insert({
            mrn: toSchemaMrn(input.mrn),
            full_name: input.name,
            age: input.age,
            gender: input.gender,
            diagnosis_type: input.diagnosis,
            diagnosis_location: input.anatomicalLobe,
            diagnosis_date: new Date().toISOString().slice(0, 10),
            treatment_stage: input.treatmentPhase,
            baseline_kps: input.kps,
            oncologist_name: input.createdBy,
            nurse_name: 'Care Navigator RN',
            share_research_consent: true,
          })
          .select('patient_id')
          .single();
        if (inserted?.patient_id) {
          await supabase.from('molecular_profiles').insert({
            patient_id: inserted.patient_id,
            idh_status: input.idhStatus.includes('MUTANT') ? 'Mutant' : 'Wild-Type',
            mgmt_methylated: input.mgmtMethylationPct >= 30,
            codeletion_1p19q: input.codeletion1p19q === '1p/19q CODELETED',
          });
          persistenceMode = 'supabase';
        }
      }
    } catch {
      // Saved cleanly in database/local_twin_db.json
    }
  }

  appendAudit(db, 'create_patient', input.mrn, `${input.name} by ${input.createdBy}`);
  return { persistenceMode, patient: newPatient };
}

export async function attachUploadedMriScan(
  mrn: PatientCohortId,
  params: {
    uploadedScanUrl: string;
    tumorDetected?: boolean;
    tumor3dOffset?: [number, number, number];
    etCm3?: number;
    tcCm3?: number;
    edCm3?: number;
    wtCm3?: number;
  }
) {
  const db = readLocalDb();
  const patient = db.patients[mrn];
  if (!patient) throw new Error('Patient not found');

  patient.uploadedScanUrl = params.uploadedScanUrl;
  if (params.tumor3dOffset) patient.tumor3dOffset = params.tumor3dOffset;
  if (params.etCm3 !== undefined) patient.segmentation.etCm3 = params.etCm3;
  if (params.tcCm3 !== undefined) patient.segmentation.tcCm3 = params.tcCm3;
  if (params.edCm3 !== undefined) patient.segmentation.edCm3 = params.edCm3;
  if (params.wtCm3 !== undefined) patient.segmentation.wtCm3 = params.wtCm3;

  if (params.tumorDetected === false) {
    patient.rano.classification = 'Normal / No Active Tumor';
    patient.rano.recurrenceRiskLabel = 'No focal tumor detected';
    patient.rano.triageLevel = 'MILD';
    patient.rano.triageLabel = 'Triage: MILD / ROUTINE';
    patient.rano.emergencyAlert = false;
  } else if (params.tumorDetected === true) {
    patient.rano.classification = 'High-Probability Intracranial Lesion';
    patient.rano.recurrenceRiskLabel = 'Requires clinical correlation';
    patient.rano.triageLevel = 'CRITICAL';
    patient.rano.triageLabel = 'Triage: HIGH / ESCALATE';
  }

  appendAudit(db, 'upload_mri_scan', mrn, params.uploadedScanUrl);
  return patient;
}

export function listDoctors(): DoctorAccount[] {
  return readLocalDb().doctors || DEFAULT_DOCTORS;
}

export function createDoctorAccount(input: {
  name: string;
  email: string;
  password: string;
  title: string;
  specialty: string;
  clearance: string;
}): DoctorAccount {
  const db = readLocalDb();
  const cleanEmail = input.email.trim().toLowerCase();
  if (db.doctors.some((d) => d.email.toLowerCase() === cleanEmail)) {
    throw new Error(`Doctor email ${cleanEmail} already exists.`);
  }
  const slug = input.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24);
  const newDoc: DoctorAccount = {
    id: `${slug || 'doc'}-${Date.now().toString().slice(-4)}`,
    name: input.name.trim(),
    email: cleanEmail,
    password: input.password,
    title: input.title.trim(),
    specialty: input.specialty.trim(),
    clearance: input.clearance.trim(),
  };
  db.doctors.push(newDoc);
  appendAudit(db, 'admin_create_doctor', newDoc.id, `${newDoc.name} (${newDoc.email})`);
  return newDoc;
}

export function updateDoctorAccount(input: {
  id: string;
  name?: string;
  email?: string;
  password?: string;
  title?: string;
  specialty?: string;
  clearance?: string;
}): DoctorAccount {
  const db = readLocalDb();
  const idx = db.doctors.findIndex((d) => d.id === input.id);
  if (idx === -1) throw new Error('Doctor account not found.');

  const cur = db.doctors[idx];
  const updated: DoctorAccount = {
    ...cur,
    name: input.name !== undefined ? input.name.trim() : cur.name,
    email: input.email !== undefined ? input.email.trim().toLowerCase() : cur.email,
    password: input.password !== undefined ? input.password : cur.password,
    title: input.title !== undefined ? input.title.trim() : cur.title,
    specialty: input.specialty !== undefined ? input.specialty.trim() : cur.specialty,
    clearance: input.clearance !== undefined ? input.clearance.trim() : cur.clearance,
  };
  db.doctors[idx] = updated;
  appendAudit(db, 'admin_update_doctor', updated.id, `${updated.name} (${updated.email})`);
  return updated;
}

export function updatePatientRecord(input: {
  mrn: PatientCohortId;
  name?: string;
  age?: number;
  diagnosis?: string;
  anatomicalLobe?: string;
  treatmentPhase?: string;
  kps?: number;
  nextVisit?: string;
  accessPin?: string;
  assignedDoctorName?: string;
}): PatientProfile {
  const db = readLocalDb();
  const cur = db.patients[input.mrn];
  if (!cur) throw new Error(`Patient MRN ${input.mrn} not found.`);

  const updated: PatientProfile = {
    ...cur,
    name: input.name !== undefined ? input.name.trim() : cur.name,
    age: input.age !== undefined ? input.age : cur.age,
    diagnosis: input.diagnosis !== undefined ? input.diagnosis.toUpperCase() : cur.diagnosis,
    shortDiagnosis: input.diagnosis !== undefined ? input.diagnosis.trim() : cur.shortDiagnosis,
    anatomicalLobe:
      input.anatomicalLobe !== undefined
        ? input.anatomicalLobe.toUpperCase()
        : cur.anatomicalLobe,
    treatmentPhase:
      input.treatmentPhase !== undefined ? input.treatmentPhase.trim() : cur.treatmentPhase,
    kps: input.kps !== undefined ? input.kps : cur.kps,
    nextVisit: input.nextVisit !== undefined ? input.nextVisit.trim() : cur.nextVisit,
    accessPin: input.accessPin !== undefined ? input.accessPin : cur.accessPin,
    assignedDoctorName:
      input.assignedDoctorName !== undefined
        ? input.assignedDoctorName.trim()
        : cur.assignedDoctorName,
  };
  db.patients[input.mrn] = updated;
  appendAudit(db, 'admin_update_patient', input.mrn, updated.name);
  return updated;
}
