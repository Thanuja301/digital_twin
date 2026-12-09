import OpenAI from 'openai';

export interface TtsSynthesisResult {
  mode: 'openai-audio' | 'edge-tts-neural-fallback';
  voice: string;
  audioBuffer?: Uint8Array;
  charCount: number;
}

/**
 * Generates spoken audio for plain-language patient summaries.
 * Uses OpenAI TTS (`tts-1`) when API key is provided; otherwise returns Edge-TTS neural metadata
 * for instant browser neural speech synthesis.
 */
export async function synthesizeClinicalAudio(params: {
  text: string;
  voice?: 'alloy' | 'aria' | 'nova';
  apiKey?: string;
}): Promise<TtsSynthesisResult> {
  const key = params.apiKey || process.env.OPENAI_API_KEY;
  if (key) {
    try {
      const openai = new OpenAI({ apiKey: key });
      const mp3 = await openai.audio.speech.create({
        model: 'tts-1',
        voice: params.voice === 'nova' ? 'nova' : 'alloy',
        input: params.text.slice(0, 4000),
      });
      const arrayBuffer = await mp3.arrayBuffer();
      return {
        mode: 'openai-audio',
        voice: params.voice ?? 'alloy',
        audioBuffer: new Uint8Array(arrayBuffer),
        charCount: params.text.length,
      };
    } catch {
      // Fallback below
    }
  }

  return {
    mode: 'edge-tts-neural-fallback',
    voice: 'en-US-AriaNeural',
    charCount: params.text.length,
  };
}
