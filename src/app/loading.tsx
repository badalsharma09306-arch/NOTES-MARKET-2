export default function Loading() {
  return (
    <div className="min-h-screen bg-[#fafbfd]">
      <div className="h-1 w-full overflow-hidden bg-violet-100">
        <div className="gradient-bg h-full w-1/2 animate-pulse rounded-r-full" />
      </div>
      <div className="mx-auto max-w-6xl p-6 sm:p-8 space-y-6">
        <div className="h-9 w-56 animate-pulse rounded-xl bg-slate-200/80" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-slate-200/60 bg-white p-5"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200/60 bg-white" />
      </div>
    </div>
  );
}
