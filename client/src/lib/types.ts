/*
 * ClaimSight domain model.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *
 * Two rules from the PRD are encoded structurally here rather than left to the UI:
 *   1. Confidence exists per line item (DamageLine.confidence). There is no top-level
 *      "overall confidence" field on a claim, because the PRD forbids presenting one.
 *   2. Cost lines carry `source: "repair-cost-database"`. Damage lines carry
 *      `source: "vision-model"`. The types make it impossible to render a cost figure
 *      as AI output by accident.
 */

export type ClaimStatus =
  | "awaiting-evidence"
  | "assessing"
  | "pending-review"
  | "escalated"
  | "authorised"
  | "photos-requested";

export type RoutingOutcome = "straight-through" | "agent-review" | "senior-adjuster";

export type ConfidenceBand = "high" | "medium" | "low";

export type Severity = "Light" | "Medium" | "Heavy" | "Severe";

export type Recommendation = "Repair" | "Replace" | "Blend" | "Refinish" | "Assess on strip-down";

/** Per-image quality validation — PRD feature 6. Runs before assessment. */
export interface ImageQuality {
  lighting: "pass" | "warn" | "fail";
  resolution: "pass" | "warn" | "fail";
  blur: "pass" | "warn" | "fail";
  obstruction: "pass" | "warn" | "fail";
  /** Set when the image is excluded from assessment. */
  exclusionReason?: string;
}

export interface ClaimImage {
  id: string;
  url: string;
  /** Descriptive view label, e.g. "Front bumper — three-quarter left". */
  view: string;
  capturedAt: string;
  fileName: string;
  sizeKb: number;
  dimensions: string;
  quality: ImageQuality;
  /** True when quality validation excluded this image from the assessment. */
  excluded: boolean;
}

/** Decomposition shown when the user interrogates a confidence figure. */
export interface ConfidenceBasis {
  imageQuality: "High" | "Medium" | "Low";
  classificationConsistency: "High" | "Medium" | "Low";
  similarHistoricalClaims: number;
  missingEvidence: string;
  /**
   * Component scores the calibrated figure is composed from. Shown numerically so
   * an adjuster can see *which* part of the assessment is weak, not merely that
   * the total is low. Derived, not stored — see deriveComponents in policy.ts.
   */
  components?: {
    panelDetection: number;
    damageClassification: number;
    evidenceCompleteness: number;
  };
  /** Plain sentence stating what this score means for routing. */
  routingConsequence: string;
}

/** One assessed panel — PRD feature 1. Produced by the vision model. */
export interface DamageLine {
  id: string;
  panel: string;
  damage: string;
  severity: Severity;
  recommendation: Recommendation;
  /** 0–1. Per line, never aggregated into a headline figure. PRD feature 2. */
  confidence: number;
  confidenceBasis: ConfidenceBasis;
  source: "vision-model";
  /** Evidence images supporting this line. */
  evidenceImageIds: string[];
  /** Set when a blocking condition originates from this line. */
  blockingCondition?: string;
  /** Adjuster override state for AI-detected damage */
  override?: DamageOverride;
}

export interface DamageOverride {
  originalSeverity: Severity;
  updatedSeverity: Severity;
  originalRecommendation: Recommendation;
  updatedRecommendation: Recommendation;
  originalPanel: string;
  updatedPanel: string;
  reason: string;
  reasonCode: OverrideReasonCode;
  note: string;
  by: string;
  at: string;
}

export type CostCategory = "Part" | "Labour" | "Paint" | "Consumables";

/** One costed line — PRD feature 3. Retrieved, never generated. */
export interface CostLine {
  id: string;
  /** Links back to the damage line whose classification drove this lookup. */
  damageLineId: string;
  panel: string;
  action: string;
  category: CostCategory;
  /** Part number or labour-time reference from the insurer's database. */
  reference: string;
  quantity: number;
  /** Labour hours where applicable. */
  hours?: number;
  rate?: number;
  amount: number;
  source: "repair-cost-database";
  /** Human-readable basis, shown on hover. */
  basis: string;
  /** Adjuster override state — PRD feature 8. */
  override?: Override;
}

export interface Override {
  originalAmount: number;
  updatedAmount: number;
  originalAction: string;
  updatedAction: string;
  reason: string;
  reasonCode: OverrideReasonCode;
  note: string;
  by: string;
  at: string;
}

export type OverrideReasonCode =
  | "incorrect-panel"
  | "incorrect-severity"
  | "repair-not-replace"
  | "replace-not-repair"
  | "price-out-of-date"
  | "pre-existing-damage"
  | "labour-time-disputed"
  | "other";

export interface EstimateTotals {
  parts: number;
  labour: number;
  paint: number;
  consumables: number;
  net: number;
  vatRate: number;
  vat: number;
  gross: number;
}

/** A required photographic view — PRD feature 7 (evidence sufficiency). */
export interface RequiredView {
  id: string;
  label: string;
  status: "present" | "missing" | "insufficient";
  note?: string;
}

export interface EvidenceSufficiency {
  complete: boolean;
  requiredViews: RequiredView[];
  /** Damage areas the model believes it cannot rule on from the supplied images. */
  uncoveredAreas: string[];
}

/** A blocking condition — PRD feature 5. Forces escalation regardless of confidence. */
export interface BlockingCondition {
  id: string;
  type: "structural" | "total-loss" | "fraud-signal" | "value-limit";
  label: string;
  detail: string;
  triggeredBy: string;
}

export interface RoutingPolicy {
  confidenceThreshold: number;
  straightThroughValueLimit: number;
  seniorAdjusterValueLimit: number;
  minimumLineConfidence: number;
  version: string;
  ownedBy: string;
  lastChanged: string;
}

export interface RoutingDecision {
  outcome: RoutingOutcome;
  /** The single sentence stating why. PRD: "with the reason stated explicitly". */
  reason: string;
  /** Each policy test and whether it passed, for full transparency. */
  evaluations: RoutingEvaluation[];
  /** True when a blocking condition overrode an otherwise-automatable claim. */
  confidenceOverridden: boolean;
}

export interface RoutingEvaluation {
  test: string;
  observed: string;
  threshold: string;
  result: "pass" | "fail" | "blocked" | "n/a";
}

export type PipelineStageId =
  | "intake"
  | "quality"
  | "vision"
  | "confidence"
  | "costing"
  | "routing";

export interface PipelineStage {
  id: PipelineStageId;
  label: string;
  sublabel: string;
  status: "pending" | "running" | "complete" | "blocked";
  /** Elapsed milliseconds, contributing to "time to first estimate". */
  durationMs: number;
  detail: string;
}

export type AuditEventType =
  | "images-uploaded"
  | "quality-validated"
  | "assessment-generated"
  | "evidence-flagged"
  | "routing-applied"
  | "override-captured"
  | "photos-requested"
  | "escalated"
  | "authorised"
  | "note-added";

export interface AuditEvent {
  id: string;
  type: AuditEventType;
  at: string;
  actor: string;
  actorRole: "System" | "Claims agent" | "Senior adjuster" | "Policyholder";
  summary: string;
  detail?: string;
  /** Model version / threshold metadata recorded against the claim. PRD feature 9. */
  meta?: Record<string, string>;
}

export interface Vehicle {
  make: string;
  model: string;
  variant: string;
  year: number;
  registrationMasked: string;
  vinMasked: string;
  mileage: number;
  /** Segment used for stratified accuracy reporting — PRD §7. */
  valueBand: "Under £5k" | "£5k–£15k" | "£15k–£35k" | "Over £35k";
  ageBand: "0–3 years" | "4–7 years" | "8+ years";
  marketValue: number;
}

export interface SupplementRisk {
  riskLevel: "Low" | "Moderate" | "High" | "Critical";
  probabilityPct: number;
  potentialConcealedComponents: string[];
  estimatedBufferMin: number;
  estimatedBufferMax: number;
  explanation: string;
}

export interface EarlyEvidenceGate {
  autoRequested: boolean;
  autoRequestedAt?: string;
  status: "passed" | "auto-requested" | "awaiting-customer" | "resolved";
  note?: string;
}

export interface RepairOutcomeFeedback {
  id: string;
  claimId: string;
  claimReference: string;
  vehicleModel: string;
  aiEstimateNet: number;
  actualRepairInvoiceNet: number;
  variancePct: number;
  repairShopName: string;
  recordedAt: string;
  supplementAmount: number;
  recordedBy: string;
}

export interface Claim {
  id: string;
  reference: string;
  status: ClaimStatus;
  customer: string;
  policyNumber: string;
  vehicle: Vehicle;
  incidentDate: string;
  reportedDate: string;
  incidentType: string;
  circumstances: string;
  assignedTo: string;
  assignedRole: "Claims agent" | "Senior adjuster" | "Unassigned";
  images: ClaimImage[];
  damageLines: DamageLine[];
  costLines: CostLine[];
  totals: EstimateTotals;
  evidence: EvidenceSufficiency;
  blockingConditions: BlockingCondition[];
  routing: RoutingDecision;
  summary: string[];
  pipeline: PipelineStage[];
  audit: AuditEvent[];
  modelVersion: string;
  costDatabaseVersion: string;
  /** Whether an estimate could be produced at all. */
  assessmentBlocked: boolean;
  assessmentBlockedReason?: string;
  timeToFirstEstimateMs: number | null;
  /** Segment accuracy floor state — PRD §7 ethical mitigation. */
  segmentAccuracyFloorMet: boolean;
  /** Active stage in per-claim workflow stepper */
  workflowStage?: PipelineStageId;
  /** Concealed damage & supplement prediction */
  supplementRisk?: SupplementRisk;
  /** Early evidence quality & automated request gate */
  earlyEvidenceGate?: EarlyEvidenceGate;
  /** Downstream repair shop outcome feedback for production calibration */
  repairOutcome?: RepairOutcomeFeedback;
}
