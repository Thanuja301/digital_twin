import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  authenticateUser,
  SESSION_COOKIE_NAME,
  signSessionToken,
} from '@/lib/auth';

const LoginSchema = z.object({
  role: z.enum(['clinician', 'patient', 'admin']),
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
            parsed.data.role === 'admin'
              ? 'Invalid Admin credentials. Use admin@neurotwin.ai / admin2026.'
              : parsed.data.role === 'clinician'
              ? 'Invalid doctor email/ID or password.'
              : 'Invalid Patient MRN or Access PIN.',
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
