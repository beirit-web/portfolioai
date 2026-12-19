import { useEffect, useState } from "react";
import { apiRequest, resultsOf, type ApiError } from "./api.ts";
import { sampleListings } from "./demoData.ts";
import type { Listing, ListingStatus } from "./types.ts";

interface ListingsState {
  listings: Listing[];
  status: ListingStatus;
}

export function useListings(token: string, reload: number): ListingsState {
  const [state, setState] = useState<ListingsState & { token: string }>({ token, listings: token ? [] : sampleListings, status: token ? "loading" : "demo" });
  useEffect(() => {
    const controller = new AbortController();
    setState({ token, listings: token ? [] : sampleListings, status: token ? "loading" : "demo" });
    if (token) apiRequest<Listing[] | { results?: Listing[] }>("listings/?ordering=-published_at", { token, signal: controller.signal })
      .then(data => setState({ token, listings: resultsOf(data), status: "live" }))
      .catch((error: ApiError) => {
        if (error.name !== "AbortError") setState({ token, listings: [], status: error.status === 401 || error.status === 403 ? "auth-required" : "error" });
      });
    return () => controller.abort();
  }, [token, reload]);
  return state.token === token ? state : { listings: token ? [] : sampleListings, status: token ? "loading" : "demo" };
}
