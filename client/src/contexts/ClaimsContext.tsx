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
import { CLAIMS, CURRENT_USER, REPAIR_OUTCOME_FIXTURES } from "@/lib/fixtures";
import { DEFAULT_POLICY, evaluateRouting, formatGbp, recomputeTotals } from "@/lib/policy";
import type {
  AuditEvent,
  Claim,
  CostLine,
  DamageLine,
  DamageOverride,
  Override,
  OverrideReasonCode,
  Recommendation,
  RepairOutcomeFeedback,
  RoutingPolicy,
  Severity,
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

export interface DamageOverrideInput {
  claimId: string;
  damageLineId: string;
  updatedSeverity: Severity;
  updatedRecommendation: Recommendation;
  updatedPanel: string;
  reasonCode: OverrideReasonCode;
  reasonLabel: string;
  note: string;
}

export interface RepairOutcomeInput {
  claimId: string;
  claimReference: string;
  vehicleModel: string;
  aiEstimateNet: number;
  actualRepairInvoiceNet: number;
  repairShopName: string;
  supplementAmount: number;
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
  applyDamageOverride: (input: DamageOverrideInput) => void;
  revertOverride: (claimId: string, costLineId: string) => void;
  revertDamageOverride: (claimId: string, damageLineId: string) => void;
  authoriseClaim: (claimId: string, note?: string) => void;
  escalateClaim: (claimId: string, note: string) => void;
  requestPhotos: (claimId: string, views: string[], note: string) => void;
  triggerAutoEvidenceRequest: (claimId: string) => void;
  recordRepairOutcome: (input: RepairOutcomeInput) => void;
  repairOutcomes: RepairOutcomeFeedback[];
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
  const [repairOutcomes, setRepairOutcomes] = useState<RepairOutcomeFeedback[]>(REPAIR_OUTCOME_FIXTURES);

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

  const applyDamageOverride = useCallback(
    (input: DamageOverrideInput) => {
      mutate(input.claimId, (claim) => {
        const target = claim.damageLines.find((dl) => dl.id === input.damageLineId);
        if (!target) return claim;

        const override: DamageOverride = {
          originalSeverity: target.override?.originalSeverity ?? target.severity,
          updatedSeverity: input.updatedSeverity,
          originalRecommendation: target.override?.originalRecommendation ?? target.recommendation,
          updatedRecommendation: input.updatedRecommendation,
          originalPanel: target.override?.originalPanel ?? target.panel,
          updatedPanel: input.updatedPanel,
          reason: input.reasonLabel,
          reasonCode: input.reasonCode,
          note: input.note,
          by: CURRENT_USER.name,
          at: new Date().toISOString(),
        };

        const damageLines: DamageLine[] = claim.damageLines.map((dl) =>
          dl.id === input.damageLineId
            ? {
                ...dl,
                severity: input.updatedSeverity,
                recommendation: input.updatedRecommendation,
                panel: input.updatedPanel,
                override,
              }
            : dl,
        );

        let costLines = claim.costLines;
        if (target.recommendation !== input.updatedRecommendation || target.panel !== input.updatedPanel) {
          costLines = costLines.map((cl) => {
            if (cl.damageLineId === input.damageLineId) {
              const updatedAction = `${input.updatedRecommendation} ${input.updatedPanel}`;
              return {
                ...cl,
                panel: input.updatedPanel,
                action: updatedAction,
                override: cl.override
                  ? { ...cl.override, updatedAction }
                  : undefined,
              };
            }
            return cl;
          });
        }
        const totals = recomputeTotals(costLines, claim.totals.vatRate);

        return appendAudit(
          { ...claim, damageLines, costLines, totals },
          {
            type: "override-captured",
            at: override.at,
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `AI Assessment Override — ${target.panel}`,
            detail: `Modified AI classification: ${override.originalSeverity} (${override.originalRecommendation}) → ${override.updatedSeverity} (${override.updatedRecommendation}). Reason: ${override.reason}.${input.note ? ` Note: ${input.note}` : ""}`,
            meta: {
              "Reason code": override.reasonCode,
              "Target panel": input.updatedPanel,
              "Captured for": "vision model retraining signal",
            },
          },
        );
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

  const revertDamageOverride = useCallback(
    (claimId: string, damageLineId: string) => {
      mutate(claimId, (claim) => {
        const target = claim.damageLines.find((dl) => dl.id === damageLineId);
        if (!target?.override) return claim;

        const damageLines: DamageLine[] = claim.damageLines.map((dl) =>
          dl.id === damageLineId
            ? {
                ...dl,
                severity: target.override!.originalSeverity,
                recommendation: target.override!.originalRecommendation,
                panel: target.override!.originalPanel,
                override: undefined,
              }
            : dl,
        );

        return appendAudit(
          { ...claim, damageLines },
          {
            type: "note-added",
            at: new Date().toISOString(),
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Damage override reverted — ${target.panel}`,
            detail: `Reverted AI classification back to original model output (${target.override.originalSeverity} / ${target.override.originalRecommendation}).`,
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

  const triggerAutoEvidenceRequest = useCallback(
    (claimId: string) => {
      mutate(claimId, (claim) => {
        const now = new Date().toISOString();
        const earlyEvidenceGate = {
          autoRequested: true,
          autoRequestedAt: now,
          status: "auto-requested" as const,
          note: "Automated SMS & Email evidence request sent to customer.",
        };
        return appendAudit(
          { ...claim, earlyEvidenceGate, status: "photos-requested" },
          {
            type: "photos-requested",
            at: now,
            actor: "ClaimSight",
            actorRole: "System",
            summary: "Automated early photo request dispatched",
            detail:
              "Quality/Sufficiency gate triggered automated SMS link to policyholder to capture missing vehicle views before human routing.",
          },
        );
      });
    },
    [mutate],
  );

  const recordRepairOutcome = useCallback(
    (input: RepairOutcomeInput) => {
      const variancePct =
        Math.round(
          ((input.actualRepairInvoiceNet - input.aiEstimateNet) / (input.aiEstimateNet || 1)) *
            100 *
            100,
        ) / 100;
      const feedback: RepairOutcomeFeedback = {
        id: `ro-${Date.now()}`,
        claimId: input.claimId,
        claimReference: input.claimReference,
        vehicleModel: input.vehicleModel,
        aiEstimateNet: input.aiEstimateNet,
        actualRepairInvoiceNet: input.actualRepairInvoiceNet,
        variancePct,
        repairShopName: input.repairShopName,
        recordedAt: new Date().toISOString(),
        supplementAmount: input.supplementAmount,
        recordedBy: CURRENT_USER.name,
      };

      setRepairOutcomes((prev) => [feedback, ...prev]);

      mutate(input.claimId, (claim) => {
        return appendAudit(
          { ...claim, repairOutcome: feedback },
          {
            type: "note-added",
            at: feedback.recordedAt,
            actor: CURRENT_USER.name,
            actorRole: "Claims agent",
            summary: `Repair shop actuals recorded — ${formatGbp(input.actualRepairInvoiceNet)}`,
            detail: `Recorded final invoice from ${input.repairShopName}. AI variance: ${variancePct >= 0 ? "+" : ""}${variancePct}%. Supplement: ${formatGbp(input.supplementAmount)}.`,
            meta: {
              "Variance": `${variancePct}%`,
              "Repair shop": input.repairShopName,
            },
          },
        );
      });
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
      applyDamageOverride,
      revertOverride,
      revertDamageOverride,
      authoriseClaim,
      escalateClaim,
      requestPhotos,
      triggerAutoEvidenceRequest,
      recordRepairOutcome,
      repairOutcomes,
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
      applyDamageOverride,
      revertOverride,
      revertDamageOverride,
      authoriseClaim,
      escalateClaim,
      requestPhotos,
      triggerAutoEvidenceRequest,
      recordRepairOutcome,
      repairOutcomes,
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
