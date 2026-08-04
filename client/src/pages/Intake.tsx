/**
 * Design: "Loss Adjuster's Ledger" (see /ideas.md)
 * The policyholder-facing side of PRD feature 7. Guided capture exists to prevent
 * the insufficient-evidence case rather than diagnose it afterwards.
 */
import { useState } from "react";
import { Link } from "wouter";
import { Camera, Check, ChevronRight, Info, Smartphone } from "lucide-react";
import { AppShell, PageHeader } from "@/components/AppShell";
import { ProvenanceChip } from "@/components/Primitives";
import { useClaims } from "@/contexts/ClaimsContext";

const REQUIRED_VIEWS = [
  {
    id: "wide",
    label: "Whole vehicle, wide",
    guide: "Stand back far enough to fit the entire car in frame, including the ground.",
    why: "Establishes which vehicle the claim concerns and shows undamaged panels for comparison.",
  },
  {
    id: "damage-straight",
    label: "Damaged area, straight on",
    guide: "Square to the panel, about a metre back. Avoid your own shadow.",
    why: "Primary evidence for panel identification and damage type.",
  },
  {
    id: "damage-angle",
    label: "Damaged area, three-quarter angle",
    guide: "Step to one side so light rakes across the surface.",
    why: "Reveals dent depth and creasing that a straight-on photograph flattens out.",
  },
  {
    id: "close",
    label: "Close detail of worst point",
    guide: "Around 30cm from the deepest damage. Tap to focus before capturing.",
    why: "Separates a scuff from a crack, which changes repair from replacement.",
  },
  {
    id: "underbonnet",
    label: "Under the bonnet, if it opens",
    guide: "Only if safe. Do not force a bonnet that will not open.",
    why: "Rules structural involvement in or out. Its absence is why claims escalate.",
  },
];

export default function Intake() {
  const { claims } = useClaims();
  const [captured, setCaptured] = useState<string[]>([]);
  const blocked = claims.find((c) => c.assessmentBlocked);

  const complete = captured.length === REQUIRED_VIEWS.length;

  return (
    <AppShell>
      <PageHeader
        eyebrow="Policyholder capture"
        title="Guided photograph intake"
        description="What the policyholder sees on their phone. Every prompt exists because its absence caused a real escalation — the cheapest place to fix insufficient evidence is before it is submitted."
        right={<ProvenanceChip kind="human" />}
      />

      <div className="grid grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        {/* Phone mock */}
        <div>
          <div className="border border-rule-strong bg-ink p-2.5">
            <div className="bg-paper">
              <div className="flex items-center justify-between border-b border-rule px-3 py-2">
                <span className="eyebrow text-ink-soft">Claim CLM-88441</span>
                <span className="fig text-[10px] text-ink-mute">
                  {captured.length}/{REQUIRED_VIEWS.length}
                </span>
              </div>

              <div className="border-b border-rule bg-shell px-3 py-3">
                <div className="flex h-1 w-full gap-1">
                  {REQUIRED_VIEWS.map((v) => (
                    <div
                      key={v.id}
                      className={`h-full flex-1 transition-colors duration-200 ${
                        captured.includes(v.id) ? "bg-teal" : "bg-rule"
                      }`}
                    />
                  ))}
                </div>
                <p className="mt-2.5 text-[13px] font-medium text-ink">
                  {complete
                    ? "All photographs captured"
                    : REQUIRED_VIEWS.find((v) => !captured.includes(v.id))!.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
                  {complete
                    ? "Your assessment will begin immediately. Most claims are assessed in under a minute."
                    : REQUIRED_VIEWS.find((v) => !captured.includes(v.id))!.guide}
                </p>
              </div>

              <div className="space-y-1.5 px-3 py-3">
                {REQUIRED_VIEWS.map((v) => {
                  const done = captured.includes(v.id);
                  return (
                    <button
                      key={v.id}
                      onClick={() =>
                        setCaptured((prev) =>
                          prev.includes(v.id)
                            ? prev.filter((x) => x !== v.id)
                            : [...prev, v.id],
                        )
                      }
                      className={`flex w-full items-center gap-2.5 border px-2.5 py-2 text-left transition-all duration-150 active:scale-[0.98] ${
                        done
                          ? "border-teal/40 bg-teal-tint"
                          : "border-rule hover:bg-shell"
                      }`}
                    >
                      <span
                        className={`flex size-5 shrink-0 items-center justify-center border ${
                          done ? "border-teal bg-teal" : "border-rule-strong"
                        }`}
                      >
                        {done ? (
                          <Check className="size-3 text-white" strokeWidth={3} />
                        ) : (
                          <Camera className="size-2.5 text-ink-mute" strokeWidth={2.5} />
                        )}
                      </span>
                      <span
                        className={`text-[12px] ${done ? "text-teal-deep" : "text-ink-soft"}`}
                      >
                        {v.label}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-rule px-3 py-3">
                <button
                  disabled={!complete}
                  className="w-full border border-teal bg-teal px-3 py-2 text-[12px] font-medium text-white transition-all duration-150 hover:bg-teal-deep active:scale-[0.98] disabled:cursor-not-allowed disabled:border-rule-strong disabled:bg-shell disabled:text-ink-mute"
                >
                  {complete ? "Submit for assessment" : `${REQUIRED_VIEWS.length - captured.length} photographs remaining`}
                </button>
              </div>
            </div>
          </div>
          <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-mute">
            <Smartphone className="mt-0.5 size-3 shrink-0" strokeWidth={2.5} />
            Tap the checklist to simulate capture. This is a prototype of the capture flow, not
            a working camera.
          </p>
        </div>

        {/* Rationale */}
        <div className="space-y-4">
          <section className="border border-rule bg-paper">
            <div className="border-b border-rule px-4 py-3">
              <h2 className="text-[13px] font-semibold text-ink">Why each view is required</h2>
              <p className="mt-0.5 text-xs text-ink-mute">
                Required views are set by what the assessment cannot conclude without them, not
                by what is convenient to ask for.
              </p>
            </div>
            <table className="ledger-table">
              <thead>
                <tr>
                  <th className="w-[26%]">View</th>
                  <th>What it decides</th>
                </tr>
              </thead>
              <tbody>
                {REQUIRED_VIEWS.map((v) => (
                  <tr key={v.id}>
                    <td className="text-[13px] text-ink">{v.label}</td>
                    <td className="text-xs leading-relaxed text-ink-soft">{v.why}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          {blocked && (
            <section className="border border-rule bg-shell px-4 py-3.5">
              <div className="flex gap-2.5">
                <Info className="mt-0.5 size-3.5 shrink-0 text-ink-soft" strokeWidth={2.5} />
                <div>
                  <p className="eyebrow-mute">The case this prevents</p>
                  <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-soft">
                    {blocked.reference} arrived with two photographs and no under-bonnet or
                    wide view. The assessment could not be produced at all, the policyholder
                    was asked for more images, and the claim is now three days older than it
                    needed to be.
                  </p>
                  <Link
                    href={`/claims/${blocked.id}`}
                    className="eyebrow mt-2 inline-flex items-center gap-1 text-teal transition-opacity hover:opacity-70"
                  >
                    Open {blocked.reference}
                    <ChevronRight className="size-3" strokeWidth={2.5} />
                  </Link>
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </AppShell>
  );
}
