import { SkeletonBlock, SkeletonPanel, SkeletonStatGrid } from "../UiPrimitives/UiPrimitives";

export default function DashboardSkeleton() {
  return (
    <section id="dashboard" className="section-shell">
      <div className="section-header">
        <div>
          <SkeletonBlock className="h-4 w-32 rounded-full" />
          <SkeletonBlock className="mt-4 h-12 max-w-xl rounded-2xl" />
          <SkeletonBlock className="mt-4 h-5 max-w-2xl" />
        </div>
        <SkeletonPanel rows={3} />
      </div>
      <div className="section-grid section-grid--dashboard">
        <div className="space-y-4">
          <SkeletonStatGrid />
          <SkeletonPanel rows={5} />
          <SkeletonPanel rows={4} />
        </div>
        <div className="space-y-5">
          <SkeletonPanel rows={5} />
          <SkeletonPanel rows={6} />
        </div>
      </div>
    </section>
  );
}
