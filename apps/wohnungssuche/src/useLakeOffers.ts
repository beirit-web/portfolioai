import { useCallback, useEffect, useRef, useState } from "react";
import { apiRequest, type ApiError } from "./api.ts";
import type { LakeState } from "./types.ts";

export interface LakeOffers extends LakeState {
  loading: boolean;
  busy: boolean;
  error: string;
  refresh: () => void;
}

const empty = (token: string) => ({ token, loading: Boolean(token), busy: false, error: "", results: [] as LakeState["results"] });

/** Shows the stored offers at once and renews them in the background when they are due. */
export function useLakeOffers(token: string): LakeOffers {
  const [state, setState] = useState<LakeState & ReturnType<typeof empty>>(() => empty(token));
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(() => {
    const controller = request.current;
    if (!token || !controller) return;
    setState(current => ({ ...current, busy: true, error: "" }));
    apiRequest<LakeState>("lake-offers/refresh/", { token, method: "POST", signal: controller.signal })
      .then(data => setState({ ...empty(token), ...data, loading: false }))
      .catch((error: ApiError) => {
        if (error.name !== "AbortError") setState(current => ({ ...current, busy: false, error: error.message, remaining: error.remaining ?? current.remaining }));
      });
  }, [token]);

  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    setState(empty(token));
    if (token) apiRequest<LakeState>("lake-offers/", { token, signal: controller.signal })
      .then(data => {
        setState({ ...empty(token), ...data, loading: false });
        if (data.owner && data.due) refresh();
      })
      .catch((error: ApiError) => { if (error.name !== "AbortError") setState({ ...empty(token), loading: false, error: error.message }); });
    return () => controller.abort();
  }, [token, refresh]);

  return { ...(state.token === token ? state : empty(token)), refresh };
}
