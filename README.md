# Sponsor Growth Center

**RISA Labs Growth APM assignment · Challenge B, Sponsorship Growth · City: Mumbai**

A command center for running a college festival's sponsorship pipeline: a dashboard that measures and diagnoses, a campaign and task manager that executes, and an embedded copilot that answers from the live data and turns an insight into a task after a person confirms.

| Deliverable | Where / Link |
|---|---|
| **Submission PDF (All-in-One)** | [Risalabs_assignment_23b0680_Anand_Shinde.pdf](./Risalabs_assignment_23b0680_Anand_Shinde.pdf) |
| **Part 1: Three-Slide Strategy (PDF)** | [CampusFest Mumbai Sponsorship Growth Strategy.pdf](./CampusFest%20Mumbai%20Sponsorship%20Growth%20Strategy.pdf) |
| **Part 2: Working Product (Live Web App)** | [https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/](https://shindeanand-587.github.io/campusfest-sponsorship-growth-center/) |
| **Part 3: Strategy & Product Ops README** | `README.md` (this document) · [Google Docs Mirror](https://docs.google.com/document/d/1Z_rVYjjjxZDqywr3ZgdVAU_hv82TjR3C/edit?usp=sharing&ouid=104552461823554388127&rtpof=true&sd=true) |
| **Source Presentation (PPTX)** | [Risalabs_assignment_23b0680_Anand_Shinde.pptx](./Risalabs_assignment_23b0680_Anand_Shinde.pptx) |

> **Candidate:** Anand Shinde · Roll: 23b0680 · IIT Bombay Campus Season 2026-27 · RISA Labs Growth APM / Product Operations Assignment

---

## Contents

1. [The 90-second demo](#1-the-90-second-demo)
2. [What the data says](#2-what-the-data-says)
3. [The target model](#3-the-target-model)
4. [Five bets and the RICE matrix](#4-five-bets-and-the-rice-matrix)
5. [Thresholds and the backtest](#5-thresholds-and-the-backtest)
6. [Product architecture](#6-product-architecture)
7. [Data dictionary and schemas](#7-data-dictionary-and-schemas)
8. [The copilot: grounding, guardrails, human in the loop](#8-the-copilot-grounding-guardrails-human-in-the-loop)
9. [Verification](#9-verification)
10. [Setup and local run](#10-setup-and-local-run)
11. [Facts, assumptions and sources](#11-facts-assumptions-and-sources)
12. [Known limitations](#12-known-limitations)
13. [Roadmap](#13-roadmap)
14. [Tools used](#14-tools-used)

---

## 1. The 90-second demo

One complete insight-to-action workflow, with a follow-up and a refusal:

1. Open the app. **Measure** shows ₹19.0L expected cash against a ₹26.5L base target, 24 of 28 partners, and a funnel split into warm and cold channels.
2. In the analyst panel, click **"What should we do about our lagging revenue?"** The copilot ranks four problems from the data and offers a task for each.
3. Click **"Add task: Fast-track follow-up with 8 negotiating sponsors"**, adjust owner or date, **Confirm**. The task appears under **Execute**, linked to the eight deals, and the "at-risk value with a live task" tile moves from ₹0 to ₹7.2L.
4. Type **"Mark Cedar Pantry as confirmed"**, then **Apply**. Every tile, chart, alert and the task card recalculate: 25 partners, ₹20.05L expected cash, 7 negotiating.
5. Ask **"How many deals are in negotiating?"** then **"and for Riya?"** The follow-up keeps the context: 3 deals.
6. Click **"What is our attendee ticket price?"** The copilot declines: it has no ticketing data.
7. Drag the **Snapshot** slider back to 15 March. The whole product shows the pipeline as it stood that day: 17 partners, ₹15.05L.
8. **Data & rules › Restore original dataset** puts everything back.

---

## 2. What the data says

All figures are recomputed from `Sponsor Dataset.xlsx` after dropping import-retry duplicates and taking the latest version of each record. Snapshot: dataset end, 20 April 2025.

### 2.1 Corrections to the working brief

The numbers I started from did not all survive contact with the data. These are the ones that changed.

| Brief said | Data says | Why it matters |
|---|---|---|
| ₹22.4L cash collected | ₹22.4L is **confirmed value**; the field guide says it is "not cash collected". ₹2.4L of it (4 deals) is in-kind, so cash-type value is ₹20.0L | Challenge B is scored on cash collected, so the headline metric has to be modelled, and labelled as modelled |
| 8 negotiating deals, about ₹8.9L | 8 deals, **₹7.2L** proposed | The at-risk figure was overstated by 24% |
| Deal slippage owned by Kabir Shah and Riya Kapoor | Kabir owns **no** opportunities. The 8 deals sit with Riya (4), Meera (2), Nisha (2) | Kabir runs three campaigns and logged 683 of 950 interaction events; he is the capacity to reallocate, not the deal owner |
| Five campaigns | **Six.** Past Conversation Revival also confirmed nothing | It adds 44 touches and 10 opportunities to the cold total |
| Tier 1 deals ₹3.5L to ₹5L | Largest deal is **₹2.0L**; range ₹35k to ₹2.0L, mean ₹93.3k, median ₹92.5k | A ₹3.5L+ title deal has no precedent in the data, so it is not in the model |
| Thresholds of 7 and 12 days | Every deal that progressed left proposal within **5 days** and negotiation within **2**; every loss from negotiation came on **day 6** | The limits are set from history, not round numbers |
| Base 28 and stretch 35 partners | **34 and 42** partners are needed for the same ₹26.5L and ₹35.0L cash | 28 partners at ₹93k, less in-kind and uncollected, is about ₹22L of cash |

### 2.2 The baseline

| Metric | Value |
|---|---|
| Brands identified and contacted | 180 |
| Brands that replied | 109 |
| Brands with a meeting held | 60 |
| Brands qualified (latest status) | 60, against a revised goal of 55 |
| Opportunities opened | 58, across 57 brands |
| Reached proposal / negotiation | 46 / 39 |
| Confirmed partnerships | **24**, against a revised goal of 28 |
| Confirmed value | **₹22,40,000** |
| of which cash-type / in-kind | ₹20,00,000 (20 deals) / ₹2,40,000 (4 deals) |
| Open pipeline | 26 deals, ₹14.4L proposed (negotiating 8 · ₹7.2L, proposal 6 · ₹3.3L, contacted 6 · ₹2.4L, prospecting 6 · ₹1.5L) |
| Lost / withdrawn | 7 / 1 (the withdrawn deal had been confirmed) |
| Median opportunity-to-confirmed | 10.1 days (longest 13.1); first touch to opportunity is a further 6 days |

### 2.3 Campaign unit economics

| Campaign | Group | First touches | Brands | Met | Qualified | Opps | Won / closed | Confirmed | Avg deal |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Warm Partner Introductions | warm | 9 | 8 | 8 | 8 | 9 | 8 / 9 | ₹7.85L | ₹98.1k |
| Creator Network Referrals | warm | 21 | 19 | 15 | 15 | 9 | 9 / 9 | ₹7.85L | ₹87.2k |
| Partner Interest Form | warm | 18 | 17 | 13 | 13 | 7 | 7 / 7 | ₹6.70L | ₹95.7k |
| Brand Discovery Email | cold | 224 | 91 | 7 | 7 | 11 | 0 / 2 | ₹0 | – |
| Brand Leader LinkedIn | cold | 54 | 37 | 10 | 10 | 12 | 0 / 3 | ₹0 | – |
| Past Conversation Revival | cold | 44 | 20 | 7 | 7 | 10 | 0 / 2 | ₹0 | – |
| **Warm total** | | **48** | 44 | 36 | 36 | 25 | **24 / 25 (96%)** | **₹22.4L** | ₹93.3k |
| **Cold total** | | **322** | 148 | 24 | 24 | 33 | **0 / 7 (0%)** | **₹0** | – |

"Warm" is introductions and the inbound form; "cold" is email and LinkedIn outreach. Brand counts are brands the campaign touched, so 12 brands touched by two campaigns appear twice.

### 2.4 Three findings

1. **Effort and outcome are inverted.** Cold campaigns took 322 of 370 first touches (87%) and 33 of 58 opportunities, and confirmed nothing. Warm campaigns took 13% of touches and produced all ₹22.4L.
2. **The biggest leak is not the stalled deals.** 18 qualified brands had a meeting and never got an opportunity. Twelve of them came from channels that win every deal (6 creator referrals, 6 inbound forms). At each channel's average deal that is ₹10.98L of face value. Meanwhile 15 opportunities were opened on cold-sourced brands that are not qualified.
3. **The 8 negotiating deals are almost certainly dead.** They have been in stage 21 to 73 days. No deal in the history confirmed after more than 2 days in negotiation, and all 8 come from campaigns with no retained win.

---

## 3. The target model

### 3.1 Formula

```
confirmed value = baseline
                + idle qualified warm brands × conversion × that channel's average deal
                + extra warm introductions × intro win rate × intro average deal
                + named-account wins × named-account deal size

cash collected  = confirmed value × cash-type share × collection rate
```

### 3.2 Inputs

| Input | Value | Source |
|---|---|---|
| Baseline | 24 partners, ₹22.40L | Data |
| Idle qualified warm brands | 6 creator + 6 inbound | Data |
| Conversion of those brands | 80% | **Assumption.** Observed warm win rate is 96%; cut because some went quiet weeks ago |
| Channel average deal | ₹87.2k creator, ₹95.7k inbound, ₹98.1k introductions | Data |
| Intro win rate | 8 of 9 = 88.9% | Data |
| Extra warm introductions (stretch) | 8, doubling 2025's 8 brands | **Assumption** |
| Named accounts (stretch) | 15 accounts, 10% win, ₹2.0L each | **Assumption.** LinkedIn's retained win rate in 2025 was 0; ₹2.0L is the largest observed deal |
| Cash-type share | 89.3% (₹20.0L of ₹22.4L) | Data |
| Collection rate before the festival | 95% | **Assumption**, enforced by policy: 50% advance within 7 days of confirmation, balance a week before the festival, branding slots released on payment |

### 3.3 Result

| | Partners | Confirmed | Cash collected |
|---|---:|---:|---:|
| 2025 season as recorded | 24 | ₹22.40L | ₹19.00L |
| + idle warm brands: 6 × 0.8 × ₹87.2k + 6 × 0.8 × ₹95.7k | +9.6 | +₹8.78L | |
| **Base case** | **33.6 ≈ 34** | **₹31.18L** | **₹26.45L ≈ ₹26.5L** |
| + 8 introductions × 0.889 × ₹98.1k | +7.1 | +₹6.98L | |
| + 15 accounts × 10% × ₹2.0L | +1.5 | +₹3.00L | |
| **Stretch** | **42.2 ≈ 42** | **₹41.16L** | **₹34.91L ≈ ₹35.0L** |

Checks: 31.18 × 0.8929 × 0.95 = 26.45. 41.16 × 0.8929 × 0.95 = 34.91.

The base case needs no new demand, only the discipline to open an opportunity for every qualified warm brand. That is why I believe it. The stretch needs two things that are unproven at volume, which is why it is the stretch.

### 3.4 Sensitivity

Base case cash under different assumptions:

| Conversion of idle warm brands | 85% collected | 95% collected |
|---|---:|---:|
| 50% | ₹21.17L | ₹23.66L |
| 65% | ₹22.41L | ₹25.05L |
| 80% (plan) | ₹23.66L | **₹26.45L** |
| 96% (observed warm rate) | ₹25.00L | ₹27.94L |

Stretch cash at 95% collection: ₹32.37L with no named-account wins; ₹31.95L with only 4 extra introductions; ₹37.87L with 12.

Collection rate moves the answer as much as conversion does. That is the argument for the advance-payment rule.

### 3.5 Timeline and capacity

- **Cycle.** First touch to opportunity 6 days and opportunity to confirmed 10 days (data), then 7 days for the advance (assumption). A brand first touched later than 23 days before the festival will not pay in time.
- **Capacity.** Three people own deals (Riya 23, Nisha 20, Meera 15 opportunities in 2025). The base case carries fewer opportunities than 2025 did: 58 less 33 cold plus 12 warm is 37.
- **Sponsor selection.** All 24 confirmed deals were youth-facing consumer, food and beverage, mobility, education and media brands. Selection tests: a warm route in, a decision maker met, at least ₹50k in cash. BFSI and fintech are a Mumbai-specific addition with no dataset evidence, so they enter only through the stretch.

---

## 4. Five bets and the RICE matrix

RICE = Reach × Impact × Confidence ÷ Effort.

- **Reach**: brands affected in a 12-week season.
- **Impact**: expected confirmed value per brand reached, in ₹ thousand (win probability × average deal).
- **Confidence**: how well the data supports the impact figure.
- **Effort**: person-weeks.

| Rank | Bet | Move | Reach | Impact (₹k) | Confidence | Effort | **RICE** | Adds | Budget |
|---:|---|---|---:|---:|---:|---:|---:|---|---:|
| 1 | Warm-lead SLA desk: reply to the partner form in 4h, open an opportunity within 48h of qualifying | Double down | 6 | 0.8 × 95.7 = 76.6 | 0.9 | 1 | **413.6** | +4.8 partners, +₹4.59L | ₹0 |
| 2 | Creator-packaged activations: one fixed creator-plus-stall bundle | Double down | 6 | 0.8 × 87.2 = 69.8 | 0.8 | 2 | **167.5** | +4.8 partners, +₹4.19L | ₹45k |
| 3 | Alumni and CXO warm-intro sprint (BKC, Lower Parel) | Double down | 8 | 0.889 × 98.1 = 87.2 | 0.7 | 3 | **162.8** | +7.1 partners, +₹6.98L | ₹60k |
| 4 | LinkedIn becomes ABM on 15 named accounts | Pivot, test | 15 | 0.10 × 200 = 20 | 0.3 | 3 | **30.0** | +1.5 partners, +₹3.0L | ₹25k |
| 5 | Cold email blasts | Stop | 91 | 0 | 0.9 | 4 | **0** | frees 61% of first touches | ₹0 |

Bet 3 adds the most rupees and still ranks third: it needs three times the effort of bet 1 and its volume is unproven. Bets 1 and 2 are the base case; 3 and 4 are the stretch.

**Trade-offs made explicit**

- Cold reach is given up: 136 brands a season that warm channels will not touch. The data says that reach is worth ₹0.
- The 8 stalled cold negotiations (₹7.2L) get one 48-hour close-or-kill, not more owner time.
- Bets 1 to 4 compete for three deal owners. Bet 1 depends on bet 5: stopping cold email frees Kabir, who the desk needs.
- Bets 1 and 2 overlap on the creator-referred brands; their contributions are split by channel so nothing is counted twice.
- Budgets total ₹1.3L and are assumptions. The dataset records no spend.

The matrix is live in the product under **Decide**: edit any cell and the ranking re-sorts.

---

## 5. Thresholds and the backtest

### 5.1 Per bet

| Bet · biggest risk | Early signal | Scale | Change | Stop |
|---|---|---|---|---|
| 1 Warm-lead desk · no owner free | Qualified brands given an opportunity within 48h | Above 90%: route creator and intro leads through it | 60 to 90%: daily list of idle brands to owners | Below 60% for 2 weeks: move Kabir from cold email to the desk |
| 2 Creator bundles · discounting | Days from proposal to confirmed; average deal | 6 days or less at ₹87k+: add 5 creators | Over 6 days: add one content piece, hold the price | Average under ₹70k by week 6: return to custom deals |
| 3 Alumni intro sprint · intro supply | Introductions a week; share reaching a meeting | 2 a week at 90% meetings: second mixer | Under 2 a week: ask confirmed partners for referrals | Under 1 a week by week 4: fold into bet 1 |
| 4 Named-account ABM · slow buyers | Meetings booked by week 4 | 5 or more: add 15 accounts | 2 to 4: lead with the title slot | Under 2, or no proposal by week 6 |
| 5 Cold email · opt-outs | Brands confirmed ÷ brands touched | Only after a first confirmed partner | – | 75 touches with under 2% confirmed: freeze, reassign owner |

### 5.2 On every deal

| Rule | Limit | Basis |
|---|---|---|
| Prospecting without movement | 3 days | Longest any deal took to move on (n = 52) |
| Contacted without a proposal | 4 days | Longest observed (n = 46) |
| Proposal unanswered | 5 days | Longest observed (n = 39); the one loss from proposal came on day 5 |
| Negotiating | 6 days | All 25 confirmations took 2 days; all 6 losses came on day 6 |
| Qualified with no opportunity | 2 days | Policy, from finding 2 |
| Confirmed without an advance | 7 days | Policy; one ₹80k deal withdrew 23 days after confirming |

### 5.3 Backtest on the 2025 season

Replaying the rules day by day against the history (this is what the Snapshot slider does):

| Rule | First fires | What happened instead |
|---|---|---|
| Stop rule on cold email | **16 Feb** (end of week 4): 77 emails to 39 brands, 0 confirmed, 6 opt-outs | 147 more emails went out; still 0 confirmed |
| Negotiating limit | **13 Feb**: Evergreen Living, in negotiation since 6 Feb | Still open on 20 April, 73 days in stage; 7 more joined it |
| Qualified, no opportunity | **25 Jan**: first idle warm brand | 5 idle by 2 Feb, 8 by 2 Mar, 12 by 3 Apr |

Leading indicators (response within 48h, days in stage, touches per confirmed brand) move weeks before the lagging ones (confirmed value, cash).

---

## 6. Product architecture

```
                       Sponsor Dataset.xlsx
                               │  scripts/export_data.py  (dedupe by source ID, keep every table)
                               ▼
                         dist/data.js  (raw rows, 184 KB)
                               │
        ┌──────────────────────┴───────────────────────┐
        │                 src/engine.js                 │   pure functions, no DOM
        │  hydrate → snapshot(asOf) → metrics → alerts  │
        │  scenario · timeline · append-only mutations  │
        └───────┬───────────────────────────┬───────────┘
                │                           │
        src/views.jsx                 src/copilot.js
   Measure · Diagnose · Decide    parse → structured query → runQuery → render
   Execute · Data & rules         guardrails · follow-up context · action proposals
                │                           │
                └────────────┬──────────────┘
                             ▼
                     src/main.jsx  (React state, one object)
                             │
                 localStorage  ·  optional Claude layer (tools = engine)
```

**Design decisions**

| Decision | Reason |
|---|---|
| One engine feeds both the dashboard and the copilot | The chat cannot disagree with the tiles; a test on one covers the other |
| Raw rows are shipped, metrics are never stored | Any edit or date change recomputes everything from source, so "changed data" just works |
| Append-only edits | Changing a deal adds a version dated at the snapshot date. Nothing is overwritten, earlier snapshots are unaffected, and the original data is always one click away |
| Snapshot date as a first-class control | The dataset's own guidance is "latest version on or before the selected day; no later record may leak in". It also makes the backtest possible |
| Rules are data | Stage limits, the stop rule, targets and the collection rate live in `plan` and are editable under **Data & rules** |
| Static build, no server | `dist/` is four files. It opens from disk and deploys to any static host |

**The five views**

| View | Assignment requirement | What it does |
|---|---|---|
| Measure | Track funnel, KPIs, targets vs actuals, conversion, projections | Five KPI tiles, funnel split warm and cold with a campaign filter, cumulative confirmed value, effort against outcome, campaign KPI table |
| Diagnose | Find what underperforms and where the bottlenecks are | Rule-based alerts with owner attribution and one-click task creation, owner load table, filterable deal table with an editor |
| Decide | Prioritise, allocate, scale / change / stop | A verdict per campaign with its evidence, the scenario planner (the Slide 1 model, live), the editable RICE table |
| Execute | Manage campaigns, tasks, owners, deadlines | Campaign register (owner, status, budget, add new), task board and table (add, filter, change status), tasks linked to live deal state |
| Data & rules | Changed data and constraints | Targets, assumptions, thresholds, source inventory, data dictionary, change log, restore |

**Two-way reactivity, concretely**

- Edit a deal → funnel, tiles, alerts, verdicts, scenario, task cards and copilot answers all change.
- Create a task from an alert → the alert shows who has it; "at-risk value with a live task" rises.
- Mark that task done without fixing the data → the alert says "task done, issue still in the data".
- A task about idle brands carries an **Open them in the pipeline** button; using it adds opportunities, and the leak alert clears.
- Pause a campaign under Execute → its verdict and status change under Measure and Decide.

---

## 7. Data dictionary and schemas

### 7.1 Assignment tables → source sheets

| Entity | Source sheet | Rows (used) | Key | Fields used |
|---|---|---:|---|---|
| **Brands** | Brands | 180 | `brand_id` | `brand_name`, `industry`, `owner_id`, `created_at` |
| **Contacts** | Sponsor contacts | 270 | `contact_id` → `brand_id` | `contact_name`, `job_title` |
| **Campaigns** | Sponsor campaigns | 6 | `sponsor_campaign_id` | `campaign_name`, `channel`, `objective`, `audience`, `owner_id`, planned start and end |
| **Interactions** | Sponsor interactions | 953 (950) | `interaction_id` → `attempt_id`, `origin_interaction_id`, brand, contact, campaign | `event_type`, `outcome`, `occurred_at`, `summary` |
| **Opportunities** | Partner opportunities | 58 | `opportunity_id` → brand, contact, campaign | `support_type` (cash, in_kind), `created_at` |
| | Opportunity history | 230 (228) | `history_id` → `opportunity_id` | `stage`, `proposed_value_inr`, `confirmed_value_inr`, `owner_id`, `effective_at` |
| Qualification | Brand qualification | 434 (433) | `history_id` → brand, campaign | `qualification_status`, `reason`, `effective_at` |
| Targets | Targets | 2 | `effective_at` | `qualified_brands_goal`, `confirmed_partnerships_goal`, `target_version` |
| Event | Event | 1 | – | dates, timezone, currency |
| Activations | Sponsor activations | 3 | `activation_id` → opportunity | `attendee_campaign_name`, `linked_at` |

Enumerations: stages `prospecting → contacted → proposal_sent → negotiating → partner_confirmed`, plus `lost`, `withdrawn`. Qualification `unreviewed, engaged, qualified, unqualified, dormant`. Event types `outreach_sent, delivered, replied, meeting_booked, meeting_held, opt_out, introduction_received, web_inbound`.

### 7.2 Rules applied to the source

| Guidance in the dataset | Implementation |
|---|---|
| Identical source IDs are import retries | Dropped at export: 3 interactions, 1 qualification version, 2 opportunity versions |
| Histories are full-state versions; take the latest eligible | `snapshot()` takes the last version with `effective_at ≤ end of selected day` |
| Do not sum history states | Counts use the current stage; "reached" uses the furthest stage in history |
| Later outcomes must not leak into earlier snapshots | Interactions, qualification and opportunities are all filtered by the same cutoff |
| Outreach, contacts, brands, qualified brands and partners are different populations | Funnel steps are labelled by level: brands up to Qualified, opportunities after |
| Positive reply ≠ qualified; qualified ≠ opportunity | Kept separate; the gap between them is finding 2 |
| Confirmed value is not bank receipt | Cash is modelled and labelled; receipts are a separate, user-entered field |
| Activation links are associations | The copilot says so whenever activations come up |

### 7.3 Workspace state (persisted)

```js
{
  asOf: "2025-04-20",            // snapshot date
  oppVersions: [{ id, opp_id, stage, proposed, confirmed, owner_id, effective_at, source: "user" }],
  newOpps:     [{ id, name, brand_id, campaign_id, support_type, created_at }],
  receipts:    { [opp_id]: amount },
  campaignMeta:{ [campaign_id]: { status, owner_id, budget } },
  newCampaigns:[{ id, name, channel, owner_id, budget, status, ... }],
  tasks:       [{ id, title, desc, campaign_id, owner_id, priority, status, due, source, alertKey, oppIds, brandIds }],
  plan:        { baseCash, stretchCash, basePartners, stretchPartners, collectionRate,
                 thresholds: { prospecting, contacted, proposal_sent, negotiating, qualifiedNoOppDays, killMinTouches, killWinRate },
                 scenario:   { warmLeakConv, stalledClosed, extraWarmIntros, abmWins, abmDeal } },
  bets:        [{ id, name, move, reach, impact, confidence, effort, budget }],
  log:         [{ at, text }]
}
```

### 7.4 Metric definitions

| Metric | Definition |
|---|---|
| Win rate | confirmed ÷ (confirmed + lost + withdrawn); open deals excluded |
| Past stage limit | open deal with days in current stage above that stage's limit |
| Expected cash | cash-type confirmed value × collection rate |
| Weighted open pipeline | Σ proposed × (wins + 1) ÷ (closed + 2) for the deal's channel group |
| Funnel attribution | each brand counts under the campaign of its latest qualification record, so warm and cold add up |
| Verdict | **Scale**: 5+ wins and 70%+ win rate. **Stop**: 75+ touches and under 2% of brands confirmed. **Change**: 20+ touches, meetings, no confirmation. Otherwise **Watch** |

---

## 8. The copilot: grounding, guardrails, human in the loop

### 8.1 How an answer is produced

```
question
  → date phrase?            "as of 15 March", "by week 4", "since 1 March"
  → action?                 add task · mark a deal · pause a campaign      → proposal, nothing saved
  → outside the data?       tickets, attendees, artists, weather           → refuse
  → inside but no field?    loss reasons, spend, receipts, location, PII   → say what is missing, show closest evidence
  → named analysis?         diagnose · recommend · compare channels · targets · what-if · funnel · velocity · forecast · brand record
  → otherwise               structured query {subject, filters, group_by, measure, as_of} → runQuery() → render
  → nothing recognised      say so; optionally hand to Claude with the engine as its tools
```

Every answer carries a collapsible **How this was worked out** line: the query as it was read, the evidence counted, and any assumption used.

### 8.2 Why it is not a hardcoded bot

- No answer text contains a number. Figures come from `runQuery`, `metrics` or `scenario` at the moment of asking.
- Entities are read from the live data: 180 brand names, owners, campaign names (including ones you add), stages, industries.
- Change the data and the same question returns a different answer. The test suite proves it (section 9).

### 8.3 Guardrails

| Situation | Behaviour | Example |
|---|---|---|
| Outside the dataset | Refuses; states its scope; returns no figure | "What is our attendee ticket price?" → *"I do not have access to attendee ticketing or event programming data. My scope is strictly grounded in the Sponsorship Acquisition Pipeline."* |
| In scope, field missing | Says which field is missing and shows the nearest evidence | "Why did we lose Cedar Collective?" → no loss-reason field; shows the deal's path |
| Unknown brand | Says it is not among the 180 brands | "Do we have Zomato as a sponsor?" |
| Modelled figure | Labelled as modelled, with the assumption | Expected cash, scenarios, forecast |
| Causal question | Declines to claim cause; gives the correlation and sample size | "Did the creator campaign cause the higher win rate?" |
| Not understood | Says so and makes no guess | "purple monkey dishwasher" |
| Date outside the dataset | Clamps to the dataset range and says so | "as of 1 June" |

### 8.4 Human in the loop

The copilot never writes on its own. Tasks, deal changes and campaign status changes are **proposals**: a button opens a confirm card where the owner, priority and deadline can be edited, and nothing is saved until **Confirm** or **Apply**. Every confirmed change lands in the change log. If a task for the same alert already exists, the copilot says "Already tracked" and does not offer a duplicate.

### 8.5 The optional Claude layer

When the page runs inside Claude and the built-in engine cannot read a question, the copilot can hand it to Claude. Claude receives a JSON brief of the live snapshot and two tools, `run_query` and `run_scenario`, which are the same engine functions. It must reply in a fixed JSON shape, and any tasks it proposes go through the same confirm step. The layer is off by one click, is skipped for anything the engine can answer, and the product works fully without it.

I verified the tool functions and the reply parser with automated tests. I could not exercise a live Claude call from the build environment, so treat that path as implemented but untested end to end.

---

## 9. Verification

Three suites, all passing on the shipped build.

| Suite | Checks | What it proves |
|---|---:|---|
| `test/engine.test.mjs` | 147 | Snapshots at 7 dates match an independent pandas computation (stage counts, confirmed value, qualification counts, interaction counts). Dedupe counts. Campaign figures. Scenario equals the Slide 1 arithmetic. Edits flow through and do not leak before their date |
| `test/copilot.test.mjs` | 60 | Listed below |
| `test/e2e.mjs` | 18 | In a real browser: insight → confirm → task on board; guardrail; data change through chat; follow-up; deal editor; opening 12 opportunities; persistence across reload; changed constraints; time travel; restore; manual task, filter, status; campaign status; stretch preset. No console errors; no horizontal scroll at 400px |

**Copilot test groups**

| Group | Tests | Sample |
|---|---:|---|
| Grounded lookups and calculations | 20 | "What percentage of confirmed value is in-kind?" → 10.7% by value, 16.7% by count |
| Time travel, no leakage | 6 | "How many partners were confirmed as of 15 March?" → 17, ₹15.05L |
| Follow-ups | 3 | "…negotiating?" → "and for Riya?" → "break that down by owner" → "which are the oldest?" |
| Honest uncertainty | 15 | ticket price, ticket revenue, artist, footfall, weather, loss reason, cost per sponsor, bank receipts, city, email address, causality, response time, unknown brand, gibberish, unrelated arithmetic |
| Diagnosis, recommendation, scenarios | 7 | "What if we close 6 of the 8 negotiating deals?" → ₹23.58L, flagged as an upper bound |
| Insight to action and changed data | 7 | After "Mark Cedar Pantry as confirmed" is applied: 25 partners, ₹23.5L confirmed, 7 negotiating, ₹20.05L expected cash. With the collection rate set to 80% and the negotiating limit to 30 days: ₹16L expected cash, 6 stalled deals |
| Claude tool layer | 2 | `run_query` and `run_scenario` return the engine's numbers |

Run a question from the terminal: `node test/chat.mjs "Which campaign has the highest win rate?" "and the lowest?"`

---

## 10. Setup and local run

**Run it now, no install.** Open `dist/index.html` in a browser. It works from disk.

**Serve it.**

```bash
npx serve dist
```

**Deploy it.** `dist/` is a static site of four files (`index.html`, `app.js`, `app.css`, `data.js`). Upload the folder to any static host (Vercel, Netlify, GitHub Pages) with no build step.

**Rebuild from source.** Needs Node 20 or later.

```bash
npm install
npm run build        # esbuild bundles React; Tailwind 4 compiles only the classes used
npm test             # engine + copilot suites, no browser needed
```

**Browser test (optional).**

```bash
npx playwright install chromium
npm run test:e2e
```

**Regenerate the data file from the workbook** (needs Python with pandas and openpyxl):

```bash
python scripts/export_data.py "Sponsor Dataset.xlsx" dist/data.js test/ground_truth.json
```

> The shipped `dist/` was built and tested offline against preinstalled copies of the pinned versions in `package.json`. `npm install` itself was not run in that environment, so if a version fails to resolve, the prebuilt `dist/` is unaffected.

**Project layout**

```
dist/        built app (open index.html)
src/
  engine.js    snapshot, metrics, alerts, scenario, mutations
  copilot.js   parser, query executor, answers, guardrails, Claude tool layer
  views.jsx    Measure, Diagnose, Decide, Execute, Data & rules
  ui.jsx       cards, tables, charts
  main.jsx     app shell, state, persistence, analyst panel
  styles.css   theme tokens (light and dark) and Tailwind entry
test/        engine, copilot and browser suites; ground_truth.json from pandas
scripts/     export_data.py
build.mjs    offline build
```

---

## 11. Facts, assumptions and sources

### Sourced facts

| Fact | Source |
|---|---|
| Every pipeline number in this README, the deck and the product | `Sponsor Dataset.xlsx` (synthetic; CampusFest 2025 is fictional) |
| Mumbai houses the RBI, SEBI, the BSE and the NSE | [India Briefing, Mumbai economy profile](https://www.india-briefing.com/news/economy-mumbai-india-commercial-hub-6704.html) |
| Mood Indigo, IIT Bombay's festival, reports a footfall above 1.46 lakh students from over 2,000 colleges | [NewsBytes, 13 Sep 2022](https://www.newsbytesapp.com/news/career/iit-bombay-to-organize-52nd-mood-indigo-registrations-open/story) |

### Why Mumbai

Sponsorship is sold to brand and marketing decision makers, and Mumbai has the country's densest cluster of financial-sector head offices alongside a festival brand of proven scale. The data's strongest channel is the warm introduction (8 of 8 brands confirmed), and an alumni network inside those head offices is the cheapest way to produce more of them. That last step is an assumption: the dataset has no location field and says nothing about Mumbai.

### Assumptions register

| # | Assumption | Used in | Editable in product |
|---:|---|---|---|
| 1 | 95% of cash-type value is collected before the festival | Expected cash, targets | Yes |
| 2 | 80% of idle qualified warm brands confirm | Base case | Yes (scenario) |
| 3 | 8 extra warm introductions are available in Mumbai | Stretch | Yes |
| 4 | 15 named accounts win at 10%, ₹2.0L each | Stretch | Yes |
| 5 | Base ₹26.5L and stretch ₹35.0L cash targets | Tiles, copilot | Yes |
| 6 | Budgets: ₹0, ₹45k, ₹60k, ₹25k, ₹0 | Slide 2, RICE table | Yes |
| 7 | Effort in person-weeks: 1, 2, 3, 3, 4 | RICE | Yes |
| 8 | Advance is paid within 7 days of confirmation | Timeline | No |
| 9 | Warm = introductions and inbound form; cold = email and LinkedIn | Everywhere | No |
| 10 | IIT Bombay alumni can supply introductions in BKC and Lower Parel firms | Bet 3 | No |

---

## 12. Known limitations

- **Cash is modelled.** The dataset has no receipts. The product has a per-deal "cash received" field, but it starts empty.
- **Samples are small and synthetic.** 32 closed deals. Win rates of 96% and 0% are stark because the data is generated; real seasons will be noisier. The model's conversion cuts are a partial answer.
- **The built-in parser is rule-based.** It covers counts, sums, averages, win rates, shares, rankings, groupings, dates, follow-ups, scenarios and actions. An unusual phrasing can fall through to "not understood". It then declines instead of guessing, which is the intended failure, but it is still a miss.
- **The Claude layer is not tested end to end**, and it only exists when the page runs inside Claude.
- **Storage is per browser.** Changes persist in `localStorage` for one person on one device. Two reviewers do not see each other's edits, and private-browsing modes may not persist at all.
- **No authentication or roles.** Anyone with the page can edit.
- **Edits made at an earlier snapshot date** sit behind any later dataset version of the same deal. The editor says so.
- **Budgets are plan inputs**, not tracked spend, so there is no ROI or cost per partner.
- **Attendee-side impact of sponsors is out of scope.** Three activation links exist; they are associations.
- **The data file is baked in.** Loading a different workbook means rerunning the export script.

---

## 13. Roadmap

| Horizon | Item |
|---|---|
| Next | Shared backend (Supabase or similar) with the same append-only version tables, so a team works on one pipeline with an audit trail and roles |
| Next | Receipts ledger: invoice, advance and balance dates per deal, so cash collected is measured, not modelled |
| Next | In-browser workbook upload that runs the export and validation |
| Then | Provider-agnostic LLM adapter (the copilot already exposes `run_query` and `run_scenario` as tools), with an evaluation set built from `test/copilot.test.mjs` |
| Then | First-response timestamps on inbound forms, so the 4-hour SLA is measured |
| Then | Scheduled digests: stalled deals and idle qualified brands sent to each owner every morning |
| Later | Win probabilities learned per stage and channel once there are several seasons of history |
| Later | Join to the attendee dataset through the activation links for a sponsor-facing value report |

---

## 14. Tools used

| Tool | Use |
|---|---|
| Claude (Anthropic) | Data analysis, product code, tests, deck and this README |
| React 19, esbuild | UI and bundling |
| Tailwind CSS 4 | Styling, compiled to a static stylesheet |
| Lucide icons (through `react-icons`) | Icons |
| pandas, openpyxl | Reading the workbook; independent ground truth for the tests |
| Playwright, Chrome | Browser tests and visual checks |

Charts are hand-written SVG and HTML, with no chart library. Nothing was reused from a template. Every figure quoted here was checked against the pandas computation or produced by the tested engine.
