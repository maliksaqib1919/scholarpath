"use client";

import { EXAM_DEFINITIONS } from "@/lib/exam-matcher";
import type { ExamKey, ExamScoresMap } from "@/lib/types";

interface ExamScoresEditorProps {
  value: ExamScoresMap;
  onChange: (next: ExamScoresMap) => void;
  compact?: boolean;
}

export function ExamScoresEditor({
  value,
  onChange,
  compact = false,
}: ExamScoresEditorProps) {
  const toggleTaken = (key: ExamKey, taken: boolean) => {
    const existing = value[key];
    onChange({
      ...value,
      [key]: {
        taken,
        score: taken ? existing?.score : undefined,
      },
    });
  };

  const updateScore = (key: ExamKey, rawVal: string) => {
    const trimmed = rawVal.trim();
    const numeric = trimmed === "" ? undefined : Number(trimmed);
    onChange({
      ...value,
      [key]: {
        taken: true,
        score:
          numeric !== undefined && Number.isFinite(numeric)
            ? numeric
            : undefined,
      },
    });
  };

  return (
    <div
      className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
        compact ? "lg:grid-cols-4" : "lg:grid-cols-2"
      }`}
    >
      {EXAM_DEFINITIONS.map((exam) => {
        const entry = value[exam.key];
        const taken = Boolean(entry?.taken);

        return (
          <div
            key={exam.key}
            className={`rounded-xl border p-3 transition ${
              taken
                ? "border-indigo-200 bg-indigo-50/40"
                : "border-slate-200 bg-slate-50/50"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-slate-900">
                  {exam.label}
                </div>
                <div className="text-[10px] text-slate-500">{exam.unitHint}</div>
              </div>

              <div className="inline-flex rounded-lg bg-white p-0.5 ring-1 ring-slate-200">
                <button
                  type="button"
                  onClick={() => toggleTaken(exam.key, true)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                    taken
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  Yes
                </button>
                <button
                  type="button"
                  onClick={() => toggleTaken(exam.key, false)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition ${
                    !taken
                      ? "bg-slate-200 text-slate-800"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  Not Yet
                </button>
              </div>
            </div>

            {taken && (
              <div className="mt-2.5 flex items-center gap-2">
                <input
                  type="number"
                  min={exam.min}
                  max={exam.max}
                  step={exam.step}
                  value={entry?.score ?? ""}
                  onChange={(e) => updateScore(exam.key, e.target.value)}
                  placeholder={exam.placeholder}
                  className="w-full rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
