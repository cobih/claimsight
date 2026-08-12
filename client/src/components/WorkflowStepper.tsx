import { Check, Clock, AlertTriangle, ArrowRight } from "lucide-react";
import type { Claim, PipelineStageId } from "@/lib/types";

interface WorkflowStepperProps {
  claim: Claim;
}

interface Step {
  id: PipelineStageId | "authorization" | "dispatch";
  label: string;
  sublabel: string;
}

const STAGES: Step[] = [
  { id: "intake", label: "01 Intake", sublabel: "Evidence uploaded" },
  { id: "quality", label: "02 Quality Gate", sublabel: "Resolution & angles" },
  { id: "vision", label: "03 AI Vision", sublabel: "Panel classification" },
  { id: "costing", label: "04 Costing", sublabel: "Repair database lookup" },
  { id: "routing", label: "05 Routing & Review", sublabel: "Policy rule check" },
  { id: "authorization", label: "06 Settlement", sublabel: "Authorisation & dispatch" },
];

export function WorkflowStepper({ claim }: WorkflowStepperProps) {
  // Determine current active step index
  const getActiveIndex = (): number => {
    if (claim.status === "authorised") return 5;
    if (claim.status === "photos-requested" || claim.status === "awaiting-evidence") return 1;
    if (claim.status === "escalated" || claim.status === "pending-review") return 4;
    if (claim.assessmentBlocked) return 1;
    return 4;
  };

  const activeIndex = getActiveIndex();

  return (
    <div className="border-b border-rule bg-paper px-6 py-3.5">
      <div className="flex items-center justify-between gap-4 mb-2">
        <div className="flex items-center gap-2">
          <span className="eyebrow text-ink-mute">Per-Claim Process Lifecycle</span>
          <span className="h-3 w-px bg-rule" />
          <span className="eyebrow text-teal font-medium">
            Stage {activeIndex + 1} of {STAGES.length}: {STAGES[activeIndex].label.replace(/^\d+\s*/, "")}
          </span>
        </div>
        {claim.earlyEvidenceGate?.autoRequested && (
          <span className="eyebrow px-2 py-0.5 border border-amber-400/40 bg-amber-50 text-amber-700 font-medium">
            Early Evidence Gate: Auto-Request Dispatched
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {STAGES.map((step, idx) => {
          const isComplete = idx < activeIndex;
          const isCurrent = idx === activeIndex;
          const isBlocked = claim.assessmentBlocked && idx === 1;

          return (
            <div
              key={step.id}
              className={`relative flex flex-col justify-between border p-2.5 transition-all ${
                isCurrent
                  ? "border-teal bg-teal-tint/40 shadow-xs"
                  : isBlocked
                  ? "border-fail bg-fail-tint/30"
                  : isComplete
                  ? "border-rule bg-shell/80"
                  : "border-rule/50 bg-paper opacity-60"
              }`}
            >
              <div className="flex items-center justify-between gap-1 mb-1">
                <span
                  className={`eyebrow font-mono ${
                    isCurrent
                      ? "text-teal font-semibold"
                      : isComplete
                      ? "text-ink-soft"
                      : "text-ink-mute"
                  }`}
                >
                  {step.label}
                </span>
                <span className="shrink-0">
                  {isComplete ? (
                    <Check className="size-3.5 text-pass" strokeWidth={2.5} />
                  ) : isBlocked ? (
                    <AlertTriangle className="size-3.5 text-fail" strokeWidth={2.5} />
                  ) : isCurrent ? (
                    <Clock className="size-3.5 text-teal animate-pulse" strokeWidth={2.5} />
                  ) : (
                    <span className="size-1.5 rounded-full bg-rule-heavy inline-block" />
                  )}
                </span>
              </div>
              <p className="text-[11px] leading-tight text-ink-mute truncate">{step.sublabel}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
