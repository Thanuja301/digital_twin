import { NextResponse } from 'next/server';
import { assertClinicianRole, getServerSession } from '@/lib/auth';
import { AlertAckSchema } from '@/lib/validation/clinicalSchemas';
import {
  acknowledgeDoctorAlert,
  getDoctorAlerts,
} from '@/services/persistenceService';

export async function GET() {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  return NextResponse.json({
    ok: true,
    alerts: getDoctorAlerts(),
  });
}

export async function POST(req: Request) {
  const session = getServerSession();
  const forbidden = assertClinicianRole(session);
  if (forbidden) return forbidden;

  try {
    const json = await req.json();
    const parsed = AlertAckSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    const alerts = acknowledgeDoctorAlert(parsed.data.alertId);
    return NextResponse.json({ ok: true, alerts });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
