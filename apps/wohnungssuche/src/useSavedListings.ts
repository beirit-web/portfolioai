import { useEffect, useState } from "react";
import { apiRequest, resultsOf, type ApiError } from "./api.ts";
import { safeUrl } from "./listingUtils.ts";
import type { Id, SavedListing } from "./types.ts";

// The demo has no account: its list stays in this browser until it is cleared.
const GUEST_KEY = "housing-demo-saved";

function readGuestList(): SavedListing[] {
  try {
    const entries: unknown = JSON.parse(localStorage.getItem(GUEST_KEY) || "[]");
    return Array.isArray(entries) ? entries.filter(entry => entry && typeof entry.title === "string" && safeUrl(entry.url)) : [];
  } catch { return []; }
}

function writeGuestList(entries: SavedListing[]) {
  try {
    if (entries.length) localStorage.setItem(GUEST_KEY, JSON.stringify(entries));
    else localStorage.removeItem(GUEST_KEY);
  } catch { /* A blocked storage keeps the list for this visit only. */ }
}

export interface SavedListings {
  entries: SavedListing[];
  loading: boolean;
  error: string;
  add: (title: string, url: string) => Promise<void>;
  change: (id: Id, values: Partial<Pick<SavedListing, "status" | "note">>) => Promise<boolean>;
  remove: (id: Id) => Promise<void>;
}

export function useSavedListings(token: string): SavedListings {
  const [state, setState] = useState(() => ({ token, entries: token ? [] : readGuestList(), loading: Boolean(token), error: "" }));
  useEffect(() => {
    const controller = new AbortController();
    setState({ token, entries: token ? [] : readGuestList(), loading: Boolean(token), error: "" });
    if (token) apiRequest<SavedListing[] | { results?: SavedListing[] }>("saved-listings/", { token, signal: controller.signal })
      .then(data => setState({ token, entries: resultsOf(data), loading: false, error: "" }))
      .catch((error: ApiError) => { if (error.name !== "AbortError") setState({ token, entries: [], loading: false, error: error.message }); });
    return () => controller.abort();
  }, [token]);

  // A late answer of a previous account must never reach the next one.
  const update = (edit: (entries: SavedListing[]) => SavedListing[], error = "") => setState(current => {
    if (current.token !== token) return current;
    const entries = edit(current.entries);
    if (!token) writeGuestList(entries);
    return { ...current, entries, error };
  });
  const fail = (failure: unknown) => update(entries => entries, (failure as ApiError).message);

  const current = state.token === token ? state : { entries: [], loading: Boolean(token), error: "" };
  return {
    entries: current.entries, loading: current.loading, error: current.error,
    async add(title, url) {
      try {
        const entry = token ? await apiRequest<SavedListing>("saved-listings/", { token, method: "POST", body: { title: title.slice(0, 250), url } })
          : { id: url, title, url, status: "interesting", note: "" };
        update(entries => [entry, ...entries.filter(item => item.url !== entry.url)]);
      } catch (failure) { fail(failure); }
    },
    async change(id, values) {
      try {
        const saved = token ? await apiRequest<SavedListing>(`saved-listings/${id}/`, { token, method: "PATCH", body: values }) : values;
        update(entries => entries.map(entry => entry.id === id ? { ...entry, ...saved } : entry));
        return true;
      } catch (failure) { fail(failure); return false; }
    },
    async remove(id) {
      try {
        if (token) await apiRequest(`saved-listings/${id}/`, { token, method: "DELETE" });
        update(entries => entries.filter(entry => entry.id !== id));
      } catch (failure) { fail(failure); }
    },
  };
}
