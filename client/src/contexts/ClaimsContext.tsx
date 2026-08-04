/*
 * ClaimSight application state.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *
 * Routing is DERIVED, never stored: every claim is re-evaluated against the live policy
 * object on each render (see `claims` below). That is what makes the policy page real —
 * dragging the confidence threshold immediately re-routes the whole portfolio, exactly as
 * PRD §6 requires ("thresholds are product configuration ... changed without a release").
 *
 * Every state mutation appends an AuditEvent. There is no code path that changes a claim
 * without writing the trail, because PRD feature 9 treats the trail as the product.
 */

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { CLAIMS, CURRENT_USER } from "@/lib/fixtures";
import { DEFAULT_POLICY, evaluateRouting, formatGbp, recomputeTotals } from "@/lib/policy";
import type {
  AuditEvent,
  Claim,
  CostLine,
  Override,
  OverrideReasonCode,
  RoutingPolicy,
} from "@/lib/types";

interface OverrideInput {
  claimId: string;
  costLineId: string;
  updatedAmount: number;
  updatedAction: string;
  reasonCode: OverrideReasonCode;
  reasonLabel: string;
  note: string;
}

interface ClaimsContextValue {
  /** Claims with routing re-derived against the live policy. */
  claims: Claim[];
  /**
   * The same claims routed under the *saved* policy (DEFAULT_POLICY). Used only to
   * show what a pending threshold change would do before it is adopted — the
   * "affected claims" delta on /policy. Never used for the queue itself.
   */
  baselineClaims: Claim[];
  policy: RoutingPolicy;
  setPolicy: (next: Partial<RoutingPolicy>) => void;
  resetPolicy: () => void;
  policyDirty: boolean;
  getClaim: (id: string) => Claim | undefined;
  applyOverride: (input: OverrideInput) => void;
  revertOverride: (claimId: string, costLineId: string) => void;
  authoriseClaim: (claimId: string, note?: string) => void;
  escalateClaim: (claimId: string, note: string) => void;
  requestPhotos: (claimId: string, views: string[], note: string) => void;
  addNote: (claimId: string, note: string) => void;
  excludeImage: (claimId: string, imageId: string, reason: string) => void;
}

const ClaimsContext = createContext<ClaimsContextValue | null>(null);

let auditSeq = 0;
function auditId() {
  auditSeq += 1;
  return `ae-live-${auditSeq}`;
}

export function ClaimsProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<Claim[]>(CLAIMS);
  const [policy, setPolicyState] = useState<RoutingPolicy>(DEFAULT_POLICY);

  /* Routing derived from the live policy — the single source of truth for outcomes. */
  const claims = useMemo(
    () =>
      stored.map((claim) => ({
        ...claim,
        routing: evaluateRouting(claim, policy),
      })),
    [stored, policy],
  );

  /* Routing under the saved policy, for the impact preview on /policy. */
  const baselineClaims = useMemo(
    () =>
      stored.map((claim) => ({
        ...claim,
        routing: evaluateRouting(claim, DEFAULT_POLICY),
      })),
    [stored],
  );

  const policyDirty = useMemo(
    () =>
      policy.confidenceThreshold !== DEFAULT_POLICY.confidenceThreshold ||
      policy.straightThroughValueLimit !== DEFAULT_POLICY.straightThroughValueLimit ||
      policy.seniorAdjusterValueLimit !== DEFAULT_POLICY.seniorAdjusterValueLimit ||
      policy.minimumLineConfidence !== DEFAULT_POLICY.minimumLineConfidence,
    [policy],
  );

  const setPolicy = useCallback((next: Partial<RoutingPolicy>) => {
    setPolicyState((prev) => ({ ...prev, ...next }));
  }, []);

  const resetPolicy = useCallback(() => setPolicyState(DEFAULT_POLICY), []);

  const getClaim = useCallback((id: string) => claims.find((c) => c.id === id), [claims]);

  const mutate = useCallback(
    (claimId: string, fn: (claim: Claim) => Claim) => {
      setStored((prev) => prev.map((c) => (c.id === claimId ? fn(c) : c)));
    },
    [],
  );

  const appendAudit = (claim: Claim, event: Omit<AuditEvent, "id">): Claim => ({
    ...claim,
    audit: [...claim.audit, { ...event, id: auditId() }],
  });

  const applyOverride = useCallback(
    (input: OverrideInput) => {
      mutate(input.claimId, (claim) => {
        const target = claim.costLines.find((l) => l.id === input.costLineId);
        if (!target) return claim;

        const override: Override = {
          originalAmount: target.override?.originalAmount ?? target.amount,
          updatedAmount: input.updatedAmount,
          originalAction: target.override?.originalAction ?? target.action,
          updatedAction: input.updatedAction,
          reason: input.reasonLabel,
          reasonCode: input.reasonCode,
          note: input.note,
          by: CURRENT_USER.name,
          at: new Date().toISOString(),
        };

        const costLines: CostLine[] = claim.costLines.map((l) =>
          l.id === input.costLineId ? { ...l, override } : l,
        );
        const totals = recomputeTotals(costLines, claim.totals.vatRate);

        const delta = override.updatedAmount - override.originalAmount;
        const withAudit = appendAudit(
          { ...claim, costLines, totals },
          {
            type: "override-captured",
            at: override.at,
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Override captured — ${target.panel}`,
            detail: `${override.originalAction} → ${override.updatedAction}. ${formatGbp(override.originalAmount)} → ${formatGbp(override.updatedAmount)} (${delta >= 0 ? "+" : "−"}${formatGbp(Math.abs(delta))}). Reason: ${override.reason}.${input.note ? ` Note: ${input.note}` : ""}`,
            meta: {
              "Cost reference": target.reference,
              "Reason code": override.reasonCode,
              "Revised estimate": formatGbp(totals.gross),
              "Captured for": "model retraining signal",
            },
          },
        );
        return withAudit;
      });
    },
    [mutate],
  );

  const revertOverride = useCallback(
    (claimId: string, costLineId: string) => {
      mutate(claimId, (claim) => {
        const target = claim.costLines.find((l) => l.id === costLineId);
        if (!target?.override) return claim;
        const costLines = claim.costLines.map((l) =>
          l.id === costLineId ? { ...l, override: undefined } : l,
        );
        const totals = recomputeTotals(costLines, claim.totals.vatRate);
        return appendAudit(
          { ...claim, costLines, totals },
          {
            type: "note-added",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Override reverted — ${target.panel}`,
            detail: `Reverted to the figure retrieved from the repair cost database (${formatGbp(target.override.originalAmount)}). The original override remains on the trail above.`,
          },
        );
      });
    },
    [mutate],
  );

  const authoriseClaim = useCallback(
    (claimId: string, note?: string) => {
      mutate(claimId, (claim) =>
        appendAudit(
          { ...claim, status: "authorised" },
          {
            type: "authorised",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Estimate authorised — ${formatGbp(claim.totals.gross)}`,
            detail:
              note ||
              "Agent confirmed the assessment and authorised settlement in a single action.",
            meta: {
              "Policy version": policy.version,
              "Confidence threshold": `${Math.round(policy.confidenceThreshold * 100)}%`,
              "Model version": claim.modelVersion,
              "Cost database": claim.costDatabaseVersion,
            },
          },
        ),
      );
    },
    [mutate, policy],
  );

  const escalateClaim = useCallback(
    (claimId: string, note: string) => {
      mutate(claimId, (claim) =>
        appendAudit(
          { ...claim, status: "escalated", assignedTo: "M. Okonkwo", assignedRole: "Senior adjuster" },
          {
            type: "escalated",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: "Escalated to senior adjuster",
            detail: note,
            meta: { "Reassigned to": "M. Okonkwo (Senior adjuster)" },
          },
        ),
      );
    },
    [mutate],
  );

  const requestPhotos = useCallback(
    (claimId: string, views: string[], note: string) => {
      mutate(claimId, (claim) =>
        appendAudit(
          { ...claim, status: "photos-requested" },
          {
            type: "photos-requested",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Additional photographs requested — ${views.length} view${views.length === 1 ? "" : "s"}`,
            detail: `Requested: ${views.join(", ")}.${note ? ` ${note}` : ""}`,
          },
        ),
      );
    },
    [mutate],
  );

  const addNote = useCallback(
    (claimId: string, note: string) => {
      mutate(claimId, (claim) =>
        appendAudit(claim, {
          type: "note-added",
          at: new Date().toISOString(),
          actor: CURRENT_USER.name,
          actorRole: "Claims agent",
          summary: "Note added",
          detail: note,
        }),
      );
    },
    [mutate],
  );

  const excludeImage = useCallback(
    (claimId: string, imageId: string, reason: string) => {
      mutate(claimId, (claim) => {
        const img = claim.images.find((i) => i.id === imageId);
        if (!img) return claim;
        const images = claim.images.map((i) =>
          i.id === imageId
            ? { ...i, excluded: !i.excluded, quality: { ...i.quality, exclusionReason: reason } }
            : i,
        );
        return appendAudit(
          { ...claim, images },
          {
            type: "quality-validated",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: img.excluded
              ? `Image reinstated by agent — ${img.fileName}`
              : `Image excluded by agent — ${img.fileName}`,
            detail: reason,
          },
        );
      });
    },
    [mutate],
  );

  const value = useMemo<ClaimsContextValue>(
    () => ({
      claims,
      baselineClaims,
      policy,
      setPolicy,
      resetPolicy,
      policyDirty,
      getClaim,
      applyOverride,
      revertOverride,
      authoriseClaim,
      escalateClaim,
      requestPhotos,
      addNote,
      excludeImage,
    }),
    [
      claims,
      baselineClaims,
      policy,
      setPolicy,
      resetPolicy,
      policyDirty,
      getClaim,
      applyOverride,
      revertOverride,
      authoriseClaim,
      escalateClaim,
      requestPhotos,
      addNote,
      excludeImage,
    ],
  );

  return <ClaimsContext.Provider value={value}>{children}</ClaimsContext.Provider>;
}

export function useClaims() {
  const ctx = useContext(ClaimsContext);
  if (!ctx) throw new Error("useClaims must be used inside ClaimsProvider");
  return ctx;
}
