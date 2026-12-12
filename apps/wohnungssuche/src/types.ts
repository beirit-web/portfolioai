import "react";

declare module "react" {
  interface CSSProperties {
    "--score"?: string;
  }
}

/** Decimal fields arrive as strings from the API and as numbers from live search. */
export type NumericValue = string | number | null | undefined;
export type Id = string | number;

export interface ListingScore {
  search_profile_name?: string;
  score?: number | null;
  reasons?: string[];
}

export interface Listing {
  id: Id;
  title: string;
  status: string;
  listing_kind?: string;
  import_method?: string;
  city?: string | null;
  description?: string | null;
  rooms?: NumericValue;
  living_area?: NumericValue;
  cold_rent?: NumericValue;
  warm_rent?: NumericValue;
  source_permission_status?: string;
  source_name?: string | null;
  source_url?: string | null;
  original_url?: string | null;
  is_demo?: boolean;
  is_verified?: boolean;
  last_verified_at?: string | null;
  published_at?: string | null;
  created_at?: string;
  social_housing?: boolean | null;
  wbs_required?: boolean | null;
  private_landlord?: boolean | null;
  balcony?: boolean | null;
  fitted_kitchen?: boolean | null;
  elevator?: boolean | null;
  scores?: ListingScore[];
}

export interface Source {
  id: Id;
  name: string;
  source_type?: string;
  is_active?: boolean;
  url?: string | null;
}

export interface SearchLocation {
  id: Id;
  name: string;
  radius_km: string | number;
}

/** A location that is being edited; a new one has no id yet. */
export type LocationDraft = Omit<SearchLocation, "id"> & { id?: Id };

export interface SearchProfile {
  id: Id;
  name: string;
  min_rooms?: string | number | null;
  max_rooms?: string | number | null;
  max_warm_rent?: string | number | null;
  balcony?: boolean;
  fitted_kitchen?: boolean;
  ground_floor_or_elevator?: boolean;
  location_ids?: Id[];
  locations?: SearchLocation[];
}

export interface Collection<T> {
  entries: T[];
  error: string;
  loading: boolean;
}

export interface Filters {
  query: string;
  city: string;
  maxColdRent: string;
  maxBudget: string;
  socialOnly: boolean;
  hideDemo: boolean;
}

export type FilterName = keyof Filters;
export type SortOption = "score" | "newest" | "rent" | "area" | "rooms" | "social";
export type ListingStatus = "demo" | "loading" | "live" | "auth-required" | "error";
export type Route = "dashboard" | "listings" | "profiles" | "sources" | "notifications" | "information" | "login" | "register";

export interface Session {
  token: string;
  username: string;
}

export interface AccountConfig {
  localActivationAvailable?: boolean;
  emailDelivery?: string;
  passwordResetUrl?: string;
  verificationResendUrl?: string;
  activationUrl?: string;
}

export interface AccountResponse extends Partial<Session> {
  detail?: string;
  emailDelivery?: string;
  activationUrl?: string;
}

export interface LiveSearchConfig {
  enabled: boolean;
  remaining: number;
  monthly_limit: number;
}

export interface LiveSearchListing {
  title: string;
  source: string;
  url?: string | null;
  zipcode?: string | null;
  city?: string | null;
  rooms?: NumericValue;
  living_area?: NumericValue;
  cold_rent?: number | null;
  warm_rent?: number | null;
}

export interface LiveSearchResult {
  count: number;
  remaining: number;
  expires_in?: number;
  search: { city: string };
  results: LiveSearchListing[];
}
