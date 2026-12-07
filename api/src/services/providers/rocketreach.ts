import { env } from '../../env.js';
import type {
  DecisionMaker,
  DiscoveredBusiness,
  EnrichmentProvider,
} from './types.js';
import { fetchJson } from './http.js';

type RocketReachCompany = {
  name?: string;
  domain?: string;
  industry?: string[];
  employee_count?: number;
  revenue?: string | number;
  revenue_range?: string;
  emails?: string[];
  email?: string;
};

type RocketReachPerson = {
  name?: string;
  current_title?: string;
  job_title?: string;
  linkedin_url?: string;
  recommended_email?: string;
  emails?: Array<{ email?: string } | string>;
  recommended_phone?: string;
  phones?: Array<{ number?: string } | string>;
};

type PersonSearchResponse = { profiles?: RocketReachPerson[] };

function parseMoney(value: string | number | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;
  if (!value) return null;
  const cleaned = value.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

function firstEmail(person: RocketReachPerson): string | null {
  if (person.recommended_email) return person.recommended_email;
  for (const entry of person.emails ?? []) {
    if (typeof entry === 'string') return entry;
    if (entry?.email) return entry.email;
  }
  return null;
}

function firstPhone(person: RocketReachPerson): string | null {
  if (person.recommended_phone) return person.recommended_phone;
  for (const entry of person.phones ?? []) {
    if (typeof entry === 'string') return entry;
    if (entry?.number) return entry.number;
  }
  return null;
}

const DEFAULT_TITLES = [
  'Owner',
  'Founder',
  'CEO',
  'President',
  'Managing Director',
  'General Manager',
  'Operations Manager',
];

export const rocketReachProvider: EnrichmentProvider = {
  id: 'rocketreach',
  label: 'RocketReach',
  configured: Boolean(env.rocketReachApiKey),
  configHint: 'Set ROCKETREACH_API_KEY to enable firmographic and contact enrichment.',
  async enrichCompany(business) {
    if (!env.rocketReachApiKey) return {};

    const query = business.website
      ? { domain: business.website.replace(/^https?:\/\//, '').replace(/\/.*$/, '') }
      : { name: business.businessName };

    const payload = await fetchJson<RocketReachCompany>(
      `${env.rocketReachBaseUrl}/api/v2/company/lookup`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': env.rocketReachApiKey,
        },
        body: JSON.stringify({ query }),
      },
    );

    return {
      employeeCount: payload.employee_count ?? null,
      revenueEstimate: parseMoney(payload.revenue) ?? parseMoney(payload.revenue_range),
      industry: payload.industry?.[0] ?? null,
      fieldMeta: {},
    };
  },
  async findDecisionMakers(business, titles) {
    if (!env.rocketReachApiKey) return [];

    const titleQuery = (titles ?? '')
      .split(/[,/]/)
      .map((title) => title.trim())
      .filter(Boolean);

    const payload = await fetchJson<PersonSearchResponse>(
      `${env.rocketReachBaseUrl}/api/v2/person/search`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Api-Key': env.rocketReachApiKey,
        },
        body: JSON.stringify({
          query: {
            current_employer: [business.businessName],
            ...(titleQuery.length ? { job_title: titleQuery } : { job_title: DEFAULT_TITLES }),
          },
          start: 1,
          page_size: 3,
        }),
      },
    );

    return (payload.profiles ?? []).slice(0, 3).map<DecisionMaker>((person) => ({
      name: person.name ?? null,
      title: person.current_title ?? person.job_title ?? null,
      email: firstEmail(person),
      phone: firstPhone(person),
      linkedinUrl: person.linkedin_url ?? null,
      source: 'RocketReach',
      verification: firstEmail(person) ? 'verified' : 'estimated',
    }));
  },
};
