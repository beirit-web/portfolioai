import { BookOpenCheck, RotateCcw, Route } from "lucide-react";
import type { DashboardData } from "../../api";
import { ui } from "../../i18n";
import { EmptyState, Panel, SurfaceItem } from "../UiPrimitives/UiPrimitives";
import { formatLevel } from "./format";

export default function LearningPlan({ data }: { data: DashboardData }) {
  return (
    <div className="dashboard-learning-plan mt-6 grid gap-4 md:grid-cols-2">
      <Panel>
        <h3 className="flex items-center gap-2 text-xl font-black">
          <Route className="h-5 w-5" />
          {ui.dashboard.nextScene}
        </h3>
        {data.learningPlan.nextScene ? (
          <SurfaceItem className="mt-4 rounded-xl">
            <p className="inline-flex max-w-full rounded-full bg-cyan-400/10 px-3 py-1 text-sm font-bold text-cyan-700 dark:text-cyan-200">{formatLevel(data.learningPlan.nextScene.level)}</p>
            <p className="mt-1 font-black">{data.learningPlan.nextScene.title}</p>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{ui.dashboard.nextSceneText}</p>
          </SurfaceItem>
        ) : (
          <EmptyState className="mt-3" icon={<BookOpenCheck />} title={ui.dashboard.noNextSceneTitle}>
            {ui.dashboard.noNextScene}
          </EmptyState>
        )}
      </Panel>

      <Panel>
        <h3 className="flex items-center gap-2 text-xl font-black">
          <RotateCcw className="h-5 w-5" />
          {ui.dashboard.review}
        </h3>
        {data.learningPlan.reviewTopics.length === 0 ? (
          <EmptyState className="mt-3" icon={<RotateCcw />} title={ui.dashboard.noReviewTitle}>
            {ui.dashboard.noReview}
          </EmptyState>
        ) : (
          <div className="mt-4 space-y-2">
            {data.learningPlan.reviewTopics.map((topic) => (
              <SurfaceItem className="rounded-xl" key={topic.topicId}>
                <div className="flex items-center justify-between gap-3 text-sm font-bold">
                  <span>{topic.topicLabel}</span>
                  <span>{topic.percentage}%</span>
                </div>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{topic.reason}</p>
              </SurfaceItem>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
}
