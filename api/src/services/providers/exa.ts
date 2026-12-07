import { env } from '../../env.js';
import type { DiscoveredBusiness, DiscoveryProvider, SearchCriteria } from './types.js';
import { fetchJson } from './http.js';

type ExaResult = {
  title?: string | null;
  url?: string | null;
  publishedDate?: string | null;
  text?: string | null;
};

type ExaResponse = { results?: ExaResult[] };

function cleanName(title: string | null | undefined, url: string | null | undefined): string {
  const fromTitle = (title ?? '')
    .split(/\s[|–-]\s|\s\|\s/)[0]
    ?.replace(/\s*[-|]\s*(official|home|homepage).*$/i, '')
    .trim();
  if (fromTitle) return fromTitle;
  if (url) {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }
  return 'Unknown business';
}

function buildQuery(criteria: SearchCriteria): string {
  const parts: string[] = [];
  if (criteria.industry) parts.push(criteria.industry);
  if (criteria.category && criteria.category !== criteria.industry) parts.push(criteria.category);
  if (criteria.keywords.length) parts.push(criteria.keywords.join(' '));
  if (criteria.city) parts.push(criteria.city);
  if (criteria.state) parts.push(criteria.state);
  if (criteria.country) parts.push(criteria.country);
  parts.push('company official website contact');
  return parts.join(' ');
}

/**
 * Exa is a web-research provider: it returns pages, not verified business records.
 * Everything it yields is therefore marked unverified and points at its source URL.
 */
export const exaProvider: DiscoveryProvider = {
  id: 'exa',
  label: 'Exa web research',
  configured: Boolean(env.exaApiKey),
  configHint: 'Set EXA_API_KEY to enable web-research company discovery.',
  async search(criteria, limit) {
    if (!env.exaApiKey) throw new Error('Exa is not configured.');

    const payload = await fetchJson<ExaResponse>(`${env.exaBaseUrl}/search`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': env.exaApiKey,
      },
      body: JSON.stringify({
        query: buildQuery(criteria),
        type: 'neural',
        numResults: Math.min(limit, 25),
        contents: { text: { maxCharacters: 600 } },
      }),
    });

    return (payload.results ?? [])
      .filter((result) => Boolean(result.url))
      .slice(0, limit)
      .map<DiscoveredBusiness>((result) => ({
        externalId: `exa:${result.url}`,
        businessName: cleanName(result.title, result.url),
        website: result.url ?? null,
        industry: criteria.industry,
        category: criteria.category,
        address: null,
        city: criteria.city,
        state: criteria.state,
        country: criteria.country,
        employeeCount: null,
        revenueEstimate: null,
        phone: null,
        generalEmail: null,
        source: 'Exa web research',
        sourceUrl: result.url ?? null,
        verification: 'unverified',
        fieldMeta: {
          businessName: { source: 'Exa web research', status: 'unverified' },
          website: { source: 'Exa web research', status: 'unverified' },
          industry: { source: 'Exa web research', status: 'unverified' },
        },
      }));
  },
};
