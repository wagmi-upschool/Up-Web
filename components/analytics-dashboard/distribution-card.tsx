"use client";

import { AnalyticsCard, AnalyticsSubheading } from "./dashboard-shell";
import {
  formatCount,
  formatPercent,
  formatScore,
} from "@/lib/isYatirimLeadershipDashboard";

type DistributionRow = {
  id: string;
  label: string;
  color: string;
  emoji?: string;
  respondentCount: number;
  percentage: number;
};

export function MiniProgressBar({
  value,
  color,
  minVisible = 0,
}: {
  value: number;
  color: string;
  minVisible?: number;
}) {
  const width = value > 0 ? Math.max(minVisible, Math.min(value, 100)) : 0;

  return (
    <div className="h-2.5 overflow-hidden rounded-full bg-[#EFEAE0]">
      <div
        className="h-full rounded-full transition-[width] duration-700"
        style={{ backgroundColor: color, width: `${width}%` }}
      />
    </div>
  );
}

export function DistributionCard({
  title,
  periodLabel,
  averageScore,
  positiveLabel,
  positiveRate,
  rows,
  noFeedback,
}: {
  title: string;
  periodLabel: string;
  averageScore: number | null;
  positiveLabel: string;
  positiveRate: number | null;
  rows: DistributionRow[];
  noFeedback?: { respondentCount: number; percentage: number };
}) {
  return (
    <AnalyticsCard>
      <AnalyticsSubheading dotColor="#FC7700">{title}</AnalyticsSubheading>
      <div className="mb-6 flex flex-col gap-4 rounded-[26px] border border-[#171717]/8 bg-[linear-gradient(180deg,#FFFDF8_0%,#F8F2E7_100%)] p-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-poppins text-xs font-semibold tracking-[0.2em] text-[#171717]/45">
            {periodLabel}
          </p>
          <p className="mt-2 font-righteous text-5xl leading-none text-[#171717]">
            {averageScore === null ? "—" : formatScore(averageScore)}
          </p>
        </div>
        <div className="sm:text-right">
          <p className="font-poppins text-xs font-semibold tracking-[0.2em] text-[#171717]/45">
            {positiveLabel}
          </p>
          <p className="mt-2 font-righteous text-4xl leading-none text-[#00A878]">
            {positiveRate === null ? "—" : formatPercent(positiveRate)}
          </p>
        </div>
      </div>
      <div className="space-y-5">
        {rows.map((row) => (
          <div key={row.id}>
            <div className="mb-2 flex items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                {row.emoji && <span className="text-2xl">{row.emoji}</span>}
                <p className="font-poppins text-sm font-semibold text-[#171717]/84">
                  {row.label}
                </p>
              </div>
              <p className="shrink-0 font-righteous text-3xl leading-none">
                {formatPercent(row.percentage)}
              </p>
            </div>
            <MiniProgressBar color={row.color} minVisible={6} value={row.percentage} />
            <p className="mt-1 font-poppins text-xs font-semibold tracking-[0.16em] text-[#171717]/42">
              {`${formatCount(row.respondentCount)} YANIT`}
            </p>
          </div>
        ))}
      </div>
      {noFeedback && (
        <div className="mt-5 flex items-center justify-between gap-4 border-t border-[#171717]/10 pt-4">
          <p className="font-poppins text-sm font-semibold text-[#171717]/84">
            İleri bildirim almadım
          </p>
          <p className="shrink-0 font-poppins text-sm text-[#171717]/70">
            {formatCount(noFeedback.respondentCount)} yanıt · {formatPercent(noFeedback.percentage)}
          </p>
        </div>
      )}
    </AnalyticsCard>
  );
}
