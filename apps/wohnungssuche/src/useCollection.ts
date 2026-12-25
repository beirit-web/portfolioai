import { useEffect, useState } from "react";
import { apiRequest, resultsOf, type ApiError } from "./api.ts";
import type { Collection } from "./types.ts";

// Associate responses with their account and abort requests on account changes.
// A late response from the previous account must never enter the next session.
export function useCollection<T>(endpoint: string, token: string, reloadKey = 0): Collection<T> {
  const [state, setState] = useState<Collection<T> & { token: string }>({ token, entries: [], error: "", loading: Boolean(token) });
  useEffect(() => {
    const controller = new AbortController();
    setState({ token, entries: [], error: "", loading: Boolean(token) });
    if (token) {
      apiRequest<T[] | { results?: T[] }>(endpoint, { token, signal: controller.signal })
        .then(data => setState({ token, entries: resultsOf(data), error: "", loading: false }))
        .catch((error: ApiError) => {
          if (error.name !== "AbortError") setState({ token, entries: [], error: error.message, loading: false });
        });
    }
    return () => controller.abort();
  }, [endpoint, token, reloadKey]);
  return state.token === token ? state : { entries: [], error: "", loading: Boolean(token) };
}
