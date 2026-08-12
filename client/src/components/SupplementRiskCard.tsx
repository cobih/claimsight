import { AlertTriangle, ShieldAlert, Layers } from "lucide-react";
import type { SupplementRisk } from "@/lib/types";
import { formatGbp } from "@/lib/policy";

interface SupplementRiskCardProps {
  risk?: SupplementRisk;
}

export function SupplementRiskCard({ risk }: SupplementRiskCardProps) {
  if (!risk) return null;

  const getRiskStyle = (level: SupplementRisk["riskLevel"]) => {
    switch (level) {
      case "Critical":
        return {
          bg: "bg-red-950/10 border-red-500/40 text-red-900",
          badge: "border-red-500/40 bg-red-100 text-red-800 font-semibold",
          icon: <ShieldAlert className="size-4 text-red-600" />,
        };
      case "High":
        return {
          bg: "bg-amber-950/10 border-amber-500/40 text-amber-900",
          badge: "border-amber-500/40 bg-amber-100 text-amber-800 font-semibold",
          icon: <AlertTriangle className="size-4 text-amber-600" />,
        };
      case "Moderate":
        return {
          bg: "bg-amber-50/50 border-amber-300 text-amber-900",
          badge: "border-amber-400 bg-amber-50 text-amber-800",
          icon: <AlertTriangle className="size-4 text-amber-500" />,
        };
      default:
        return {
          bg: "bg-emerald-50/50 border-emerald-300 text-emerald-900",
          badge: "border-emerald-400 bg-emerald-50 text-emerald-800",
          icon: <Layers className="size-4 text-emerald-600" />,
        };
    }
  };

  const style = getRiskStyle(risk.riskLevel);

  return (
    <div className={`border p-4 transition-all ${style.bg}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule/30 pb-2.5 mb-3">
        <div className="flex items-center gap-2">
          {style.icon}
          <h4 className="text-sm font-semibold tracking-tight text-ink">
            Predictive Concealed Damage & Supplement Risk
          </h4>
        </div>
        <span className={`eyebrow px-2.5 py-0.5 border text-xs ${style.badge}`}>
          {risk.riskLevel} Risk ({risk.probabilityPct}% Probability)
        </span>
      </div>

      <p className="text-xs text-ink-soft leading-relaxed mb-3">{risk.explanation}</p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-rule/30">
        <div>
          <span className="eyebrow-mute text-[11px] block mb-1">
            Likely Concealed Components (Post Tear-down)
          </span>
          <ul className="space-y-1">
            {risk.potentialConcealedComponents.map((comp, idx) => (
              <li key={idx} className="text-[12px] text-ink flex items-center gap-1.5 font-medium">
                <span className="size-1 rounded-full bg-teal shrink-0" />
                {comp}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <span className="eyebrow-mute text-[11px] block mb-1">
            Estimated Post-Stripdown Supplement Range
          </span>
          <div className="fig text-base font-semibold text-ink">
            +{formatGbp(risk.estimatedBufferMin)} – +{formatGbp(risk.estimatedBufferMax)}
          </div>
          <span className="text-[11px] text-ink-mute mt-1 block">
            Factored into risk-based reserve buffer recommendations.
          </span>
        </div>
      </div>
    </div>
  );
}
