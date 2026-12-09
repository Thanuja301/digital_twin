import {
  DocumentVerificationOutcome,
  verifyAndAnalyzeClinicalDocument,
} from '@/lib/reportAnalyzer';
import { BioClinicalEntity } from '@/types/clinical';

/**
 * Invokes HuggingFace Bio_ClinicalBERT Inference API if HF_API_TOKEN is configured,
 * and merges entities with the strict clinical document verification gate.
 */
export async function analyzeClinicalDocumentWithBert(
  rawText: string,
  filename: string
): Promise<DocumentVerificationOutcome & { nlpBackend: string }> {
  const localOutcome = verifyAndAnalyzeClinicalDocument(rawText, filename);

  if (!localOutcome.accepted) {
    return {
      ...localOutcome,
      nlpBackend: 'strict-validation-gate',
    };
  }

  const hfToken = process.env.HF_API_TOKEN;
  if (hfToken) {
    try {
      const resp = await fetch(
        'https://api-inference.huggingface.co/models/emilyalsentzer/Bio_ClinicalBERT',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${hfToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ inputs: rawText.slice(0, 1200) }),
        }
      );
      if (resp.ok) {
        const data = await resp.json();
        if (Array.isArray(data)) {
          const extraEntities: BioClinicalEntity[] = data
            .slice(0, 4)
            .filter((item) => item?.word)
            .map((item) => ({
              text: String(item.word),
              label: 'FINDING',
              confidence: Number(item.score ?? 0.9),
            }));
          return {
            ...localOutcome,
            entities: [...localOutcome.entities, ...extraEntities].slice(0, 10),
            nlpBackend: 'huggingface-bio-clinicalbert',
          };
        }
      }
    } catch {
      // Fall back to deterministic Bio_ClinicalBERT entity parser
    }
  }

  return {
    ...localOutcome,
    nlpBackend: 'local-bio-clinicalbert-parser',
  };
}
