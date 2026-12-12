import type { ApiProject, Language, ProjectItem, Translate } from "../types.ts";
import React from "react";
import { homeConfig as config } from "../lib/homeConfig.ts";
import { normalizeApiProject, portfolioSlugFor, selectCarouselProjects, sortedPortfolioItems } from "../components/home/portfolio/portfolioPresentation.ts";

const projectsApiUrl = config.projectsApiUrl || "/api/projects/";
function featuredPortfolioItems(items: ProjectItem[], limit = 6) {
  return selectCarouselProjects(sortedPortfolioItems(items), limit);
}
export function usePortfolioProjects(
  t: Translate,
  { fetchRemote = true, language = "de" }: { fetchRemote?: boolean; language?: Language } = {},
) {
  const fallbackItems = React.useMemo(() => sortedPortfolioItems(t<ProjectItem[]>("home.portfolio.items")), [t]);
  const normalizeProjects = React.useCallback((projects: ApiProject[]) => {
    const localizedBySlug = new Map(fallbackItems.map((item) => [portfolioSlugFor(item), item]));
    return sortedPortfolioItems(projects.map((project) => normalizeApiProject(
      project,
      localizedBySlug.get(portfolioSlugFor(project)),
      { useLocalizedContent: language !== "de" },
    )).filter(Boolean) as ProjectItem[]);
  }, [fallbackItems, language]);
  const embeddedItems = React.useMemo(() => (
    fetchRemote && Array.isArray(config.initialProjects) ? normalizeProjects(config.initialProjects) : null
  ), [fetchRemote, normalizeProjects]);
  const initialItems = embeddedItems ?? fallbackItems;
  const [state, setState] = React.useState(() => ({ items: initialItems, featuredItems: featuredPortfolioItems(initialItems, 6) }));

  React.useEffect(() => {
    let isActive = true;
    setState((previous) => previous.items === initialItems ? previous : {
      items: initialItems,
      featuredItems: featuredPortfolioItems(initialItems, 6),
    });
    if (!fetchRemote || embeddedItems !== null) {
      return () => {
        isActive = false;
      };
    }

    fetch(projectsApiUrl, { headers: { "X-Requested-With": "XMLHttpRequest" } })
      .then((response) => {
        if (!response.ok) throw new Error("Project API unavailable");
        return response.json();
      })
      .then((payload) => {
        if (!isActive) return;
        if (!Array.isArray(payload.projects)) return;
        const apiItems = normalizeProjects(payload.projects);
        setState({
          items: apiItems,
          featuredItems: featuredPortfolioItems(apiItems, 6),
        });
      })
      .catch(() => {
        if (isActive) setState({ items: fallbackItems, featuredItems: featuredPortfolioItems(fallbackItems, 6) });
      });
    return () => {
      isActive = false;
    };
  }, [embeddedItems, fallbackItems, fetchRemote, initialItems, normalizeProjects]);

  return state;
}
