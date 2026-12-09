import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  authenticateUser,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth';

const LoginSchema = z.object({
  role: z.enum(['clinician', 'patient']),
  identifier: z.string().min(1),
  secret: z.string().optional(),
  quickLogin: z.boolean().default(false),
});

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = LoginSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: 'Invalid login payload.' },
        { status: 400 }
      );
    }

    const session = authenticateUser(parsed.data);
    if (!session) {
      return NextResponse.json(
        {
          ok: false,
          error:
            parsed.data.role === 'clinician'
              ? 'Invalid clinician credentials. Use e.g. dr.thorne@neurotwin.ai / neuro2026 or 1-Click Quick Sign-In.'
              : 'Invalid Patient MRN or Access PIN. Use MRN 0042 / 0043 / 0044 and PIN 2026.',
        },
        { status: 401 }
      );
    }

    const token = signSessionToken(session);
    const res = NextResponse.json({ ok: true, session });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
