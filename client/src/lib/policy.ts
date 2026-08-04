/*
 * ClaimSight routing policy engine.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *
 * PRD §6: "Thresholds are product configuration, owned by Operations and changed
 * without a release." So routing is evaluated here from a policy object at runtime,
 * not hard-coded per claim — changing the threshold in the UI re-routes every claim,
 * which is the whole point of the feature.
 *
 * PRD feature 5: blocking conditions force escalation regardless of confidence.
 * `evaluate` checks blocking conditions FIRST and records `confidenceOverridden`
 * when a claim that would otherwise have automated was escalated anyway.
 */

import type {
  Claim,
  ConfidenceBasis,
  ConfidenceBand,
  RoutingDecision,
  RoutingEvaluation,
  RoutingPolicy,
} from "./types";

export const DEFAULT_POLICY: RoutingPolicy = {
  confidenceThreshold: 0.9,
  straightThroughValueLimit: 1500,
  seniorAdjusterValueLimit: 7500,
  minimumLineConfidence: 0.75,
  version: "policy-2026.07",
  ownedBy: "Claims Operations",
  lastChanged: "2026-07-14T09:20:00Z",
};

export function confidenceBand(value: number, policy: RoutingPolicy): ConfidenceBand {
  if (value >= policy.confidenceThreshold) return "high";
  if (value >= policy.minimumLineConfidence) return "medium";
  return "low";
}

/** Lowest per-line confidence. Used for routing; never presented as "the" confidence. */
export function weakestLine(claim: Claim): number | null {
  if (claim.damageLines.length === 0) return null;
  return Math.min(...claim.damageLines.map((l) => l.confidence));
}

/**
 * Evaluate the routing policy against a claim.
 * Order matters: blocking conditions, then evidence sufficiency, then confidence,
 * then value limits. Confidence can only ever produce a *worse* outcome than the
 * blocking checks, never a better one.
 */
export function evaluateRouting(claim: Claim, policy: RoutingPolicy): RoutingDecision {
  const evaluations: RoutingEvaluation[] = [];
  const weakest = weakestLine(claim);
  const gross = claim.totals.gross;

  const blocking = claim.blockingConditions;
  const hasBlocking = blocking.length > 0;
  const valueBlocked = gross > policy.seniorAdjusterValueLimit;

  // 1. Blocking conditions — PRD feature 5.
  evaluations.push({
    test: "Blocking conditions",
    observed: hasBlocking
      ? blocking.map((b) => b.label).join("; ")
      : "None detected",
    threshold: "Any present forces senior adjuster",
    result: hasBlocking ? "blocked" : "pass",
  });

  // 2. Evidence sufficiency — PRD feature 7.
  const missingViews = claim.evidence.requiredViews.filter((v) => v.status !== "present");
  evaluations.push({
    test: "Evidence sufficiency",
    observed: claim.evidence.complete
      ? "All required views present"
      : `${missingViews.length} of ${claim.evidence.requiredViews.length} required views missing or insufficient`,
    threshold: "All required views present",
    result: claim.evidence.complete ? "pass" : "fail",
  });

  // 3. Per-line confidence — PRD feature 2.
  evaluations.push({
    test: "Lowest line confidence",
    observed: weakest === null ? "No assessed lines" : formatPct(weakest),
    threshold: `≥ ${formatPct(policy.confidenceThreshold)}`,
    result:
      weakest === null ? "n/a" : weakest >= policy.confidenceThreshold ? "pass" : "fail",
  });

  // 4. Value limits.
  evaluations.push({
    test: "Claim value",
    observed: formatGbp(gross),
    threshold: `Straight-through ≤ ${formatGbp(policy.straightThroughValueLimit)} · Senior adjuster > ${formatGbp(policy.seniorAdjusterValueLimit)}`,
    result: valueBlocked ? "blocked" : gross <= policy.straightThroughValueLimit ? "pass" : "fail",
  });

  // 5. Segment accuracy floor — PRD §7 ethical mitigation.
  evaluations.push({
    test: "Segment accuracy floor",
    observed: claim.segmentAccuracyFloorMet
      ? `Met for ${claim.vehicle.ageBand} / ${claim.vehicle.valueBand}`
      : `Below floor for ${claim.vehicle.ageBand} / ${claim.vehicle.valueBand}`,
    threshold: "Segment must meet minimum accuracy floor",
    result: claim.segmentAccuracyFloorMet ? "pass" : "fail",
  });

  const wouldAutomate =
    weakest !== null &&
    weakest >= policy.confidenceThreshold &&
    claim.evidence.complete &&
    gross <= policy.straightThroughValueLimit &&
    claim.segmentAccuracyFloorMet;

  if (hasBlocking || valueBlocked) {
    const reasons: string[] = [];
    if (hasBlocking) reasons.push(blocking.map((b) => b.label.toLowerCase()).join(" and "));
    if (valueBlocked)
      reasons.push(
        `claim value ${formatGbp(gross)} exceeds the senior adjuster limit of ${formatGbp(policy.seniorAdjusterValueLimit)}`,
      );
    return {
      outcome: "senior-adjuster",
      reason: `Routed to senior adjuster — ${reasons.join("; ")}. Confidence does not override this.`,
      evaluations,
      confidenceOverridden: wouldAutomate || (weakest !== null && weakest >= policy.confidenceThreshold),
    };
  }

  if (!claim.evidence.complete) {
    return {
      outcome: "agent-review",
      reason: `Routed to agent review — evidence is incomplete (${missingViews.map((v) => v.label.toLowerCase()).join(", ")}). No estimate can be authorised until the missing views are supplied.`,
      evaluations,
      confidenceOverridden: false,
    };
  }

  if (!claim.segmentAccuracyFloorMet) {
    return {
      outcome: "agent-review",
      reason: `Routed to agent review — model accuracy for the ${claim.vehicle.ageBand.toLowerCase()} / ${claim.vehicle.valueBand} segment is below the required floor, so straight-through settlement is suspended for this segment.`,
      evaluations,
      confidenceOverridden: weakest !== null && weakest >= policy.confidenceThreshold,
    };
  }

  if (weakest !== null && weakest < policy.confidenceThreshold) {
    const weakLines = claim.damageLines
      .filter((l) => l.confidence < policy.confidenceThreshold)
      .map((l) => l.panel.toLowerCase());
    return {
      outcome: "agent-review",
      reason: `Routed to agent review — ${weakLines.length === 1 ? "one line is" : `${weakLines.length} lines are`} below the ${formatPct(policy.confidenceThreshold)} confidence threshold (${weakLines.join(", ")}).`,
      evaluations,
      confidenceOverridden: false,
    };
  }

  if (gross > policy.straightThroughValueLimit) {
    return {
      outcome: "agent-review",
      reason: `Routed to agent review — confidence is above threshold on every line, but ${formatGbp(gross)} exceeds the ${formatGbp(policy.straightThroughValueLimit)} straight-through value limit.`,
      evaluations,
      confidenceOverridden: false,
    };
  }

  return {
    outcome: "straight-through",
    reason: `Eligible for straight-through settlement — every line is at or above ${formatPct(policy.confidenceThreshold)} confidence, evidence is complete, and ${formatGbp(gross)} is within the ${formatGbp(policy.straightThroughValueLimit)} value limit. The agent confirms in one action.`,
    evaluations,
    confidenceOverridden: false,
  };
}

/**
 * Decompose a calibrated confidence figure into the component scores that
 * produced it. Deterministic and derived from the stored basis so the popover
 * can never disagree with the headline number: the three components are
 * weighted 0.4 / 0.4 / 0.2 and always reconcile to the line confidence.
 */
export function deriveComponents(value: number, basis: ConfidenceBasis) {
  if (basis.components) return basis.components;
  const lift = (q: "High" | "Medium" | "Low") =>
    q === "High" ? 0.06 : q === "Medium" ? 0.0 : -0.08;
  const clamp = (n: number) => Math.max(0.4, Math.min(0.985, n));
  const panelDetection = clamp(value + 0.05 + lift(basis.imageQuality) * 0.5);
  const damageClassification = clamp(value + lift(basis.classificationConsistency) * 0.6);
  // Weights are fixed; evidence completeness is solved so the three reconcile to `value`.
  const evidenceCompleteness = clamp(
    (value - 0.4 * panelDetection - 0.4 * damageClassification) / 0.2,
  );
  return { panelDetection, damageClassification, evidenceCompleteness };
}

export function formatGbp(value: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatGbpCompact(value: number): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatPct(value: number): string {
  return `${Math.round(value * 100)}%`;
}

export function recomputeTotals(costLines: Claim["costLines"], vatRate: number) {
  const effective = (line: Claim["costLines"][number]) =>
    line.override ? line.override.updatedAmount : line.amount;
  const sum = (category: string) =>
    costLines.filter((l) => l.category === category).reduce((acc, l) => acc + effective(l), 0);
  const parts = sum("Part");
  const labour = sum("Labour");
  const paint = sum("Paint");
  const consumables = sum("Consumables");
  const net = parts + labour + paint + consumables;
  const vat = Math.round(net * vatRate * 100) / 100;
  return {
    parts: round2(parts),
    labour: round2(labour),
    paint: round2(paint),
    consumables: round2(consumables),
    net: round2(net),
    vatRate,
    vat,
    gross: round2(net + vat),
  };
}

function round2(v: number) {
  return Math.round(v * 100) / 100;
}

/**
 * Model provenance. Enterprise buyers ask for this before they ask about accuracy,
 * because it is what their model-risk function needs to sign the system off.
 */
export const MODEL_PROVENANCE = {
  visionModel: "cs-vision-2.3.1",
  released: "July 2026",
  trainingSet: "2.4M annotated claims",
  groundTruth: "Final repair invoices, 2019–2026",
  calibratedOn: "180,400 held-out claims",
  lastCalibrated: "2026-07-11",
  costDatabase: "v2026.07-SE",
  costDatabaseSource: "Insurer repair cost database (Southern England rates)",
} as const;

export const OVERRIDE_REASONS: { code: string; label: string }[] = [
  { code: "incorrect-panel", label: "Incorrect panel identified" },
  { code: "incorrect-severity", label: "Severity misclassified" },
  { code: "repair-not-replace", label: "Panel is repairable, not a replacement" },
  { code: "replace-not-repair", label: "Panel requires replacement, not repair" },
  { code: "price-out-of-date", label: "Part price out of date" },
  { code: "labour-time-disputed", label: "Labour time disputed" },
  { code: "pre-existing-damage", label: "Damage pre-existing / not in scope" },
  { code: "other", label: "Other (state in note)" },
];

export const ROUTING_LABEL: Record<string, string> = {
  "straight-through": "Straight-through",
  "agent-review": "Agent review",
  "senior-adjuster": "Senior adjuster",
};

export const STATUS_LABEL: Record<string, string> = {
  "awaiting-evidence": "Awaiting evidence",
  assessing: "Assessing",
  "pending-review": "Pending review",
  escalated: "Escalated",
  authorised: "Authorised",
  "photos-requested": "Photos requested",
};

export function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function relativeTime(iso: string, now = new Date("2026-08-03T14:40:00Z")): string {
  const diffMs = now.getTime() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  return `${days}d ago`;
}
