import { Lightbulb, Lock, Trophy } from "lucide-react";
import type { DashboardData } from "../../api";
import { ui } from "../../i18n";
import { EmptyState, SurfaceItem } from "../UiPrimitives/UiPrimitives";

export default function Recommendations({ data }: { data: DashboardData }) {
  return <>
    <RecommendationList recommendations={data.recommendations} />
    <BadgeList badges={data.badges} />
    <PremiumHints hints={data.premiumHints} />
  </>;
}

function RecommendationList({ recommendations }: { recommendations: string[] }) {
  if (recommendations.length === 0) {
    return (
      <EmptyState className="mt-4" icon={<Lightbulb />} title={ui.dashboard.noRecommendationsTitle}>
        {ui.dashboard.noRecommendations}
      </EmptyState>
    );
  }

  return (
    <div className="mt-4 space-y-3">
      {recommendations.map((item, index) => (
        <SurfaceItem className="recommendation-item" key={item}>
          <span className="recommendation-item__index">{index + 1}</span>
          <span>{item}</span>
        </SurfaceItem>
      ))}
    </div>
  );
}

function BadgeList({ badges }: { badges: DashboardData["badges"] }) {
  if (badges.length === 0) {
    return (
      <EmptyState className="mt-5" icon={<Trophy />} title={ui.dashboard.noBadgesTitle}>
        {ui.dashboard.noBadges}
      </EmptyState>
    );
  }

  return (
    <div className="mt-5">
      <h3 className="flex items-center gap-2 text-lg font-black">
        <Trophy className="h-5 w-5 text-amber-500" />
        {ui.dashboard.badges}
      </h3>
      <div className="mt-3 flex flex-wrap gap-2">
        {badges.map((badge) => (
          <span className="inline-flex max-w-full items-center gap-2 rounded-full bg-amber-400/15 px-3 py-2 text-sm font-bold text-amber-900 dark:text-amber-100" key={badge.code}>
            <Trophy className="h-4 w-4 shrink-0" />
            {badge.title}
          </span>
        ))}
      </div>
    </div>
  );
}

function PremiumHints({ hints }: { hints: DashboardData["premiumHints"] }) {
  if (hints.length === 0) return null;
  return (
    <div className="mt-5 rounded-xl bg-amber-400/10 p-3 sm:rounded-2xl sm:p-4">
      <h3 className="flex items-center gap-2 text-lg font-black text-amber-800 dark:text-amber-200">
        <Lock className="h-5 w-5" />
        {ui.dashboard.premiumHints}
      </h3>
      <div className="mt-3 space-y-2">
        {hints.map((hint) => (
          <SurfaceItem className="rounded-xl bg-white/70 text-sm font-semibold text-slate-700 dark:text-slate-200" key={hint.id}>
            {hint.title} · {hint.reason}
          </SurfaceItem>
        ))}
      </div>
    </div>
  );
}
