/**
 * Design: "Loss Adjuster's Ledger" (see /ideas.md)
 * The routing decision sits at the TOP of this page, not the bottom — the PRD's
 * central claim is that the tool's output is a routing decision with a stated
 * reason, so the agent should read the decision before the evidence.
 * Asymmetric two-column: evidence rail left, ledger right. No centred layout.
 */
import { useMemo, useState } from "react";
import { Link, useRoute } from "wouter";
import {
  ArrowLeft,
  ArrowUpRight,
  Camera,
  Check,
  ChevronRight,
  FileWarning,
  Maximize2,
  Send,
  ShieldAlert,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { WorkflowStepper } from "@/components/WorkflowStepper";
import { ImageLightboxModal } from "@/components/ImageLightboxModal";
import { SupplementRiskCard } from "@/components/SupplementRiskCard";
import {
  ProvenanceChip,
  ROUTING_STYLE,
  RoutingTag,
  SectionHead,
  StatusPill,
} from "@/components/Primitives";
import {
  AuditTrail,
  ModelProvenance,
  ConfidenceStrip,
  CostLinesPanel,
  DamageLinesPanel,
  EvidencePanel,
  EvidenceViewer,
  ImageQualityPanel,
  SummaryPanel,
} from "@/components/WorkspacePanels";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useClaims } from "@/contexts/ClaimsContext";
import { ROUTING_LABEL, formatDate, formatGbp, relativeTime } from "@/lib/policy";
import type { Claim } from "@/lib/types";
import { toast } from "sonner";

export default function Workspace() {
  const [, params] = useRoute("/claims/:id");
  const { getClaim } = useClaims();
  const claim = params?.id ? getClaim(params.id) : undefined;

  if (!claim) {
    return (
      <AppShell>
        <div className="px-6 py-16">
          <p className="eyebrow-mute">Claim not found</p>
          <h1 className="mt-2 text-xl font-semibold text-ink">
            No claim matches that reference
          </h1>
          <Link href="/" className="mt-4 inline-flex items-center gap-1.5 text-[13px] text-teal">
            <ArrowLeft className="size-3.5" strokeWidth={2.5} /> Back to the queue
          </Link>
        </div>
      </AppShell>
    );
  }

  return <ClaimWorkspace claim={claim} key={claim.id} />;
}

function ClaimWorkspace({ claim }: { claim: Claim }) {
  const [selectedImage, setSelectedImage] = useState<string | null>(
    claim.images.find((i) => !i.excluded)?.id ?? claim.images[0]?.id ?? null,
  );
  const [lightboxOpen, setLightboxOpen] = useState<boolean>(false);
  const { triggerAutoEvidenceRequest } = useClaims();

  const usableImages = useMemo(() => claim.images, [claim.images]);
  const hasEstimate = !claim.assessmentBlocked && claim.costLines.length > 0;

  return (
    <AppShell>
      {/* Per-claim Process Lifecycle Stepper */}
      <WorkflowStepper claim={claim} />

      {/* Claim header — dense identification band */}
      <header className="border-b border-rule bg-paper">
        <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-4">
          <div>
            <Link
              href="/"
              className="eyebrow inline-flex items-center gap-1.5 text-ink-mute transition-colors hover:text-teal"
            >
              <ArrowLeft className="size-3" strokeWidth={2.5} /> Queue
            </Link>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <h1 className="fig text-2xl font-semibold tracking-tight text-ink">
                {claim.reference}
              </h1>
              <StatusPill status={claim.status} />
              <span className="text-[13px] text-ink-soft">
                {claim.vehicle.year} {claim.vehicle.make} {claim.vehicle.model}{" "}
                <span className="text-ink-mute">{claim.vehicle.variant}</span>
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {(!claim.evidence.complete || claim.assessmentBlocked) && !claim.earlyEvidenceGate?.autoRequested && (
              <button
                onClick={() => {
                  triggerAutoEvidenceRequest(claim.id);
                  toast.success("Automated SMS & Email photo link dispatched to policyholder");
                }}
                className="eyebrow inline-flex items-center gap-1.5 px-3 py-1.5 border border-amber-400 bg-amber-50 text-amber-800 font-medium hover:bg-amber-100 transition-colors shadow-xs"
              >
                <Send className="size-3.5" /> Auto-Request Photos via SMS
              </button>
            )}
            <ClaimActions claim={claim} />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 border-t border-rule sm:grid-cols-3 lg:grid-cols-6">
          <Fact label="Policyholder" value={claim.customer} sub={claim.policyNumber} />
          <Fact
            label="Registration"
            value={claim.vehicle.registrationMasked}
            sub={`VIN ${claim.vehicle.vinMasked}`}
            mono
          />
          <Fact
            label="Incident"
            value={claim.incidentType}
            sub={formatDate(claim.incidentDate)}
          />
          <Fact
            label="Reported"
            value={relativeTime(claim.reportedDate)}
            sub={formatDate(claim.reportedDate)}
          />
          <Fact
            label="Market value"
            value={formatGbp(claim.vehicle.marketValue)}
            sub={`${claim.vehicle.mileage.toLocaleString("en-GB")} mi · ${claim.vehicle.ageBand}`}
            mono
          />
          <Fact
            label="Assigned"
            value={claim.assignedTo}
            sub={claim.assignedRole}
          />
        </dl>
      </header>

      {/* Circumstances */}
      <div className="border-b border-rule bg-shell px-6 py-3">
        <p className="eyebrow-mute mb-1">Reported circumstances</p>
        <p className="max-w-4xl text-[13px] leading-relaxed text-ink-soft">
          {claim.circumstances}
        </p>
      </div>

      {/* Routing decision — the headline output */}
      <RoutingDecisionBand claim={claim} />

      {/* Blocked-assessment notice */}
      {claim.assessmentBlocked && (
        <div className="border-b border-rule bg-fail-tint px-6 py-4">
          <div className="flex gap-3">
            <FileWarning className="mt-0.5 size-4 shrink-0 text-fail" strokeWidth={2.5} />
            <div>
              <p className="eyebrow text-fail">Assessment not produced</p>
              <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-ink">
                {claim.assessmentBlockedReason}
              </p>
              <p className="mt-2 max-w-3xl text-xs leading-relaxed text-ink-soft">
                The system states what it cannot determine rather than producing a
                low-confidence estimate. No cost figures have been generated for this claim.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Segment accuracy floor notice — PRD §7 */}
      {!claim.segmentAccuracyFloorMet && (
        <div className="border-b border-rule bg-warn-tint px-6 py-3">
          <div className="flex gap-2.5">
            <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-warn" strokeWidth={2.5} />
            <p className="max-w-3xl text-xs leading-relaxed text-ink">
              <span className="font-semibold">Segment below accuracy floor.</span> Model
              performance on vehicles in the {claim.vehicle.ageBand} /{" "}
              {claim.vehicle.valueBand} segment sits under the minimum standard set for
              automated routing. This claim is held for human review irrespective of its
              line confidence figures.
            </p>
          </div>
        </div>
      )}

      {/* Workspace body — asymmetric: 38% evidence rail, 62% ledger */}
      <div className="grid grid-cols-1 gap-6 px-6 py-6 xl:grid-cols-[minmax(0,38fr)_minmax(0,62fr)]">
        <div className="space-y-6">
          {usableImages.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="eyebrow text-ink-mute">Evidence Viewer</span>
                <button
                  onClick={() => setLightboxOpen(true)}
                  className="eyebrow inline-flex items-center gap-1 text-teal hover:underline font-medium cursor-pointer"
                >
                  <Maximize2 className="size-3" /> Inspect in HD Lightbox
                </button>
              </div>
              <EvidenceViewer
                images={usableImages}
                selectedId={selectedImage}
                onSelect={setSelectedImage}
              />
            </div>
          )}
          {usableImages.length > 0 && (
            <ImageQualityPanel
              claim={claim}
              selectedId={selectedImage}
              onSelect={setSelectedImage}
            />
          )}
          <EvidencePanel claim={claim} />
          {claim.damageLines.length > 0 && <ConfidenceStrip claim={claim} />}
        </div>

        <div className="space-y-6">
          {/* Predictive Concealed Damage & Supplement Risk */}
          <SupplementRiskCard risk={claim.supplementRisk} />

          {claim.damageLines.length > 0 && <DamageLinesPanel claim={claim} />}
          {hasEstimate ? (
            <CostLinesPanel claim={claim} />
          ) : (
            <section className="border border-rule bg-paper">
              <SectionHead
                index="05"
                title="Repair cost estimate"
                note="Costs are retrieved from the insurer's repair cost database once classification is confirmed."
                right={<ProvenanceChip kind="database" />}
              />
              <div className="px-4 py-8 text-center">
                <p className="text-[13px] text-ink-soft">
                  No cost lines retrieved.
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-ink-mute">
                  Costing does not run until evidence is sufficient to classify the damage.
                  Requesting the missing views will release this stage.
                </p>
              </div>
            </section>
          )}
          <SummaryPanel claim={claim} />
          <AuditTrail claim={claim} />
          <ModelProvenance claim={claim} />
        </div>
      </div>

      {/* HD Image Lightbox Modal */}
      <ImageLightboxModal
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        images={usableImages}
        selectedImageId={selectedImage || usableImages[0]?.id || ""}
        onSelectImage={setSelectedImage}
        damageLines={claim.damageLines}
      />
    </AppShell>
  );
}

function Fact({
  label,
  value,
  sub,
  mono,
}: {
  label: string;
  value: string;
  sub?: string;
  mono?: boolean;
}) {
  return (
    <div className="border-r border-rule px-6 py-3 last:border-r-0 sm:px-5">
      <dt className="eyebrow-mute">{label}</dt>
      <dd className={`mt-1 text-[13px] text-ink ${mono ? "fig" : ""}`}>{value}</dd>
      {sub && <dd className="fig mt-0.5 text-[10px] text-ink-mute">{sub}</dd>}
    </div>
  );
}

/* ── Routing decision band ────────────────────────────────────────────────── */

function RoutingDecisionBand({ claim }: { claim: Claim }) {
  const [open, setOpen] = useState(false);
  const style = ROUTING_STYLE[claim.routing.outcome];
  const { policy } = useClaims();

  return (
    <section className="border-b border-rule bg-paper">
      <div className="flex" style={{ borderLeft: `3px solid ${style.bar}` }}>
        <div className="min-w-0 flex-1 px-6 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <span className="eyebrow-mute">Routing decision</span>
            <RoutingTag outcome={claim.routing.outcome} />
            {claim.routing.confidenceOverridden && (
              <span className="eyebrow border border-fail/40 bg-fail-tint px-1.5 py-[3px] text-fail">
                Blocking condition overrode confidence
              </span>
            )}
            <ProvenanceChip kind="policy" />
          </div>
          <p className="mt-2 max-w-4xl text-[15px] leading-relaxed text-ink">
            {claim.routing.reason}
          </p>
          <button
            onClick={() => setOpen(true)}
            className="eyebrow mt-2.5 inline-flex items-center gap-1 text-teal transition-opacity hover:opacity-70"
          >
            Show every policy test
            <ChevronRight className="size-3" strokeWidth={2.5} />
          </button>
        </div>
        <div className="hidden shrink-0 border-l border-rule px-5 py-4 sm:block">
          <p className="eyebrow-mute">Policy in force</p>
          <p className="fig mt-1 text-[13px] text-ink">{policy.version}</p>
          <p className="mt-0.5 text-[10px] text-ink-mute">{policy.ownedBy}</p>
          <Link
            href="/policy"
            className="eyebrow mt-2 inline-flex items-center gap-1 text-teal transition-opacity hover:opacity-70"
          >
            Thresholds <ArrowUpRight className="size-3" strokeWidth={2.5} />
          </Link>
        </div>
      </div>

      {/* Blocking conditions, if any */}
      {claim.blockingConditions.length > 0 && (
        <div className="border-t border-rule bg-fail-tint/60 px-6 py-3">
          <p className="eyebrow mb-2 text-fail">
            {claim.blockingConditions.length} blocking condition
            {claim.blockingConditions.length > 1 ? "s" : ""} — escalation is mandatory
          </p>
          <div className="grid gap-2 md:grid-cols-2">
            {claim.blockingConditions.map((bc) => (
              <div key={bc.id} className="border border-fail/25 bg-paper px-3 py-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[13px] font-medium text-ink">{bc.label}</span>
                  <span className="eyebrow text-fail">{bc.type.replace("-", " ")}</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">{bc.detail}</p>
                <p className="mt-1.5 text-[10px] text-ink-mute">
                  Triggered by {bc.triggeredBy}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl rounded-none border-rule bg-paper p-0">
          <DialogHeader className="border-b border-rule px-5 py-4">
            <DialogTitle className="text-[15px] font-semibold text-ink">
              Routing policy evaluation — {claim.reference}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-mute">
              Every test the deterministic policy engine applied, in order. Thresholds are
              owned by {policy.ownedBy} and versioned as {policy.version}. The model
              contributes the observed values; it does not decide the outcome.
            </DialogDescription>
          </DialogHeader>
          <div className="max-h-[60vh] overflow-y-auto">
            <table className="ledger-table">
              <thead>
                <tr>
                  <th>Policy test</th>
                  <th>Observed</th>
                  <th>Threshold</th>
                  <th className="text-right">Result</th>
                </tr>
              </thead>
              <tbody>
                {claim.routing.evaluations.map((ev) => (
                  <tr key={ev.test}>
                    <td className="text-[13px] text-ink">{ev.test}</td>
                    <td className="fig text-[12px] text-ink-soft">{ev.observed}</td>
                    <td className="fig text-[12px] text-ink-mute">{ev.threshold}</td>
                    <td className="text-right">
                      <span
                        className={`eyebrow ${
                          ev.result === "pass"
                            ? "text-pass"
                            : ev.result === "fail"
                              ? "text-warn"
                              : ev.result === "blocked"
                                ? "text-fail"
                                : "text-ink-mute"
                        }`}
                      >
                        {ev.result}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-rule bg-shell px-5 py-3">
            <p className="text-xs leading-relaxed text-ink-soft">
              <span className="font-semibold text-ink">Outcome:</span>{" "}
              {ROUTING_LABEL[claim.routing.outcome]} — {claim.routing.reason}
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}

/* ── Adjuster actions ─────────────────────────────────────────────────────── */

function ClaimActions({ claim }: { claim: Claim }) {
  const { authoriseClaim, escalateClaim, requestPhotos } = useClaims();
  const [dialog, setDialog] = useState<"authorise" | "escalate" | "photos" | null>(null);
  const [note, setNote] = useState("");

  const missingViews = claim.evidence.requiredViews.filter(
    (v) => v.status === "missing" || v.status === "insufficient",
  );

  function close() {
    setDialog(null);
    setNote("");
  }

  const isEscalated = claim.status === "escalated";
  const canAuthorise = !claim.assessmentBlocked && claim.status !== "authorised";

  return (
    <div className="flex flex-wrap items-center gap-2">
      {canAuthorise && (
        <button
          onClick={() => !isEscalated && setDialog("authorise")}
          disabled={isEscalated}
          title={isEscalated ? "Claim is escalated to Senior Adjuster" : "Approve estimate"}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium transition-all duration-150 ${
            isEscalated
              ? "border border-rule bg-shell text-ink-mute opacity-60 cursor-not-allowed"
              : "border border-teal bg-teal text-white hover:bg-teal-deep active:scale-[0.97] cursor-pointer"
          }`}
        >
          <Check className="size-3.5" strokeWidth={2.5} />
          Approve estimate
        </button>
      )}
      {claim.status !== "escalated" && (
        <button
          onClick={() => setDialog("escalate")}
          className="inline-flex items-center gap-1.5 border border-rule-strong bg-paper px-3 py-1.5 text-[12px] font-medium text-ink transition-all duration-150 hover:bg-shell active:scale-[0.97]"
        >
          <ShieldAlert className="size-3.5" strokeWidth={2.5} />
          Send to senior adjuster
        </button>
      )}
      {missingViews.length > 0 && (
        <button
          onClick={() => setDialog("photos")}
          className="inline-flex items-center gap-1.5 border border-rule-strong bg-paper px-3 py-1.5 text-[12px] font-medium text-ink transition-all duration-150 hover:bg-shell active:scale-[0.97]"
        >
          <Camera className="size-3.5" strokeWidth={2.5} />
          Request more photos
        </button>
      )}

      {/* Authorise */}
      <Dialog open={dialog === "authorise"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-lg rounded-none border-rule bg-paper p-0">
          <DialogHeader className="border-b border-rule px-5 py-4">
            <DialogTitle className="text-[15px] font-semibold text-ink">
              Approve estimate — {claim.reference}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-mute">
              Recorded against the claim with your name, the policy version in force and the
              estimate total at the moment of approval.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-5 py-4">
            <div className="flex items-baseline justify-between border border-rule bg-shell px-3 py-2.5">
              <span className="eyebrow-mute">Gross estimate</span>
              <span className="fig text-[15px] font-semibold text-ink">
                {formatGbp(claim.totals.gross)}
              </span>
            </div>
            <div>
              <label className="eyebrow-mute mb-1.5 block">Comments (optional)</label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Anything a colleague reading this claim in six months should know."
                className="rounded-none border-rule text-[13px]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-rule bg-shell px-5 py-3">
            <button
              onClick={close}
              className="border border-rule-strong bg-paper px-3 py-1.5 text-[12px] text-ink transition-colors hover:bg-shell"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                authoriseClaim(claim.id, note.trim() || undefined);
                toast.success(`${claim.reference} estimate approved`, {
                  description: `${formatGbp(claim.totals.gross)} estimate approved and recorded in the audit trail.`,
                });
                close();
              }}
              className="border border-teal bg-teal px-3 py-1.5 text-[12px] font-medium text-white transition-all duration-150 hover:bg-teal-deep active:scale-[0.97]"
            >
              Approve estimate
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Escalate */}
      <Dialog open={dialog === "escalate"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-lg rounded-none border-rule bg-paper p-0">
          <DialogHeader className="border-b border-rule px-5 py-4">
            <DialogTitle className="text-[15px] font-semibold text-ink">
              Send to senior adjuster — {claim.reference}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-mute">
              A reason is required to send a claim for senior review.
            </DialogDescription>
          </DialogHeader>
          <div className="px-5 py-4">
            <label className="eyebrow-mute mb-1.5 block">Reason for escalation</label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={4}
              placeholder="State what requires senior review."
              className="rounded-none border-rule text-[13px]"
            />
            <p className="mt-1.5 text-[10px] text-ink-mute">
              {note.trim().length < 10
                ? `${10 - note.trim().length} more characters required`
                : "Ready to submit"}
            </p>
          </div>
          <div className="flex justify-end gap-2 border-t border-rule bg-shell px-5 py-3">
            <button
              onClick={close}
              className="border border-rule-strong bg-paper px-3 py-1.5 text-[12px] text-ink transition-colors hover:bg-shell"
            >
              Cancel
            </button>
            <button
              disabled={note.trim().length < 10}
              onClick={() => {
                escalateClaim(claim.id, note.trim());
                toast.success(`${claim.reference} sent to senior adjuster`, {
                  description: "Reassigned for senior review.",
                });
                close();
              }}
              className="border border-fail bg-fail px-3 py-1.5 text-[12px] font-medium text-white transition-all duration-150 hover:opacity-90 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Send to senior adjuster
            </button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Request photographs */}
      <Dialog open={dialog === "photos"} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-lg rounded-none border-rule bg-paper p-0">
          <DialogHeader className="border-b border-rule px-5 py-4">
            <DialogTitle className="text-[15px] font-semibold text-ink">
              Request more photos — {claim.reference}
            </DialogTitle>
            <DialogDescription className="text-xs leading-relaxed text-ink-mute">
              The request names the exact views the assessment could not obtain, so the
              policyholder is asked once rather than repeatedly.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 px-5 py-4">
            <div>
              <p className="eyebrow-mute mb-2">Views to request</p>
              <ul className="divide-y divide-rule border border-rule">
                {missingViews.map((v) => (
                  <li key={v.id} className="flex items-baseline gap-2 px-3 py-2">
                    <Camera className="mt-0.5 size-3 shrink-0 text-teal" strokeWidth={2.5} />
                    <div>
                      <span className="text-[13px] text-ink">{v.label}</span>
                      {v.note && (
                        <p className="mt-0.5 text-[10px] leading-relaxed text-ink-mute">
                          {v.note}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <label className="eyebrow-mute mb-1.5 block">Message to policyholder</label>
              <Textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={3}
                placeholder="Plain language. Say why the photographs are needed."
                className="rounded-none border-rule text-[13px]"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 border-t border-rule bg-shell px-5 py-3">
            <button
              onClick={close}
              className="border border-rule-strong bg-paper px-3 py-1.5 text-[12px] text-ink transition-colors hover:bg-shell"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                requestPhotos(
                  claim.id,
                  missingViews.map((v) => v.label),
                  note.trim() ||
                    "Additional photographs required to complete the damage assessment.",
                );
                toast.success("Photograph request sent", {
                  description: `${missingViews.length} view${missingViews.length > 1 ? "s" : ""} requested from the policyholder.`,
                });
                close();
              }}
              className="border border-teal bg-teal px-3 py-1.5 text-[12px] font-medium text-white transition-all duration-150 hover:bg-teal-deep active:scale-[0.97]"
            >
              Send request
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
