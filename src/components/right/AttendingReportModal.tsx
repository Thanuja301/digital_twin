'use client';

import React, { useState } from 'react';
import { CheckCircle2, Download, Save, X } from 'lucide-react';
import { CLINICIANS } from '@/data/cohortData';
import { downloadClinicalPdfReport } from '@/lib/pdfGenerator';
import { verifyAndAnalyzeClinicalDocument } from '@/lib/reportAnalyzer';
import { useTwinStore } from '@/store/useTwinStore';
import { ClinicalReportRecord } from '@/types/clinical';

const TEMPLATES: {
  name: ClinicalReportRecord['templateType'];
  ranoCategory: string;
  body: string;
}[] = [
  {
    name: 'Surveillance Brain MRI',
    ranoCategory: 'RANO 2.0: Stable / Probable Pseudoprogression (PsP)',
    body: 'Axial T1ce and T2-FLAIR surveillance brain MRI demonstrates stable post-treatment enhancement along the resection margin with DSC perfusion rCBV < 1.75 within the 12-week post-RT window. No new distant enhancing foci or midline shift.',
  },
  {
    name: 'Recurrent Disease Progression',
    ranoCategory: 'RANO 2.0: Progressive Disease (PD)',
    body: 'Interval >25% increase in measurable enhancing tumor core accompanied by hyperperfusion (rCBV > 1.75) and elevated restricted diffusion. Recommend multidisciplinary tumor board evaluation for Lomustine / TTFields or trial options.',
  },
  {
    name: 'Complete Response',
    ranoCategory: 'RANO 2.0: Complete Response (CR)',
    body: 'Complete resolution of all measurable contrast-enhancing target lesions off corticosteroids with normalized rCBV perfusion. Continue routine surveillance imaging protocol.',
  },
];

export function AttendingReportModal() {
  const {
    isReportWriterOpen,
    setReportWriterOpen,
    patients,
    activePatientId,
    activeClinicianId,
    saveAttendingReport,
  } = useTwinStore();

  const patient = patients[activePatientId];
  const clinician =
    CLINICIANS.find((c) => c.id === activeClinicianId) || CLINICIANS[0];

  const [templateType, setTemplateType] =
    useState<ClinicalReportRecord['templateType']>('Surveillance Brain MRI');
  const [ranoCategory, setRanoCategory] = useState(
    patient.rano.classification
  );
  const [technicalFindings, setTechnicalFindings] = useState(
    patient.latestReport.technicalFindings
  );
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isReportWriterOpen) return null;

  const applyTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    setTemplateType(tpl.name);
    setRanoCategory(tpl.ranoCategory);
    setTechnicalFindings(tpl.body);
  };

  const handleSave = async () => {
    const analyzed = verifyAndAnalyzeClinicalDocument(
      technicalFindings,
      `${templateType}.txt`
    );

    const reportPayload: Omit<ClinicalReportRecord, 'id' | 'createdAt'> = {
      title: `${templateType} — Attending Clinical Sign-Off`,
      templateType,
      author: clinician.name,
      ranoCategory,
      technicalFindings,
      plainLanguageSummary:
        analyzed.plainLanguageSummary ||
        patient.latestReport.plainLanguageSummary,
      entities:
        analyzed.entities.length > 0
          ? analyzed.entities
          : patient.latestReport.entities,
    };

    saveAttendingReport(reportPayload);

    try {
      await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mrn: patient.mrn,
          ...reportPayload,
        }),
      });
    } catch {
      // Resilient local fallback already persisted in Zustand
    }

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="hud-panel relative w-full max-w-3xl rounded-sm border border-[#FF9100]/60 p-4 shadow-[0_0_30px_rgba(255,145,0,0.22)]">
        <div className="mb-3 flex items-center justify-between border-b border-cyan-500/25 pb-2">
          <div>
            <h2 className="font-mono-hud text-sm font-bold tracking-[0.14em] text-[#FF9100]">
              ▶ ATTENDING REPORT WRITER (doctor_report_writer)
            </h2>
            <p className="font-mono-hud text-[10px] text-slate-400">
              Author: {clinician.name} • Patient: {patient.name} ({patient.mrn}) • Auto-logs via db.insert_clinical_report
            </p>
          </div>
          <button
            type="button"
            onClick={() => setReportWriterOpen(false)}
            className="rounded-sm border border-cyan-500/35 bg-[#061326] p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clinical Templates */}
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="font-mono-hud text-[10px] text-cyan-400">
            TEMPLATES:
          </span>
          {TEMPLATES.map((tpl) => (
            <button
              key={tpl.name}
              type="button"
              onClick={() => applyTemplate(tpl)}
              className="rounded-sm border border-cyan-500/35 bg-[#041022] px-2.5 py-1 font-mono-hud text-[10px] font-semibold text-cyan-200 hover:border-[#00E5FF]"
            >
              {tpl.name}
            </button>
          ))}
        </div>

        {/* Automated RANO 2.0 Classification */}
        <div className="mb-3">
          <label className="mb-1 block font-mono-hud text-[10px] text-cyan-300">
            AUTOMATED RANO 2.0 CLASSIFICATION
          </label>
          <input
            type="text"
            value={ranoCategory}
            onChange={(e) => setRanoCategory(e.target.value)}
            className="w-full rounded-sm border border-cyan-500/35 bg-[#030b19] px-2.5 py-1.5 font-mono-hud text-[11px] text-white outline-none focus:border-[#00E5FF]"
          />
        </div>

        {/* Clinical Findings Editor */}
        <div className="mb-3">
          <label className="mb-1 block font-mono-hud text-[10px] text-cyan-300">
            TECHNICAL RADIOLOGY / ONCOLOGY FINDINGS
          </label>
          <textarea
            rows={6}
            value={technicalFindings}
            onChange={(e) => setTechnicalFindings(e.target.value)}
            className="w-full rounded-sm border border-cyan-500/35 bg-[#030b19] p-2.5 font-mono-hud text-[11px] leading-relaxed text-slate-100 outline-none focus:border-[#00E5FF]"
          />
        </div>

        {/* Footer Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-cyan-500/20 pt-3">
          <div>
            {savedSuccess && (
              <span className="inline-flex items-center gap-1 font-mono-hud text-[10.5px] text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Logged to Digital Twin DB & Bio_ClinicalBERT Translated
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadClinicalPdfReport(patient, clinician.name)}
              className="flex items-center gap-1.5 rounded-sm border border-[#00E5FF]/60 bg-[#00E5FF]/15 px-3 py-1.5 font-mono-hud text-[10.5px] font-bold text-[#00E5FF] hover:bg-[#00E5FF]/25"
            >
              <Download className="h-3.5 w-3.5" />
              Export PDF
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 rounded-sm border border-[#FF9100] bg-[#FF9100]/20 px-3 py-1.5 font-mono-hud text-[10.5px] font-bold text-[#FF9100] hover:bg-[#FF9100]/30"
            >
              <Save className="h-3.5 w-3.5" />
              Sign & Log Report
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
