import type { Plan } from '@prisma/client';

export type LeadDto = {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  category: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  employeeCount: number | null;
  revenueEstimate: number | null;
  phone: string | null;
  generalEmail: string | null;
  contactName: string | null;
  contactTitle: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contacts: unknown;
  score: number;
  scoreExplanation: string | null;
  scoreSource: string;
  source: string;
  sourceUrl: string | null;
  verification: string;
  fieldMeta: unknown;
  locked: string[];
};

const LOCKED_FOR_FREE = [
  'generalEmail',
  'contactName',
  'contactTitle',
  'contactEmail',
  'contactPhone',
];

export type LeadSource = {
  id: string;
  businessName: string;
  website: string | null;
  industry: string | null;
  category: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  employeeCount: number | null;
  revenueEstimate: number | null;
  phone: string | null;
  generalEmail: string | null;
  contactName: string | null;
  contactTitle: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  contacts: unknown;
  score: number;
  scoreExplanation: string | null;
  scoreSource: string;
  source: string;
  sourceUrl: string | null;
  verification: string;
  fieldMeta: unknown;
};

/** Free plans receive limited lead information; contact fields are hidden server-side. */
export function serializeLead(lead: LeadSource, plan: 'FREE' | 'PLUS'): LeadDto {
  const dto: LeadDto = { ...lead, locked: [] };
  if (plan === 'PLUS') return dto;

  const record = dto as unknown as Record<string, unknown>;
  for (const field of LOCKED_FOR_FREE) {
    if (record[field]) {
      record[field] = null;
      dto.locked.push(field);
    }
  }
  if (dto.contacts) {
    dto.contacts = null;
    dto.locked.push('contacts');
  }
  return dto;
}

export function heuristicScore(input: {
  industryMatch: boolean;
  sizeFit: boolean;
  hasWebsite: boolean;
  hasPhone: boolean;
  hasEmail: boolean;
  hasDecisionMaker: boolean;
}): { score: number; explanation: string } {
  let score = 40;
  const reasons: string[] = [];
  if (input.industryMatch) {
    score += 18;
    reasons.push('industry match');
  }
  if (input.size) {
    score += 10;
    reasons.push('size in range');
  }
  if (input.website) {
    score += 6;
    reasons.push('website available');
  }
  if (input.hasPhone) {
    score += 6;
    reasons.push('phone available');
  }
  if (input.hasEmail) {
    score += 10;
    reasons.push('email available');
  }
  if (input.hasDecisionMaker) {
    score += 12;
    reasons.push('decision-maker identified');
  }
  return {
    score: Math.max(10, Math.min(95, score)),
    explanation: reasons.length
      ? `Heuristic score — AI scoring is not configured. Signals: ${reasons.join(', ')}.`
      : 'Heuristic score — AI scoring is not configured and few qualifying signals were available.',
  };
}
