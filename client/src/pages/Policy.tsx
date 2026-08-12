/**
 * Design: "Loss Adjuster's Ledger" (see /ideas.md)
 * PRD §5 feature 4: routing thresholds are configurable by the insurer, not
 * hard-coded. This page makes them editable and shows the queue re-routing live,
 * which is the honest way to demonstrate that the policy — not the model — decides.
 */
import { useMemo } from "react";
import { Link } from "wouter";
import { ArrowRight, RotateCcw, TriangleAlert } from "lucide-react";
import { AppShell, PageHeader } from "@/components/AppShell";
import { ProvenanceChip, ROUTING_STYLE, RoutingTag } from "@/components/Primitives";
import { Slider } from "@/components/ui/slider";
import { useClaims } from "@/contexts/ClaimsContext";
import { DEFAULT_POLICY, ROUTING_LABEL, formatGbp, formatPct } from "@/lib/policy";
import { CalibrationDashboard } from "@/components/CalibrationDashboard";
import type { RoutingOutcome } from "@/lib/types";

const OUTCOMES: RoutingOutcome[] = ["straight-through", "agent-review", "senior-adjuster"];

export default function Policy() {
  const { claims, baselineClaims, policy, setPolicy, resetPolicy, policyDirty } = useClaims();

  const counts = useMemo(() => {
    const map = {} as Record<RoutingOutcome, number>;
    OUTCOMES.forEach((o) => (map[o] = claims.filter((c) => c.routing.outcome === o).length));
    return map;
  }, [claims]);

  /* Which claims this pending change would actually move, and in which direction.
     This is the point of the page: a threshold is not an abstract number, it is a
     decision about specific claims that will or will not meet a human today. */
  const movement = useMemo(() => {
    const baseline = new Map(baselineClaims.map((c) => [c.id, c.routing.outcome]));
    const moved = claims
      .map((c) => ({ claim: c, from: baseline.get(c.id)!, to: c.routing.outcome }))
      .filter((m) => m.from !== m.to);

    const delta = {} as Record<RoutingOutcome, number>;
    OUTCOMES.forEach((o) => {
      const before = baselineClaims.filter((c) => c.routing.outcome === o).length;
      delta[o] = counts[o] - before;
    });
    return { moved, delta };
  }, [claims, baselineClaims, counts]);

  const movers = useMemo(
    () => claims.filter((c) => c.routing.confidenceOverridden),
    [claims],
  );

  return (
    <AppShell>
      <PageHeader
        eyebrow="Configuration"
        title="Auto-approval policy"
        description="Thresholds belong to the insurer. Change one and the whole queue re-routes immediately — the assessment output is unchanged, only the policy applied to it."
        right={
          <div className="flex items-center gap-2">
            <ProvenanceChip kind="policy" />
            {policyDirty && (
              <button
                onClick={resetPolicy}
                className="inline-flex items-center gap-1.5 border border-rule-strong bg-paper px-2.5 py-1.5 text-[11px] font-medium text-ink transition-all duration-150 hover:bg-shell active:scale-[0.97]"
              >
                <RotateCcw className="size-3" strokeWidth={2.5} />
                Restore {DEFAULT_POLICY.version}
              </button>
            )}
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-6 px-6 py-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        {/* Controls */}
        <div className="h-fit space-y-px self-start border border-rule bg-rule">
          <Control
            label="Minimum confidence for auto-approval"
            help="A claim may only settle without human review when every assessed line meets this figure. Lowering it automates more claims."
            value={formatPct(policy.confidenceThreshold)}
            slider={
              <Slider
                value={[policy.confidenceThreshold * 100]}
                min={70}
                max={99}
                step={1}
                onValueChange={([v]) =>
                  setPolicy({ ...policy, confidenceThreshold: v / 100 })
                }
              />
            }
            footnote="PRD default 90%"
          />
          <Control
            label="Auto-approval value limit"
            help="Above this gross figure a claim always meets a human, however confident the assessment is."
            value={formatGbp(policy.straightThroughValueLimit)}
            slider={
              <Slider
                value={[policy.straightThroughValueLimit]}
                min={250}
                max={5000}
                step={50}
                onValueChange={([v]) =>
                  setPolicy({ ...policy, straightThroughValueLimit: v })
                }
              />
            }
            footnote="PRD default £1,500"
          />
          <Control
            label="Senior adjuster value limit"
            help="Claims above this figure exceed a claims agent's authority and go to a senior adjuster regardless of confidence."
            value={formatGbp(policy.seniorAdjusterValueLimit)}
            slider={
              <Slider
                value={[policy.seniorAdjusterValueLimit]}
                min={2500}
                max={20000}
                step={250}
                onValueChange={([v]) =>
                  setPolicy({ ...policy, seniorAdjusterValueLimit: v })
                }
              />
            }
            footnote="PRD default £7,500"
          />
          <Control
            label="Minimum line confidence"
            help="Below this figure a single line is treated as unassessed rather than uncertain, and the claim cannot be automated at all."
            value={formatPct(policy.minimumLineConfidence)}
            slider={
              <Slider
                value={[policy.minimumLineConfidence * 100]}
                min={50}
                max={90}
                step={1}
                onValueChange={([v]) =>
                  setPolicy({ ...policy, minimumLineConfidence: v / 100 })
                }
              />
            }
            footnote="PRD default 75%"
          />
        </div>

        {/* Live effect */}
        <div className="space-y-4">
          <section className="border border-rule bg-paper">
            <div className="border-b border-rule px-4 py-3">
              <h2 className="text-[13px] font-semibold text-ink">Queue under this policy</h2>
              <p className="mt-0.5 text-xs text-ink-mute">
                {claims.length} open claims, re-evaluated on every change
              </p>
            </div>
            <div className="divide-y divide-rule">
              {OUTCOMES.map((o) => {
                const style = ROUTING_STYLE[o];
                const pct = counts[o] / claims.length;
                return (
                  <div key={o} className="px-4 py-3">
                    <div className="flex items-baseline justify-between">
                      <span className={`eyebrow ${style.text}`}>{ROUTING_LABEL[o]}</span>
                      <span className="flex items-baseline gap-2">
                        {movement.delta[o] !== 0 && (
                          <span
                            className={`fig text-[11px] font-semibold tabular-nums ${
                              movement.delta[o] > 0 ? "text-warn" : "text-teal"
                            }`}
                          >
                            {movement.delta[o] > 0 ? "+" : ""}
                            {movement.delta[o]}
                          </span>
                        )}
                        <span className="fig text-[15px] font-semibold text-ink">
                          {counts[o]}
                          <span className="ml-1.5 text-[10px] font-normal text-ink-mute">
                            {formatPct(pct)}
                          </span>
                        </span>
                      </span>
                    </div>
                    <div className="mt-1.5 h-1 w-full bg-shell">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${pct * 100}%`,
                          background: style.bar,
                          transitionTimingFunction: "cubic-bezier(0.23,1,0.32,1)",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Affected claims — the concrete consequence of the pending change */}
          {policyDirty && (
            <section className="border border-teal/40 bg-paper">
              <div className="border-b border-teal/30 bg-teal-tint px-4 py-3">
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="text-[13px] font-semibold text-teal">Claims affected by this change</h2>
                  <span className="fig text-[11px] text-teal">
                    {movement.moved.length} of {claims.length}
                  </span>
                </div>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  {movement.moved.length === 0
                    ? "This change moves no claims in the current queue. The thresholds are not the binding constraint on any open claim."
                    : `Adopting this policy would re-route ${movement.moved.length} open claim${movement.moved.length === 1 ? "" : "s"} immediately. The assessments are unchanged — only the policy applied to them.`}
                </p>
              </div>
              {movement.moved.length > 0 && (
                <ul className="divide-y divide-rule">
                  {movement.moved.map(({ claim, from, to }) => (
                    <li key={claim.id} className="px-4 py-2.5">
                      <div className="flex items-center justify-between gap-3">
                        <Link
                          href={`/claims/${claim.id}`}
                          className="fig text-[11px] font-medium text-teal underline decoration-teal/30 underline-offset-2 hover:decoration-teal"
                        >
                          {claim.reference}
                        </Link>
                        <span className="flex items-center gap-1.5">
                          <RoutingTag outcome={from} muted />
                          <ArrowRight className="size-3 text-ink-mute" strokeWidth={2.5} />
                          <RoutingTag outcome={to} />
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-mute">
                        {claim.vehicle.make} {claim.vehicle.model} ·{" "}
                        <span className="fig">{formatGbp(claim.totals.gross)}</span> · lowest line{" "}
                        <span className="fig">
                          {formatPct(Math.min(...claim.damageLines.map((l) => l.confidence)))}
                        </span>
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* Blocking conditions cannot be tuned away */}
          <section className="border border-fail/30 bg-fail-tint">
            <div className="flex gap-2.5 px-4 py-3.5">
              <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-fail" strokeWidth={2.5} />
              <div>
                <p className="eyebrow text-fail">Not configurable</p>
                <p className="mt-1 text-xs leading-relaxed text-ink">
                  Blocking conditions — suspected structural damage, potential total loss,
                  fraud signals and value limits — override confidence entirely. No threshold
                  on this page can automate a claim carrying one. Currently{" "}
                  <span className="fig font-semibold">{movers.length}</span> claim
                  {movers.length === 1 ? "" : "s"} in the queue{" "}
                  {movers.length === 1 ? "is" : "are"} escalated on that basis alone.
                </p>
                {movers.length > 0 && (
                  <ul className="mt-2 space-y-1">
                    {movers.map((c) => (
                      <li key={c.id}>
                        <Link
                          href={`/claims/${c.id}`}
                          className="fig text-[11px] text-teal underline decoration-teal/30 underline-offset-2 hover:decoration-teal"
                        >
                          {c.reference}
                        </Link>
                        <span className="ml-2 text-[11px] text-ink-soft">
                          {c.blockingConditions.map((b) => b.label).join(", ")}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <section className="border border-rule bg-paper px-4 py-3.5">
            <p className="eyebrow-mute">Governance</p>
            <dl className="mt-2 space-y-1.5 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-ink-mute">Current policy</dt>
                <dd className="fig text-ink">
                  {policyDirty ? `${policy.version} (modified)` : policy.version}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-mute">Owned by</dt>
                <dd className="text-ink">{policy.ownedBy}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-ink-mute">Last changed</dt>
                <dd className="fig text-ink">{policy.lastChanged}</dd>
              </div>
            </dl>
            <p className="mt-2.5 text-[11px] leading-relaxed text-ink-mute">
              In production every change on this page would be versioned and recorded against
              the claims it subsequently routed, so a settlement can be re-explained under the
              policy that actually applied at the time.
            </p>
          </section>
        </div>
      </div>

      {/* Production Calibration & Drift Monitoring */}
      <section className="border-t border-rule bg-shell px-6 py-8">
        <div className="mb-6">
          <span className="eyebrow text-teal font-semibold">Production Calibration & Model Drift Monitoring</span>
          <h2 className="text-xl font-bold tracking-tight text-ink mt-1">Bodyshop Outcome Feedback Loop</h2>
          <p className="text-xs text-ink-mute max-w-2xl mt-1">
            Feed actual repair-shop final invoices and supplement data back into ClaimSight to detect model confidence drift and maintain high accuracy over time.
          </p>
        </div>
        <CalibrationDashboard />
      </section>
    </AppShell>
  );
}

function Control({
  label,
  help,
  value,
  slider,
  footnote,
}: {
  label: string;
  help: string;
  value: string;
  slider: React.ReactNode;
  footnote: string;
}) {
  return (
    <div className="bg-paper px-4 py-4">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="text-[13px] font-semibold text-ink">{label}</h3>
        <span className="fig text-[17px] font-semibold text-teal">{value}</span>
      </div>
      <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-soft">{help}</p>
      <div className="mt-3.5">{slider}</div>
      <p className="eyebrow-mute mt-2">{footnote}</p>
    </div>
  );
}
