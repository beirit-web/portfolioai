/** Decimal fields arrive as strings from the API and as numbers from the lake list. */
export type NumericValue = string | number | null | undefined;
export type Id = string | number;

export interface Listing {
  id: Id;
  title: string;
  status: string;
  listing_kind?: string;
  import_method?: string;
  city?: string | null;
  zipcode?: string | null;
  district?: string;
  /** "WG-Zimmer", "Gesuch" or "Ferienwohnung"; empty for an ordinary flat. */
  offer_kind?: string;
  temporary?: boolean;
  also_on?: { source_name: string; url: string }[];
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
  ground_floor?: boolean | null;
}

/** An entry of the personal list; it holds no advert data besides title and link. */
export interface SavedListing {
  id: Id;
  title: string;
  url: string;
  status: string;
  note: string;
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
  /** Also show shared rooms, wanted ads and holiday flats of the lake list. */
  showOther: boolean;
}

export type FilterName = keyof Filters;
export type SortOption = "score" | "newest" | "rent" | "area" | "rooms" | "social";
export type ListingStatus = "demo" | "loading" | "live" | "auth-required" | "error";
export type Route = "dashboard" | "listings" | "profiles" | "saved" | "sources" | "information" | "login" | "register";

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

/** The owner's private list; any other account only receives `owner: false`. */
export interface LakeState {
  owner?: boolean;
  enabled?: boolean;
  /** The list is old enough for a new request. */
  due?: boolean;
  complete?: boolean;
  remaining?: number;
  monthly_limit?: number;
  updated_at?: string | null;
  results: Listing[];
}
