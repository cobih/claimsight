/*
 * ClaimSight fixtures — simulated model output.
 * Design direction: "Loss Adjuster's Ledger" (see /ideas.md).
 *
 * No live model runs in this prototype. These fixtures stand in for the two stages
 * described in PRD §6: the vision model's classification output (damageLines, with
 * per-line calibrated confidence) and the deterministic lookup from the insurer's
 * repair cost database (costLines, each carrying its part number / labour-time
 * reference and cost basis). Costs are realistic UK independent-bodyshop figures at
 * a £58/hr labour rate and 20% VAT.
 *
 * Three scenarios, one per routing outcome:
 *   CLM-88421  Toyota Corolla   — minor bumper damage        → straight-through
 *   CLM-88407  Tesla Model Y    — structural indicators      → senior adjuster (blocking)
 *   CLM-88433  BMW 3 Series     — missing required views     → agent review (evidence)
 */

import type { Claim, ClaimImage, PipelineStage } from "./types";

const IMG = {
  corollaBumper: "/evidence/corolla-front-bumper_935b5e34.png",
  corollaCorner: "/evidence/corolla-front-left-corner_8d41431b.png",
  corollaWide: "/evidence/corolla-wide-front_43460227.png",
  teslaFront: "/evidence/tesla-front-severe_b84b6153.png",
  teslaBay: "/evidence/tesla-engine-bay_8013d28b.png",
  teslaSide: "/evidence/tesla-left-side_d1f7af43.png",
  bmwRear: "/evidence/bmw-rear-quarter_24f221b0.png",
  bmwBlur: "/evidence/bmw-blurred_303ecf54.png",
};

const allPass = { lighting: "pass", resolution: "pass", blur: "pass", obstruction: "pass" } as const;

function completePipeline(durations: number[], details: string[]): PipelineStage[] {
  const labels: [PipelineStage["id"], string, string][] = [
    ["intake", "Policyholder images", "received · validated format"],
    ["quality", "Image quality check", "blur · light · obstruction"],
    ["vision", "Vision assessment", "panel · damage · severity"],
    ["confidence", "Confidence", "calibrated, per line"],
    ["costing", "Deterministic costing", "repair cost database lookup"],
    ["routing", "Routing policy", "thresholds · limits · blocking"],
  ];
  return labels.map(([id, label, sublabel], i) => ({
    id,
    label,
    sublabel,
    status: "complete",
    durationMs: durations[i],
    detail: details[i],
  }));
}

/* ────────────────────────────────────────────────────────────────────────────
   CLM-88421 · Toyota Corolla · minor bumper damage · straight-through
   ──────────────────────────────────────────────────────────────────────────── */

const corollaImages: ClaimImage[] = [
  {
    id: "img-c1",
    url: IMG.corollaBumper,
    view: "Front bumper — close, three-quarter left",
    capturedAt: "2026-08-03T09:12:04Z",
    fileName: "IMG_4471.HEIC",
    sizeKb: 3184,
    dimensions: "4032 × 3024",
    quality: allPass,
    excluded: false,
  },
  {
    id: "img-c2",
    url: IMG.corollaCorner,
    view: "Front-left corner — bumper, wing, headlamp",
    capturedAt: "2026-08-03T09:12:31Z",
    fileName: "IMG_4472.HEIC",
    sizeKb: 3021,
    dimensions: "4032 × 3024",
    quality: allPass,
    excluded: false,
  },
  {
    id: "img-c3",
    url: IMG.corollaWide,
    view: "Front elevation — full vehicle",
    capturedAt: "2026-08-03T09:13:02Z",
    fileName: "IMG_4473.HEIC",
    sizeKb: 2874,
    dimensions: "4032 × 3024",
    quality: { ...allPass, lighting: "warn" },
    excluded: false,
  },
];

const corolla: Claim = {
  id: "clm-88421",
  reference: "CLM-88421",
  status: "pending-review",
  customer: "H. Whitfield",
  policyNumber: "MP-4471-882",
  vehicle: {
    make: "Toyota",
    model: "Corolla",
    variant: "1.8 VVT-i Hybrid Icon Tech",
    year: 2019,
    registrationMasked: "•• •• XKF",
    vinMasked: "SB1••••••••74219",
    mileage: 48210,
    valueBand: "£5k–£15k",
    ageBand: "4–7 years",
    marketValue: 12450,
  },
  incidentDate: "2026-08-02T18:40:00Z",
  reportedDate: "2026-08-03T09:08:00Z",
  incidentType: "Low-speed impact — stationary object",
  circumstances:
    "Policyholder reports contact with a bollard while reversing out of a parking space at low speed. No third party involved. Vehicle driven from the scene without difficulty.",
  assignedTo: "R. Adeyemi",
  assignedRole: "Claims agent",
  images: corollaImages,
  damageLines: [
    {
      id: "dl-c1",
      panel: "Front bumper cover",
      damage: "Scuff with shallow deformation",
      severity: "Light",
      recommendation: "Repair",
      confidence: 0.96,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "High",
        similarHistoricalClaims: 4128,
        missingEvidence: "None",
        routingConsequence:
          "Above the 90% threshold. This line does not require agent attention and qualifies for straight-through processing under the current routing policy.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-c1", "img-c2"],
    },
    {
      id: "dl-c2",
      panel: "Front bumper — lower grille surround",
      damage: "Surface abrasion",
      severity: "Light",
      recommendation: "Refinish",
      confidence: 0.93,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "High",
        similarHistoricalClaims: 2413,
        missingEvidence: "None",
        routingConsequence:
          "Above the 90% threshold. Consistent classification across two independent views of the same area.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-c1"],
    },
    {
      id: "dl-c3",
      panel: "Front-left wing",
      damage: "No damage detected",
      severity: "Light",
      recommendation: "Repair",
      confidence: 0.91,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "Medium",
        similarHistoricalClaims: 1876,
        missingEvidence: "None",
        routingConsequence:
          "Above the 90% threshold, but consistency is only medium — the wing edge is partly out of frame in the wide view. Included as a nil-cost line so the exclusion is on the record.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-c2", "img-c3"],
    },
  ],
  costLines: [
    {
      id: "cl-c1",
      damageLineId: "dl-c1",
      panel: "Front bumper cover",
      action: "SMART repair — plastic reform and fill",
      category: "Labour",
      reference: "LT-BMP-RPR-2.4",
      quantity: 1,
      hours: 2.4,
      rate: 58,
      amount: 139.2,
      source: "repair-cost-database",
      basis: "Labour time LT-BMP-RPR-2.4 · 2.4 hrs at £58.00/hr (insurer body labour rate, region SE)",
    },
    {
      id: "cl-c2",
      damageLineId: "dl-c1",
      panel: "Front bumper cover",
      action: "Refinish — two-stage, one panel",
      category: "Paint",
      reference: "PT-2S-1P-1.8",
      quantity: 1,
      hours: 1.8,
      rate: 54,
      amount: 97.2,
      source: "repair-cost-database",
      basis: "Paint time PT-2S-1P-1.8 · 1.8 hrs at £54.00/hr (paint labour rate, region SE)",
    },
    {
      id: "cl-c3",
      damageLineId: "dl-c1",
      panel: "Front bumper cover",
      action: "Paint materials — silver metallic 1F7",
      category: "Paint",
      reference: "PM-MET-1F7",
      quantity: 1,
      amount: 61.4,
      source: "repair-cost-database",
      basis: "Materials schedule PM-MET-1F7 · metallic two-stage, 1 panel equivalent",
    },
    {
      id: "cl-c4",
      damageLineId: "dl-c2",
      panel: "Front bumper — lower grille surround",
      action: "Grille surround trim, lower centre",
      category: "Part",
      reference: "53102-02350",
      quantity: 1,
      amount: 84.66,
      source: "repair-cost-database",
      basis: "OEM part 53102-02350 · list £112.88 less 25% insurer discount agreement",
    },
    {
      id: "cl-c5",
      damageLineId: "dl-c2",
      panel: "Front bumper — lower grille surround",
      action: "Remove and refit trim",
      category: "Labour",
      reference: "LT-GRL-RR-0.4",
      quantity: 1,
      hours: 0.4,
      rate: 58,
      amount: 23.2,
      source: "repair-cost-database",
      basis: "Labour time LT-GRL-RR-0.4 · 0.4 hrs at £58.00/hr",
    },
    {
      id: "cl-c6",
      damageLineId: "dl-c1",
      panel: "Whole vehicle",
      action: "Consumables and masking",
      category: "Consumables",
      reference: "CN-STD-01",
      quantity: 1,
      amount: 18.5,
      source: "repair-cost-database",
      basis: "Standard consumables allowance CN-STD-01 · flat rate per repair event",
    },
  ],
  totals: {
    parts: 84.66,
    labour: 162.4,
    paint: 158.6,
    consumables: 18.5,
    net: 424.16,
    vatRate: 0.2,
    vat: 84.83,
    gross: 508.99,
  },
  evidence: {
    complete: true,
    requiredViews: [
      { id: "rv-c1", label: "Damage area — close", status: "present" },
      { id: "rv-c2", label: "Damage area — mid distance", status: "present" },
      { id: "rv-c3", label: "Full vehicle elevation", status: "present" },
      { id: "rv-c4", label: "Adjacent panels", status: "present" },
    ],
    uncoveredAreas: [],
  },
  blockingConditions: [],
  routing: {
    outcome: "straight-through",
    reason: "",
    evaluations: [],
    confidenceOverridden: false,
  },
  summary: [
    "Front bumper cover shows a shallow scuff with minor deformation across approximately 15cm on the lower left, consistent with a low-speed impact against a fixed object.",
    "Substrate is intact and the deformation is within SMART repair tolerance, so the panel is assessed as repairable rather than requiring replacement.",
    "Lower grille surround is abraded through the finish and is not economically refinishable; replacement is recommended.",
    "No structural indicators, no airbag deployment, and no evidence of damage to adjacent panels. Reported circumstances are consistent with the observed damage pattern.",
    "Eligible for straight-through settlement under the current routing policy.",
  ],
  pipeline: completePipeline(
    [1200, 3400, 9800, 1100, 800, 300],
    [
      "3 images received · HEIC · all within size limits",
      "3 of 3 images usable · 1 lighting warning, not disqualifying",
      "3 panels assessed · 2 with damage, 1 nil",
      "Lowest line 91% · all lines at or above threshold",
      "6 cost lines retrieved · cost DB v2026.07-SE",
      "Straight-through · no blocking conditions",
    ],
  ),
  audit: [
    {
      id: "ae-c1",
      type: "images-uploaded",
      at: "2026-08-03T09:14:22Z",
      actor: "H. Whitfield",
      actorRole: "Policyholder",
      summary: "3 images uploaded via policyholder portal",
      detail: "IMG_4471.HEIC, IMG_4472.HEIC, IMG_4473.HEIC",
    },
    {
      id: "ae-c2",
      type: "quality-validated",
      at: "2026-08-03T09:14:26Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Image quality validation passed — 3 of 3 images usable",
      detail:
        "IMG_4473 flagged for uneven lighting but retained; contrast sufficient for panel identification.",
      meta: { "Quality model": "cs-quality-1.4.0" },
    },
    {
      id: "ae-c3",
      type: "assessment-generated",
      at: "2026-08-03T09:14:36Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "AI completed assessment — 3 panels assessed, 6 cost lines retrieved",
      detail: "Time to first estimate: 16.6s",
      meta: {
        "Vision model": "cs-vision-2.3.1",
        "Cost database": "v2026.07-SE",
        "Lowest line confidence": "91%",
      },
    },
    {
      id: "ae-c4",
      type: "routing-applied",
      at: "2026-08-03T09:14:37Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Routing policy applied — Ready for approval",
      detail:
        "All lines at or above the 90% confidence threshold; £508.99 within the £1,500 straight-through value limit; evidence complete.",
      meta: {
        "Policy version": "policy-2026.07",
        "Confidence threshold": "90%",
        "Value limit": "£1,500.00",
      },
    },
  ],
  modelVersion: "cs-vision-2.3.1",
  costDatabaseVersion: "v2026.07-SE",
  assessmentBlocked: false,
  timeToFirstEstimateMs: 16600,
  segmentAccuracyFloorMet: true,
};

/* ────────────────────────────────────────────────────────────────────────────
   CLM-88407 · Tesla Model Y · structural indicators · senior adjuster
   ──────────────────────────────────────────────────────────────────────────── */

const teslaImages: ClaimImage[] = [
  {
    id: "img-t1",
    url: IMG.teslaFront,
    view: "Front three-quarter left — full frontal damage",
    capturedAt: "2026-08-02T20:14:11Z",
    fileName: "PXL_20260802_201411.jpg",
    sizeKb: 4218,
    dimensions: "4080 × 3072",
    quality: { ...allPass, lighting: "warn" },
    excluded: false,
  },
  {
    id: "img-t2",
    url: IMG.teslaBay,
    view: "Bonnet and upper front structure — close",
    capturedAt: "2026-08-02T20:14:48Z",
    fileName: "PXL_20260802_201448.jpg",
    sizeKb: 3902,
    dimensions: "4080 × 3072",
    quality: allPass,
    excluded: false,
  },
  {
    id: "img-t3",
    url: IMG.teslaSide,
    view: "Left side profile — front wing and door edge",
    capturedAt: "2026-08-02T20:15:19Z",
    fileName: "PXL_20260802_201519.jpg",
    sizeKb: 3655,
    dimensions: "4080 × 3072",
    quality: { ...allPass, blur: "warn", lighting: "warn" },
    excluded: false,
  },
];

const tesla: Claim = {
  id: "clm-88407",
  reference: "CLM-88407",
  status: "escalated",
  customer: "D. Marchetti",
  policyNumber: "MP-3390-114",
  vehicle: {
    make: "Tesla",
    model: "Model Y",
    variant: "Long Range AWD",
    year: 2023,
    registrationMasked: "•• •• PTV",
    vinMasked: "XP7••••••••31884",
    mileage: 21470,
    valueBand: "Over £35k",
    ageBand: "0–3 years",
    marketValue: 38900,
  },
  incidentDate: "2026-08-02T19:55:00Z",
  reportedDate: "2026-08-02T20:22:00Z",
  incidentType: "Frontal collision — third party involved",
  circumstances:
    "Policyholder reports a frontal collision with a third-party vehicle at a junction in wet conditions, stated impact speed approximately 30mph. Vehicle recovered from the scene. Airbag deployment reported by the policyholder.",
  assignedTo: "M. Okonkwo",
  assignedRole: "Senior adjuster",
  images: teslaImages,
  damageLines: [
    {
      id: "dl-t1",
      panel: "Front bumper cover and lower fascia",
      damage: "Crush deformation, cover detached at left mount",
      severity: "Severe",
      recommendation: "Replace",
      confidence: 0.97,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "High",
        similarHistoricalClaims: 1204,
        missingEvidence: "None",
        routingConsequence:
          "Above the 90% threshold, but this claim carries blocking conditions. Confidence cannot route it away from senior adjuster review.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-t1", "img-t2"],
    },
    {
      id: "dl-t2",
      panel: "Left headlamp assembly",
      damage: "Lens fractured, housing displaced from mounting",
      severity: "Severe",
      recommendation: "Replace",
      confidence: 0.95,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "High",
        similarHistoricalClaims: 986,
        missingEvidence: "None",
        routingConsequence:
          "Above threshold. High-value part; the cost line is retrieved from the pricing database and is not model-derived.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-t1"],
    },
    {
      id: "dl-t3",
      panel: "Bonnet",
      damage: "Buckled with rearward crease toward cowl",
      severity: "Heavy",
      recommendation: "Replace",
      confidence: 0.89,
      confidenceBasis: {
        imageQuality: "High",
        classificationConsistency: "Medium",
        similarHistoricalClaims: 742,
        missingEvidence: "Under-bonnet view not supplied",
        routingConsequence:
          "Below the 90% threshold. The rearward crease direction is consistent with load transferred through the front structure, which is why the structural indicator was raised.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-t2"],
    },
    {
      id: "dl-t4",
      panel: "Front-left wing",
      damage: "Deformation with panel-gap misalignment at door edge",
      severity: "Heavy",
      recommendation: "Replace",
      confidence: 0.84,
      confidenceBasis: {
        imageQuality: "Medium",
        classificationConsistency: "Medium",
        similarHistoricalClaims: 518,
        missingEvidence: "Door shut-line close-up not supplied",
        routingConsequence:
          "Below the 90% threshold. Panel-gap misalignment at the A-pillar cannot be distinguished from shell deformation without measurement, so this line is flagged for the adjuster.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-t3", "img-t1"],
    },
    {
      id: "dl-t5",
      panel: "Front upper structural rail / radiator support",
      damage: "Suspected deformation — visible through bonnet gap",
      severity: "Severe",
      recommendation: "Assess on strip-down",
      confidence: 0.71,
      confidenceBasis: {
        imageQuality: "Medium",
        classificationConsistency: "Low",
        similarHistoricalClaims: 213,
        missingEvidence: "No strip-down or under-bonnet imagery",
        routingConsequence:
          "Well below threshold and below the 75% minimum line confidence. Structural assessment cannot be made from photographs — this line exists to raise the blocking condition, not to price the repair.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-t2"],
      blockingCondition:
        "Suspected structural deformation of a load-bearing member — photographic assessment is not sufficient.",
    },
  ],
  costLines: [
    {
      id: "cl-t1",
      damageLineId: "dl-t1",
      panel: "Front bumper cover",
      action: "Front fascia assembly",
      category: "Part",
      reference: "1494210-00-D",
      quantity: 1,
      amount: 1042.0,
      source: "repair-cost-database",
      basis: "OEM part 1494210-00-D · list £1,157.78 less 10% insurer discount agreement",
    },
    {
      id: "cl-t2",
      damageLineId: "dl-t2",
      panel: "Left headlamp assembly",
      action: "Headlamp assembly, LH matrix LED",
      category: "Part",
      reference: "1650669-00-C",
      quantity: 1,
      amount: 1486.5,
      source: "repair-cost-database",
      basis: "OEM part 1650669-00-C · list £1,651.67 less 10% insurer discount agreement",
    },
    {
      id: "cl-t3",
      damageLineId: "dl-t3",
      panel: "Bonnet",
      action: "Bonnet panel, aluminium",
      category: "Part",
      reference: "1493222-S0-A",
      quantity: 1,
      amount: 812.75,
      source: "repair-cost-database",
      basis: "OEM part 1493222-S0-A · list £902.94 less 10% insurer discount agreement",
    },
    {
      id: "cl-t4",
      damageLineId: "dl-t4",
      panel: "Front-left wing",
      action: "Front wing panel, LH",
      category: "Part",
      reference: "1084460-S0-E",
      quantity: 1,
      amount: 428.3,
      source: "repair-cost-database",
      basis: "OEM part 1084460-S0-E · list £475.89 less 10% insurer discount agreement",
    },
    {
      id: "cl-t5",
      damageLineId: "dl-t1",
      panel: "Front end",
      action: "Strip and rebuild front end",
      category: "Labour",
      reference: "LT-FRT-SR-8.6",
      quantity: 1,
      hours: 8.6,
      rate: 58,
      amount: 498.8,
      source: "repair-cost-database",
      basis: "Labour time LT-FRT-SR-8.6 · 8.6 hrs at £58.00/hr",
    },
    {
      id: "cl-t6",
      damageLineId: "dl-t4",
      panel: "Front-left wing",
      action: "Wing replacement — remove, align, refit",
      category: "Labour",
      reference: "LT-WNG-REP-4.2",
      quantity: 1,
      hours: 4.2,
      rate: 58,
      amount: 243.6,
      source: "repair-cost-database",
      basis: "Labour time LT-WNG-REP-4.2 · 4.2 hrs at £58.00/hr",
    },
    {
      id: "cl-t7",
      damageLineId: "dl-t5",
      panel: "Front structure",
      action: "Jig measurement and alignment check",
      category: "Labour",
      reference: "LT-STR-JIG-3.0",
      quantity: 1,
      hours: 3.0,
      rate: 58,
      amount: 174.0,
      source: "repair-cost-database",
      basis: "Labour time LT-STR-JIG-3.0 · 3.0 hrs at £58.00/hr · provisional pending strip-down",
    },
    {
      id: "cl-t8",
      damageLineId: "dl-t3",
      panel: "Bonnet, wing, bumper",
      action: "Refinish — three panels, pearl white multi-coat",
      category: "Paint",
      reference: "PT-3S-3P-9.4",
      quantity: 1,
      hours: 9.4,
      rate: 54,
      amount: 507.6,
      source: "repair-cost-database",
      basis: "Paint time PT-3S-3P-9.4 · 9.4 hrs at £54.00/hr · multi-coat uplift applied",
    },
    {
      id: "cl-t9",
      damageLineId: "dl-t3",
      panel: "Bonnet, wing, bumper",
      action: "Paint materials — pearl white PPSW",
      category: "Paint",
      reference: "PM-PRL-PPSW",
      quantity: 1,
      amount: 342.8,
      source: "repair-cost-database",
      basis: "Materials schedule PM-PRL-PPSW · pearl multi-coat, 3 panel equivalent",
    },
    {
      id: "cl-t10",
      damageLineId: "dl-t1",
      panel: "Whole vehicle",
      action: "ADAS recalibration — forward camera and radar",
      category: "Labour",
      reference: "LT-ADAS-CAL-2.0",
      quantity: 1,
      hours: 2.0,
      rate: 58,
      amount: 116.0,
      source: "repair-cost-database",
      basis: "Labour time LT-ADAS-CAL-2.0 · mandatory after front-end structural work",
    },
    {
      id: "cl-t11",
      damageLineId: "dl-t1",
      panel: "Whole vehicle",
      action: "Consumables, masking and waste",
      category: "Consumables",
      reference: "CN-MAJ-01",
      quantity: 1,
      amount: 74.0,
      source: "repair-cost-database",
      basis: "Consumables allowance CN-MAJ-01 · major repair event",
    },
  ],
  totals: {
    parts: 3769.55,
    labour: 1032.4,
    paint: 850.4,
    consumables: 74.0,
    net: 5726.35,
    vatRate: 0.2,
    vat: 1145.27,
    gross: 6871.62,
  },
  evidence: {
    complete: true,
    requiredViews: [
      { id: "rv-t1", label: "Damage area — close", status: "present" },
      { id: "rv-t2", label: "Damage area — mid distance", status: "present" },
      { id: "rv-t3", label: "Full vehicle elevation", status: "present" },
      { id: "rv-t4", label: "Adjacent panels", status: "present" },
      {
        id: "rv-t5",
        label: "Under-bonnet / engine bay",
        status: "insufficient",
        note: "Front structure visible only through the bonnet gap. Sufficient to raise a structural indicator, not to price the repair.",
      },
    ],
    uncoveredAreas: ["Front upper rail — direct view", "A-pillar shut-line measurement"],
  },
  blockingConditions: [
    {
      id: "bc-t1",
      type: "structural",
      label: "Suspected structural damage",
      detail:
        "Bonnet crease direction and visible deformation of the upper front rail indicate load transferred into a load-bearing member. Structural integrity cannot be determined photographically and requires jig measurement on strip-down.",
      triggeredBy: "Front upper structural rail / radiator support (line 5)",
    },
    {
      id: "bc-t2",
      type: "total-loss",
      label: "Total-loss risk indicator",
      detail:
        "Provisional estimate of £6,871.62 is 17.7% of the £38,900 market value. Confirmed structural repair would likely carry the claim past the 60% write-off threshold once supplements are included.",
      triggeredBy: "Estimate-to-value ratio with structural indicator present",
    },
  ],
  routing: { outcome: "senior-adjuster", reason: "", evaluations: [], confidenceOverridden: false },
  summary: [
    "Front bumper cover exhibits severe crush deformation and has detached at the left mounting; replacement is required.",
    "Left headlamp assembly lens is fractured and the housing is displaced from its mounting bracket.",
    "Bonnet is buckled with a crease propagating rearward toward the cowl, a pattern consistent with load transferred through the front structure rather than confined to the outer panel.",
    "Deformation of the front upper rail is visible through the bonnet gap. Structural integrity cannot be determined from photographs and requires jig measurement on strip-down.",
    "Panel-gap misalignment at the front-left door edge may indicate shell deformation and cannot be distinguished from wing damage without measurement.",
    "Routed to senior adjuster. Two blocking conditions are present and confidence does not override them; the estimate below is provisional and should not be authorised before strip-down.",
  ],
  pipeline: completePipeline(
    [1400, 4100, 14200, 1300, 1100, 400],
    [
      "3 images received · JPEG · all within size limits",
      "3 of 3 images usable · 2 lighting warnings, 1 blur warning",
      "5 panels assessed · 4 with damage, 1 suspected structural",
      "Lowest line 71% · 3 lines below threshold",
      "11 cost lines retrieved · cost DB v2026.07-SE",
      "Senior adjuster · 2 blocking conditions",
    ],
  ),
  audit: [
    {
      id: "ae-t1",
      type: "images-uploaded",
      at: "2026-08-02T20:24:08Z",
      actor: "D. Marchetti",
      actorRole: "Policyholder",
      summary: "3 images uploaded via policyholder portal",
      detail: "PXL_20260802_201411.jpg, PXL_20260802_201448.jpg, PXL_20260802_201519.jpg",
    },
    {
      id: "ae-t2",
      type: "quality-validated",
      at: "2026-08-02T20:24:13Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Image quality validation passed — 3 of 3 images usable",
      detail:
        "Low-light warnings on two images and a blur warning on the side profile. All retained; panel identification unaffected.",
      meta: { "Quality model": "cs-quality-1.4.0" },
    },
    {
      id: "ae-t3",
      type: "assessment-generated",
      at: "2026-08-02T20:24:31Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Assessment generated — 5 panels assessed, 11 cost lines retrieved",
      detail: "Time to first estimate: 22.5s",
      meta: {
        "Vision model": "cs-vision-2.3.1",
        "Cost database": "v2026.07-SE",
        "Lowest line confidence": "71%",
      },
    },
    {
      id: "ae-t4",
      type: "evidence-flagged",
      at: "2026-08-02T20:24:32Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Under-bonnet view flagged as insufficient for structural pricing",
      detail:
        "Front structure visible only through the bonnet gap. Sufficient to raise a structural indicator; not sufficient to price the repair.",
    },
    {
      id: "ae-t5",
      type: "routing-applied",
      at: "2026-08-02T20:24:33Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Escalated to senior adjuster — 2 blocking conditions",
      detail:
        "Suspected structural damage and total-loss risk indicator. Blocking conditions force escalation regardless of confidence.",
      meta: {
        "Policy version": "policy-2026.07",
        "Confidence threshold": "90%",
        "Senior adjuster limit": "£7,500.00",
        "Blocking conditions": "structural; total-loss",
      },
    },
    {
      id: "ae-t6",
      type: "note-added",
      at: "2026-08-03T08:12:00Z",
      actor: "M. Okonkwo",
      actorRole: "Senior adjuster",
      summary: "Note added — engineer inspection requested",
      detail:
        "Provisional estimate not to be authorised. Vehicle to be jig-measured at approved structural centre before any authorisation. Policyholder advised of likely 5-working-day assessment window.",
    },
  ],
  modelVersion: "cs-vision-2.3.1",
  costDatabaseVersion: "v2026.07-SE",
  assessmentBlocked: false,
  timeToFirstEstimateMs: 22500,
  segmentAccuracyFloorMet: true,
};

/* ────────────────────────────────────────────────────────────────────────────
   CLM-88433 · BMW 3 Series · missing evidence · agent review, assessment blocked
   ──────────────────────────────────────────────────────────────────────────── */

const bmwImages: ClaimImage[] = [
  {
    id: "img-b1",
    url: IMG.bmwRear,
    view: "Rear three-quarter right — quarter panel",
    capturedAt: "2026-08-03T11:41:52Z",
    fileName: "image_00341.jpg",
    sizeKb: 2210,
    dimensions: "3024 × 2268",
    quality: { lighting: "warn", resolution: "pass", blur: "pass", obstruction: "pass" },
    excluded: false,
  },
  {
    id: "img-b2",
    url: IMG.bmwBlur,
    view: "Rear elevation — attempted",
    capturedAt: "2026-08-03T11:42:20Z",
    fileName: "image_00342.jpg",
    sizeKb: 1804,
    dimensions: "3024 × 2268",
    quality: {
      lighting: "fail",
      resolution: "pass",
      blur: "fail",
      obstruction: "fail",
      exclusionReason:
        "Motion blur beyond usable threshold, underexposed shadow detail, and foreground obstruction across 22% of the frame. Excluded from assessment.",
    },
    excluded: true,
  },
];

const bmw: Claim = {
  id: "clm-88433",
  reference: "CLM-88433",
  status: "photos-requested",
  customer: "S. Nakamura",
  policyNumber: "MP-5512-407",
  vehicle: {
    make: "BMW",
    model: "3 Series",
    variant: "320i M Sport",
    year: 2020,
    registrationMasked: "•• •• LRD",
    vinMasked: "WBA••••••••55031",
    mileage: 34980,
    valueBand: "£15k–£35k",
    ageBand: "4–7 years",
    marketValue: 19750,
  },
  incidentDate: "2026-08-03T10:20:00Z",
  reportedDate: "2026-08-03T11:38:00Z",
  incidentType: "Car park impact — third party unidentified",
  circumstances:
    "Policyholder returned to the vehicle in a multi-storey car park and found damage to the rear-right quarter panel. No third party identified and no witness details available. Policyholder reports no knowledge of when the damage occurred.",
  assignedTo: "R. Adeyemi",
  assignedRole: "Claims agent",
  images: bmwImages,
  damageLines: [
    {
      id: "dl-b1",
      panel: "Rear-right quarter panel",
      damage: "Dent with paint transfer, approx. 30cm",
      severity: "Medium",
      recommendation: "Repair",
      confidence: 0.82,
      confidenceBasis: {
        imageQuality: "Medium",
        classificationConsistency: "Medium",
        similarHistoricalClaims: 1642,
        missingEvidence: "Rear elevation, right side profile",
        routingConsequence:
          "Below the 90% threshold. Only one usable image covers this panel, and mixed car-park lighting reduces confidence in the depth estimate. No estimate is presented while required views are missing.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-b1"],
    },
    {
      id: "dl-b2",
      panel: "Rear bumper — right corner",
      damage: "Possible scuff — cannot be confirmed",
      severity: "Light",
      recommendation: "Assess on strip-down",
      confidence: 0.54,
      confidenceBasis: {
        imageQuality: "Low",
        classificationConsistency: "Low",
        similarHistoricalClaims: 97,
        missingEvidence: "Rear elevation (only supplied image excluded at quality validation)",
        routingConsequence:
          "Far below the 75% minimum line confidence. The single image covering this area was excluded by quality validation, so this line is an inference from an adjacent view and should not be relied on.",
      },
      source: "vision-model",
      evidenceImageIds: ["img-b1"],
    },
  ],
  costLines: [],
  totals: {
    parts: 0,
    labour: 0,
    paint: 0,
    consumables: 0,
    net: 0,
    vatRate: 0.2,
    vat: 0,
    gross: 0,
  },
  evidence: {
    complete: false,
    requiredViews: [
      { id: "rv-b1", label: "Damage area — close", status: "present" },
      {
        id: "rv-b2",
        label: "Rear elevation — full",
        status: "missing",
        note: "The only supplied rear elevation was excluded at quality validation (motion blur, obstruction).",
      },
      {
        id: "rv-b3",
        label: "Right side profile",
        status: "missing",
        note: "Required to establish the extent of the dent along the quarter panel and to rule out door damage.",
      },
      {
        id: "rv-b4",
        label: "Full vehicle elevation",
        status: "missing",
        note: "Required to confirm vehicle identity against the policy and to rule out unrelated damage.",
      },
      { id: "rv-b5", label: "Adjacent panels", status: "present" },
    ],
    uncoveredAreas: [
      "Rear bumper — full width",
      "Right rear door and shut-line",
      "Rear light cluster",
    ],
  },
  blockingConditions: [],
  routing: { outcome: "agent-review", reason: "", evaluations: [], confidenceOverridden: false },
  summary: [
    "Rear-right quarter panel shows a dent of approximately 30cm with paint transfer, consistent with contact from an adjacent vehicle door or trolley.",
    "Assessment is incomplete. Three of five required views are missing, including the rear elevation — the only rear image supplied was excluded at quality validation for motion blur and foreground obstruction.",
    "The rear bumper corner cannot be assessed from the available imagery. The line shown is an inference from an adjacent view at 54% confidence and should not be treated as a finding.",
    "No estimate has been produced. Producing one from this evidence would generate a figure that looks authoritative but is not supported by the images.",
    "Recommended action: request the three missing views from the policyholder before any estimate is generated.",
  ],
  pipeline: [
    {
      id: "intake",
      label: "Policyholder images",
      sublabel: "received · validated format",
      status: "complete",
      durationMs: 1100,
      detail: "2 images received · JPEG · all within size limits",
    },
    {
      id: "quality",
      label: "Image quality check",
      sublabel: "blur · light · obstruction",
      status: "complete",
      durationMs: 2900,
      detail: "1 of 2 images usable · image_00342 excluded (blur, lighting, obstruction)",
    },
    {
      id: "vision",
      label: "Vision assessment",
      sublabel: "panel · damage · severity",
      status: "complete",
      durationMs: 7600,
      detail: "2 panels assessed from 1 usable image",
    },
    {
      id: "confidence",
      label: "Confidence",
      sublabel: "calibrated, per line",
      status: "complete",
      durationMs: 900,
      detail: "Lowest line 54% · both lines below threshold",
    },
    {
      id: "costing",
      label: "Deterministic costing",
      sublabel: "repair cost database lookup",
      status: "blocked",
      durationMs: 0,
      detail: "Not run — evidence sufficiency check failed. No cost lines retrieved.",
    },
    {
      id: "routing",
      label: "Routing policy",
      sublabel: "thresholds · limits · blocking",
      status: "complete",
      durationMs: 300,
      detail: "Agent review · evidence incomplete",
    },
  ],
  audit: [
    {
      id: "ae-b1",
      type: "images-uploaded",
      at: "2026-08-03T11:43:10Z",
      actor: "S. Nakamura",
      actorRole: "Policyholder",
      summary: "2 images uploaded via policyholder portal",
      detail: "image_00341.jpg, image_00342.jpg",
    },
    {
      id: "ae-b2",
      type: "quality-validated",
      at: "2026-08-03T11:43:14Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Image quality validation — 1 of 2 images usable, 1 excluded",
      detail:
        "image_00342.jpg excluded: motion blur beyond usable threshold, underexposed shadow detail, foreground obstruction across 22% of frame.",
      meta: { "Quality model": "cs-quality-1.4.0" },
    },
    {
      id: "ae-b3",
      type: "assessment-generated",
      at: "2026-08-03T11:43:23Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Partial assessment generated — 2 panels, no estimate produced",
      detail: "Costing stage not run. Time to partial assessment: 12.5s",
      meta: {
        "Vision model": "cs-vision-2.3.1",
        "Lowest line confidence": "54%",
      },
    },
    {
      id: "ae-b4",
      type: "evidence-flagged",
      at: "2026-08-03T11:43:24Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Assessment blocked — 3 of 5 required views missing",
      detail:
        "Missing rear elevation, right side profile, full vehicle elevation. Deterministic costing suppressed rather than producing an unsupported figure.",
    },
    {
      id: "ae-b5",
      type: "routing-applied",
      at: "2026-08-03T11:43:25Z",
      actor: "ClaimSight",
      actorRole: "System",
      summary: "Routed to agent review — evidence incomplete",
      detail: "No estimate can be authorised until the missing views are supplied.",
      meta: {
        "Policy version": "policy-2026.07",
        "Confidence threshold": "90%",
      },
    },
    {
      id: "ae-b6",
      type: "photos-requested",
      at: "2026-08-03T12:05:41Z",
      actor: "R. Adeyemi",
      actorRole: "Claims agent",
      summary: "Additional photographs requested from policyholder",
      detail:
        "Requested: rear elevation (full width), right side profile, full vehicle elevation. Guidance note sent with framing instructions and a request to photograph in daylight outside the car park.",
    },
  ],
  modelVersion: "cs-vision-2.3.1",
  costDatabaseVersion: "v2026.07-SE",
  assessmentBlocked: true,
  assessmentBlockedReason:
    "Unable to assess. Rear elevation and right side profile are not visible in any usable image. Please upload additional images.",
  timeToFirstEstimateMs: null,
  segmentAccuracyFloorMet: true,
};

/* ────────────────────────────────────────────────────────────────────────────
   Secondary claims — dashboard volume. Not individually navigable in depth.
   ──────────────────────────────────────────────────────────────────────────── */

function slimClaim(input: {
  reference: string;
  status: Claim["status"];
  customer: string;
  make: string;
  model: string;
  variant: string;
  year: number;
  reg: string;
  marketValue: number;
  valueBand: Claim["vehicle"]["valueBand"];
  ageBand: Claim["vehicle"]["ageBand"];
  gross: number;
  lowestConfidence: number;
  outcome: Claim["routing"]["outcome"];
  assignedTo: string;
  assignedRole: Claim["assignedRole"];
  reportedDate: string;
  incidentType: string;
  lineCount: number;
  segmentFloorMet?: boolean;
  blocking?: Claim["blockingConditions"];
  evidenceComplete?: boolean;
}): Claim {
  const net = Math.round((input.gross / 1.2) * 100) / 100;
  const lines = Array.from({ length: input.lineCount }, (_, i) => ({
    id: `${input.reference}-dl-${i + 1}`,
    panel: ["Front bumper cover", "Rear bumper cover", "Left front door", "Bonnet", "Tailgate"][i % 5],
    damage: ["Scuff", "Dent", "Crease", "Abrasion", "Cracked"][i % 5],
    severity: (["Light", "Medium", "Heavy"] as const)[i % 3],
    recommendation: (["Repair", "Replace", "Refinish"] as const)[i % 3],
    confidence:
      i === 0
        ? input.lowestConfidence
        : Math.min(0.98, input.lowestConfidence + 0.04 * i),
    confidenceBasis: {
      imageQuality: "High" as const,
      classificationConsistency: "High" as const,
      similarHistoricalClaims: 900 + i * 311,
      missingEvidence: "None",
      routingConsequence:
        "Evaluated against the current routing policy alongside every other line on this claim.",
    },
    source: "vision-model" as const,
    evidenceImageIds: [],
  }));
  return {
    id: input.reference.toLowerCase(),
    reference: input.reference,
    status: input.status,
    customer: input.customer,
    policyNumber: `MP-${input.reference.slice(4)}-000`,
    vehicle: {
      make: input.make,
      model: input.model,
      variant: input.variant,
      year: input.year,
      registrationMasked: input.reg,
      vinMasked: "•••••••••••••••",
      mileage: 30000,
      valueBand: input.valueBand,
      ageBand: input.ageBand,
      marketValue: input.marketValue,
    },
    incidentDate: input.reportedDate,
    reportedDate: input.reportedDate,
    incidentType: input.incidentType,
    circumstances: "Full circumstances recorded at first notification of loss.",
    assignedTo: input.assignedTo,
    assignedRole: input.assignedRole,
    images: [],
    damageLines: lines,
    costLines: [],
    totals: {
      parts: 0,
      labour: 0,
      paint: 0,
      consumables: 0,
      net,
      vatRate: 0.2,
      vat: Math.round(net * 0.2 * 100) / 100,
      gross: input.gross,
    },
    evidence: {
      complete: input.evidenceComplete ?? true,
      requiredViews: [
        { id: "rv-1", label: "Damage area — close", status: "present" },
        {
          id: "rv-2",
          label: "Full vehicle elevation",
          status: (input.evidenceComplete ?? true) ? "present" : "missing",
        },
      ],
      uncoveredAreas: [],
    },
    blockingConditions: input.blocking ?? [],
    routing: { outcome: input.outcome, reason: "", evaluations: [], confidenceOverridden: false },
    summary: [],
    pipeline: [],
    audit: [],
    modelVersion: "cs-vision-2.3.1",
    costDatabaseVersion: "v2026.07-SE",
    assessmentBlocked: false,
    timeToFirstEstimateMs: 18000,
    segmentAccuracyFloorMet: input.segmentFloorMet ?? true,
  };
}

const secondary: Claim[] = [
  slimClaim({
    reference: "CLM-88418",
    status: "authorised",
    customer: "A. Brennan",
    make: "Vauxhall",
    model: "Corsa",
    variant: "1.2 Turbo SRi",
    year: 2021,
    reg: "•• •• HTM",
    marketValue: 11200,
    valueBand: "£5k–£15k",
    ageBand: "4–7 years",
    gross: 412.8,
    lowestConfidence: 0.94,
    outcome: "straight-through",
    assignedTo: "R. Adeyemi",
    assignedRole: "Claims agent",
    reportedDate: "2026-08-03T08:02:00Z",
    incidentType: "Low-speed impact — stationary object",
    lineCount: 2,
  }),
  slimClaim({
    reference: "CLM-88425",
    status: "pending-review",
    customer: "P. Osei",
    make: "Ford",
    model: "Kuga",
    variant: "2.5 PHEV ST-Line",
    year: 2022,
    reg: "•• •• WRB",
    marketValue: 24300,
    valueBand: "£15k–£35k",
    ageBand: "0–3 years",
    // Deliberately sits just below the straight-through value limit so that
    // confidence is the *only* binding constraint on this claim. Lowering the
    // threshold on /policy moves it into straight-through — which is what makes
    // "Operations owns the thresholds" demonstrable rather than merely asserted.
    gross: 1184.55,
    lowestConfidence: 0.86,
    outcome: "agent-review",
    assignedTo: "R. Adeyemi",
    assignedRole: "Claims agent",
    reportedDate: "2026-08-03T10:14:00Z",
    incidentType: "Side impact — third party involved",
    lineCount: 4,
  }),
  slimClaim({
    reference: "CLM-88429",
    status: "pending-review",
    customer: "L. Kowalczyk",
    make: "Nissan",
    model: "Qashqai",
    variant: "1.3 DIG-T Acenta",
    year: 2018,
    reg: "•• •• JDS",
    marketValue: 9850,
    valueBand: "£5k–£15k",
    ageBand: "8+ years",
    gross: 1342.9,
    lowestConfidence: 0.92,
    outcome: "agent-review",
    assignedTo: "T. Iyer",
    assignedRole: "Claims agent",
    reportedDate: "2026-08-03T10:51:00Z",
    incidentType: "Rear-end impact — third party involved",
    lineCount: 3,
    segmentFloorMet: false,
  }),
  slimClaim({
    reference: "CLM-88396",
    status: "escalated",
    customer: "G. Fairbairn",
    make: "Land Rover",
    model: "Discovery Sport",
    variant: "2.0 D180 HSE",
    year: 2021,
    reg: "•• •• NCP",
    marketValue: 31400,
    valueBand: "£15k–£35k",
    ageBand: "4–7 years",
    gross: 9847.2,
    lowestConfidence: 0.93,
    outcome: "senior-adjuster",
    assignedTo: "M. Okonkwo",
    assignedRole: "Senior adjuster",
    reportedDate: "2026-08-02T16:30:00Z",
    incidentType: "Frontal collision — third party involved",
    lineCount: 5,
    blocking: [
      {
        id: "bc-x1",
        type: "value-limit",
        label: "Above senior adjuster value limit",
        detail:
          "Estimate of £9,847.20 exceeds the £7,500 senior adjuster value limit set by Claims Operations.",
        triggeredBy: "Estimate total",
      },
    ],
  }),
  slimClaim({
    reference: "CLM-88431",
    status: "escalated",
    customer: "N. Duarte",
    make: "Audi",
    model: "A4",
    variant: "40 TFSI S line",
    year: 2022,
    reg: "•• •• QVL",
    marketValue: 28600,
    valueBand: "£15k–£35k",
    ageBand: "0–3 years",
    gross: 3218.4,
    lowestConfidence: 0.95,
    outcome: "senior-adjuster",
    assignedTo: "M. Okonkwo",
    assignedRole: "Senior adjuster",
    reportedDate: "2026-08-03T09:47:00Z",
    incidentType: "Single-vehicle incident — no third party",
    lineCount: 4,
    blocking: [
      {
        id: "bc-x2",
        type: "fraud-signal",
        label: "Fraud signal raised",
        detail:
          "Third claim on this policy within 11 months, all single-vehicle, all reported within 48 hours of a cover change. Referred to counter-fraud for triage. This signal does not constitute an allegation.",
        triggeredBy: "Counter-fraud referral rule CF-07",
      },
    ],
  }),
  slimClaim({
    reference: "CLM-88436",
    status: "awaiting-evidence",
    customer: "E. Ferreira",
    make: "Kia",
    model: "Sportage",
    variant: "1.6 T-GDi GT-Line",
    year: 2023,
    reg: "•• •• ZBK",
    marketValue: 26100,
    valueBand: "£15k–£35k",
    ageBand: "0–3 years",
    gross: 0,
    lowestConfidence: 0.61,
    outcome: "agent-review",
    assignedTo: "T. Iyer",
    assignedRole: "Claims agent",
    reportedDate: "2026-08-03T13:22:00Z",
    incidentType: "Car park impact — third party unidentified",
    lineCount: 1,
    evidenceComplete: false,
  }),
];

export const CLAIMS: Claim[] = [corolla, tesla, bmw, ...secondary];

/** Claims with a full assessment workspace built out. */
export const DETAILED_CLAIM_IDS = ["clm-88421", "clm-88407", "clm-88433"];

export const AGENTS = [
  { name: "R. Adeyemi", role: "Claims agent" },
  { name: "T. Iyer", role: "Claims agent" },
  { name: "M. Okonkwo", role: "Senior adjuster" },
];

export const CURRENT_USER = { name: "R. Adeyemi", role: "Claims agent", initials: "RA" };
