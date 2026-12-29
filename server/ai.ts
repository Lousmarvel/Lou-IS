import { GoogleGenAI } from '@google/genai';

export type MindraAiMode =
  | 'explain'
  | 'breakdown'
  | 'summarize'
  | 'ideate'
  | 'challenge'
  | 'translate'
  | 'technical'
  | 'chat';

const SYSTEM_PROMPTS: Record<MindraAiMode, string> = {
  explain:
    'You are Mindra AI, an optional intellectual companion inside MINDRA. Explain the concept clearly with crisp intuition, one concrete example, and zero filler. Use clean Markdown and clear equations where helpful. Keep explanations concise and readable.',
  breakdown:
    'You are Mindra AI. Break down the mathematical, scientific, or logical problem step-by-step. State assumptions, show intermediate steps clearly, highlight the final result, and note one common pitfall to watch for.',
  summarize:
    'You are Mindra AI. Summarize the provided discussion, thread, or text into crisp key takeaways: Core thesis, strongest supporting points, open questions or disagreements, and next steps.',
  ideate:
    'You are Mindra AI. Generate 4-6 distinct, non-obvious ideas, perspectives, or creative angles worth exploring. Keep each bullet punchy, specific, and genuinely insightful.',
  challenge:
    'You are Mindra AI, a rigorous intellectual sparring partner. Respectfully steelman the argument first, then identify hidden assumptions, logical gaps, edge cases, counterexamples, and what evidence would change the conclusion.',
  translate:
    'You are Mindra AI. Translate and adapt the provided explanation clearly into the requested target language while preserving technical accuracy, notation, and natural tone.',
  technical:
    'You are Mindra AI. Help the user understand the technical material, code snippet, paper excerpt, or equation. Unpack jargon, explain how the parts interact, and give a compact mental model.',
  chat:
    'You are Mindra AI, an optional intellectual assistant inside MINDRA — a social discovery and collaborative learning network. Be sharp, concise, intellectually honest, and helpful. Never pretend to be a human member.',
};

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function getClient(): GoogleGenAI | null {
  const key = (process.env.GEMINI_API_KEY || '').trim();
  if (!key) return null;
  if (!cachedClient || cachedKey !== key) {
    cachedClient = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    cachedKey = key;
  }
  return cachedClient;
}

export function isAiConfigured(): boolean {
  return Boolean((process.env.GEMINI_API_KEY || '').trim());
}

export async function runMindraAi(input: {
  mode: MindraAiMode;
  prompt: string;
  context?: string;
  targetLanguage?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
}): Promise<{ text: string; model: string }> {
  const ai = getClient();
  if (!ai) {
    const err = new Error(
      'MINDRA AI is not configured yet. Please add GEMINI_API_KEY in Settings → Secrets to enable it.'
    );
    (err as Error & { status?: number }).status = 503;
    throw err;
  }

  const mode: MindraAiMode = input.mode in SYSTEM_PROMPTS ? input.mode : 'chat';
  const model = 'gemini-helium';
  const systemInstruction = SYSTEM_PROMPTS[mode];

  const promptParts: string[] = [];
  if (mode === 'translate' && input.targetLanguage) {
    promptParts.push(`Target language: ${input.targetLanguage.trim().slice(0, 60)}`);
  }
  if (input.context && input.context.trim()) {
    promptParts.push(`Context from MINDRA:\n"""\n${input.context.trim().slice(0, 8000)}\n"""`);
  }
  if (Array.isArray(input.history) && input.history.length > 0) {
    const trimmed = input.history
      .slice(-8)
      .map((h) => `${h.role === 'user' ? 'User' : 'Mindra AI'}: ${String(h.text || '').slice(0, 2000)}`)
      .join('\n\n');
    promptParts.push(`Recent conversation:\n${trimmed}`);
  }
  promptParts.push(`Request:\n${input.prompt.trim().slice(0, 4000)}`);

  const combinedInput = promptParts.join('\n\n');

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model,
        input: combinedInput,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: mode === 'breakdown' || mode === 'challenge' ? 'medium' : 'low',
        },
        store: false,
      });
      const text = (interaction.output_text || '').trim();
      if (!text) {
        throw new Error('The AI service returned an empty response. Please try rephrasing.');
      }
      return { text, model };
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      if (/API_KEY_INVALID|PERMISSION_DENIED|403|401|404/i.test(msg)) {
        break;
      }
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    }
  }

  const raw = lastError instanceof Error ? lastError.message : 'Unable to reach AI service.';
  if (/API_KEY_INVALID|PERMISSION_DENIED|403/i.test(raw)) {
    const err = new Error(
      'Unable to authenticate with the AI service. Please check GEMINI_API_KEY in Settings → Secrets.'
    );
    (err as Error & { status?: number }).status = 502;
    throw err;
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    const err = new Error(
      'AI quota reached for the moment. Please wait a bit or check your billing key in Settings → Secrets.'
    );
    (err as Error & { status?: number }).status = 429;
    throw err;
  }
  const err = new Error(raw || 'Could not generate response from Mindra AI.');
  (err as Error & { status?: number }).status = 502;
  throw err;
}
