'use client';

let activeAudioEl: HTMLAudioElement | null = null;

export function stopAudioSummary(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (activeAudioEl) {
    activeAudioEl.pause();
    activeAudioEl = null;
  }
}

/**
 * Edge-TTS + Web Speech API audio summary player.
 * Attempts server /api/tts first; smoothly falls back to browser neural speechSynthesis.
 */
export async function playAudioSummary(
  text: string,
  onStart?: () => void,
  onEnd?: () => void
): Promise<void> {
  stopAudioSummary();

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });
    if (res.ok) {
      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('audio/')) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        activeAudioEl = new Audio(url);
        activeAudioEl.onplay = () => onStart?.();
        activeAudioEl.onended = () => {
          URL.revokeObjectURL(url);
          onEnd?.();
        };
        await activeAudioEl.play();
        return;
      }
    }
  } catch {
    // Fallback to browser Web Speech synthesis
  }

  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const preferred = voices.find(
      (v) => v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Aria') || v.name.includes('Google'))
    );
    if (preferred) utterance.voice = preferred;
    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = () => onEnd?.();
    onStart?.();
    window.speechSynthesis.speak(utterance);
  } else {
    onStart?.();
    setTimeout(() => onEnd?.(), 1500);
  }
}
