import { ChancesTier } from "@/lib/types";

interface ChancesBadgeProps {
  tier: ChancesTier;
  score: number;
  eligible: boolean;
}

export function ChancesBadge({ tier, score, eligible }: ChancesBadgeProps) {
  const styles: Record<ChancesTier, string> = {
    High: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    Medium: "bg-amber-50 text-amber-700 ring-amber-200",
    Low: "bg-rose-50 text-rose-700 ring-rose-200",
  };

  const dotStyles: Record<ChancesTier, string> = {
    High: "bg-emerald-500",
    Medium: "bg-amber-500",
    Low: "bg-rose-500",
  };

  return (
    <div
      className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${styles[tier]}`}
    >
      <span className={`h-2 w-2 rounded-full ${dotStyles[tier]}`} />
      <span>{tier} Chances</span>
      <span className="border-l border-current/20 pl-2 font-bold">
        {score}/100
      </span>
      {!eligible && (
        <span className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800">
          Ineligible
        </span>
      )}
    </div>
  );
}
