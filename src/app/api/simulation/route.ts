import { NextResponse } from 'next/server';
import { assertCanAccessPatient, getServerSession } from '@/lib/auth';
import { simulateFisherKolmogorov } from '@/lib/biophysics';
import { PdeSimulationSchema } from '@/lib/validation/clinicalSchemas';
import {
  getPatientByMrn,
  saveCounterfactualSimulation,
} from '@/services/persistenceService';

export async function POST(req: Request) {
  const session = getServerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  try {
    const json = await req.json();
    const parsed = PdeSimulationSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { mrn, diffusivityD, proliferationRho, killRateK, includeLomustine, persist } =
      parsed.data;

    const forbidden = assertCanAccessPatient(session, mrn);
    if (forbidden) return forbidden;

    const { patient } = await getPatientByMrn(mrn);
    const params = {
      diffusivityD,
      proliferationRho,
      killRateK,
      includeLomustine,
    };
    const trajectories = simulateFisherKolmogorov(
      patient.segmentation.wtCm3,
      patient.kps,
      patient.molecular.mgmtMethylationPct,
      params
    );

    if (persist) {
      const horizon180 = trajectories[trajectories.length - 1];
      await saveCounterfactualSimulation(
        mrn,
        params,
        includeLomustine ? 'Lomustine' : 'Standard TMZ',
        180,
        includeLomustine ? horizon180.lomustineVol : horizon180.standardTmzVol,
        includeLomustine ? horizon180.lomustineKps : horizon180.standardTmzKps
      );
    }

    return NextResponse.json({
      ok: true,
      mrn,
      params,
      trajectories,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
