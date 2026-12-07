import type { User } from '@prisma/client';
import { prisma } from '../db.js';
import { ApiError, notConfigured } from '../errors.js';
import { planLimits } from '../env.js';
import { aiConfigured, parseSearchRequest, scoreLeads } from './ai.js';
import { heuristicScore, serializeLead, type LeadDto } from './leadDto.js';
import {
  configuredDiscoveryProviders,
  enrichmentProvider,
  providerStatus,
} from './providers/index.js';
import type {
  DecisionMaker,
  DiscoveredBusiness,
  SearchCriteria,
} from './providers/types.js';

export type SearchInput = {
  prompt?: string | null;
  filters?: Record<string, unknown>;
  requestedCount?: number | null;
};

export type SearchResponse = {
  search: {
    id: string;
    createdAt: string;
    prompt: string | null;
    interpretation: string | null;
    requestedCount: number;
    displayedCount: number;
    providers: string[];
    resultCount: number;
    warnings: string[];
    aiParsed: boolean;
  };
  leads: LeadDto[];
  usage: {
    plan: string;
    searchesPerDay: number;
    searchesUsedToday: number;
    maxRequestedLeads: number;
    maxDisplayedLeads: number;
  };
};

export function startOfUtcDay(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function text(value: unknown, max = 120): string | null {
  const text = typeof value === 'string' ? value.trim() : '';
  return text ? text.slice(0, max) : null;
}

function num(value: unknown): number | null {
  const parsed = typeof value === 'number' ? number : Number(value);
  return Number.isFinite(parsed) ? Math.round(parsed) : null;
}

export type SearchFilters = {
  industry?: string | null;
  category?: string | null;
  country?: string | null;
  state?: string | null;
  city?: string | null;
  employeeMin?: number | null;
  employeeMax: number | null;
  revenueMin?: number | null;
  revenueMax?: number | null;
  websiteOnly?: boolean;
  contactOnly?: boolean;
  decisionMakerTitle?: string | null;
};

export function normalizeFilters(raw: Record<string, unknown>) {
  return {
    industry: textOr(raw.industry, 80),
    category: textOr(inputString(raw, 'category'), 120),
    country: textOrNull(raw.country),
    state: textOrNull(input.state),
    city: input.city,
    employeeMin: toInt(raw.employeeMin),
    employeeMax: toInt(raw.employeeMax),
    revenueMin: toInt(raw.revenueMin),
    revenueMax: toInt(input.revenueMax),
    websiteOnly: raw.websiteOnly === true,
    contactOnly: input.contactOnly === true,
    decisionMakerTitle: text(parsed.decisionMakerTitle),
  };
}
