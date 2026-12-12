import type { AiError } from '@/domain/organizer';

export interface AiRequest {
  /** Regulile noastre. Datele din afară merg doar în `prompt`. */
  system: string;
  prompt: string;
  /** JSON Schema. Modelul o urmează, dar răspunsul se verifică oricum pe server. */
  schema: object;
}

export type AiResult = { json: unknown } | { error: AiError };
/** Cere un răspuns JSON. Nu aruncă: un eșec al modelului e o situație obișnuită. */
export interface Ai {
  (request: AiRequest): Promise<AiResult>;
  /** Nu are cheie, deci nicio cerere nu ar pleca. */
  readonly off?: boolean;
}

const TIMEOUT_MS = 60_000;

interface Answer {
  candidates?: { finishReason?: string; content?: { parts?: { text?: string; thought?: boolean }[] } }[];
  error?: { status?: string; message?: string; details?: { reason?: string }[] };
}

/** Gemini, apelat doar de pe server. Cheia pleacă într-un antet, deci nu ajunge în adrese sau în jurnale. */
export const gemini = (key: string | undefined, model: string, send: typeof fetch = fetch): Ai =>
  Object.assign(async ({ system, prompt, schema }: AiRequest): Promise<AiResult> => {
    if (!key) return { error: 'unavailable' };
    try {
      const response = await send(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              responseJsonSchema: schema,
              thinkingConfig: { thinkingLevel: 'low' },
              // Limita include și gândirea modelului.
              maxOutputTokens: 32_768,
            },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
      );
      const body = (await response.json()) as Answer;
      if (!response.ok) {
        const reasons = (body.error?.details ?? []).map((detail) => detail.reason).filter((reason) => typeof reason === 'string');
        // Doar coduri: mesajul întreg poate conține detalii despre proiectul Google.
        console.error(`Gemini a refuzat cererea: ${response.status} ${body.error?.status ?? ''} ${reasons.join(' ')}`);
        // La o cerere greșită (de obicei schema), mesajul spune ce anume; numerele lungi, cum e cel al proiectului, se ascund.
        if (response.status === 400) console.error(String(body.error?.message ?? '').replace(/\d{6,}/g, '…').slice(0, 300));
        if (response.status === 429) return { error: 'limit' };
        // Cheia e greșită sau expirată: pentru organizator e la fel ca lipsa ei.
        if (reasons.some((reason) => /^API_KEY_(INVALID|EXPIRED)$/.test(reason!))) return { error: 'unavailable' };
        // Cheia e bună, dar Google nu o lasă: API-ul nu e activat în proiect (SERVICE_DISABLED) sau cheia nu are voie la el.
        return { error: [401, 403].includes(response.status) ? 'refused' : 'failed' };
      }
      const candidate = body.candidates?.[0];
      const text = candidate?.content?.parts?.filter((part) => !part.thought).map((part) => part.text ?? '').join('');
      if (candidate?.finishReason !== 'STOP' || !text) {
        console.error(`Gemini nu a terminat răspunsul: ${candidate?.finishReason ?? 'fără răspuns'}`);
        return { error: 'failed' };
      }
      return { json: JSON.parse(text) };
    } catch (error) {
      console.error('Gemini nu a răspuns:', error instanceof Error ? error.name : 'eroare');
      return { error: 'failed' };
    }
  }, { off: !key });
