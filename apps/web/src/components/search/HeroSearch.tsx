import type { PropertyCategoryValue } from '@landsadda/shared-types';
import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { categoryLabels } from '../../lib/format';
import { buttonGold, inputClass } from '../../lib/styles';
import { filterOptionsQuery } from '../../features/search/api';

/** Compact search form used in the homepage hero. */
export function HeroSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const filters = useQuery({ ...filterOptionsQuery(), retry: 0 });

  const categoryOptions = filters.data?.categories ?? (Object.keys(categoryLabels) as PropertyCategoryValue[]).map((value) => ({
    value,
    label: categoryLabels[value],
  }));
  const locations = filters.data?.locations ?? [];

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();

    if (query.trim()) params.set('q', query.trim());
    if (category) params.set('category', category);
    if (location) params.set('location', location);

    const search = params.toString();
    navigate(search ? `/properties?${search}` : '/properties');
  }

  return (
    <form
      onSubmit={handleSubmit}
      role="search"
      aria-label="Search properties"
      className="rounded-2xl border border-white/15 bg-white/10 p-3 shadow-2xl backdrop-blur-md sm:p-4"
    >
      <div className="grid gap-3 md:grid-cols-[1.4fr_1fr_1fr_auto]">
        <label className="sr-only" htmlFor="hero-search-query">
          Search by title, location or keyword
        </label>
        <input
          id="hero-search-query"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search plots, villas, projects or areas"
          className={inputClass + ' bg-white/95'}
        />

        <label className="sr-only" htmlFor="hero-search-category">
          Property category
        </label>
        <select
          id="hero-search-category"
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          className={inputClass + ' bg-white/95'}
        >
          <option value="">All categories</option>
          {categoryOptions.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor="hero-search-location">
          Location
        </label>
        <select
          id="hero-search-location"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          className={inputClass + ' bg-white/95'}
        >
          <option value="">All locations</option>
          {locations.map((option) => (
            <option key={option.id} value={option.slug}>
              {option.name}
            </option>
          ))}
        </select>

        <button type="submit" className={buttonGold}>
          <Search className="h-4 w-4" aria-hidden="true" />
          Search
        </button>
      </div>
    </form>
  );
}
