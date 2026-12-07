import { env } from '../env.js';
import { ApiError } from '../errors.js';
import type { SearchCriteria } from './providers/types.js';

export const aiConfigured = Boolean(env.geminiApiKey);

type GeminiResponse = {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    finishReason?: string;
  }>;
  error?: { message?: string };
};

async function generateJson<T>(options: {
  system: string;
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}): Promise<T> {
  if (!env.geminiApiKey) {
    throw new ApiError(
      503,
      'AI_NOT_CONFIGURED',
      'AI reasoning is not configured. Add GEMINI_API_KEY to enable it.',
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 40000);

  let response: Response;
  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.geminiModel}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': env.geminiApiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: options.system }] },
          contents: [{ role: 'user', parts: [{ text: options.prompt }] }],
          generationConfig: {
            temperature: options.temperature ?? 0.2,
            maxOutputTokens: options.maxOutputTokens ?? 2048,
            responseMimeType: 'application/json',
          },
        }),
      },
    );
  } catch {
    throw new ApiError(504, 'AI_UNAVAILABLE', 'The AI service did not respond in time. Try again.');
  } finally {
    clearTimeout(timer);
  }

  const raw = await response.text();
  let payload: GeminiResponse = {};
  try {
    payload = raw ? (JSON.parse(raw) as GeminiResponse) : {};
  } catch {
    payload = {};
  }

  if (!response.ok) {
    throw new ApiError(
      502,
      'AI_FAILED',
      payload.error?.message
        ? `The AI service rejected the request: ${payload.error.message}`
        : 'The AI service rejected the request.',
    );
  }

  const text = (payload.candidates?.[0]?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim()
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/, '')
    .trim();

  if (!text) {
    throw new ApiError(502, 'AI_FAILED', 'The AI service returned an empty response.');
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new ApiError(502, 'AI_FAILED', 'The AI service returned an unreadable response.');
  }
}

const CRITERIA_SYSTEM = `You convert a salesperson's plain-language prospecting request into structured search filters for a B2B business database.

Rules:
- Extract only what the request states. Never invent a country, state, city, industry, employee range or revenue range that the user did not mention.
- "industry" is the vertical (e.g. "cleaning companies", "roofing", "marketing agencies", "automotive repair").
- "category" is an optional narrower sub-category.
- Employee counts: convert "5-30 employees" to employeeMin 5, employeeMax 30. "10+" means employeeMin 10. "small businesses" means employeeMax 50. Otherwise null.
- Revenue: convert only explicit amounts to whole US dollars per year (e.g. "over $1M" -> revenueMin 1000000).
- "contactOnly" is true when the user asks for leads with emails, phone numbers or decision-makers.
- "decisionMakerTitle" is the job title requested (e.g. "Owner", "Marketing Director"), else null.
- "keywords" holds extra descriptive words useful for a web search (max 4).
- "limit" is the number of leads requested as a number, else null.
- "interpretation" is one sentence describing the audience you understood.

Return JSON only, matching exactly:
{"industry":string|null,"category":string|null,"country":string|null,"state":string|null,"city":string|null,"employeeMin":number|null,"employeeMax":number|null,"revenueMin":number|null,"revenueMax":number|null,"websiteOnly":boolean,"contactOnly":boolean,"decisionMakerTitle":string|null,"keywords":string[],"limit":number|null,"interpretation":string}`;

export type ParsedRequest = SearchCriteria & { interpretation: string };

function toNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value) : null;
}

function toText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

export async function parseSearchRequest(prompt: string): Promise<ParsedRequest> {
  const parsed = await generateJson<Record<string, unknown>>({
    system: CRITERIA_SYSTEM,
    prompt: `Request: ${prompt}`,
    temperature: 0,
  });

  const keywords = Array.isArray(parsed.keywords)
    ? parsed.keywords.filter((word): word is string => typeof word === 'string').slice(0, 4)
    : [];

  return {
    industry: toText(parsed.industry),
    category: toText(parsed.category),
    country: toText(parsed.country),
    state: toText(parsed.state),
    city: toText(parsed.city),
    employeeMin: toNumber(parsed.employeeMin),
    employeeMax: toNumber(parsed.employeeMax),
    revenueMin: toNumber(parsed.revenueMin),
    revenueMax: toNumber(parsed.revenueMax),
    websiteOnly: parsed.websiteOnly === true,
    contactOnly: parsed.contactOnly === true,
    decisionMakerTitle: toText(parsed.decisionMakerTitle),
    keywords,
    limit: toNumber(parsed.limit),
    interpretation: toText(parsed.interpretation) ?? 'Prospects matching your request.',
  };
}

export type ScorableLead = {
  businessName: string;
  industry: string | null;
  location: string | null;
  employeeCount: number | null;
  revenueEstimate: number | null;
  website: string | null;
  hasEmail: boolean;
  hasPhone: boolean;
  hasDecisionMaker: boolean;
};

export type ScoreResult = { index: number; score: number; explanation: string };

const SCORING_SYSTEM = `You score B2B sales prospects from 0 to 100 for a specific seller.

You receive the seller's business context and a list of real prospects retrieved from a data provider.

Score each prospect on:
- match with the seller's target audience,
- business size fit,
- industry relevance,
- availability of contact information,
- suitability for the seller's product or service.

Rules:
- Use only the facts provided. Never invent facts about the prospect.
- Base the explanation strictly on the given fields. If a field is missing, do not assume it.
- "explanation" must be one or two short sentences (max 220 characters) explaining the score.
- Return one entry per prospect index.

Return JSON only, matching exactly: {"scores":[{"index":number,"score":number,"explanation":string}]}`;

export async function scoreLeads(
  context: string,
  leads: ScorableLead[],
): Promise<ScoreResult[]> {
  const prompt = `Seller context:\n${context}\n\nProspects:\n${JSON.stringify(
    leads.map((lead, index) => ({ index, ...lead })),
  )}`;

  const parsed = await generateJson<{ scores?: ScoreResult[] }>({
    system: SCORING_SYSTEM,
    prompt,
    temperature: 0.1,
    maxOutputTokens: 4096,
  });

  return (parsed.scores ?? [])
    .filter(
      (entry) =>
        typeof entry?.index === 'number' &&
        typeof entry?.score === 'number' &&
        Number.isFinite(entry.score),
    )
    .map((entry) => ({
      index: entry.index,
      score: Math.max(0, Math.min(100, Math.round(entry.score))),
      explanation:
        typeof entry.explanation === 'string' && entry.explanation.trim()
          ? entry.explanation.trim().slice(0, 400)
          : 'Scored against your target audience.',
    }));
}

const OUTREACH_SYSTEM = `You write a single cold sales email for a salesperson approaching one real business.

Rules:
- Use only the facts given about the prospect. Never invent facts, names, metrics, mutual contacts or events.
- Write in plain, confident, specific business English. No hype, no emojis, no exclamation marks.
- The body must contain: a personalised opening line referencing the prospect's business, a main sales message tied to the seller's offering, and one clear call to action.
- Keep the body under 170 words, in three short paragraphs.
- Subject line under 70 characters.

Return JSON only, matching exactly: {"subject":string,"body":string}`;

export async function generateOutreach(input: {
  seller: string;
  prospect: string;
  tone: string;
}): Promise<{ subject: string; body: string }> {
  const parsed = await generateJson<{ subject?: string; body?: string }>({
    system: OUTREACH_SYSTEM,
    prompt: `Tone: ${input.tone}\n\n${input.seller}\n\n${input.prospect}`,
    temperature: 0.6,
    maxOutputTokens: 1200,
  });

  const subject = toText(parsed.subject);
  const body = toText(parsed.body);
  if (!subject || !body) {
    throw new ApiError(502, 'AI_FAILED', 'The AI service did not return a usable message.');
  }
  return { subject: subject.slice(0, 160), body };
}
