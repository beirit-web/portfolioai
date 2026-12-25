import type { FilterName, Filters, SortOption } from "./types.ts";

export const emptyFilters: Filters = { query: "", city: "all", maxColdRent: "", maxBudget: "", socialOnly: false, hideDemo: false, showOther: false };
const sortOptions: SortOption[] = ["score", "newest", "rent", "area", "rooms", "social"];
const parameterNames: Record<FilterName, string> = {
  query: "q", city: "city", maxColdRent: "max_cold_rent", maxBudget: "max_warm_rent",
  socialOnly: "social", hideDemo: "hide_demo", showOther: "other",
};

function budget(value: string | null) {
  return value !== null && value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0
    ? String(Number(value)) : "";
}

export function readSearchState(search: string): { filters: Filters; sort: SortOption } {
  const params = new URLSearchParams(search);
  return {
    filters: {
      query: (params.get("q") || "").trim().slice(0, 200),
      city: (params.get("city") || "").trim().slice(0, 120) || "all",
      maxColdRent: budget(params.get("max_cold_rent")),
      maxBudget: budget(params.get("max_warm_rent")),
      socialOnly: params.get("social") === "1",
      hideDemo: params.get("hide_demo") === "1",
      showOther: params.get("other") === "1",
    },
    sort: sortOptions.find(option => option === params.get("sort")) ?? "score",
  };
}

export function searchUrl(href: string, filters: Filters, sort: SortOption) {
  const url = new URL(href);
  for (const [key, param] of Object.entries(parameterNames) as [FilterName, string][]) {
    url.searchParams.delete(param);
    const value = filters[key];
    if (value !== emptyFilters[key]) url.searchParams.set(param, typeof value === "boolean" ? "1" : value);
  }
  url.searchParams.delete("sort");
  if (sort !== "score") url.searchParams.set("sort", sort);
  return url;
}
