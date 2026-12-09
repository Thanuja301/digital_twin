-- ============================================================================
-- Healthcare Companion: AI-Powered Cancer Care
-- Multimodal Deep Learning, 3D Brain Modeling & Patient Health Twin
-- Enterprise Supabase PostgreSQL Schema, RLS Policies, Storage & Cohort Seeds
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Patients Table
CREATE TABLE IF NOT EXISTS patients (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mrn TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  age INTEGER NOT NULL,
  diagnosis TEXT NOT NULL,
  anatomical_lobe TEXT NOT NULL,
  treatment_phase TEXT NOT NULL,
  kps_score INTEGER NOT NULL CHECK (kps_score BETWEEN 0 AND 100),
  stereotactic_x NUMERIC(6,2) NOT NULL,
  stereotactic_y NUMERIC(6,2) NOT NULL,
  stereotactic_z NUMERIC(6,2) NOT NULL,
  next_visit TEXT,
  assigned_clinician TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Molecular Profiles Table
CREATE TABLE IF NOT EXISTS molecular_profiles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID UNIQUE REFERENCES patients(id) ON DELETE CASCADE,
  idh_status TEXT NOT NULL,
  idh_variant TEXT,
  mgmt_status TEXT NOT NULL,
  mgmt_methylation_pct NUMERIC(5,2),
  codeletion_1p19q TEXT NOT NULL,
  tert_promoter TEXT,
  atrx_status TEXT,
  ki67_index TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. MRI Scans & MONAI 3D SegResNet Volumetrics Table
CREATE TABLE IF NOT EXISTS mri_scans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  scan_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  sequences TEXT[] NOT NULL DEFAULT ARRAY['T1', 'T1ce', 'T2', 'FLAIR'],
  nifti_storage_path TEXT,
  gradcam_overlay_path TEXT,
  et_volume_cm3 NUMERIC(7,2) NOT NULL,
  tc_volume_cm3 NUMERIC(7,2) NOT NULL,
  ed_volume_cm3 NUMERIC(7,2) NOT NULL,
  wt_volume_cm3 NUMERIC(7,2) NOT NULL,
  dice_score NUMERIC(5,4) NOT NULL,
  resnet18_accuracy NUMERIC(5,2) DEFAULT 89.47,
  resnet18_sensitivity NUMERIC(5,2) DEFAULT 100.00,
  resnet18_specificity NUMERIC(5,2) DEFAULT 73.33,
  resnet18_roc_auc NUMERIC(5,4) DEFAULT 0.9652,
  resnet18_pr_auc NUMERIC(5,4) DEFAULT 0.9755,
  rcbv_perfusion NUMERIC(5,2) NOT NULL,
  weeks_post_rt INTEGER NOT NULL,
  synced_to_twin BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Clinical Reports (Attending & Verified Uploaded Reports)
CREATE TABLE IF NOT EXISTS clinical_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  report_type TEXT NOT NULL,
  author_clinician TEXT NOT NULL,
  rano_classification TEXT NOT NULL,
  triage_level TEXT NOT NULL CHECK (triage_level IN ('MILD', 'MODERATE', 'CRITICAL')),
  technical_findings TEXT NOT NULL,
  plain_language_summary TEXT NOT NULL,
  extracted_entities JSONB DEFAULT '[]'::jsonb,
  pdf_storage_path TEXT,
  verified BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. Medications & Adherence Table
CREATE TABLE IF NOT EXISTS medications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dosage TEXT NOT NULL,
  schedule TEXT NOT NULL,
  adherence_pct NUMERIC(5,2) NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('Taken', 'Due', 'Missed')),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Symptom Logs Table
CREATE TABLE IF NOT EXISTS symptom_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  symptom_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Mild', 'Moderate', 'Severe')),
  notes TEXT,
  logged_at TIMESTAMPTZ DEFAULT NOW()
);

-- 7. Twin Timeline (Longitudinal Trajectory Snapshots)
CREATE TABLE IF NOT EXISTS twin_timeline (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  timepoint_label TEXT NOT NULL,
  week_number INTEGER NOT NULL,
  et_cm3 NUMERIC(7,2) NOT NULL,
  wt_cm3 NUMERIC(7,2) NOT NULL,
  adherence_pct NUMERIC(5,2) NOT NULL,
  kps_score INTEGER NOT NULL,
  rano_status TEXT NOT NULL,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Counterfactual Biophysical Simulations (Fisher-Kolmogorov PDE)
CREATE TABLE IF NOT EXISTS counterfactual_simulations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
  diffusivity_d NUMERIC(6,4) NOT NULL,
  proliferation_rho NUMERIC(6,4) NOT NULL,
  kill_rate_k NUMERIC(6,4) NOT NULL,
  regimen TEXT NOT NULL,
  horizon_days INTEGER NOT NULL,
  predicted_volume_cm3 NUMERIC(7,2) NOT NULL,
  predicted_kps INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES (RBAC: Clinician vs Patient Portal)
-- ============================================================================
ALTER TABLE patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE molecular_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE mri_scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE symptom_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE twin_timeline ENABLE ROW LEVEL SECURITY;
ALTER TABLE counterfactual_simulations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "clinician_or_self_patients" ON patients
  FOR ALL USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR mrn = auth.jwt() ->> 'patient_mrn'
  );

CREATE POLICY "clinician_or_self_molecular" ON molecular_profiles
  FOR SELECT USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_or_self_scans" ON mri_scans
  FOR SELECT USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_or_self_reports" ON clinical_reports
  FOR SELECT USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_write_reports" ON clinical_reports
  FOR INSERT WITH CHECK (auth.jwt() ->> 'role' = 'clinician');

CREATE POLICY "clinician_or_self_medications" ON medications
  FOR ALL USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_or_self_symptoms" ON symptom_logs
  FOR ALL USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_or_self_timeline" ON twin_timeline
  FOR SELECT USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

CREATE POLICY "clinician_or_self_simulations" ON counterfactual_simulations
  FOR ALL USING (
    auth.jwt() ->> 'role' = 'clinician'
    OR patient_id IN (SELECT id FROM patients WHERE mrn = auth.jwt() ->> 'patient_mrn')
  );

-- ============================================================================
-- SUPABASE STORAGE BUCKETS (NIfTI / 2D MRI Scans & Generated Clinical PDFs)
-- ============================================================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('mri-scans', 'mri-scans', false), ('clinical-pdfs', 'clinical-pdfs', false)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- PRE-SEEDED PATIENT COHORT (0042-LT, 0043-RF, 0044-RP)
-- ============================================================================
INSERT INTO patients (mrn, full_name, age, diagnosis, anatomical_lobe, treatment_phase, kps_score, stereotactic_x, stereotactic_y, stereotactic_z, next_visit, assigned_clinician)
VALUES
  ('0042-LT', 'V. Thanuja', 24, 'HIGH-GRADE GLIOMA (LEFT TEMPORAL)', 'LEFT TEMPORAL LOBE', 'Active Chemoradiation (Week 12 Post-RT)', 80, -34, 12, -18, 'Dec 18, 2026 • 09:30 AM', 'Dr. Aris Thorne'),
  ('0043-RF', 'Marcus Chen', 58, 'GLIOBLASTOMA (RIGHT FRONTAL)', 'RIGHT FRONTAL LOBE', 'Post-Surgical Adjuvant TMZ (Cycle 4)', 70, 32, 38, 24, 'Dec 14, 2026 • 11:00 AM', 'Dr. Elena Rostova'),
  ('0044-RP', 'Priya Sharma', 41, 'OLIGODENDROGLIOMA (RIGHT PARIETAL)', 'RIGHT PARIETAL LOBE', 'Surveillance Post-PCV (Month 14)', 90, 28, -26, 34, 'Jan 12, 2027 • 10:15 AM', 'Dr. Marcus Vance')
ON CONFLICT (mrn) DO NOTHING;

INSERT INTO molecular_profiles (patient_id, idh_status, idh_variant, mgmt_status, mgmt_methylation_pct, codeletion_1p19q, tert_promoter, atrx_status, ki67_index)
SELECT id, 'IDH1 R132H MUTANT', 'c.395G>A (p.Arg132His)', 'MGMT PROMOTER METHYLATED (74.2%)', 74.2, '1p/19q NON-CODELETED', 'Wildtype', 'Loss of Nuclear Expression', '18.5%'
FROM patients WHERE mrn = '0042-LT'
ON CONFLICT (patient_id) DO NOTHING;

INSERT INTO molecular_profiles (patient_id, idh_status, idh_variant, mgmt_status, mgmt_methylation_pct, codeletion_1p19q, tert_promoter, atrx_status, ki67_index)
SELECT id, 'IDH-WILDTYPE', 'Wildtype (WHO CNS Grade 4)', 'MGMT PROMOTER UNMETHYLATED (8.4%)', 8.4, '1p/19q NON-CODELETED', 'C228T Mutant', 'Retained', '42.0%'
FROM patients WHERE mrn = '0043-RF'
ON CONFLICT (patient_id) DO NOTHING;

INSERT INTO molecular_profiles (patient_id, idh_status, idh_variant, mgmt_status, mgmt_methylation_pct, codeletion_1p19q, tert_promoter, atrx_status, ki67_index)
SELECT id, 'IDH1 R132H MUTANT', 'c.395G>A (p.Arg132His)', 'MGMT PROMOTER METHYLATED (88.6%)', 88.6, '1p/19q CODELETED', 'C250T Mutant', 'Retained', '6.2%'
FROM patients WHERE mrn = '0044-RP'
ON CONFLICT (patient_id) DO NOTHING;
