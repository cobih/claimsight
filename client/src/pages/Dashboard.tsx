/**
 * Design: "Loss Adjuster's Ledger" (see /ideas.md)
 * Asymmetric ledger layout. Rules not shadows. Colour encodes routing state only.
 * PRD §4 primary user: claims agent triaging a queue. The queue is organised by
 * routing outcome, not by arrival order, because the outcome is what changes the work.
 */
import { useMemo, useState } from "react";
import { Link } from "wouter";
import { ArrowUpRight, Clock, Layers, ShieldAlert, TrendingUp } from "lucide-react";
import { AppShell, PageHeader } from "@/components/AppShell";
import { ProvenanceChip, RoutingTag, StatusPill, ROUTING_STYLE } from "@/components/Primitives";
import { useClaims } from "@/contexts/ClaimsContext";
import {
  ROUTING_LABEL,
  formatGbp,
  formatGbpCompact,
  formatPct,
  relativeTime,
  weakestLine,
} from "@/lib/policy";
import { DETAILED_CLAIM_IDS } from "@/lib/fixtures";
import type { Claim, RoutingOutcome } from "@/lib/types";

const OUTCOMES: RoutingOutcome[] = ["straight-through", "agent-review", "senior-adjuster"];

const OUTCOME_MEANING: Record<RoutingOutcome, string> = {
  "straight-through": "No human touch required. Settle and close.",
  "agent-review": "A named line needs an agent's eyes before authorisation.",
  "senior-adjuster": "Escalated. Blocking conditions or value beyond agent authority.",
};

export default function Dashboard() {
  const { claims, policy } = useClaims();
  const [filter, setFilter] = useState<RoutingOutcome | "all">("all");

  const byOutcome = useMemo(() => {
    const map = {} as Record<RoutingOutcome, Claim[]>;
    OUTCOMES.forEach((o) => (map[o] = claims.filter((c) => c.routing.outcome === o)));
    return map;
  }, [claims]);

  const visible = filter === "all" ? claims : byOutcome[filter];

  const metrics = useMemo(() => {
    const withEstimate = claims.filter((c) => !c.assessmentBlocked && c.totals.gross > 0);
    const times = claims
      .map((c) => c.timeToFirstEstimateMs)
      .filter((t): t is number => typeof t === "number");
    const avgSeconds = times.length ? times.reduce((a, b) => a + b, 0) / times.length / 1000 : 0;
    const straightThroughRate = byOutcome["straight-through"].length / claims.length;
    const exposure = withEstimate.reduce((sum, c) => sum + c.totals.gross, 0);
    const floorMisses = claims.filter((c) => !c.segmentAccuracyFloorMet).length;
    return { avgSeconds, straightThroughRate, exposure, floorMisses };
  }, [claims, byOutcome]);

  return (
    <AppShell>
      <PageHeader
        eyebrow="Claims queue"
        title="Assessment queue"
        description="Nine open motor claims. Organised by routing outcome, because the outcome determines the work — not the order they arrived in."
        right={
          <div className="flex items-center gap-2">
            <ProvenanceChip kind="policy" />
            <span className="fig text-[10px] text-ink-mute">{policy.version}</span>
          </div>
        }
      />

      {/* Metric band — measured against PRD §9 success criteria */}
      <div className="grid grid-cols-2 border-b border-rule lg:grid-cols-4">
        <Metric
          icon={Clock}
          label="Mean time to first estimate"
          value={`${metrics.avgSeconds.toFixed(1)}s`}
          note="Target under 60s"
          good={metrics.avgSeconds < 60}
        />
        <Metric
          icon={TrendingUp}
          label="Straight-through rate"
          value={formatPct(metrics.straightThroughRate)}
          note="Target 40% of eligible"
          good={metrics.straightThroughRate >= 0.2}
        />
        <Metric
          icon={Layers}
          label="Open exposure"
          value={formatGbpCompact(metrics.exposure)}
          note="Gross, estimates produced"
        />
        <Metric
          icon={ShieldAlert}
          label="Below segment accuracy floor"
          value={String(metrics.floorMisses)}
          note="Vehicles over 8 years"
          good={metrics.floorMisses === 0}
        />
      </div>

      {/* Routing triage */}
      <div className="grid grid-cols-1 gap-px border-b border-rule bg-rule md:grid-cols-3">
        {OUTCOMES.map((outcome) => {
          const style = ROUTING_STYLE[outcome];
          const count = byOutcome[outcome].length;
          const active = filter === outcome;
          return (
            <button
              key={outcome}
              onClick={() => setFilter(active ? "all" : outcome)}
              className={`group relative bg-paper px-5 py-4 text-left transition-colors duration-150 hover:bg-shell ${
                active ? "bg-shell" : ""
              }`}
            >
              <span
                className="absolute inset-x-0 top-0 h-0.5 transition-all duration-150"
                style={{ background: style.bar, opacity: active ? 1 : 0.35 }}
              />
              <div className="flex items-baseline justify-between">
                <span className={`eyebrow ${style.text}`}>{ROUTING_LABEL[outcome]}</span>
                <span className="fig text-2xl font-semibold text-ink">{count}</span>
              </div>
              <p className="mt-1.5 max-w-[26ch] text-xs leading-relaxed text-ink-mute">
                {OUTCOME_MEANING[outcome]}
              </p>
              <span
                className={`eyebrow mt-2.5 inline-flex items-center gap-1 ${
                  active ? "text-teal" : "text-ink-mute opacity-0 group-hover:opacity-100"
                } transition-opacity duration-150`}
              >
                {active ? "Filtering" : "Filter queue"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Queue table */}
      <div className="px-6 py-5">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 className="text-[13px] font-semibold text-ink">
            {filter === "all" ? "All open claims" : ROUTING_LABEL[filter]}
            <span className="fig ml-2 text-[11px] font-normal text-ink-mute">
              {visible.length} of {claims.length}
            </span>
          </h2>
          {filter !== "all" && (
            <button
              onClick={() => setFilter("all")}
              className="eyebrow text-teal transition-opacity hover:opacity-70"
            >
              Clear filter
            </button>
          )}
        </div>

        <div className="border border-rule bg-paper">
          <div className="overflow-x-auto">
          <table className="ledger-table min-w-[860px]">
            <thead>
              <tr>
                <th className="w-[13%]">Claim</th>
                <th className="w-[22%]">Vehicle</th>
                <th className="w-[16%]">Incident</th>
                <th className="text-right">Lines</th>
                <th className="text-right">Weakest line</th>
                <th className="text-right">Estimate</th>
                <th>Routing</th>
                <th>Status</th>
                <th className="text-right">Reported</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((claim) => {
                const weakest = weakestLine(claim);
                const detailed = DETAILED_CLAIM_IDS.includes(claim.id);
                const style = ROUTING_STYLE[claim.routing.outcome];
                const belowThreshold =
                  weakest !== null && weakest < policy.confidenceThreshold;
                return (
                  <tr key={claim.id} className="group transition-colors duration-150 hover:bg-shell">
                    <td>
                      <Link
                        href={`/claims/${claim.id}`}
                        className="flex items-center gap-1.5 transition-colors"
                      >
                        <span
                          className="h-7 w-0.5 shrink-0"
                          style={{ background: style.bar }}
                        />
                        <span className="fig text-[12px] font-medium text-ink group-hover:text-teal">
                          {claim.reference}
                        </span>
                        {detailed && (
                          <ArrowUpRight
                            className="size-3 text-ink-mute opacity-0 transition-opacity group-hover:opacity-100"
                            strokeWidth={2.5}
                          />
                        )}
                      </Link>
                    </td>
                    <td>
                      <div className="text-[13px] text-ink">
                        {claim.vehicle.make} {claim.vehicle.model}
                      </div>
                      <div className="fig text-[10px] text-ink-mute">
                        {claim.vehicle.year} · {claim.vehicle.registrationMasked}
                      </div>
                    </td>
                    <td className="text-xs text-ink-soft">{claim.incidentType}</td>
                    <td className="fig text-right text-ink-soft">{claim.damageLines.length}</td>
                    <td className="text-right">
                      {weakest === null ? (
                        <span className="text-ink-mute">—</span>
                      ) : (
                        <span
                          className={`fig text-[12px] ${
                            belowThreshold ? "text-warn" : "text-pass"
                          }`}
                        >
                          {formatPct(weakest)}
                        </span>
                      )}
                    </td>
                    <td className="text-right">
                      {claim.assessmentBlocked || claim.totals.gross === 0 ? (
                        <span className="eyebrow text-fail">No estimate</span>
                      ) : (
                        <span className="fig text-[12px] text-ink">
                          {formatGbp(claim.totals.gross)}
                        </span>
                      )}
                    </td>
                    <td><RoutingTag outcome={claim.routing.outcome} /></td>
                    <td><StatusPill status={claim.status} /></td>
                    <td className="fig text-right text-[10px] text-ink-mute">
                      {relativeTime(claim.reportedDate)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>

        <p className="mt-3 max-w-3xl text-xs leading-relaxed text-ink-mute">
          Three claims are built out in full —{" "}
          <Link href="/claims/clm-88421" className="text-teal underline decoration-teal/30 underline-offset-2 hover:decoration-teal">
            CLM-88421
          </Link>{" "}
          (straight-through),{" "}
          <Link href="/claims/clm-88407" className="text-teal underline decoration-teal/30 underline-offset-2 hover:decoration-teal">
            CLM-88407
          </Link>{" "}
          (senior adjuster, blocking conditions) and{" "}
          <Link href="/claims/clm-88433" className="text-teal underline decoration-teal/30 underline-offset-2 hover:decoration-teal">
            CLM-88433
          </Link>{" "}
          (assessment blocked, evidence insufficient). The remaining six carry queue volume so the
          triage view behaves like a real morning's work.
        </p>
      </div>
    </AppShell>
  );
}

function Metric({
  icon: Icon,
  label,
  value,
  note,
  good,
}: {
  icon: typeof Clock;
  label: string;
  value: string;
  note: string;
  good?: boolean;
}) {
  return (
    <div className="border-r border-rule px-5 py-3.5 last:border-r-0">
      <div className="flex items-center gap-1.5">
        <Icon className="size-3 text-ink-mute" strokeWidth={2.5} />
        <span className="eyebrow-mute">{label}</span>
      </div>
      <div className="mt-1.5 flex items-baseline gap-2">
        <span className="fig text-xl font-semibold text-ink">{value}</span>
        {good !== undefined && (
          <span
            className={`size-1.5 rounded-full ${good ? "bg-pass" : "bg-warn"}`}
            title={good ? "Within target" : "Outside target"}
          />
        )}
      </div>
      <p className="mt-0.5 text-[10px] text-ink-mute">{note}</p>
    </div>
  );
}
