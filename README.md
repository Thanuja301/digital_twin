# Healthcare Companion
**Multimodal Deep Learning, 3D Brain Modeling & Patient Health Twin for Brain Cancer**

An enterprise-grade **Next.js 14 (App Router, TypeScript)** clinical platform featuring strict 3-role RBAC authentication (**Clinician**, **Patient**, **Admin**), separated page-style views, interactive 3D WebGL brain & tumor modeling, pure TypeScript + PyTorch CT/MRI deep-learning inference, Fisher-Kolmogorov biophysical PDE forecasting, RANO 2.0 pseudoprogression triage, prescription & dose-alarm tracking, real-time critical symptom alerts, Bio_ClinicalBERT NLP parsing, and GraphRAG Care Companion AI.

---

## Key Features & Role Architecture

### 1. Mandatory RBAC Login Gate & Strict Role Isolation
* **Authenticated Entry Gate (`src/components/auth/LoginGate.tsx`, `src/lib/auth.ts`)**: Every user must authenticate via HMAC-SHA256 signed HTTP-only session cookies (`hc_twin_session`) before accessing any portal.
* **Three Strictly Isolated Roles**:
  * **🩺 Clinician / Doctor (`dr.thorne@neurotwin.ai`, `dr.rostova@neurotwin.ai`, `dr.vance@neurotwin.ai` / default password `neuro2026`, or dynamic Admin-created doctors)**:
    * Session is **locked** to the signed-in doctor (doctors cannot switch into or access another doctor's identity/page, and cannot access the Patient Portal or Admin Portal).
    * View all registered patients across the cohort, upload & analyze CT/MRI scans (`.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tif`, `.tiff`, `.nii`, `.nii.gz`), write new prescriptions (`POST /api/prescriptions`), receive critical patient symptom alerts (`GET /api/alerts`), and sign attending reports (`POST /api/reports`).
  * **👤 Patient (MRN `0042`, `0043`, `0044`, or Admin-registered MRNs / default PIN `2026`)**:
    * Strictly isolated to **their own MRN** (`403 Forbidden` on any cross-patient, doctor, or admin API request).
    * View read-only scan reports, 3D brain localization, longitudinal trends, medicine doses with **untaken dose alarms**, log their own symptoms (reflected to both Patient & Doctor, triggering critical doctor alerts when severe), chat with Care Companion GPT, and export PDF/Audio summaries (Attending Report Writer removed).
  * **🛡️ System Administrator (`admin@neurotwin.ai` / password `admin2026`)**:
    * Exclusive access to the **Admin Portal** (`src/components/views/AdminPortalView.tsx`, `/api/admin/doctors`, `/api/admin/patients`).
    * Create and edit Doctor accounts (name, email, password, title, specialty, clearance) and Patient records (demographics, diagnosis, lobe, KPS, treatment phase, next visit, portal PIN). Changes take effect immediately on login and across all portals.

---

### 2. Page-Style Clinical & Patient Views
* **Clinician Pages**:
  1. **Overview & 3D Brain**: Interactive `Three.js` WebGL holographic head wireframe + cortical brain hemispheres with gyri/sulci, stereotactic `ET`/`TC`/`ED` tumor meshes, molecular biomarker helix, and RANO 2.0 summary.
  2. **MRI & Grad-CAM**: Dual `T1ce` / `T2-FLAIR` neuro-anatomical axial MRI slice viewers, 4-channel NIfTI sequence toggle (`T1`, `T1ce`, `T2`, `FLAIR`), Grad-CAM saliency overlay, direct CT/MRI upload, and Multi-View MRI Evaluator modal.
  3. **Forecasting & RANO**: RANO 2.0 & PsP Guard (`12w` post-RT window, `rCBV` vs `1.75` cutoff) + calibrated Fisher-Kolmogorov PDE simulation (`0–180d` Tumor Volume & KPS counterfactual curves with $D$, $\rho$, $k_{\text{kill}}$ sliders).
  4. **Prescriptions & Alerts**: Critical Patient Symptom Alerts Inbox, Doctor Prescription Writer (synced immediately to that patient's Medications & Doses page), Medicine Dose Alarm monitor, and Shared Symptom History.
  5. **AI Companion & Reports**: Bio_ClinicalBERT entity extraction, 6th-grade plain-language summary, Edge-TTS/Web Speech audio playback, Attending Report Writer, and Care Companion GPT (`GPT-4o`, `GPT-4o-mini`, `Groq Qwen-3.8 / LLaMA`, `Bio-LLM`) grounded in NCCN v2026.1 & AAN guidelines.
  6. **Verify Reports & Scans**: Drag-and-drop clinical report & brain CT/MRI verification hub with strict non-medical rejection gate and 4 pre-loaded scenarios.
* **Patient Pages**:
  1. **My Health Overview**: Digital Twin status banner, 4 stat cards, Technical vs. Plain-Language scan report, audio summary, and official PDF download.
  2. **3D Brain & Trends**: Interactive 3D brain tumor localization viewer and longitudinal volumetric/adherence charts.
  3. **Medications & Doses**: Exact dosages, schedules, instructions, prescribing doctor, dose intake toggles (`Taken` / `Not Taken (Due)` / `Missed`), and flashing **`🔔 MEDICINE DOSE ALARM`** whenever a dose hasn't been taken.
  4. **Symptom Logger**: Interactive patient symptom logger (`Headache`, `Vision`, `Seizure`, `Fatigue`, `Speech`, `Motor` + `Mild` / `Moderate` / `Severe` + notes) synced to both Patient and Doctor, plus 7-day sparkline and history.
  5. **Care Companion Chat**: Interactive patient-friendly GraphRAG chatbot.

---

### 3. Multi-Modality CT + MRI CNN & Serverless Vercel Inference
* **Training Pipeline (`scripts/train_models.py`)**: Trained a 3-stage PyTorch CNN (`BrainMriCNN`, `24 → 48 → 96` channels) across **7,253 balanced healthy and tumor CT + MRI scans** (`5,802` train / `1,451` holdout) from `data/` plus 3D NIfTI volume inspection (`0042_followup_scan_{t1,t1ce,t2,flair}.nii.gz`):
  * **Accuracy**: `96.76%`
  * **Specificity (Healthy CT & MRI)**: `97.78%`
  * **Sensitivity (Tumor Detection)**: `95.76%`
  * **ROC-AUC**: `0.9917` | **PR-AUC**: `0.9931`
* **Pure TypeScript Production Inference (`src/services/tsCnnInference.ts`)**: Exports trained weights to `database/trained_ts_weights.json` and runs in-memory decoding (`jpeg-js` / `pngjs`) + CNN forward pass directly in Node.js (~`650–800 ms`, zero Python dependency or `/var/task` writes on Vercel Serverless, using `os.tmpdir()` when needed). Local Python NumPy inference (`scripts/predict_mri.py`) also handles `.nii`/`.nii.gz` 3D NIfTI volumes.

---

## Tech Stack & Repository Structure

* **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, Three.js, Recharts, Lucide React, KaTeX, Zustand, jsPDF
* **Backend & AI**: Next.js Route Handlers (`/api/**`), Server Actions (`src/app/actions/clinicalActions.ts`), Zod validation, `pdf-lib`, `jpeg-js`, `pngjs`, `openai`, `groq-sdk`, Python (`PyTorch`, `NumPy`, `Pillow`, `NiBabel`, `scikit-learn`)
* **Database**: Supabase PostgreSQL + RLS (`database/supabase_schema.sql`) with automatic resilient fallback (`os.tmpdir()` / `database/local_twin_db.json`)

```text
├── data/
│   ├── sample_reports/          # 4 standardized neuro-oncology clinical scenarios
│   └── sample_scans/            # 253 labeled MRI scans + 4 NIfTI (.nii.gz) 3D volumes
├── database/
│   ├── supabase_schema.sql      # PostgreSQL schema, RLS policies & cohort seeds
│   ├── trained_models.json      # Holdout metrics & dataset metadata
│   ├── trained_mri_classifier.pt
│   ├── trained_mri_weights.npz
│   └── trained_ts_weights.json  # Pure TypeScript CNN weights for Vercel serverless
├── scripts/
│   ├── train_models.py          # Multi-modality CT+MRI PyTorch CNN training pipeline
│   └── predict_mri.py           # Sub-second NumPy CNN + NIfTI inference script
└── src/
    ├── app/
    │   ├── actions/             # Next.js Server Actions
    │   ├── api/                 # Admin, Auth, Alerts, Patients, Prescriptions, Scans, Reports, Chat, PDF, TTS, PDE, RANO
    │   ├── globals.css          # Cybernetic HUD theme, scanlines & glow utilities
    │   └── page.tsx             # Server-enforced RBAC entry point
    ├── components/              # LoginGate, AdminPortalView, PatientPortalView, HUD Chrome, 3D Viewer, Meds, Symptoms & Panels
    ├── lib/                     # Auth HMAC cookies, Zod schemas, PDE solver, NLP analyzer
    ├── services/                # Persistence, tsCnnInference, GraphRAG, Inference, PDF & TTS services
    └── store/useTwinStore.ts    # Zustand global Digital Twin state
```

---

## Setup & Deployment

### 1. Environment Variables
Copy `.env.example` to `.env` and configure any optional keys:
```bash
SUPABASE_URL=
SUPABASE_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
GROQ_API_KEY=
OPENAI_API_KEY=
HF_API_TOKEN=
```

### 2. Install & Run Locally
```bash
npm install
npm run build
npm run start
```
For development mode:
```bash
npm run dev
```

### 3. Retrain the CT + MRI Classifier
```bash
npm run train
```

---

> **Clinical Research Disclaimer**: Investigational AI decision-support Digital Twin (non-FDA independent diagnostic device). All clinical outputs require attending neuro-oncologist verification.
