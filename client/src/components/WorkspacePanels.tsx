/**
 * Design: "Loss Adjuster's Ledger" (see /ideas.md)
 * Rules not shadows. Colour encodes state only. Figures are tabular mono (.fig).
 * Every table declares provenance — AI-ASSISTED vs REPAIR COST DATABASE (PRD §6).
 */
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Check,
  ChevronRight,
  CircleSlash,
  Info,
  Pencil,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useClaims } from "@/contexts/ClaimsContext";
import {
  ConfidenceFigure,
  ProvenanceChip,
  QualityMark,
  SectionHead,
} from "@/components/Primitives";
import {
  MODEL_PROVENANCE,
  OVERRIDE_REASONS,
  formatGbp,
  formatPct,
  formatTimestamp,
  relativeTime,
} from "@/lib/policy";
import { toast } from "sonner";
import { DamageOverrideModal } from "@/components/DamageOverrideModal";
import { CollapsibleSection } from "@/components/CollapsibleSection";
import type {
  Claim,
  ClaimImage,
  CostLine,
  DamageLine,
  OverrideReasonCode,
} from "@/lib/types";

/* ── Evidence sufficiency ──────────────────────────────────────────────────
   PRD §5: image quality validation and evidence sufficiency are separate
   checks. An image can pass quality and still leave a required view missing. */

export function EvidencePanel({ claim }: { claim: Claim }) {
  const missing = claim.evidence.requiredViews.filter((v) => v.status === "missing");
  const insufficient = claim.evidence.requiredViews.filter((v) => v.status === "insufficient");
  const present = claim.evidence.requiredViews.filter((v) => v.status === "present");

  return (
    <section className="border border-rule bg-paper">
      <SectionHead
        index="03"
        title="Missing photos"
        note="Identifies missing vehicle angles required for assessment."
        right={
          <span
            className={`eyebrow px-2 py-1 border ${
              claim.evidence.complete
                ? "border-pass/40 bg-pass-tint text-pass"
                : "border-fail/40 bg-fail-tint text-fail"
            }`}
          >
            {claim.evidence.complete
              ? "Complete"
              : `${missing.length} of ${claim.evidence.requiredViews.length} views missing`}
          </span>
        }
      />
      <div className="divide-y divide-rule">
        {[...missing, ...insufficient, ...present].map((view) => (
          <div key={view.id} className="flex gap-3 px-4 py-2.5">
            <span className="mt-0.5 shrink-0">
              {view.status === "present" ? (
                <Check className="size-3.5 text-pass" strokeWidth={2.5} />
              ) : view.status === "insufficient" ? (
                <AlertTriangle className="size-3.5 text-warn" strokeWidth={2.5} />
              ) : (
                <X className="size-3.5 text-fail" strokeWidth={2.5} />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline gap-2">
                <span
                  className={`text-[13px] ${
                    view.status === "present" ? "text-ink-soft" : "text-ink font-medium"
                  }`}
                >
                  {view.label}
                </span>
                {view.status !== "present" && (
                  <span
                    className={`eyebrow ${view.status === "missing" ? "text-fail" : "text-warn"}`}
                  >
                    {view.status}
                  </span>
                )}
              </div>
              {view.note && (
                <p className="mt-1 text-xs leading-relaxed text-ink-mute">{view.note}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      {claim.evidence.uncoveredAreas.length > 0 && (
        <div className="border-t border-rule bg-shell px-4 py-3">
          <p className="eyebrow-mute mb-1.5">Areas not covered by any usable image</p>
          <ul className="space-y-1">
            {claim.evidence.uncoveredAreas.map((area) => (
              <li key={area} className="flex items-center gap-2 text-xs text-ink-soft">
                <span className="h-px w-3 bg-rule-strong" />
                {area}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/* ── Image quality validation ─────────────────────────────────────────────── */

export function ImageQualityPanel({
  claim,
  selectedId,
  onSelect,
}: {
  claim: Claim;
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const usable = claim.images.filter((i) => !i.excluded).length;
  return (
    <section className="border border-rule bg-paper">
      <SectionHead
        index="02"
        title="Image quality validation"
        note="Deterministic checks run before assessment. Failing images are excluded from the model input, not silently down-weighted."
        right={
          <span className="eyebrow text-ink-mute">
            {usable} of {claim.images.length} usable
          </span>
        }
      />
      <table className="ledger-table">
        <thead>
          <tr>
            <th className="w-[38%]">View</th>
            <th>Light</th>
            <th>Res.</th>
            <th>Blur</th>
            <th>Obstr.</th>
            <th className="text-right">Status</th>
          </tr>
        </thead>
        <tbody>
          {claim.images.map((img) => (
            <tr
              key={img.id}
              onClick={() => onSelect(img.id)}
              className={`cursor-pointer transition-colors duration-150 hover:bg-shell ${
                selectedId === img.id ? "bg-teal-tint" : ""
              }`}
            >
              <td>
                <div className="flex items-center gap-2">
                  <span
                    className={`h-6 w-1 shrink-0 ${
                      selectedId === img.id ? "bg-teal" : "bg-transparent"
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-[13px] text-ink">{img.view}</div>
                    <div className="fig text-[10px] text-ink-mute">
                      {img.fileName} · {img.dimensions}
                    </div>
                  </div>
                </div>
              </td>
              <td><QualityMark state={img.quality.lighting} /></td>
              <td><QualityMark state={img.quality.resolution} /></td>
              <td><QualityMark state={img.quality.blur} /></td>
              <td><QualityMark state={img.quality.obstruction} /></td>
              <td className="text-right">
                <span
                  className={`eyebrow ${img.excluded ? "text-fail" : "text-pass"}`}
                >
                  {img.excluded ? "Excluded" : "Used"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {claim.images.some((i) => i.quality.exclusionReason) && (
        <div className="border-t border-rule bg-fail-tint px-4 py-3">
          {claim.images
            .filter((i) => i.quality.exclusionReason)
            .map((i) => (
              <div key={i.id} className="flex gap-2.5">
                <CircleSlash className="mt-0.5 size-3.5 shrink-0 text-fail" strokeWidth={2.5} />
                <p className="text-xs leading-relaxed text-ink-soft">
                  <span className="fig text-[11px] text-ink">{i.fileName}</span>{" "}
                  {i.quality.exclusionReason}
                </p>
              </div>
            ))}
        </div>
      )}
    </section>
  );
}

/* ── Evidence viewer ─────────────────────────────────────────────────────── */

export function EvidenceViewer({
  images,
  selectedId,
  onSelect,
}: {
  images: ClaimImage[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const selected = images.find((i) => i.id === selectedId) ?? images[0];
  if (!selected) {
    return (
      <div className="flex h-64 items-center justify-center border border-rule bg-shell">
        <p className="eyebrow-mute">No images supplied</p>
      </div>
    );
  }
  return (
    <div className="border border-rule bg-paper">
      <div className="relative bg-[#111]">
        <img
          src={selected.url}
          alt={selected.view}
          className="aspect-[4/3] w-full object-cover"
          style={{ filter: selected.excluded ? "grayscale(0.75)" : undefined }}
        />
        {selected.excluded && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="eyebrow border border-white/40 bg-black/70 px-3 py-1.5 text-white">
              Excluded at quality validation
            </span>
          </div>
        )}
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-3 pb-2.5 pt-8">
          <p className="text-xs font-medium text-white">{selected.view}</p>
          <p className="fig text-[10px] text-white/70">
            {selected.fileName} · {selected.dimensions} · {(selected.sizeKb / 1024).toFixed(1)} MB
          </p>
        </div>
      </div>
      <div className="flex gap-1.5 border-t border-rule p-1.5">
        {images.map((img) => (
          <button
            key={img.id}
            onClick={() => onSelect(img.id)}
            className={`relative h-12 w-16 overflow-hidden border transition-all duration-150 active:scale-[0.97] ${
              img.id === selected.id
                ? "border-teal ring-1 ring-teal/30"
                : "border-rule opacity-70 hover:opacity-100"
            }`}
          >
            <img
              src={img.url}
              alt={img.view}
              className="size-full object-cover"
              style={{ filter: img.excluded ? "grayscale(1)" : undefined }}
            />
            {img.excluded && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/50">
                <X className="size-3.5 text-white" strokeWidth={3} />
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ── Damage lines (AI-assisted) ──────────────────────────────────────────── */

export function DamageLinesPanel({
  claim,
  onHoverLine,
}: {
  claim: Claim;
  onHoverLine?: (line: DamageLine | null) => void;
}) {
  const { policy } = useClaims();
  const [editingLine, setEditingLine] = useState<DamageLine | null>(null);

  return (
    <section className="border border-rule bg-paper">
      <SectionHead
        index="04"
        title="Damage assessment"
        note="Each line carries its own review confidence. Adjusters can override AI detections with full audit trail tracking."
        right={<ProvenanceChip kind="ai" />}
      />
      <table className="ledger-table">
        <thead>
          <tr>
            <th className="w-[24%]">Panel</th>
            <th className="w-[24%]">Assessed damage</th>
            <th>Severity</th>
            <th>Action</th>
            <th className="text-right">Confidence</th>
            <th className="text-right">Action</th>
          </tr>
        </thead>
        <tbody>
          {claim.damageLines.map((line) => (
            <tr
              key={line.id}
              onMouseEnter={() => onHoverLine?.(line)}
              onMouseLeave={() => onHoverLine?.(null)}
              className="transition-colors duration-150 hover:bg-shell"
            >
              <td className="align-top">
                <div className="flex items-start gap-2">
                  {line.blockingCondition && (
                    <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-fail" strokeWidth={2.5} />
                  )}
                  <div>
                    <span className="text-[13px] font-medium text-ink">{line.panel}</span>
                    {line.override && (
                      <span className="eyebrow block mt-0.5 text-teal text-[10px]">
                        Overridden by {line.override.by}
                      </span>
                    )}
                  </div>
                </div>
              </td>
              <td className="align-top text-[13px] text-ink-soft">{line.damage}</td>
              <td className="align-top">
                <span className="eyebrow text-ink-soft">{line.severity}</span>
              </td>
              <td className="align-top text-[13px] text-ink-soft">{line.recommendation}</td>
              <td className="align-top text-right">
                <ConfidenceFigure
                  value={line.confidence}
                  policy={policy}
                  basis={line.confidenceBasis}
                  panel={line.panel}
                />
              </td>
              <td className="align-top text-right">
                <button
                  onClick={() => setEditingLine(line)}
                  className="eyebrow border border-rule bg-shell px-2 py-0.5 text-ink-soft hover:bg-paper hover:text-teal transition-colors cursor-pointer"
                >
                  {line.override ? "Edit Override" : "Override"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-start gap-2.5 border-t border-rule bg-shell px-4 py-3">
        <Info className="mt-0.5 size-3.5 shrink-0 text-ink-mute" strokeWidth={2.5} />
        <p className="text-xs leading-relaxed text-ink-mute">
          Click <span className="font-semibold text-ink-soft">Override</span> to modify AI-detected panel severity or recommendation. Hover confidence figures to inspect scoring inputs.
        </p>
      </div>

      {editingLine && (
        <DamageOverrideModal
          isOpen={true}
          onClose={() => setEditingLine(null)}
          claimId={claim.id}
          damageLine={editingLine}
        />
      )}
    </section>
  );
}

/* ── Cost lines (deterministic) + override ───────────────────────────────── */

export function CostLinesPanel({ claim }: { claim: Claim }) {
  const [editing, setEditing] = useState<CostLine | null>(null);
  const { revertOverride } = useClaims();

  const grouped = useMemo(() => {
    const order: CostLine["category"][] = ["Part", "Labour", "Paint", "Consumables"];
    return order
      .map((cat) => ({ cat, lines: claim.costLines.filter((l) => l.category === cat) }))
      .filter((g) => g.lines.length > 0);
  }, [claim.costLines]);

  if (claim.assessmentBlocked) {
    return (
      <section className="border border-fail/40 bg-paper">
        <SectionHead
          index="05"
          title="Repair cost estimate"
          note="Suppressed by design."
          right={<ProvenanceChip kind="database" />}
        />
        <div className="bg-fail-tint px-5 py-6">
          <div className="flex gap-3">
            <CircleSlash className="mt-0.5 size-4 shrink-0 text-fail" strokeWidth={2.5} />
            <div>
              <p className="text-[13px] font-medium text-ink">No estimate produced</p>
              <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-ink-soft">
                {claim.assessmentBlockedReason}
              </p>
              <p className="mt-3 max-w-2xl border-l-2 border-fail/40 pl-3 text-xs leading-relaxed text-ink-mute">
                The deterministic costing stage was not run. Producing a figure from this evidence
                would give the adjuster something that looks authoritative but is not supported by
                the images — the specific failure this product is designed to avoid.
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="border border-rule bg-paper">
      <SectionHead
        index="05"
        title="Repair cost estimate"
        note="Retrieved from the insurer's repair cost database by part number and labour-time reference. No figure on this table is model-generated."
        right={<ProvenanceChip kind="database" />}
      />
      <table className="ledger-table">
        <thead>
          <tr>
            <th className="w-[30%]">Item</th>
            <th className="w-[24%]">Reference</th>
            <th className="text-right">Hrs</th>
            <th className="text-right">Rate</th>
            <th className="text-right">Amount</th>
            <th className="w-8" />
          </tr>
        </thead>
        <tbody>
          {grouped.map(({ cat, lines }) => (
            <>
              <tr key={cat} className="bg-shell">
                <td colSpan={6} className="py-1.5">
                  <span className="eyebrow-mute">{cat}</span>
                </td>
              </tr>
              {lines.map((line) => (
                <tr key={line.id} className="group transition-colors duration-150 hover:bg-shell">
                  <td className="align-top">
                    <div className="text-[13px] text-ink">{line.action}</div>
                    <div className="text-[11px] text-ink-mute">{line.panel}</div>
                    {line.override && (
                      <div className="mt-1.5 border-l-2 border-warn pl-2">
                        <span className="eyebrow text-warn">Overridden</span>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-soft">
                          {line.override.reason}
                          {line.override.note ? ` — ${line.override.note}` : ""}
                        </p>
                        <p className="fig mt-0.5 text-[10px] text-ink-mute">
                          was {formatGbp(line.override.originalAmount)} · {line.override.by} ·{" "}
                          {relativeTime(line.override.at)}
                        </p>
                      </div>
                    )}
                  </td>
                  <td className="fig align-top text-[11px] text-ink-mute">
                    <div>{line.reference}</div>
                  </td>
                  <td className="fig align-top text-right text-ink-soft">
                    {line.hours ? line.hours.toFixed(1) : "—"}
                  </td>
                  <td className="fig align-top text-right text-ink-soft">
                    {line.rate ? formatGbp(line.rate) : "—"}
                  </td>
                  <td
                    className={`fig align-top text-right ${
                      line.override ? "text-warn" : "text-ink"
                    }`}
                  >
                    {line.override ? (
                      <span className="inline-flex flex-col items-end leading-tight">
                        <span className="font-medium">
                          {formatGbp(line.override.updatedAmount)}
                        </span>
                        <span className="text-[10px] text-ink-mute line-through">
                          {formatGbp(line.override.originalAmount)}
                        </span>
                      </span>
                    ) : (
                      formatGbp(line.amount)
                    )}
                  </td>
                  <td className="align-top text-right">
                    <div className="flex items-center justify-end gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                      {line.override && (
                        <button
                          title="Revert to database value"
                          onClick={() => revertOverride(claim.id, line.id)}
                          className="p-1 text-ink-mute transition-colors hover:text-ink active:scale-[0.97]"
                        >
                          <RotateCcw className="size-3" strokeWidth={2.5} />
                        </button>
                      )}
                      <button
                        title="Override this line"
                        onClick={() => setEditing(line)}
                        className="p-1 text-ink-mute transition-colors hover:text-teal active:scale-[0.97]"
                      >
                        <Pencil className="size-3" strokeWidth={2.5} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </>
          ))}
        </tbody>
      </table>
      <TotalsBlock claim={claim} />
      {editing && (
        <OverrideDialog
          claim={claim}
          line={editing}
          open={!!editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function TotalsBlock({ claim }: { claim: Claim }) {
  const t = claim.totals;
  const rows: [string, number, boolean?][] = [
    ["Parts", t.parts],
    ["Labour", t.labour],
    ["Paint and materials", t.paint],
    ["Consumables", t.consumables],
  ];
  return (
    <div className="border-t-2 border-rule-strong bg-shell px-4 py-3">
      <div className="ml-auto max-w-xs space-y-1">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between text-xs">
            <span className="text-ink-mute">{label}</span>
            <span className="fig text-ink-soft">{formatGbp(value)}</span>
          </div>
        ))}
        <div className="flex justify-between border-t border-rule pt-1 text-xs">
          <span className="text-ink-soft">Net</span>
          <span className="fig text-ink">{formatGbp(t.net)}</span>
        </div>
        <div className="flex justify-between text-xs">
          <span className="text-ink-mute">VAT at {(t.vatRate * 100).toFixed(0)}%</span>
          <span className="fig text-ink-soft">{formatGbp(t.vat)}</span>
        </div>
        <div className="flex items-baseline justify-between border-t-2 border-rule-strong pt-1.5">
          <span className="eyebrow text-ink">Gross estimate</span>
          <span className="fig text-[17px] font-semibold text-ink">{formatGbp(t.gross)}</span>
        </div>
      </div>
    </div>
  );
}

function OverrideDialog({
  claim,
  line,
  open,
  onClose,
}: {
  claim: Claim;
  line: CostLine;
  open: boolean;
  onClose: () => void;
}) {
  const { applyOverride } = useClaims();
  const [amount, setAmount] = useState(String(line.amount));
  const [action, setAction] = useState(line.action);
  const [reasonCode, setReasonCode] = useState<OverrideReasonCode>(
    OVERRIDE_REASONS[0].code as OverrideReasonCode,
  );
  const [note, setNote] = useState("");

  const parsed = Number(amount);
  const valid = !Number.isNaN(parsed) && parsed >= 0 && note.trim().length >= 8;
  const reason = OVERRIDE_REASONS.find((r) => r.code === reasonCode)!;

  function submit() {
    if (!valid) return;
    applyOverride({
      claimId: claim.id,
      costLineId: line.id,
      updatedAmount: Math.round(parsed * 100) / 100,
      updatedAction: action,
      reasonCode,
      reasonLabel: reason.label,
      note: note.trim(),
    });
    /* PRD feature 8: the override is the training signal. Say so explicitly —
       an adjuster who believes their correction vanishes stops making them. */
    toast.success("Override recorded", {
      description: `${reason.label} · written to the assessment trail and queued as a training candidate for ${claim.modelVersion}.`,
    });
    onClose();
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg gap-0 rounded-none border-rule bg-paper p-0">
        <DialogHeader className="border-b border-rule px-5 py-4">
          <DialogTitle className="text-[15px] font-semibold text-ink">
            Override cost line
          </DialogTitle>
          <DialogDescription className="text-xs leading-relaxed text-ink-mute">
            The adjuster holds the decision. The database value is retained alongside your
            change, and the override is written to the assessment trail with your name against it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 px-5 py-4">
          <div className="border border-rule bg-shell px-3 py-2.5">
            <p className="eyebrow-mute mb-1">Database value</p>
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-ink">{line.action}</span>
              <span className="fig text-[13px] text-ink">
                {formatGbp(line.override?.originalAmount ?? line.amount)}
              </span>
            </div>
            <p className="fig mt-1 text-[10px] text-ink-mute">{line.basis}</p>
          </div>

          <div className="grid grid-cols-[1fr_120px] gap-3">
            <label className="block">
              <span className="eyebrow-mute mb-1.5 block">Revised description</span>
              <Input
                value={action}
                onChange={(e) => setAction(e.target.value)}
                className="h-9 rounded-none border-rule text-[13px]"
              />
            </label>
            <label className="block">
              <span className="eyebrow-mute mb-1.5 block">Revised amount</span>
              <Input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                inputMode="decimal"
                className="fig h-9 rounded-none border-rule text-right text-[13px]"
              />
            </label>
          </div>

          <div>
            <span className="eyebrow-mute mb-1.5 block">Reason for change</span>
            <div className="space-y-1">
              {OVERRIDE_REASONS.map((r) => (
                <button
                  key={r.code}
                  onClick={() => setReasonCode(r.code as OverrideReasonCode)}
                  className={`flex w-full items-center gap-2.5 border px-2.5 py-2 text-left transition-colors duration-150 ${
                    reasonCode === r.code
                      ? "border-teal bg-teal-tint"
                      : "border-rule hover:bg-shell"
                  }`}
                >
                  <span
                    className={`size-3 shrink-0 border ${
                      reasonCode === r.code ? "border-teal bg-teal" : "border-rule-strong"
                    }`}
                  />
                  <span className="text-xs text-ink">{r.label}</span>
                  <span className="fig ml-auto text-[10px] text-ink-mute">{r.code}</span>
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="eyebrow-mute mb-1.5 block">
              Comments <span className="text-ink-mute normal-case">(required — minimum 8 characters)</span>
            </span>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder="What did you find that the assessment did not?"
              className="resize-none rounded-none border-rule text-[13px]"
            />
          </label>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-rule bg-shell px-5 py-3">
          <p className="text-[11px] text-ink-mute">
            Recorded against{" "}
            <span className="fig">{claim.reference}</span>
          </p>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="border border-rule bg-paper px-3 py-1.5 text-xs text-ink-soft transition-colors duration-150 hover:bg-shell active:scale-[0.97]"
            >
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!valid}
              className="border border-teal bg-teal px-3 py-1.5 text-xs font-medium text-white transition-all duration-150 hover:bg-teal-deep active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
            >
              Save changes
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/* ── Plain-language summary ──────────────────────────────────────────────── */

export function SummaryPanel({ claim }: { claim: Claim }) {
  if (claim.summary.length === 0) return null;
  return (
    <section className="border border-rule bg-paper">
      <SectionHead
        index="06"
        title="Assessment summary"
        note="Written for a claims agent who was not at the scene and is not a vehicle engineer."
        right={<ProvenanceChip kind="ai" />}
      />
      <div className="space-y-3 px-5 py-4">
        {claim.summary.map((para, i) => (
          <p
            key={i}
            className={`text-[13px] leading-relaxed ${
              i === claim.summary.length - 1
                ? "border-l-2 border-teal pl-3 text-ink"
                : "text-ink-soft"
            }`}
          >
            {para}
          </p>
        ))}
      </div>
    </section>
  );
}

/* ── Assessment trail ────────────────────────────────────────────────────── */

const AUDIT_ICON: Record<string, typeof Camera> = {
  "images-uploaded": Camera,
  "quality-validated": Check,
  "assessment-generated": ChevronRight,
  "evidence-flagged": AlertTriangle,
  "routing-applied": ChevronRight,
  "photos-requested": Camera,
  "override-applied": Pencil,
  "override-reverted": RotateCcw,
  "note-added": Info,
  authorised: Check,
  escalated: ShieldAlert,
  "policy-changed": ShieldAlert,
  "image-excluded": CircleSlash,
};

export function AuditTrail({ claim }: { claim: Claim }) {
  const events = [...claim.audit].reverse();
  return (
    <CollapsibleSection
      index="07"
      title="Assessment trail"
      note="Every automated decision and human intervention, reconstructable months later."
      countBadge={`${events.length} events`}
      defaultExpanded={false}
    >
      <div className="divide-y divide-rule">
        {events.map((e, i) => {
          const Icon = AUDIT_ICON[e.type] ?? Info;
          const isHuman = e.actorRole !== "System";
          const isLast = i === events.length - 1;
          return (
            <div key={e.id} className="relative flex gap-3 px-4 py-3">
              {/* Connecting rail — the trail reads as one continuous history,
                  not a set of unrelated rows. */}
              {!isLast && (
                <span
                  aria-hidden
                  className="absolute left-[26px] top-[34px] bottom-0 w-px bg-rule"
                />
              )}
              <span
                className={`relative z-10 mt-0.5 flex size-5 shrink-0 items-center justify-center border ${
                  isHuman ? "border-teal/40 bg-teal-tint text-teal" : "border-rule bg-shell text-ink-mute"
                }`}
              >
                <Icon className="size-3" strokeWidth={2.5} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="text-[13px] font-medium text-ink">{e.summary}</span>
                  <span className="fig text-[10px] text-ink-mute">{formatTimestamp(e.at)}</span>
                </div>
                <div className="mt-0.5 flex items-center gap-1.5">
                  <span className="eyebrow text-ink-soft">{e.actor}</span>
                  <span className="text-[10px] text-ink-mute">·</span>
                  <span className="text-[10px] uppercase tracking-wider text-ink-mute">
                    {e.actorRole}
                  </span>
                </div>
                {e.detail && (
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{e.detail}</p>
                )}
                {e.meta && (
                  <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 border-l border-rule pl-2.5">
                    {Object.entries(e.meta).map(([k, v]) => (
                      <div key={k} className="col-span-2 flex gap-2">
                        <dt className="text-[10px] uppercase tracking-wider text-ink-mute">{k}</dt>
                        <dd className="fig text-[10px] text-ink-soft">{v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </CollapsibleSection>
  );
}

/* ── Confidence distribution strip ──────────────────────────────────────── */

export function ConfidenceStrip({ claim }: { claim: Claim }) {
  const { policy } = useClaims();
  const sorted = [...claim.damageLines].sort((a, b) => a.confidence - b.confidence);
  return (
    <div className="border border-rule bg-paper px-4 py-3">
      <div className="mb-2.5 flex items-baseline justify-between">
        <span className="eyebrow-mute">Confidence by line</span>
        <span className="fig text-[10px] text-ink-mute">
          threshold {formatPct(policy.confidenceThreshold)}
        </span>
      </div>
      <div className="space-y-1.5">
        {sorted.map((line) => {
          const below = line.confidence < policy.confidenceThreshold;
          return (
            <div key={line.id} className="grid grid-cols-[1fr_auto] items-center gap-3">
              <div className="relative h-4">
                <div className="absolute inset-y-0 left-0 right-0 bg-shell" />
                <div
                  className="absolute inset-y-0 left-0 transition-all duration-300"
                  style={{
                    width: `${line.confidence * 100}%`,
                    background: below ? "var(--color-warn)" : "var(--color-pass)",
                    opacity: 0.85,
                  }}
                />
                <div
                  className="absolute inset-y-[-2px] w-px bg-ink"
                  style={{ left: `${policy.confidenceThreshold * 100}%` }}
                />
                <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-medium text-white mix-blend-plus-lighter">
                  {line.panel}
                </span>
              </div>
              <span
                className={`fig w-9 text-right text-[11px] ${below ? "text-warn" : "text-pass"}`}
              >
                {formatPct(line.confidence)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}


/* ── Model provenance ──────────────────────────────────────────────────────
   PRD §6: the assessment is only defensible if the thing that produced it is
   identifiable. Version, training data and calibration date are recorded against
   every claim, so a settlement can be re-explained under the model that actually
   made it — not the one running today. */

export function ModelProvenance({ claim }: { claim: Claim }) {
  const rows: [string, string][] = [
    ["Vision model", claim.modelVersion],
    ["Released", MODEL_PROVENANCE.released],
    ["Training set", MODEL_PROVENANCE.trainingSet],
    ["Ground truth", MODEL_PROVENANCE.groundTruth],
    ["Calibrated on", MODEL_PROVENANCE.calibratedOn],
    ["Last calibrated", MODEL_PROVENANCE.lastCalibrated],
    ["Cost database", claim.costDatabaseVersion],
  ];
  return (
    <CollapsibleSection
      index="08"
      title="Model provenance"
      note="Recorded against this claim. Re-explainable under original model version."
      defaultExpanded={false}
    >
      <dl className="divide-y divide-rule">
        {rows.map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-2">
            <dt className="text-[11px] text-ink-mute">{k}</dt>
            <dd className="fig text-[11.5px] text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="border-t border-rule px-4 py-2.5 text-[11px] leading-relaxed text-ink-mute">
        {MODEL_PROVENANCE.costDatabaseSource}. Costs are looked up, never generated — see the
        provenance chip above each table.
      </p>
    </CollapsibleSection>
  );
}
