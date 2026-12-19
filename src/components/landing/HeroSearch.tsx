"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";

export function HeroSearch() {
  const [query, setQuery] = useState("");
  const router = useRouter();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/explore?q=${encodeURIComponent(q)}` : "/explore");
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg shadow-violet-500/5"
    >
      <div className="relative flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by subject, topic, course, or university (e.g. DBMS, Operating Systems)..."
          className="w-full rounded-xl bg-transparent py-3 pl-11 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none sm:text-base"
        />
      </div>
      <button
        type="submit"
        className="gradient-bg shrink-0 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 sm:px-6"
      >
        Search
      </button>
    </form>
  );
}
