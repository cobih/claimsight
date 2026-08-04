/*
 * ClaimSight shared primitives.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *   - ProvenanceChip is the signature motif: every table states where its numbers came from.
 *   - ConfidenceFigure is always interrogable — a bare percentage is never rendered.
 *   - Colour encodes state only. Teal is the system's voice; green/amber/red are bands.
 */

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { confidenceBand, deriveComponents, formatPct, ROUTING_LABEL, STATUS_LABEL } from "@/lib/policy";
import type { ClaimStatus, ConfidenceBasis, RoutingOutcome, RoutingPolicy } from "@/lib/types";
import { AlertTriangle, ArrowUpRight, Ban, Check, Cpu, Database, Info, Minus } from "lucide-react";

/* ── Provenance ─────────────────────────────────────────────────────────── */

export function ProvenanceChip({
  kind,
  className,
}: {
  kind: "ai" | "database" | "policy" | "human";
  className?: string;
}) {
  const map = {
    ai: {
      label: "AI-assisted",
      icon: Cpu,
      cls: "border-teal/30 bg-teal-tint text-teal-deep",
    },
    database: {
      label: "Repair cost database",
      icon: Database,
      cls: "border-rule-strong bg-shell text-ink-soft",
    },
    policy: {
      label: "Routing policy",
      icon: Info,
      cls: "border-rule-strong bg-shell text-ink-soft",
    },
    human: {
      label: "Human decision",
      icon: Check,
      cls: "border-rule-strong bg-white text-ink-soft",
    },
  }[kind];
  const Icon = map.icon;
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-sm border px-1.5 py-[3px] text-[9.5px] font-semibold uppercase tracking-[0.09em]",
        map.cls,
        className,
      )}
    >
      <Icon className="h-2.5 w-2.5" strokeWidth={2.5} />
      {map.label}
    </span>
  );
}

/* ── Confidence ─────────────────────────────────────────────────────────── */

const BAND_STYLE = {
  high: { text: "text-pass", bar: "bg-pass", tint: "bg-pass-tint", label: "At or above threshold" },
  medium: { text: "text-warn", bar: "bg-warn", tint: "bg-warn-tint", label: "Below threshold" },
  low: { text: "text-fail", bar: "bg-fail", tint: "bg-fail-tint", label: "Below minimum" },
} as const;

export function ConfidenceFigure({
  value,
  policy,
  basis,
  panel,
  compact = false,
}: {
  value: number;
  policy: RoutingPolicy;
  basis: ConfidenceBasis;
  panel: string;
  compact?: boolean;
}) {
  const band = confidenceBand(value, policy);
  const style = BAND_STYLE[band];
  const components = deriveComponents(value, basis);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "group inline-flex items-center gap-2 rounded-sm border border-transparent px-1 py-0.5 text-left transition-colors hover:border-rule hover:bg-shell",
            compact && "gap-1.5",
          )}
          aria-label={`Confidence ${formatPct(value)} for ${panel}. Open breakdown.`}
        >
          <span className={cn("fig text-[13px] font-semibold tabular-nums", style.text)}>
            {formatPct(value)}
          </span>
          {!compact && (
            <span className="relative block h-[3px] w-11 overflow-hidden rounded-full bg-rule">
              <span
                className={cn("absolute inset-y-0 left-0 rounded-full", style.bar)}
                style={{ width: `${value * 100}%` }}
              />
            </span>
          )}
          <Info className="h-3 w-3 text-ink-mute opacity-0 transition-opacity group-hover:opacity-100" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[340px] rounded-sm border-rule p-0">
        <div className="border-b border-rule bg-shell px-3.5 py-2.5">
          <div className="flex items-baseline justify-between gap-3">
            <p className="eyebrow-mute">Confidence — this line only</p>
            <span className={cn("fig text-[15px] font-semibold", style.text)}>
              {formatPct(value)}
            </span>
          </div>
          <p className="mt-0.5 text-[12px] font-medium text-ink">{panel}</p>
        </div>
        <div className="px-3.5 py-3">
          <dl className="mb-2.5 space-y-0 border-b border-rule pb-2.5">
            <ComponentRow label="Panel detection" value={components.panelDetection} />
            <ComponentRow label="Damage classification" value={components.damageClassification} />
            <ComponentRow label="Evidence completeness" value={components.evidenceCompleteness} />
            <div className="mt-1.5 flex items-baseline justify-between border-t border-rule pt-1.5">
              <dt className="text-[11px] font-medium text-ink">Calibrated confidence</dt>
              <dd className={cn("fig text-[12px] font-semibold tabular-nums", style.text)}>
                {formatPct(value)}
              </dd>
            </div>
          </dl>
          <dl className="space-y-0">
            <BasisRow label="Image quality" value={basis.imageQuality} />
            <BasisRow label="Classification consistency" value={basis.classificationConsistency} />
            <BasisRow
              label="Similar historical claims"
              value={basis.similarHistoricalClaims.toLocaleString("en-GB")}
              mono
            />
            <BasisRow label="Missing evidence" value={basis.missingEvidence} />
          </dl>
          <div className={cn("mt-3 rounded-sm border-l-2 px-3 py-2.5", style.tint)}
               style={{ borderLeftColor: "currentColor" }}>
            <p className={cn("eyebrow-mute mb-1", style.text)}>{style.label}</p>
            <p className="text-[12px] leading-[1.55] text-ink-soft">{basis.routingConsequence}</p>
          </div>
          <p className="mt-2.5 text-[10.5px] leading-relaxed text-ink-mute">
            Threshold is {formatPct(policy.confidenceThreshold)}, set by {policy.ownedBy} in{" "}
            {policy.version}. Confidence is calibrated against outcomes on similar historical
            claims — it is not a raw model score.
          </p>
        </div>
      </PopoverContent>
    </Popover>
  );
}

function ComponentRow({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex items-center justify-between gap-3 py-[3px]">
      <dt className="text-[11px] text-ink-soft">{label}</dt>
      <dd className="flex items-center gap-2">
        <span className="relative block h-[3px] w-14 overflow-hidden rounded-full bg-rule">
          <span
            className="absolute inset-y-0 left-0 rounded-full bg-ink-soft"
            style={{ width: `${value * 100}%` }}
          />
        </span>
        <span className="fig w-8 text-right text-[11px] tabular-nums text-ink">
          {formatPct(value)}
        </span>
      </dd>
    </div>
  );
}

function BasisRow({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-rule/70 py-1.5 last:border-0">
      <dt className="text-[11.5px] text-ink-mute">{label}</dt>
      <dd
        className={cn(
          "text-right text-[11.5px] font-medium text-ink",
          mono && "fig",
        )}
      >
        {value}
      </dd>
    </div>
  );
}

/* ── Status + routing ───────────────────────────────────────────────────── */

export function StatusPill({ status }: { status: ClaimStatus }) {
  const cls: Record<ClaimStatus, string> = {
    "awaiting-evidence": "border-rule-strong bg-shell text-ink-soft",
    assessing: "border-teal/30 bg-teal-tint text-teal-deep",
    "pending-review": "border-warn/35 bg-warn-tint text-warn",
    escalated: "border-fail/30 bg-fail-tint text-fail",
    authorised: "border-pass/30 bg-pass-tint text-pass",
    "photos-requested": "border-rule-strong bg-shell text-ink-soft",
  };
  return (
    <span
      className={cn(
        "inline-flex items-center whitespace-nowrap rounded-sm border px-1.5 py-[3px] text-[10px] font-semibold uppercase tracking-[0.07em]",
        cls[status],
      )}
    >
      {STATUS_LABEL[status]}
    </span>
  );
}

export const ROUTING_STYLE: Record<
  RoutingOutcome,
  { border: string; tint: string; text: string; bar: string; icon: typeof Check }
> = {
  "straight-through": {
    border: "border-pass/35",
    tint: "bg-pass-tint",
    text: "text-pass",
    bar: "bg-pass",
    icon: Check,
  },
  "agent-review": {
    border: "border-warn/40",
    tint: "bg-warn-tint",
    text: "text-warn",
    bar: "bg-warn",
    icon: AlertTriangle,
  },
  "senior-adjuster": {
    border: "border-fail/35",
    tint: "bg-fail-tint",
    text: "text-fail",
    bar: "bg-fail",
    icon: ArrowUpRight,
  },
};

export function RoutingTag({
  outcome,
  muted = false,
}: {
  outcome: RoutingOutcome;
  /** Renders the tag as a prior state — used when showing a from → to transition. */
  muted?: boolean;
}) {
  const s = ROUTING_STYLE[outcome];
  const Icon = s.icon;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-sm border px-1.5 py-[3px] text-[10px] font-semibold uppercase tracking-[0.07em]",
        s.border,
        s.tint,
        s.text,
        muted && "opacity-45 grayscale",
      )}
    >
      <Icon className="h-2.5 w-2.5" strokeWidth={3} />
      {ROUTING_LABEL[outcome]}
    </span>
  );
}

/* ── Quality check marks ────────────────────────────────────────────────── */

export function QualityMark({ state }: { state: "pass" | "warn" | "fail" }) {
  if (state === "pass")
    return <Check className="h-3 w-3 text-pass" strokeWidth={3} aria-label="Pass" />;
  if (state === "warn")
    return <Minus className="h-3 w-3 text-warn" strokeWidth={3} aria-label="Warning" />;
  return <Ban className="h-3 w-3 text-fail" strokeWidth={2.5} aria-label="Fail" />;
}

/* ── Section header used across the workspace ───────────────────────────── */

export function SectionHead({
  index,
  title,
  note,
  right,
}: {
  index?: string;
  title: string;
  note?: string;
  right?: React.ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-rule pb-2">
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          {index && <span className="fig text-[10.5px] font-semibold text-teal">{index}</span>}
          <h2 className="text-[14px] font-semibold leading-tight text-ink">{title}</h2>
        </div>
        {note && <p className="mt-1 max-w-2xl text-[12px] leading-[1.5] text-ink-mute">{note}</p>}
      </div>
      {right && <div className="flex shrink-0 items-center gap-2">{right}</div>}
    </div>
  );
}
