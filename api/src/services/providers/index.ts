import { env } from '../../env.js';
import { exaProvider } from './exa.js';
import { placesProvider } from './places.js';
import { rocketReachProvider } from './rocketreach.js';
import type { DiscoveryProvider, EnrichmentProvider } from './types.js';

export const discoveryProviders: DiscoveryProvider[] = [placesProvider, exaProvider];
export const enrichmentProvider: EnrichmentProvider = rocketReachProvider;

export function providerStatus() {
  return [
    ...discoveryProviders.map((provider) => ({
      id: provider.id,
      label: provider.label,
      kind: 'discovery' as const,
      configured: provider.configured,
      configHint: provider.configHint,
    })),
    {
      id: enrichmentProvider.id,
      label: enrichmentProvider.label,
      kind: 'enrichment' as const,
      configured: enrichmentProvider.configured,
      configHint: enrichmentProvider.configHint,
    },
  ];
}

export function configuredDiscoveryProviders(): DiscoveryProvider[] {
  return discoveryProviders.filter((provider) => provider.configured);
}

export type { DiscoveryProvider, EnrichmentProvider };
