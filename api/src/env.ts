function required(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string): string | null {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : null;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 4000),
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET'),
  appOrigin: process.env.APP_ORIGIN ?? 'http://localhost:3000',
  exposeResetLink: process.env.AUTH_EXPOSE_RESET_LINK === '1',

  geminiApiKey: optional('GEMINI_API_KEY'),
  geminiModel: optional('GEMINI_MODEL') ?? 'gemini-2.0-flash',

  placesApiKey: optional('GOOGLE_PLACES_API_KEY'),
  placesBaseUrl: optional('GOOGLE_PLACES_BASE_URL') ?? 'https://places.googleapis.com',
  exaApiKey: optional('EXA_API_KEY'),
  exaBaseUrl: optional('EXA_BASE_URL') ?? 'https://api.exa.ai',
  rocketReachApiKey: optional('ROCKETREACH_API_KEY'),
  rocketReachBaseUrl: optional('ROCKETREACH_BASE_URL') ?? 'https://api.rocketreach.co',

  shopifyShopDomain: optional('SHOPIFY_SHOP_DOMAIN'),
  shopifyPlusVariantId: optional('SHOPIFY_PLUS_VARIANT_ID'),
  shopifyPlusSellingPlanId: optional('SHOPIFY_PLUS_SELLING_PLAN_ID'),
  shopifyWebhookSecret: optional('SHOPIFY_WEBHOOK_SECRET'),

  fairUseSearchesPerDay: Number(process.env.PLUS_FAIR_USE_SEARCHES_PER_DAY ?? 200),
};

export const planLimits = {
  FREE: {
    searchesPerDay: 1,
    maxRequestedLeads: 10,
    maxDisplayedLeads: 5,
    maxSavedLeads: 25,
    decisionMakers: false,
    csvExport: false,
    aiOutreach: false,
    fullContact: false,
    searchHistory: 5,
  },
  PLUS: {
    searchesPerDay: env.fairUseSearchesPerDay,
    maxRequestedLeads: 100,
    maxDisplayedLeads: 35,
    maxSavedLeads: 2000,
    decisionMakers: true,
    csvExport: true,
    aiOutreach: true,
    fullContact: true,
    searchHistory: 100,
  },
} as const;

export type PlanName = keyof typeof planLimits;
