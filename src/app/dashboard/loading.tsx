export default function DashboardLoading() {
  return (
    <div className="min-h-screen bg-[#fafbfd]">
      <div className="h-1 w-full overflow-hidden bg-violet-100">
        <div className="gradient-bg h-full w-2/3 animate-pulse rounded-r-full" />
      </div>
      <div className="mx-auto max-w-6xl p-6 sm:p-8 space-y-6">
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200/60 bg-white" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200/60 bg-white"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="h-56 animate-pulse rounded-2xl border border-slate-200/60 bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-slate-200/60 bg-white" />
        </div>
      </div>
    </div>
  );
}
