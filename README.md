# Healthcare Companion: AI-Powered Cancer Care
**Multimodal Deep Learning, 3D Brain Modeling & Patient Health Twin for Brain Cancer**

An enterprise-grade **Next.js 14 (App Router, TypeScript)** clinical workstation and read-only patient portal rendered in a cybernetic clinical HUD aesthetic, combining 3D WebGL neuro-anatomical modeling, multi-modality CT/MRI PyTorch classification, Fisher-Kolmogorov biophysical PDE forecasting, RANO 2.0 pseudoprogression triage, Bio_ClinicalBERT NLP entity extraction, and GraphRAG Care Companion AI.

---

## Key Features & Clinical Modules

### 1. Mandatory RBAC Login Gate & Strict Data Isolation
* **Authenticated Entry Gate (`src/components/auth/LoginGate.tsx`, `src/lib/auth.ts`)**: All users must sign in via HMAC-SHA256 signed HTTP-only session cookies (`hc_twin_session`) before accessing any clinical module.
* **Strict Role Separation**:
  * **Clinicians / Hospital Staff** (`dr.thorne@neurotwin.ai`, `dr.rostova@neurotwin.ai`, `dr.vance@neurotwin.ai` / password `neuro2026`, or 1-Click Quick Sign-In):
    * Access the **3-Column Clinician Workstation** and **Clinical Document Verification Hub** (blocked from Patient Portal).
    * View all patients across the cohort and register new patients (`+ Add Patient` → `POST /api/patients/create`).
    * Upload CT/MRI scans (`.jpg`, `.jpeg`, `.png`, `.webp`, `.bmp`, `.tif`, `.tiff`, `.nii`, `.nii.gz`) and verify clinical reports.
  * **Patients** (MRN `0042`, `0043`, `0044`, or newly created MRNs / PIN `2026`, or 1-Click Patient Sign-In):
    * Strictly isolated to **their own MRN** (`403 Forbidden` on any cross-patient or clinician API request).
    * Access a **Read-Only Patient Portal** (all clinical findings, medication adherence, symptom history, 3D viewer, and longitudinal trends are read-only; Attending Report Writer is removed) with an interactive **Care Companion GPT** chatbot and PDF/Audio export.

### 2. 3-Column Cybernetic HUD Workstation
* **Left Column**:
  * **3D Volumetric Segmentation (MONAI)**: Dual `T1ce` / `T2-FLAIR` neuro-anatomical axial MRI slice viewers, 4-channel NIfTI sequence switcher (`T1`, `T1ce`, `T2`, `FLAIR`), slice slider, `ET` / `TC` / `ED` / `WT` / `Dice` telemetry, direct MRI scan upload, and **Multi-View MRI Evaluator** modal (`Original MRI`, `Neural Attention Heatmap`, `Grad-CAM Anatomical Saliency Overlay`, plus trained dataset inspector & retrain trigger).
  * **Neural Attention & Grad-CAM**: Interactive saliency overlay blend slider and `2D ResNet-18` / `3D SegResNet` toggle.
  * **Molecular & Biomarker Profile**: Animated SVG DNA double-helix, genomic waveform, and `IDH1` / `MGMT` / `1p/19q` / `KPS` callout nodes.
* **Center Hero Panel**:
  * **3D Anatomical Brain & Tumor Localization (`Three.js` WebGL)**: Translucent holographic head wireframe housing cerebral hemispheres with procedural gyri/sulci, cerebellum, brainstem, stereotactic `ET`/`TC`/`ED` tumor meshes with projected neon leader-lines, spherical `N/S/E/W` compass, orbital `W`/`E` ring, cortical opacity slider, camera presets, and `WebGL Voxel Renderer` mode.
* **Right Column**:
  * **RANO 2.0 & PsP Guard**: Pseudoprogression vs. recurrence dual-curve analyzer (`12w` post-RT window, `rCBV` vs. `1.75` cutoff, dynamic `MILD` / `MODERATE` / flashing `CRITICAL STAT` triage banner).
  * **Biophysical In-Silico Forecasting**: Calibrated Fisher-Kolmogorov reaction-diffusion PDE solver (`0–180` day Tumor Volume & KPS counterfactual curves for `Standard TMZ`, `Dose-Dense TMZ`, `Treatment Hold`, and toggleable `Lomustine` with interactive $D$, $\rho$, $k_{\text{kill}}$ sliders).
  * **Care Companion GPT & Attending Report**: Bio_ClinicalBERT entity extraction, 6th-grade plain-language translation, Edge-TTS / Web Speech audio summary, Attending Report Writer modal, Care Companion GPT (`GPT-4o`, `GPT-4o-mini`, `Groq LLaMA-3.3 70B / Qwen-3.8`, `Bio-LLM`) grounded in NCCN v2026.1 & AAN guidelines, medication adherence, and symptom sparklines.

### 3. Multi-Modality CT + MRI PyTorch CNN (`scripts/train_models.py` & `scripts/predict_mri.py`)
* Trained across **7,253 balanced healthy and tumor CT + MRI scans** (`5,802` train / `1,451` holdout) from `data/` plus 3D NIfTI volume inspection (`0042_followup_scan_{t1,t1ce,t2,flair}.nii.gz`):
  * **Accuracy**: `96.76%`
  * **Specificity (Healthy CT & MRI)**: `97.78%`
  * **Sensitivity (Tumor Detection)**: `95.76%`
  * **ROC-AUC**: `0.9917` | **PR-AUC**: `0.9931`
* Inference exports weights to `database/trained_mri_weights.npz` for sub-second (~1.5s) NumPy-accelerated classification, automatically handling normal scans (`0.0 cm³` lesion burden) and NIfTI `.nii`/`.nii.gz` mid-axial slice extraction.

---

## Tech Stack & Repository Structure

* **Frontend**: Next.js 14 (App Router), TypeScript, Tailwind CSS, Three.js, Recharts, Lucide React, KaTeX, Zustand, jsPDF
* **Backend & AI**: Next.js Route Handlers (`/api/**`), Server Actions (`src/app/actions/clinicalActions.ts`), Zod validation, `pdf-lib`, `openai`, `groq-sdk`, Python (`PyTorch`, `NumPy`, `Pillow`, `NiBabel`, `scikit-learn`)
* **Database**: Supabase PostgreSQL + RLS (`database/supabase_schema.sql`) with automatic disk-backed fallback (`database/local_twin_db.json`)

```text
├── data/
│   ├── sample_reports/          # 4 standardized neuro-oncology clinical scenarios
│   └── sample_scans/            # 253 labeled MRI scans + 4 NIfTI (.nii.gz) 3D volumes
├── database/
│   ├── supabase_schema.sql      # PostgreSQL schema, RLS policies & cohort seeds
│   ├── trained_models.json      # Holdout metrics & dataset metadata
│   ├── trained_mri_classifier.pt
│   └── trained_mri_weights.npz
├── scripts/
│   ├── train_models.py          # Multi-modality CT+MRI PyTorch CNN training pipeline
│   └── predict_mri.py           # Sub-second NumPy CNN + NIfTI inference script
└── src/
    ├── app/
    │   ├── actions/             # Next.js Server Actions
    │   ├── api/                 # Auth, Patients, Scans, Reports, Chat, PDF, TTS, PDE, RANO
    │   ├── globals.css          # Cybernetic HUD theme, scanlines & glow utilities
    │   └── page.tsx             # Server-enforced RBAC entry point
    ├── components/              # LoginGate, HUD Chrome, 3D Viewer, Left/Right Panels & Portals
    ├── lib/                     # Auth HMAC cookies, Zod schemas, PDE solver, NLP analyzer
    ├── services/                # Persistence, GraphRAG, Inference, PDF & TTS services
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
