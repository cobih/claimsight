# ClaimSight  
  
An AI-assisted motor damage assessment console, built for the Scale AI take-home exercise.  
  
It covers the segment of the claims workflow between *photographs submitted* and *repair authorised* — assessment, triage, and the agent decision. The accompanying PRD is the ground truth for the product thinking; this is its implementation.  

---
  
## Running it  
  
```
pnpm install
pnpm dev

```
  
Then open the URL Vite prints (usually ==http://localhost:5173==).  
  
For a production build:  
  
```
pnpm build
pnpm start

```
  
No API keys, no environment variables, no external services. All data is local fixtures.  

---
  
****Where to look****  

| Route | What it shows |
| ----------- | ---------------------------------------------------------------------- |
| / | Claims queue, grouped by routing outcome rather than arrival order |
| /claims/:id | The main screen. Evidence, assessment, estimate, decision, audit trail |
| /policy | The Operating Model. Editable thresholds with live queue impact |
| /pipeline | Where model judgement ends and deterministic logic begins |
| /intake | What the policyholder sees when submitting photographs |
  
  
Three claims are fully modelled — ==clm-88421== (straight-through), ==clm-88407== (senior adjuster, blocking conditions), ==clm-88433== (agent review, evidence incomplete). Six more are summary-only to give the queue realistic shape.  

---
  
## The two-minute demo  
  
1. **==/policy==** — drag the confidence threshold from 90% down to 85%. The **Affected claims** panel appears and names the specific claim that moves, with a from → to transition. Drag it up to 95% and two claims leave straight-through.  
  
2. This is the point of the product. The model output never changed; only the policy applied to it. Thresholds are owned by Operations, not compiled into the assessment.  
  
3. **==/claims/clm-88421==** — click any confidence figure. It decomposes into panel detection, damage classification, and evidence completeness, then states the routing consequence. A bare percentage is never rendered anywhere in the app.  
  
4. **==/claims/clm-88407==** — a claim with blocking conditions. Note that no threshold on ==/policy== can automate it. Confidence and consequence are independent axes.  

---
  
## What is real and what is simulated  
  
**Simulated.** The vision assessment itself. There is no model behind this — assessments are fixtures. The intended model approach is documented in §6 of the PRD.  
  
**Real.** Everything either side of it, and this is where the product thinking lives:  
  
- The routing policy engine (==lib/policy.ts==) evaluates every claim against a live policy object. Routing is *derived on every render*, never stored — which is what makes the policy page honest rather than decorative.  
- Blocking conditions are checked before confidence, and record a ==confidenceOverridden== flag when they escalate a claim that would otherwise have automated.  
- The segment accuracy floor from PRD §7 is an actual routing gate, not a stated intention. ==clm-88429== is held out of straight-through by it despite 92% confidence.  
- Cost totals are recomputed from line items, with overrides retained alongside the original database value.  
- Every override captures a reason code and a note, and is written to the audit trail.  

---
  
## Key decisions  
  
**Costs are looked up, never generated.** Every cost table carries a ==REPAIR COST DATABASE== provenance chip; every assessment table carries ==AI-ASSISTED==. The interface never lets the two blur, because a generative model producing part prices produces confident, plausible, unverifiable numbers.  
  
**Confidence is per line and always interrogable.** There is deliberately no top-level "claim confidence" field in the type system — ==Claim== has no such property. An aggregate figure hides exactly the line that needs attention.  
  
**Thresholds are configuration.** ==DEFAULT_POLICY== carries a version, an owner, and a last-changed date, because the boundary of automation encodes risk appetite and that is a business decision.  
  
**Consequence outranks confidence.** Total-loss risk, suspected structural damage and fraud signals force escalation regardless of how confident the assessment is. The approve action is not rendered for those claims.  

---
  
## Project layout  
  
```
client/src/
  lib/policy.ts        Routing engine, thresholds, provenance constants
  lib/types.ts         Domain model — the constraints are encoded here
  lib/fixtures.ts      Nine claims, three fully modelled
  contexts/            Live policy state; routing derived from it
  pages/               Queue · Workspace · Policy · Pipeline · Intake
  components/          Primitives (confidence, provenance, routing tags)
client/public/evidence/  Placeholder damage images
ideas.md               Design rationale

```
  
**Note on the evidence images.** These are generated placeholders, not real damage photographs. They exist so the interface is complete and runnable from a clean clone; the assessment logic does not read them.  
