import { env } from '../../env.js';
import type {
  DiscoveredBusiness,
  DiscoveryProvider,
  FieldMeta,
  SearchCriteria,
} from './types.js';
import { fetchJson } from './http.js';

type PlacesPlace = {
  id: string;
  displayName?: { text?: string };
  formattedAddress?: string;
  websiteUri?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  primaryTypeDisplayName?: { text?: string };
  primaryType?: string;
  addressComponents?: Array<{
    longText?: string;
    shortText?: string;
    types?: string[];
  }>;
  businessStatus?: string;
};

type PlacesResponse = {
  places?: PlacesPlace[];
  nextPageToken?: string;
};

const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.websiteUri',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.primaryTypeDisplayName',
  'places.primaryType',
  'places.addressComponents',
  'places.businessStatus',
  'nextPageToken',
].join(',');

function component(place: PlacesPlace, type: string): string | null {
  const match = place.addressComponents?.find((part) => part.types?.includes(type));
  return match?.longText ?? match?.shortText ?? null;
}

function buildTextQuery(criteria: SearchCriteria): string {
  const parts: string[] = [];
  if (criteria.industry) parts.push(criteria.industry);
  if (criteria.category && criteria.category !== criteria.industry) parts.push(criteria.category);
  if (criteria.keywords.length) parts.push(criteria.keywords.join(' '));
  if (criteria.city) parts.push(`in ${criteria.city}`);
  if (criteria.state) parts.push(criteria.state);
  if (criteria.country) parts.push(criteria.country);
  if (parts.length === 0) parts.push('businesses');
  return parts.join(' ');
}

export const placesProvider: DiscoveryProvider = {
  id: 'google_places',
  label: 'Google Places',
  configured: Boolean(env.placesApiKey),
  configHint: 'Set GOOGLE_PLACES_API_KEY to enable business discovery.',
  async search(criteria, limit) {
    if (!env.placesApiKey) throw new Error('Google Places is not configured.');

    const results: DiscoveredBusiness[] = [];
    let pageToken: string | undefined;

    for (let page = 0; page < 3 && results.length < limit; page += 1) {
      const payload = await fetchJson<PlacesResponse>(
        `${env.placesBaseUrl}/v1/places:searchText`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': env.placesApiKey,
            'X-Goog-FieldMask': FIELD_MASK,
          },
          body: JSON.stringify({
            textQuery: buildTextQuery(criteria),
            maxResultCount: 20,
            ...(pageToken ? { pageToken } : {}),
          }),
        },
      );

      const places = payload.places ?? [];
      for (const place of places) {
        if (results.length >= limit) break;
        const fieldMeta: FieldMeta = {
          businessName: { source: 'Google Places', status: 'verified' },
          address: { source: 'Google Places', status: 'verified' },
          website: { source: 'Google Places', status: place.websiteUri ? 'verified' : 'unavailable' },
          phone: {
            source: 'Google Places',
            status: place.nationalPhoneNumber || place.internationalPhoneNumber
              ? 'verified'
              : 'unavailable',
          },
          industry: { source: 'Google Places', status: 'estimated' },
        };

        results.push({
          externalId: place.id,
          businessName: place.displayName?.text ?? 'Unnamed business',
          website: place.websiteUri ?? null,
          industry: place.primaryTypeDisplayName?.text ?? place.primaryType ?? null,
          category: place.primaryTypeDisplayName?.text ?? null,
          address: place.formattedAddress ?? null,
          city: component(place, 'locality') ?? null,
          state: component(place, 'administrative_area_level_1') ?? null,
          country: component(place, 'country') ?? null,
          employeeCount: null,
          revenueEstimate: null,
          phone: place.nationalPhoneNumber ?? place.internationalPhoneNumber ?? null,
          generalEmail: null,
          source: 'Google Places',
          sourceUrl: place.websiteUri ?? null,
          verification: 'verified',
          fieldMeta,
        });
      }

      pageToken = payload.nextPageToken;
      if (!pageToken) break;
    }

    return results;
  },
};
