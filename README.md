# ClaimSight

An AI-assisted motor claims assessment console built for the Scale AI Product Manager take-home exercise.

ClaimSight focuses on the segment of the claims workflow between **photographs submitted** and **repair authorised**—where AI can remove repetitive assessment work while keeping humans accountable for final decisions.

Rather than building an AI damage assessment demo, this prototype demonstrates an operating model for deploying AI safely in production: separating AI assessment from business policy, and business policy from human authorization.

The accompanying PRD is the ground truth for the product thinking; this repository is its implementation.

---

## Running it

```bash
pnpm install
pnpm dev
```

Then open the URL Vite prints (usually `http://localhost:5173`).

For a production build:

```bash
pnpm build
pnpm start
```

No API keys, environment variables or external services are required. All data is local fixtures.

---

## Where to look

| Route | What it demonstrates |
|---|---|
| `/` | Claims queue grouped by **routing outcome** rather than arrival order |
| `/claims/:id` | **Primary claims workspace.** Evidence, assessment, estimate, decision and audit trail |
| `/policy` | **The operating model.** Editable routing policy with live impact on claim routing |
| `/pipeline` | AI assessment → deterministic business logic → human decision |
| `/intake` | Policyholder photograph submission experience |

Three claims are fully modelled:

- **clm-88421** — Straight-through processing
- **clm-88407** — Senior adjuster review (blocking conditions)
- **clm-88433** — Agent review (incomplete evidence)

Six additional summary claims provide realistic operational context for the queue.

---

# Product principles

The prototype is built around five principles.

- **AI performs assessment, not authorization.**
- **Repair costs are deterministic, not LLM-generated.**
- **Confidence is calibrated per observation.**
- **Routing policy is configurable by Operations.**
- **Human corrections become structured feedback for future improvement.**

---

## Two-minute walkthrough

### 1. `/policy`

Drag the confidence threshold from **90% → 85%**.

The **Affected claims** panel identifies exactly which claims move between routing states.

Increase it to **95%** and additional claims leave straight-through processing.

The key idea is that **AI assessment and routing policy are intentionally separate concerns**.

The assessment determines *what happened*.

The routing policy determines *what should happen next*.

This allows Operations to adjust automation behaviour without changing the assessment workflow.

---

### 2. `/claims/clm-88421`

Open the straight-through claim.

Click any confidence value.

Instead of displaying a single opaque percentage, confidence is decomposed into:

- Panel detection
- Damage classification
- Evidence completeness

The popover also explains the routing consequence.

Confidence is always inspectable.

---

### 3. `/claims/clm-88407`

Open a claim with blocking conditions.

Notice that changing confidence thresholds on `/policy` does **not** automate this claim.

Structural damage, fraud indicators and other blocking conditions override confidence.

Confidence and consequence are intentionally treated as independent dimensions.

---

## What is real and what is simulated

### Simulated

The vision assessment itself.

There is no underlying ML model—the assessments are fixtures.

The intended model architecture is documented in **Section 6** of the accompanying PRD.

### Real

Everything surrounding the model.

This is where the product thinking lives.

- The routing policy engine (`lib/policy.ts`) evaluates every claim against the active policy. Routing is derived on every render rather than stored, making policy changes immediately observable throughout the application.
- Blocking conditions are evaluated before confidence and record a `confidenceOverridden` flag whenever they escalate a claim that would otherwise automate.
- The segment accuracy floor from PRD §7 is implemented as an actual routing gate. `clm-88429` is prevented from entering straight-through processing despite exceeding the confidence threshold.
- Repair totals are recomputed from deterministic line items while preserving both the original database value and any human override.
- Every override captures a structured reason code, optional notes and an audit event.

---

## Key decisions

### Repair costs are deterministic, not generative

Every estimate displays a **REPAIR COST DATABASE** provenance chip.

Every assessment displays **AI-ASSISTED**.

The interface deliberately prevents these concerns from blurring because generative models should classify damage—not invent repair prices.

---

### Confidence is per observation

There is intentionally **no overall claim confidence**.

A claim is composed of multiple observations with different uncertainty levels.

Aggregating them into one percentage hides exactly the information the adjuster needs.

---

### Routing policy is operational configuration

`DEFAULT_POLICY` includes:

- Version
- Owner
- Last updated

The boundary between automation and human review represents organisational risk appetite—not model capability.

---

### Consequence outranks confidence

Potential total loss, structural damage and fraud indicators always force escalation regardless of model confidence.

For those claims, the **Approve** action is not rendered.

---

## Project layout

```
client/src/
  lib/policy.ts        Routing engine, thresholds, provenance constants
  lib/types.ts         Domain model
  lib/fixtures.ts      Nine claims, three fully modelled
  contexts/            Live policy state
  pages/               Queue · Workspace · Policy · Pipeline · Intake
  components/          Confidence, provenance and routing primitives

client/public/evidence/
  Placeholder damage images

ideas.md
  Design rationale
```
