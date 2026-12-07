export type Verification = 'verified' | 'estimated' | 'unverified' | 'unavailable';

export type FieldMeta = Record<string, { source: string; status: Verification }>;

export type SearchCriteria = {
  industry: string | null;
  category: string | null;
  country: string | null;
  state: string | null;
  city: string | null;
  employeeMin: number | null;
  employeeMax: number | null;
  revenueMin: number | null;
  revenueMax: number | null;
  websiteOnly: boolean;
  contactOnly: boolean;
  decisionMakerTitle: string | null;
  keywords: string[];
  limit: number;
};

export type DiscoveredBusiness = {
  externalId: string;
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
  source: string;
  sourceUrl: string | null;
  verification: Verification;
  fieldMeta: FieldMeta;
};

export type DecisionMaker = {
  name: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  linkedinUrl: string | null;
  source: string;
  verification: Verification;
};

export interface DiscoveryProvider {
  readonly id: 'google_places' | 'exa';
  readonly label: string;
  readonly configured: boolean;
  readonly configHint: string;
  search(criteria: SearchCriteria, limit: number): Promise<DiscoveredBusiness[]>;
}

export interface EnrichmentProvider {
  readonly id: 'rocketreach';
  readonly label: string;
  readonly configured: boolean;
  readonly configHint: string;
  enrichCompany(business: DiscoveredBusiness): Promise<Partial<DiscoveredBusiness>>;
  findDecisionMakers(
    business: DiscoveredBusiness,
    titles: string | null,
  ): Promise<DecisionMaker[]>;
}
