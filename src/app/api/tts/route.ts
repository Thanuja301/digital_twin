import { NextResponse } from 'next/server';
import { TtsRequestSchema } from '@/lib/validation/clinicalSchemas';
import { synthesizeClinicalAudio } from '@/services/ttsServerService';

export async function POST(req: Request) {
  try {
    const json = await req.json();
    const parsed = TtsRequestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, errors: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await synthesizeClinicalAudio(parsed.data);

    if (result.mode === 'openai-audio' && result.audioBuffer) {
      return new NextResponse(Buffer.from(result.audioBuffer), {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'X-TTS-Engine': 'openai-tts-1',
        },
      });
    }

    return NextResponse.json({
      ok: true,
      engine: result.mode,
      voice: result.voice,
      charCount: result.charCount,
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
