'use client';

import { create } from 'zustand';
import { CLINICIANS, INITIAL_PATIENTS } from '@/data/cohortData';
import {
  ActiveWorkspaceView,
  CameraPreset,
  ChatEngine,
  ChatMessage,
  ClinicalReportRecord,
  ClinicianPageId,
  DoctorAlert,
  MedicationStatus,
  MriSequence,
  PatientCohortId,
  PatientPageId,
  PatientProfile,
  PdeParameters,
  SymptomSeverity,
  SymptomType,
  UserRole,
} from '@/types/clinical';
import { DocumentVerificationOutcome } from '@/lib/reportAnalyzer';

interface TwinStoreState {
  // Global Chrome, Role & Cohort
  userRole: UserRole;
  activeClinicianId: string;
  activeView: ActiveWorkspaceView;
  clinicianPage: ClinicianPageId;
  patientPage: PatientPageId;
  activePatientId: PatientCohortId;
  patients: Record<PatientCohortId, PatientProfile>;
  doctorAlerts: DoctorAlert[];
  dbSyncStatus: 'SYNCED' | 'SYNCING' | 'LOCAL FALLBACK';
  hydrateFromBackend: (backendPatients: PatientProfile[], source: string) => void;
  setDoctorAlerts: (alerts: DoctorAlert[]) => void;
  setClinicianPage: (page: ClinicianPageId) => void;
  setPatientPage: (page: PatientPageId) => void;
  acknowledgeAlert: (alertId: string) => Promise<void>;
  prescribeMedication: (input: {
    name: string;
    dosage: string;
    schedule: string;
    instructions?: string;
  }) => Promise<boolean>;
  refreshTwinState: (role: UserRole) => Promise<void>;

  // Left Column: MRI & Grad-CAM Controls
  mriSequence: MriSequence;
  mriSliceIndex: number;
  gradCamMode: 'resnet18-2d' | 'segresnet-3d';
  gradCamOpacity: number;
  isMriEvaluatorOpen: boolean;

  // Center 3D Viewer Controls
  corticalOpacity: number;
  cameraPreset: CameraPreset;
  viewerRenderMode: 'cortical' | 'voxel';

  // Right Column: Biophysical PDE Parameters
  pdeParams: PdeParameters;

  // Companion GPT & Report Writer
  chatEngine: ChatEngine;
  apiKeys: {
    openai: string;
    groq: string;
  };
  isApiConfigOpen: boolean;
  isReportWriterOpen: boolean;
  isAddPatientModalOpen: boolean;
  isAudioPlaying: boolean;
  chatMessages: Record<PatientCohortId, ChatMessage[]>;

  // Actions
  setUserRole: (role: UserRole) => void;
  setActiveClinicianId: (id: string) => void;
  setActiveView: (view: ActiveWorkspaceView) => void;
  selectPatient: (mrn: PatientCohortId) => void;
  addPatientToStore: (patient: PatientProfile) => void;
  setAddPatientModalOpen: (open: boolean) => void;
  applyUploadedMriToPatient: (mrn: PatientCohortId, updated: PatientProfile) => void;
  setMriSequence: (seq: MriSequence) => void;
  setMriSliceIndex: (slice: number) => void;
  setGradCamMode: (mode: 'resnet18-2d' | 'segresnet-3d') => void;
  setGradCamOpacity: (opacity: number) => void;
  setMriEvaluatorOpen: (open: boolean) => void;
  syncCurrentScanToDb: () => Promise<void>;
  setCorticalOpacity: (opacity: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setViewerRenderMode: (mode: 'cortical' | 'voxel') => void;
  updatePdeParams: (patch: Partial<PdeParameters>) => void;
  setChatEngine: (engine: ChatEngine) => void;
  setApiKeys: (keys: { openai: string; groq: string }) => void;
  setApiConfigOpen: (open: boolean) => void;
  setReportWriterOpen: (open: boolean) => void;
  setAudioPlaying: (playing: boolean) => void;
  addChatMessage: (msg: ChatMessage) => void;
  resetChat: () => void;
  toggleMedicationStatus: (medId: string, status: MedicationStatus) => void;
  logSymptom: (type: SymptomType, severity: SymptomSeverity, notes?: string) => void;
  saveAttendingReport: (report: Omit<ClinicalReportRecord, 'id' | 'createdAt'>) => void;
  applyVerifiedDocument: (
    rawText: string,
    outcome: DocumentVerificationOutcome
  ) => void;
}

function buildInitialChat(patient: PatientProfile): ChatMessage[] {
  return [
    {
      id: `init-${patient.mrn}`,
      role: 'assistant',
      engine: 'gpt-4o',
      timestamp: '19:18',
      confidence: 96.4,
      content: `Digital Twin synchronized for **${patient.name}** (${patient.mrn}). Current RANO 2.0 status: **${patient.rano.classification}** (rCBV ${patient.rano.rcbvPerfusion.toFixed(2)}). Ask about scan volumetrics, NCCN v2026.1 glioma guidelines, steroid tapering, or daily safety guidance.`,
      citations: [
        {
          source: 'NCCN Guidelines v2026.1',
          section: 'Central Nervous System Cancers (GLIO-3 / RANO 2.0)',
          excerpt:
            'Within 12 weeks post-RT, contrast enhancement with rCBV < 1.75 favors pseudoprogression over true progression; continue adjuvant TMZ with short-interval surveillance MRI.',
        },
        {
          source: 'AAN Neuro-Oncology Practice Guideline',
          section: 'Seizure Prophylaxis & Driving Safety',
          excerpt:
            'Patients with supratentorial gliomas require individualized seizure clearance and steroid taper monitoring prior to operating motor vehicles.',
        },
      ],
    },
  ];
}

export const useTwinStore = create<TwinStoreState>((set, get) => ({
  userRole: 'clinician',
  activeClinicianId: CLINICIANS[0].id,
  activeView: 'workstation',
  clinicianPage: 'overview',
  patientPage: 'overview',
  activePatientId: '0042-LT',
  patients: INITIAL_PATIENTS,
  doctorAlerts: [],
  dbSyncStatus: 'SYNCED',

  mriSequence: 'T1ce',
  mriSliceIndex: INITIAL_PATIENTS['0042-LT'].segmentation.sliceIndex,
  gradCamMode: 'resnet18-2d',
  gradCamOpacity: 0.72,
  isMriEvaluatorOpen: false,

  corticalOpacity: 0.24,
  cameraPreset: 'perspective',
  viewerRenderMode: 'cortical',

  pdeParams: INITIAL_PATIENTS['0042-LT'].pdeDefaults,

  chatEngine: 'gpt-4o',
  apiKeys: { openai: '', groq: '' },
  isApiConfigOpen: false,
  isReportWriterOpen: false,
  isAddPatientModalOpen: false,
  isAudioPlaying: false,
  chatMessages: {
    '0042-LT': buildInitialChat(INITIAL_PATIENTS['0042-LT']),
    '0043-RF': buildInitialChat(INITIAL_PATIENTS['0043-RF']),
    '0044-RP': buildInitialChat(INITIAL_PATIENTS['0044-RP']),
  },

  setUserRole: (role) =>
    set((state) => ({
      userRole: role,
      activeView:
        role === 'patient'
          ? 'patient_portal'
          : state.activeView === 'patient_portal'
            ? 'workstation'
            : state.activeView,
    })),

  hydrateFromBackend: (backendPatients, source) =>
    set((state) => {
      if (!backendPatients || backendPatients.length === 0) {
        return { dbSyncStatus: source === 'supabase' ? 'SYNCED' : 'LOCAL FALLBACK' };
      }
      const next: Record<string, PatientProfile> = {};
      const nextChats = { ...state.chatMessages };
      for (const p of backendPatients) {
        if (p?.mrn) {
          next[p.mrn] = p;
          if (!nextChats[p.mrn]) {
            nextChats[p.mrn] = buildInitialChat(p);
          }
        }
      }
      const firstMrn = backendPatients[0].mrn;
      const activeMrn = next[state.activePatientId] ? state.activePatientId : firstMrn;
      return {
        patients: next,
        activePatientId: activeMrn,
        mriSliceIndex: next[activeMrn]?.segmentation.sliceIndex ?? 78,
        pdeParams: next[activeMrn]?.pdeDefaults ?? state.pdeParams,
        chatMessages: nextChats,
        dbSyncStatus: source === 'supabase' ? 'SYNCED' : 'LOCAL FALLBACK',
      };
    }),

  addPatientToStore: (patient) =>
    set((state) => ({
      patients: {
        ...state.patients,
        [patient.mrn]: patient,
      },
      activePatientId: patient.mrn,
      mriSliceIndex: patient.segmentation.sliceIndex,
      pdeParams: patient.pdeDefaults,
      chatMessages: {
        ...state.chatMessages,
        [patient.mrn]: buildInitialChat(patient),
      },
    })),

  setAddPatientModalOpen: (open) => set({ isAddPatientModalOpen: open }),

  applyUploadedMriToPatient: (mrn, updated) =>
    set((state) => ({
      patients: {
        ...state.patients,
        [mrn]: updated,
      },
    })),

  setActiveClinicianId: (id) => set({ activeClinicianId: id }),

  setClinicianPage: (page) =>
    set({
      clinicianPage: page,
      activeView: page === 'verification_hub' ? 'verification_hub' : 'workstation',
    }),

  setPatientPage: (page) => set({ patientPage: page }),

  setDoctorAlerts: (alerts) => set({ doctorAlerts: alerts }),

  acknowledgeAlert: async (alertId) => {
    set((state) => ({
      doctorAlerts: state.doctorAlerts.map((a) =>
        a.id === alertId ? { ...a, acknowledged: true } : a
      ),
    }));
    try {
      const resp = await fetch('/api/alerts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId }),
      });
      const data = await resp.json();
      if (data?.ok && Array.isArray(data.alerts)) {
        set({ doctorAlerts: data.alerts });
      }
    } catch {
      // Optimistic update kept
    }
  },

  prescribeMedication: async (input) => {
    const mrn = get().activePatientId;
    try {
      const resp = await fetch('/api/prescriptions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mrn, ...input }),
      });
      const data = await resp.json();
      if (resp.ok && data?.ok && data?.patient) {
        set((state) => ({
          patients: {
            ...state.patients,
            [mrn]: data.patient,
          },
        }));
        return true;
      }
    } catch {
      // Fall through
    }
    return false;
  },

  refreshTwinState: async (role) => {
    try {
      const pResp = await fetch('/api/patients');
      const pData = await pResp.json();
      if (pData?.ok && Array.isArray(pData.patients)) {
        get().hydrateFromBackend(pData.patients, pData.source || 'local-fallback');
      }
      if (role === 'clinician') {
        const aResp = await fetch('/api/alerts');
        const aData = await aResp.json();
        if (aData?.ok && Array.isArray(aData.alerts)) {
          set({ doctorAlerts: aData.alerts });
        }
      }
    } catch {
      // Non-blocking poll
    }
  },

  setActiveView: (view) =>
    set({
      activeView: view,
      userRole: view === 'patient_portal' ? 'patient' : 'clinician',
    }),

  selectPatient: (mrn) =>
    set((state) => {
      const nextPatient = state.patients[mrn];
      return {
        activePatientId: mrn,
        mriSliceIndex: nextPatient.segmentation.sliceIndex,
        pdeParams: { ...nextPatient.pdeDefaults },
      };
    }),

  setMriSequence: (seq) => set({ mriSequence: seq }),
  setMriSliceIndex: (slice) => set({ mriSliceIndex: slice }),
  setGradCamMode: (mode) => set({ gradCamMode: mode }),
  setGradCamOpacity: (opacity) => set({ gradCamOpacity: opacity }),
  setMriEvaluatorOpen: (open) => set({ isMriEvaluatorOpen: open }),

  syncCurrentScanToDb: async () => {
    const state = get();
    const patient = state.patients[state.activePatientId];
    set({ dbSyncStatus: 'SYNCING' });
    try {
      await fetch('/api/patients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'sync_scan',
          mrn: patient.mrn,
          segmentation: patient.segmentation,
        }),
      });
      set({ dbSyncStatus: 'SYNCED' });
    } catch {
      set({ dbSyncStatus: 'LOCAL FALLBACK' });
    }
  },

  setCorticalOpacity: (opacity) => set({ corticalOpacity: opacity }),
  setCameraPreset: (preset) => set({ cameraPreset: preset }),
  setViewerRenderMode: (mode) => set({ viewerRenderMode: mode }),

  updatePdeParams: (patch) =>
    set((state) => ({ pdeParams: { ...state.pdeParams, ...patch } })),

  setChatEngine: (engine) => set({ chatEngine: engine }),
  setApiKeys: (keys) => set({ apiKeys: keys }),
  setApiConfigOpen: (open) => set({ isApiConfigOpen: open }),
  setReportWriterOpen: (open) => set({ isReportWriterOpen: open }),
  setAudioPlaying: (playing) => set({ isAudioPlaying: playing }),

  addChatMessage: (msg) =>
    set((state) => {
      const current = state.chatMessages[state.activePatientId] || [];
      return {
        chatMessages: {
          ...state.chatMessages,
          [state.activePatientId]: [...current, msg],
        },
      };
    }),

  resetChat: () =>
    set((state) => {
      const patient = state.patients[state.activePatientId];
      return {
        chatMessages: {
          ...state.chatMessages,
          [state.activePatientId]: buildInitialChat(patient),
        },
      };
    }),

  toggleMedicationStatus: (medId, status) => {
    const mrn = get().activePatientId;
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'medication',
        mrn,
        medicationId: medId,
        status,
      }),
    }).catch(() => null);

    set((state) => {
      const patient = state.patients[state.activePatientId];
      const updatedMeds = patient.medications.map((m) => {
        if (m.id !== medId) return m;
        const delta = status === 'Taken' ? 0.6 : status === 'Missed' ? -2.4 : 0;
        return {
          ...m,
          status,
          adherencePct: Math.max(50, Math.min(100, Math.round((m.adherencePct + delta) * 10) / 10)),
        };
      });
      return {
        patients: {
          ...state.patients,
          [state.activePatientId]: {
            ...patient,
            medications: updatedMeds,
          },
        },
      };
    });
  },

  logSymptom: (type, severity, notes) => {
    const mrn = get().activePatientId;
    fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: 'symptom',
        mrn,
        type,
        severity,
        notes,
      }),
    }).catch(() => null);

    set((state) => {
      const patient = state.patients[state.activePatientId];
      const sevVal = severity === 'Severe' ? 8 : severity === 'Moderate' ? 5 : 2;
      const newEntry = {
        id: `sym-${Date.now()}`,
        type,
        severity,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        notes: notes || `Quick-logged ${severity.toLowerCase()} ${type.toLowerCase()} symptom.`,
      };
      const spark = [...patient.symptomSparkline];
      const last = { ...spark[spark.length - 1] };
      if (type === 'Headache') last.Headache = sevVal;
      if (type === 'Seizure') last.Seizure = sevVal;
      if (type === 'Fatigue') last.Fatigue = sevVal;
      spark[spark.length - 1] = last;

      const triggerEmergency =
        severity === 'Severe' ||
        type === 'Seizure' ||
        (severity === 'Moderate' && (type === 'Speech' || type === 'Motor' || type === 'Vision'));

      const newAlert: DoctorAlert | null = triggerEmergency
        ? {
          id: `alert-${Date.now()}`,
          mrn,
          patientName: patient.name,
          symptomType: type,
          severity,
          notes: newEntry.notes || '',
          timestamp: newEntry.timestamp,
          acknowledged: false,
        }
        : null;

      return {
        doctorAlerts: newAlert
          ? [newAlert, ...state.doctorAlerts]
          : state.doctorAlerts,
        patients: {
          ...state.patients,
          [state.activePatientId]: {
            ...patient,
            symptomLogs: [newEntry, ...patient.symptomLogs],
            symptomSparkline: spark,
            rano: triggerEmergency
              ? {
                ...patient.rano,
                triageLevel: 'CRITICAL',
                triageLabel: 'Triage: CRITICAL / PATIENT ALERT',
                emergencyAlert: true,
                emergencyHeadline: `CRITICAL PATIENT SYMPTOM ALERT (${patient.name} • ${mrn}): ${severity.toUpperCase()} ${type.toUpperCase()}`,
              }
              : patient.rano,
          },
        },
      };
    });
  },

  saveAttendingReport: (reportInput) =>
    set((state) => {
      const patient = state.patients[state.activePatientId];
      const created: ClinicalReportRecord = {
        ...reportInput,
        id: `rep-${Date.now()}`,
        createdAt: new Date().toLocaleString(),
      };
      return {
        patients: {
          ...state.patients,
          [state.activePatientId]: {
            ...patient,
            latestReport: created,
            reportHistory: [patient.latestReport, ...patient.reportHistory],
          },
        },
      };
    }),

  applyVerifiedDocument: (rawText, outcome) =>
    set((state) => {
      const patient = state.patients[state.activePatientId];
      const clinician =
        CLINICIANS.find((c) => c.id === state.activeClinicianId)?.name ||
        'Dr. Aris Thorne';

      const nextEt = outcome.extractedMetrics.etCm3 ?? patient.segmentation.etCm3;
      const nextEd = outcome.extractedMetrics.edCm3 ?? patient.segmentation.edCm3;
      const nextWt =
        outcome.extractedMetrics.wtCm3 ??
        Math.round((nextEt + patient.segmentation.tcCm3 + nextEd) * 10) / 10;
      const nextRcbv = outcome.extractedMetrics.rcbv ?? patient.rano.rcbvPerfusion;

      const newReport: ClinicalReportRecord = {
        id: `rep-ver-${Date.now()}`,
        title: outcome.detectedType,
        templateType: 'Uploaded Clinical Verification',
        author: clinician,
        createdAt: new Date().toLocaleString(),
        ranoCategory: outcome.ranoClassification,
        technicalFindings: rawText.trim(),
        plainLanguageSummary: outcome.plainLanguageSummary,
        entities: outcome.entities,
      };

      return {
        patients: {
          ...state.patients,
          [state.activePatientId]: {
            ...patient,
            segmentation: {
              ...patient.segmentation,
              etCm3: nextEt,
              edCm3: nextEd,
              wtCm3: nextWt,
            },
            rano: {
              ...patient.rano,
              rcbvPerfusion: nextRcbv,
              classification: outcome.ranoClassification,
              triageLevel: outcome.triageLevel,
              triageLabel: outcome.triageLabel,
              emergencyAlert: outcome.emergencyAlert,
              emergencyHeadline: outcome.emergencyHeadline,
              recurrenceRiskLabel:
                outcome.triageLevel === 'CRITICAL'
                  ? 'High progression / acute risk'
                  : outcome.triageLevel === 'MILD'
                    ? 'Minimal recurrence risk'
                    : 'Low recurrence risk',
            },
            latestReport: newReport,
            reportHistory: [patient.latestReport, ...patient.reportHistory],
          },
        },
      };
    }),
}));
