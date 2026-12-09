import React from 'react';
import { TwinWorkspaceApp } from '@/components/TwinWorkspaceApp';
import { getServerSession } from '@/lib/auth';
import { listPatients } from '@/services/persistenceService';
import { PatientProfile } from '@/types/clinical';

export const dynamic = 'force-dynamic';

export default async function HealthcareCompanionPage() {
  const session = getServerSession();

  let scopedPatients: PatientProfile[] = [];
  let source = 'unauthenticated';

  if (session && session.role !== 'admin') {
    const res = await listPatients();
    source = res.source;
    scopedPatients =
      session.role === 'patient'
        ? res.patients.filter((p) => p.mrn === session.patientMrn)
        : res.patients;
  }

  return (
    <TwinWorkspaceApp
      initialSession={session}
      initialPatients={scopedPatients}
      initialDbSource={source}
    />
  );
}
