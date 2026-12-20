"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Bot,
  HelpCircle,
  ListChecks,
  Loader2,
  Send,
  Sparkles,
  StickyNote,
} from "lucide-react";
import type { StudyMode } from "@/lib/ai/gemini";
import { StudyMarkdown } from "@/components/assistant/StudyMarkdown";

interface NoteOption {
  id: string;
  title: string;
  subject: string;
}

interface AssistantClientProps {
  notes: NoteOption[];
  initialNoteId?: string;
}

const QUICK_ACTIONS: { mode: StudyMode; label: string; icon: typeof Sparkles }[] = [
  { mode: "summarize", label: "Summarize Notes", icon: BookOpen },
  { mode: "explain_simple", label: "Explain Simply", icon: Sparkles },
  { mode: "important_questions", label: "Important Questions", icon: HelpCircle },
  { mode: "mcqs", label: "Generate MCQs", icon: ListChecks },
  { mode: "revision_notes", label: "Revision Notes", icon: StickyNote },
];

export function AssistantClient({
  notes,
  initialNoteId,
}: AssistantClientProps) {
  const [selectedNoteId, setSelectedNoteId] = useState(
    initialNoteId && notes.some((n) => n.id === initialNoteId)
      ? initialNoteId
      : notes[0]?.id || ""
  );
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<
    { role: "user" | "assistant"; content: string }[]
  >([]);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const runPrompt = useCallback(
    async (mode: StudyMode, userPromptLabel: string, q?: string) => {
      if (!selectedNoteId) {
        setError("Please select a note first.");
        return;
      }
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setError(null);
      setMessages((prev) => [...prev, { role: "user", content: userPromptLabel }]);
      setLoading(true);

      try {
        const res = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            noteId: selectedNoteId,
            mode,
            question: q,
          }),
        });
        const raw = await res.text();
        let data: { answer?: string; error?: string } = {};
        try {
          data = JSON.parse(raw);
        } catch {
          // Non-JSON response
        }
        if (!res.ok) {
          setError(
            data.error || `Server error (${res.status}). Check server terminal logs.`
          );
          return;
        }
        setMessages((prev) => [
          ...prev,
          { role: "assistant", content: data.answer || "No response." },
        ]);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        setError(
          err instanceof Error
            ? `Request failed: ${err.message}`
            : "Network error while contacting AI Study Assistant."
        );
      } finally {
        if (abortRef.current === controller) {
          setLoading(false);
        }
      }
    },
    [selectedNoteId]
  );

  const handleAsk = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();
      const q = question.trim();
      if (!q) return;
      setQuestion("");
      await runPrompt("qa", q, q);
    },
    [question, runPrompt]
  );

  if (notes.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
        <Bot className="mx-auto h-10 w-10 text-violet-600" />
        <h2 className="mt-3 text-base font-bold text-slate-900">
          No accessible PDFs found
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Upload your own notes or access/purchase a note from the Marketplace
          to start studying with Gemini AI.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Context Selector & Quick Actions */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs space-y-4">
        <div>
          <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-500">
            Active PDF Context
          </label>
          <select
            value={selectedNoteId}
            onChange={(e) => {
              setSelectedNoteId(e.target.value);
              setMessages([]);
            }}
            className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-semibold text-slate-800 focus:border-violet-500 focus:outline-none"
          >
            {notes.map((n) => (
              <option key={n.id} value={n.id}>
                [{n.subject}] {n.title}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {QUICK_ACTIONS.map((action) => (
            <button
              key={action.mode}
              type="button"
              disabled={loading}
              onClick={() => runPrompt(action.mode, action.label)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50/70 px-3.5 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50"
            >
              <action.icon className="h-3.5 w-3.5" />
              {action.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Conversation */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs sm:p-5">
        <div className="min-h-[300px] max-h-[580px] space-y-3 overflow-y-auto pr-0.5 sm:space-y-4 sm:pr-1">
          {messages.length === 0 ? (
            <div className="flex h-[260px] flex-col items-center justify-center text-center text-slate-500">
              <Sparkles className="h-8 w-8 text-violet-500" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Ask anything about your selected PDF
              </p>
              <p className="mt-1 max-w-md text-xs">
                Use the quick buttons above to summarize, generate MCQs, or
                type a custom question below.
              </p>
            </div>
          ) : (
            messages.map((m, i) => (
              <div
                key={i}
                className={`flex ${
                  m.role === "user" ? "justify-end" : "justify-start"
                }`}
              >
                <div
                  className={`rounded-2xl ${
                    m.role === "user"
                      ? "gradient-bg max-w-[90%] whitespace-pre-wrap px-3.5 py-2 text-xs font-medium leading-relaxed text-white shadow-xs sm:px-4 sm:py-2.5 sm:text-sm"
                      : "w-full border border-slate-200/90 bg-slate-50/70 px-3.5 py-2.5 text-slate-800 shadow-2xs sm:max-w-[92%] sm:px-5 sm:py-3.5"
                  }`}
                >
                  {m.role === "user" ? (
                    m.content
                  ) : (
                    <StudyMarkdown content={m.content} />
                  )}
                </div>
              </div>
            ))
          )}
          {loading && (
            <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
              <Loader2 className="h-4 w-4 animate-spin" />
              Gemini AI is reading the PDF and generating your study guide...
            </div>
          )}
        </div>

        <form
          onSubmit={handleAsk}
          className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-4"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question about this PDF (e.g. Explain B-Tree indexing from Unit 3)..."
            className="flex-1 rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:border-violet-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="gradient-bg inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            Ask
          </button>
        </form>
      </div>
    </div>
  );
}
