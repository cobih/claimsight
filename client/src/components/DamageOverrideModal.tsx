import { useState } from "react";
import { AlertCircle, Pencil, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useClaims } from "@/contexts/ClaimsContext";
import { OVERRIDE_REASONS } from "@/lib/policy";
import type { DamageLine, OverrideReasonCode, Recommendation, Severity } from "@/lib/types";
import { toast } from "sonner";

interface DamageOverrideModalProps {
  isOpen: boolean;
  onClose: () => void;
  claimId: string;
  damageLine: DamageLine;
}

const SEVERITIES: Severity[] = ["Light", "Medium", "Heavy", "Severe"];
const RECOMMENDATIONS: Recommendation[] = ["Repair", "Replace", "Blend", "Refinish", "Assess on strip-down"];

export function DamageOverrideModal({
  isOpen,
  onClose,
  claimId,
  damageLine,
}: DamageOverrideModalProps) {
  const { applyDamageOverride, revertDamageOverride } = useClaims();

  const [panel, setPanel] = useState<string>(damageLine.override?.updatedPanel ?? damageLine.panel);
  const [severity, setSeverity] = useState<Severity>(damageLine.override?.updatedSeverity ?? damageLine.severity);
  const [recommendation, setRecommendation] = useState<Recommendation>(
    damageLine.override?.updatedRecommendation ?? damageLine.recommendation,
  );
  const [reasonCode, setReasonCode] = useState<OverrideReasonCode>(
    damageLine.override?.reasonCode ?? "incorrect-severity",
  );
  const [note, setNote] = useState<string>(damageLine.override?.note ?? "");

  const handleSave = () => {
    const reasonLabel = OVERRIDE_REASONS.find((r) => r.code === reasonCode)?.label ?? "Adjuster override";

    applyDamageOverride({
      claimId,
      damageLineId: damageLine.id,
      updatedPanel: panel,
      updatedSeverity: severity,
      updatedRecommendation: recommendation,
      reasonCode,
      reasonLabel,
      note,
    });

    toast.success(`AI Damage classification overridden for ${panel}`);
    onClose();
  };

  const handleRevert = () => {
    revertDamageOverride(claimId, damageLine.id);
    toast.info(`Reverted damage override for ${damageLine.panel}`);
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md bg-paper border border-rule p-6">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded bg-teal-tint text-teal">
              <Pencil className="size-4" />
            </span>
            <div>
              <DialogTitle className="text-base font-semibold text-ink">
                Override AI Damage Classification
              </DialogTitle>
              <DialogDescription className="text-xs text-ink-mute">
                Modify AI-detected severity, recommendation, or panel identification. Writes to audit trail.
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="mt-4 space-y-4 text-xs">
          {/* Panel name */}
          <div>
            <label className="eyebrow text-ink-soft mb-1 block">Panel Identifier</label>
            <Input
              value={panel}
              onChange={(e) => setPanel(e.target.value)}
              className="text-xs h-8 border-rule bg-shell font-medium"
            />
          </div>

          {/* Severity selector */}
          <div>
            <label className="eyebrow text-ink-soft mb-1.5 block">AI Severity Rating</label>
            <div className="grid grid-cols-4 gap-1.5">
              {SEVERITIES.map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverity(sev)}
                  className={`py-1.5 px-2 border text-[11px] font-medium text-center transition-colors ${
                    severity === sev
                      ? "border-teal bg-teal-tint text-teal"
                      : "border-rule bg-shell text-ink-soft hover:bg-paper"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>
          </div>

          {/* Recommendation selector */}
          <div>
            <label className="eyebrow text-ink-soft mb-1.5 block">Action Recommendation</label>
            <div className="grid grid-cols-2 gap-1.5">
              {RECOMMENDATIONS.map((rec) => (
                <button
                  key={rec}
                  type="button"
                  onClick={() => setRecommendation(rec)}
                  className={`py-1.5 px-2 border text-[11px] font-medium text-left truncate transition-colors ${
                    recommendation === rec
                      ? "border-teal bg-teal-tint text-teal"
                      : "border-rule bg-shell text-ink-soft hover:bg-paper"
                  }`}
                >
                  {rec}
                </button>
              ))}
            </div>
          </div>

          {/* Reason code selector */}
          <div>
            <label className="eyebrow text-ink-soft mb-1 block">Audit Override Reason</label>
            <select
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value as OverrideReasonCode)}
              className="w-full h-8 px-2 border border-rule bg-shell text-xs text-ink focus:outline-none focus:border-teal"
            >
              {OVERRIDE_REASONS.map((r) => (
                <option key={r.code} value={r.code}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Notes */}
          <div>
            <label className="eyebrow text-ink-soft mb-1 block">Adjuster Justification Notes</label>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Provide context for why the AI vision model output was corrected..."
              className="text-xs border-rule bg-shell min-h-[60px]"
            />
          </div>

          {/* Audit trail warning */}
          <div className="flex gap-2 p-2.5 bg-amber-50 border border-amber-200 text-amber-800 rounded-xs text-[11px]">
            <AlertCircle className="size-4 shrink-0 mt-0.5 text-amber-600" />
            <span>
              Overriding damage classifications will automatically recalculate linked repair cost line items and log an event to the claim's permanent audit trail.
            </span>
          </div>

          {/* Dialog Action Buttons */}
          <div className="flex items-center justify-between pt-2 border-t border-rule">
            {damageLine.override ? (
              <button
                type="button"
                onClick={handleRevert}
                className="eyebrow text-fail hover:underline"
              >
                Revert to original AI output
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 border border-rule bg-shell text-ink-soft hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSave}
                className="px-4 py-1.5 bg-teal text-white font-medium hover:bg-teal-dark shadow-xs"
              >
                Save Override
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
