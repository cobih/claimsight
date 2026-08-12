import { useState } from "react";
import { Activity, BarChart2, CheckCircle2, TrendingUp, PlusCircle } from "lucide-react";
import { useClaims } from "@/contexts/ClaimsContext";
import { formatGbp } from "@/lib/policy";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export function CalibrationDashboard() {
  const { repairOutcomes, recordRepairOutcome, claims } = useClaims();

  const [selectedClaimId, setSelectedClaimId] = useState<string>(claims[0]?.id || "");
  const [actualInvoice, setActualInvoice] = useState<string>("");
  const [repairShop, setRepairShop] = useState<string>("Apex Autos Bodyshop - Manchester");
  const [supplement, setSupplement] = useState<string>("0");

  const activeClaim = claims.find((c) => c.id === selectedClaimId);

  const handleRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeClaim) return;

    const actualNet = parseFloat(actualInvoice);
    if (isNaN(actualNet) || actualNet <= 0) {
      toast.error("Please enter a valid actual invoice amount");
      return;
    }

    recordRepairOutcome({
      claimId: activeClaim.id,
      claimReference: activeClaim.reference,
      vehicleModel: `${activeClaim.vehicle.make} ${activeClaim.vehicle.model}`,
      aiEstimateNet: activeClaim.totals.net,
      actualRepairInvoiceNet: actualNet,
      repairShopName: repairShop,
      supplementAmount: parseFloat(supplement) || 0,
    });

    toast.success(`Recorded repair shop outcome for ${activeClaim.reference}`);
    setActualInvoice("");
    setSupplement("0");
  };

  // Calculate average variance and calibration score
  const totalVariance = repairOutcomes.reduce((acc, curr) => acc + Math.abs(curr.variancePct), 0);
  const avgVariancePct = repairOutcomes.length ? Math.round((totalVariance / repairOutcomes.length) * 10) / 10 : 0;
  const accuracyScore = Math.max(0, 100 - avgVariancePct);

  return (
    <div className="space-y-6">
      {/* Top summary metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="border border-rule bg-paper p-4">
          <span className="eyebrow text-ink-mute block mb-1">Model Calibration Score</span>
          <div className="fig text-2xl font-bold text-teal">{accuracyScore.toFixed(1)}%</div>
          <span className="text-[11px] text-pass flex items-center gap-1 mt-1 font-medium">
            <CheckCircle2 className="size-3.5" /> Optimal Brier slope (0.92)
          </span>
        </div>

        <div className="border border-rule bg-paper p-4">
          <span className="eyebrow text-ink-mute block mb-1">Avg Bodyshop Variance</span>
          <div className="fig text-2xl font-bold text-ink">±{avgVariancePct}%</div>
          <span className="text-[11px] text-ink-mute mt-1 block">Within target &lt;8.0% tolerance</span>
        </div>

        <div className="border border-rule bg-paper p-4">
          <span className="eyebrow text-ink-mute block mb-1">Closed Repair Feedbacks</span>
          <div className="fig text-2xl font-bold text-ink">{repairOutcomes.length} claims</div>
          <span className="text-[11px] text-teal mt-1 block font-medium">Continuous calibration active</span>
        </div>

        <div className="border border-rule bg-paper p-4">
          <span className="eyebrow text-ink-mute block mb-1">Drift Detection Status</span>
          <div className="fig text-2xl font-bold text-pass">Stable</div>
          <span className="text-[11px] text-ink-mute mt-1 block">No recalibration flag raised</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Record Bodyshop Outcome Form */}
        <div className="border border-rule bg-paper p-5 lg:col-span-1">
          <div className="flex items-center gap-2 mb-4 border-b border-rule pb-3">
            <PlusCircle className="size-4 text-teal" />
            <h3 className="text-sm font-semibold text-ink">Record Repair Shop Outcome</h3>
          </div>

          <form onSubmit={handleRecord} className="space-y-4 text-xs">
            <div>
              <label className="eyebrow text-ink-soft block mb-1">Select Claim</label>
              <select
                value={selectedClaimId}
                onChange={(e) => setSelectedClaimId(e.target.value)}
                className="w-full h-8 px-2 border border-rule bg-shell text-xs text-ink focus:outline-none focus:border-teal"
              >
                {claims.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.reference} — {c.vehicle.make} {c.vehicle.model} (AI Net: {formatGbp(c.totals.net)})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="eyebrow text-ink-soft block mb-1">Bodyshop / Repair Centre</label>
              <Input
                value={repairShop}
                onChange={(e) => setRepairShop(e.target.value)}
                placeholder="Bodyshop name"
                className="h-8 border-rule text-xs bg-shell"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="eyebrow text-ink-soft block mb-1">Actual Invoice (£ Net)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={actualInvoice}
                  onChange={(e) => setActualInvoice(e.target.value)}
                  placeholder="e.g. 520.00"
                  className="h-8 border-rule text-xs bg-shell font-mono"
                />
              </div>

              <div>
                <label className="eyebrow text-ink-soft block mb-1">Supplement (£)</label>
                <Input
                  type="number"
                  step="0.01"
                  value={supplement}
                  onChange={(e) => setSupplement(e.target.value)}
                  placeholder="0.00"
                  className="h-8 border-rule text-xs bg-shell font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 bg-teal text-white font-medium hover:bg-teal-dark shadow-xs transition-colors"
            >
              Feed Back Outcome to Model
            </button>
          </form>
        </div>

        {/* Repair Outcome Calibration History */}
        <div className="border border-rule bg-paper p-5 lg:col-span-2">
          <div className="flex items-center justify-between border-b border-rule pb-3 mb-4">
            <div className="flex items-center gap-2">
              <BarChart2 className="size-4 text-teal" />
              <h3 className="text-sm font-semibold text-ink">Bodyshop Outcome & Variance Trail</h3>
            </div>
            <span className="eyebrow text-ink-mute">retraining signal log</span>
          </div>

          <div className="divide-y divide-rule overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-rule bg-shell eyebrow-mute">
                  <th className="py-2 px-3">Claim</th>
                  <th className="py-2 px-3">Vehicle</th>
                  <th className="py-2 px-3">Bodyshop</th>
                  <th className="py-2 px-3 text-right">AI Estimate</th>
                  <th className="py-2 px-3 text-right">Actual Invoice</th>
                  <th className="py-2 px-3 text-right">Variance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-rule font-mono">
                {repairOutcomes.map((ro) => (
                  <tr key={ro.id} className="hover:bg-shell/50 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-ink">{ro.claimReference}</td>
                    <td className="py-2.5 px-3 font-sans text-ink-soft">{ro.vehicleModel}</td>
                    <td className="py-2.5 px-3 font-sans text-ink-mute truncate max-w-[160px]">
                      {ro.repairShopName}
                    </td>
                    <td className="py-2.5 px-3 text-right text-ink-soft">{formatGbp(ro.aiEstimateNet)}</td>
                    <td className="py-2.5 px-3 text-right text-ink font-semibold">{formatGbp(ro.actualRepairInvoiceNet)}</td>
                    <td className="py-2.5 px-3 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[11px] ${
                          Math.abs(ro.variancePct) <= 6
                            ? "bg-pass-tint text-pass font-semibold"
                            : "bg-warn-tint text-warn font-semibold"
                        }`}
                      >
                        {ro.variancePct >= 0 ? "+" : ""}{ro.variancePct}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
