export default function WorkspaceLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-8 w-48 rounded-xl bg-slate-200/80" />
      <div className="h-4 w-72 rounded-lg bg-slate-200/60" />
      <div className="rounded-2xl border border-slate-200/60 bg-white p-6 space-y-4">
        <div className="h-5 w-1/3 rounded-lg bg-slate-200/70" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
        <div className="h-12 w-full rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}
