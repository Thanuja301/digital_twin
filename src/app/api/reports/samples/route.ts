import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { SAMPLE_CLINICAL_SCENARIOS } from '@/data/cohortData';

const REPORT_META: Record<string, { label: string; badge: string }> = {
  '01_pseudoprogression_radiation_necrosis.txt': {
    label: '01: Pseudoprogression / Radiation Necrosis',
    badge: 'MODERATE • PsP',
  },
  '02_recurrent_high_grade_progression.txt': {
    label: '02: Recurrent High-Grade Progression',
    badge: 'CRITICAL • RANO PD',
  },
  '03_complete_treatment_response.txt': {
    label: '03: Complete Treatment Response',
    badge: 'MILD • RANO CR',
  },
  '04_acute_mass_effect_herniation.txt': {
    label: '04: Acute Mass Effect & Herniation (STAT)',
    badge: 'CRITICAL • STAT',
  },
};

export async function GET() {
  const reportsDir = path.join(process.cwd(), 'data', 'sample_reports');
  try {
    if (fs.existsSync(reportsDir)) {
      const files = fs
        .readdirSync(reportsDir)
        .filter((f) => f.endsWith('.txt'))
        .sort();
      if (files.length > 0) {
        const scenarios = files.map((filename) => ({
          filename,
          label: REPORT_META[filename]?.label || filename,
          badge: REPORT_META[filename]?.badge || 'CLINICAL',
          content: fs.readFileSync(path.join(reportsDir, filename), 'utf8'),
        }));
        return NextResponse.json({
          ok: true,
          source: 'data/sample_reports',
          scenarios,
        });
      }
    }
  } catch {
    // Fallback below
  }

  return NextResponse.json({
    ok: true,
    source: 'bundled-fallback',
    scenarios: SAMPLE_CLINICAL_SCENARIOS,
  });
}
