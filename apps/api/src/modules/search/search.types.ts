import type {
  SearchAutocompleteResult,
  SearchFilterOptions,
} from '@landsadda/shared-types';
import type { SearchAutocompleteQuery } from '@landsadda/validation';
import type { LocationRepository } from '../locations/locations.types';
import type { PropertyRepository } from '../properties/properties.types';

export interface SearchServiceOptions {
  propertyRepository: PropertyRepository;
  locationRepository: LocationRepository;
}

export interface SearchService {
  autocomplete(query: SearchAutocompleteQuery): Promise<SearchAutocompleteResult>;
  getFilters(): Promise<SearchFilterOptions>;
}
