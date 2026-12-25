/** Error from the API. Network and abort errors carry none of the optional fields. */
export interface ApiError extends Error {
  status?: number;
  code?: string;
  remaining?: number;
  emailDelivery?: string;
  activationUrl?: string;
}

interface ApiErrorBody {
  errors?: Record<string, string | string[]>;
  detail?: string;
  code?: string;
  remaining?: number;
  emailDelivery?: string;
  activationUrl?: string;
}

interface RequestOptions {
  token?: string;
  method?: string;
  body?: unknown;
  signal?: AbortSignal;
}

export const API_BASE = `${(import.meta.env.VITE_API_BASE || "/wohnungssuche-api/").replace(/\/+$/, "")}/`;
const configuredPasswordResetUrl = String(import.meta.env.VITE_PASSWORD_RESET_URL || "").trim();
export const PASSWORD_RESET_URL = configuredPasswordResetUrl.startsWith("/")
  && !configuredPasswordResetUrl.startsWith("//") && !/[\\\s]/.test(configuredPasswordResetUrl)
  ? configuredPasswordResetUrl : "/auth/password_reset/";
export const EMAIL_VERIFICATION_RESEND_URL = "/email-bestaetigung/";

export function localAccountUrl(value: unknown): string {
  return typeof value === "string" && value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value)
    ? value : "";
}

export async function apiRequest<T = unknown>(endpoint: string, { token = "", method = "GET", body, signal }: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${endpoint}`, {
      method,
      signal,
      headers: {
        ...(token ? { Authorization: `Token ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new Error("Die API ist nicht erreichbar. Bitte versuchen Sie es erneut.");
  }
  const data: (T & ApiErrorBody) | null = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const fields = data?.errors ? Object.values(data.errors).flat().join(" ") : "";
    const message = data?.code === "email_verification_required"
      ? fields || data?.detail || "Bitte bestätigen Sie zuerst Ihre E-Mail-Adresse."
      : response.status === 401 || response.status === 403
      ? "Ihre Anmeldung ist abgelaufen oder fehlt. Bitte melden Sie sich erneut an."
      : fields || data?.detail || "Die Anfrage konnte nicht gespeichert werden. Bitte versuchen Sie es erneut.";
    const error: ApiError = new Error(message);
    error.status = response.status;
    error.code = data?.code;
    error.remaining = data?.remaining;
    error.emailDelivery = data?.emailDelivery;
    error.activationUrl = localAccountUrl(data?.activationUrl);
    throw error;
  }
  if (response.status !== 204 && (!data || typeof data !== "object")) {
    throw new Error("Die API hat keine gültige Antwort geliefert. Bitte versuchen Sie es erneut.");
  }
  // Only a 204 response has no body; callers of those endpoints ignore the result.
  return data as T;
}

/** Accepts both paginated and plain list responses. */
export function resultsOf<T>(data: { results?: T[] } | T[] | null): T[] {
  if (Array.isArray(data)) return data;
  return Array.isArray(data?.results) ? data.results : [];
}
