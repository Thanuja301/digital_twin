import { NextResponse } from 'next/server';
import { listDoctors, listPatients } from '@/services/persistenceService';

/**
 * Public non-sensitive directory for LoginGate quick-access cards & display names (never exposes passwords/PINs).
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  const doctors = listDoctors().map((d) => ({
    id: d.id,
    name: d.name,
    email: d.email,
    title: d.title,
    specialty: d.specialty,
    clearance: d.clearance,
  }));

  const { patients } = await listPatients();
  const patientDirectory = patients.map((p) => ({
    mrn: p.mrn,
    name: p.name,
    shortDiagnosis: p.shortDiagnosis,
  }));

  return NextResponse.json({
    ok: true,
    doctors,
    patients: patientDirectory,
  });
}
