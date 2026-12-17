"use client";

import { useState } from "react";
import {
  Bot,
  MessageSquare,
  Send,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { formatINR } from "@/lib/format";
import { MatchResult, Scholarship, StudentProfile } from "@/lib/types";

interface ChatMessage {
  id: string;
  role: "assistant" | "user";
  text: string;
}

interface AiAdvisorDrawerProps {
  scholarship: Scholarship;
  profile: StudentProfile;
  matchResult: MatchResult;
}

function generateMockAdvisorReply(
  question: string,
  scholarship: Scholarship,
  profile: StudentProfile,
  matchResult: MatchResult
): string {
  const q = question.toLowerCase();

  if (q.includes("passport") || q.includes("blocker")) {
    return profile.hasPassport
      ? `Your passport is ready, so you have no identity blockers for ${scholarship.shortName}. Keep a high-DPI PDF scan ready and verify at least 18 months of validity past Sept 2027.`
      : `Since you do not have a passport yet, apply via Passport Seva (Tatkaal if deadlines are within 6 weeks). ${scholarship.shortName} requires a valid passport for portal verification (${scholarship.deadlineLabel}) and visa issuance.`;
  }

  if (q.includes("buffer") || q.includes("cost") || q.includes("money") || q.includes("inr")) {
    return `For ${scholarship.shortName}, the estimated upfront buffer is ${formatINR(
      scholarship.upfrontBufferINR
    )}. ${scholarship.upfrontBufferBreakdown} Even with ${scholarship.tuitionWaiverPercent}% tuition waiver, plan this liquidity before departure.`;
  }

  if (q.includes("exam") || q.includes("cents") || q.includes("cen") || q.includes("ielts")) {
    const exams = scholarship.requiredExams
      .map((e) => `${e.name} (${e.requirement})`)
      .join("; ");
    return `Key exam requirements for ${scholarship.shortName}: ${exams}. Your current exam readiness is "${profile.examReadiness}", giving you an Exam sub-score of ${matchResult.scoreBreakdown.examScore}/100.`;
  }

  if (q.includes("chance") || q.includes("score") || q.includes("eligible")) {
    return `Your current chances score is ${matchResult.chancesScore}/100 (${matchResult.chancesTier}). ${
      matchResult.eligible
        ? `You pass all hard filters (${scholarship.minPercentage}%+ academics${
            scholarship.maxFamilyIncomeINR
              ? `, income under ${formatINR(scholarship.maxFamilyIncomeINR)}`
              : ""
          }). Focus on completing your document checklist early.`
        : `There is a hard filter gap: ${matchResult.hardFilterFailures.join(" ")}`
    }`;
  }

  return `Phase 1 Preview for ${scholarship.shortName}: Your profile (${profile.academicPercentage}% · ${profile.targetLevel} ${profile.targetField}) scores ${matchResult.chancesScore}/100 (${matchResult.chancesTier}). Next key milestone: ${scholarship.importantDates[0]?.label} (${scholarship.importantDates[0]?.date}). Live Gemini API Q&A will be connected in Phase 3.`;
}

export function AiAdvisorDrawer({
  scholarship,
  profile,
  matchResult,
}: AiAdvisorDrawerProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text: `Hi! I'm your ScholarPath AI Advisor for ${scholarship.name} (${scholarship.country}). Your current match is ${matchResult.chancesTier} (${matchResult.chancesScore}/100). Ask me about upfront INR buffer, exam prep, or document apostille steps.`,
    },
  ]);

  const quickPrompts = [
    `Why is the upfront buffer ${formatINR(scholarship.upfrontBufferINR)}?`,
    `What exams do I need for ${scholarship.shortName}?`,
    profile.hasPassport
      ? "How can I boost my chances score?"
      : "What should I do about my missing passport?",
  ];

  const handleSend = (textToSend?: string) => {
    const trimmed = (textToSend ?? input).trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    const replyText = generateMockAdvisorReply(
      trimmed,
      scholarship,
      profile,
      matchResult
    );

    const assistantMsg: ChatMessage = {
      id: `ai-${Date.now() + 1}`,
      role: "assistant",
      text: replyText,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    if (!textToSend) setInput("");
  };

  const panelContent = (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-4 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/20 text-indigo-300 ring-1 ring-indigo-400/30">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-bold leading-tight">
              Ask AI Advisor
            </div>
            <div className="text-[11px] text-slate-300">
              Phase 3 · Gemini API Placeholder
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
          aria-label="Close AI Advisor drawer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Context Banner */}
      <div className="border-b border-slate-100 bg-indigo-50/60 px-4 py-2 text-[11px] text-indigo-900">
        Context loaded: <strong>{scholarship.shortName}</strong> ·{" "}
        {profile.academicPercentage}% ·{" "}
        {profile.hasPassport ? "Passport Ready" : "No Passport"}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {messages.map((msg) => {
          const isUser = msg.role === "user";
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-2.5 ${
                isUser ? "flex-row-reverse" : ""
              }`}
            >
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "bg-slate-100 text-indigo-600 ring-1 ring-slate-200"
                }`}
              >
                {isUser ? (
                  <User className="h-3.5 w-3.5" />
                ) : (
                  <Bot className="h-3.5 w-3.5" />
                )}
              </div>
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  isUser
                    ? "bg-indigo-600 text-white"
                    : "border border-slate-200/80 bg-slate-50 text-slate-700"
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Prompts */}
      <div className="border-t border-slate-100 bg-slate-50/70 px-3 py-2.5">
        <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          Suggested Questions
        </div>
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-left text-[11px] font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/50 hover:text-indigo-700"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about deadlines, ISEE, or visas..."
          className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/15"
        />
        <button
          type="submit"
          disabled={!input.trim()}
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400"
          aria-label="Send message"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Right Side Panel */}
      <aside className="hidden lg:block">
        <div className="sticky top-20 h-[calc(100vh-6.5rem)]">
          {panelContent}
        </div>
      </aside>

      {/* Mobile Floating Action Button */}
      <div className="fixed bottom-5 right-5 z-40 lg:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="inline-flex items-center gap-2 rounded-full bg-indigo-600 px-4 py-3 text-xs font-semibold text-white shadow-lg shadow-indigo-500/30 transition hover:bg-indigo-700"
        >
          <MessageSquare className="h-4 w-4" />
          Ask AI Advisor
        </button>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-sm lg:hidden">
          <div className="h-full w-full max-w-md p-3">{panelContent}</div>
        </div>
      )}
    </>
  );
}
