# Ryppl — Infrastructure & Cost Assessment (now → December 2026)

> Last updated: 2026-06-20 · Horizon: ~6 months (Jun 20 → Dec 31, 2026)
> Purpose: a grounded estimate of hosting, AI, database, license, and resource costs.
> The single biggest variable is **active-user count** — costs are framed in three phases.

---

## TL;DR

| Phase | Users | 6-month total | Notes |
|---|---|---|---|
| **A — Internal / dev** (where we are today) | a handful of testers, laptop-hosted | **~$250–500** | Backend on the dev Mac; only real spend is AI testing + Apple's $99/yr |
| **B — Small cloud pilot** | 50–200 MAU | **~$2,000–3,500** | Single small cloud box + Anthropic API + caching |
| **C — Early production** | 500–2,000 MAU | **~$10,000–20,000** | Scaled compute + DB; AI dominates as users grow |

**No software-license fees** in the stack — Spring Boot, Flutter, PostgreSQL, Angular, Drift/SQLCipher are all open source. The only paid "licenses" are **Apple Developer ($99/yr)** and **Google Play ($25 one-time)**.

**HIPAA/BAA is a step-change, not a slope** — see the dedicated section below. Defer it until there's pilot signal.

---

## Cost components

| Component | What it is | Cost driver | License cost |
|---|---|---|---|
| AI (Anthropic Messages API) | The companion brain | **Per-active-user/day** (#1 variable) | usage-based |
| Backend hosting | Spring Boot 4 gateway (AWS) | compute + load balancer | $0 (OSS) |
| Database | PostgreSQL (RDS) — **stores no PHI**, stays small | instance size | $0 (OSS) |
| Redis | optional cache | small / skippable early | $0 (OSS) |
| S3 + data transfer | encrypted backups, assets | low at this scale | usage-based |
| Domain / DNS / TLS | `ryppl.app` (already registered) | ~$15/yr renewal + ~$1/mo DNS | — |
| Apple Developer Program | required for TestFlight / App Store | **$99/year** | $99/yr |
| Google Play | Android distribution | **$25 one-time** | $25 once |
| Monitoring / secrets | CloudWatch, Secrets Manager | ~$10–40/mo | $0 (OSS tooling optional) |
| Mobile / backend frameworks | Flutter, Riverpod, Drift, Spring Boot, Angular | — | **$0 — all open source** |

---

## The AI line (scales with users)

Current Anthropic pricing (per 1M tokens), as used by `AnthropicCompanionService`'s model router:

| Model | Use in Ryppl | Input | Output |
|---|---|---|---|
| Claude Haiku 4.5 | check-in cards, food vision | $1.00 | $5.00 |
| Claude Sonnet 4.6 | chat, daily insight, milestones | $3.00 | $15.00 |

**Per-engaged-user estimate** (morning insight + a few chat turns + a check-in + a food log):
- Sonnet: ~12K input + ~1.7K output/day ≈ **$0.06/day**
- Haiku: ~4K input + ~0.7K output/day ≈ **$0.008/day**
- **≈ $0.05–$0.10 per active-user/day → ~$1.50–$3.00 per active-user/month**

**Levers already built in** (keep them working):
- **Prompt caching** on the stable system prompt (Block A) — ~90% cheaper on the cached input portion. Verify via `usage.cache_read_input_tokens` once caching is enabled server-side.
- **Haiku-first model routing** (`ModelRouter`) — cheap intents never hit Sonnet.
- **Bounded sanitized context** — only summarized `AiContext` leaves the device.

This is the Strategic Review's flagged **#1 risk ($/active-user/day)** — it's controllable, not open-ended.

---

## Six-month totals by phase (detail)

### Phase A — Internal / dev (today)
- AI: light testing → **~$100–250 total**
- Infra: **$0** (backend on the dev Mac; iPhone connects over LAN to `http://<mac-ip>:8080`)
- Apple Developer: **$99** (within period) · Google Play: $25 if Android added
- **6-month total: ~$250–500**

### Phase B — Small cloud pilot (50–200 MAU)
- AI: ramping → **~$1,000–2,000**
- Infra ≈ **~$150/mo → ~$900**, e.g.:
  - Compute: 1× small instance / App Runner / Fargate task — ~$25–60/mo
  - RDS Postgres (db.t4g.micro/small) — ~$15–60/mo
  - ALB / load balancer — ~$16–20/mo
  - S3 + transfer — ~$5–20/mo
  - CloudWatch + Secrets Manager — ~$10–30/mo
  - Route 53 hosted zone — ~$1/mo
  - Redis: skip initially (use in-memory) or t4g.micro ~$12/mo
- Apple/Google: ~$125
- **6-month total: ~$2,000–3,500**

### Phase C — Early production (500–2,000 MAU)
- AI: **~$6,000–12,000** (ramping; dominates at scale — 1,000 MAU × ~$2–3/mo)
- Infra ≈ **~$400–800/mo → ~$3,000–5,000** (bigger DB, HA compute, more monitoring)
- **6-month total: ~$10,000–20,000**

---

## HIPAA / BAA — the step-change

If Ryppl handles PHI in real production before December, this is a **jump, not a slope**:
- Swap the direct Anthropic API for **Claude via AWS Bedrock with a signed BAA** (token pricing is the same order of magnitude). The `CompanionService` interface makes this a near drop-in on the engineering side.
- But it pulls in: dedicated AWS infra, audit logging, encrypted backups, consent ledger, and a compliance/security review.
- Realistically **+$500–2,000+/mo** in infra plus a one-time compliance lift.

**Architecture already minimizes the engineering cost:** on-device-first means PHI never lands on the server; only a sanitized, pseudonymous `AiContext` leaves the device. The *operational/compliance* cost is the real expense, not the code.

---

## Recommendation for now → December

Stay in **Phase A → B**:
1. Keep the backend on the **dev Mac** until you outgrow it, then move to **one small cloud box** (~$100–150/mo).
2. Keep AI on the **direct Anthropic API** with prompt caching + Haiku-first routing.
3. Budget **~$2,000–3,500 total** for a real pilot through December.
4. **Defer Bedrock/HIPAA** until you have pilot signal — it's the one thing that turns a few-hundred-dollar project into a five-figure one.

---

## One-time vs recurring

### One-time (pay once, ever)
| Item | Cost | Notes |
|---|---|---|
| Google Play registration | **$25** | Truly one-time, lifetime |
| HIPAA compliance setup (if pursued) | **~$2,000–10,000+** | Security review, BAA, audit logging, consent ledger — the one meaningful one-time investment |
| Cloud setup / Infrastructure-as-Code | **$0** | One-time engineering; no license cost |
| TLS certificates | **$0** | Let's Encrypt / AWS ACM |
| App Store / Play store assets | $0 | Reuse the existing design system |

> ⚠️ **The "annual" trap:** Apple Developer ($99) and the `ryppl.app` domain (~$15–20) *feel* one-time but are **annual recurring** — budget them every year. A free personal Apple cert expires in 7 days; the $99 account is required for TestFlight / App Store.

### Recurring — monthly (usage + infra)
| Item | Phase A (now) | Phase B (pilot) | Phase C (early prod) |
|---|---|---|---|
| AI (Anthropic) | ~$20–40 | ~$150–350 | ~$1,000–2,000 |
| Compute (backend) | $0 (laptop) | ~$25–60 | ~$150–300 |
| Database (RDS) | $0 | ~$15–60 | ~$80–200 |
| Load balancer | $0 | ~$16–20 | ~$20–40 |
| S3 + transfer + monitoring + DNS | $0 | ~$25–50 | ~$80–150 |
| **Monthly subtotal** | **~$20–40** | **~$230–540** | **~$1,400–2,900** |

### Recurring — annual (licensing + domain)
| Item | Cost/year |
|---|---|
| Apple Developer Program | **$99** |
| Domain renewal (ryppl.app) | **~$15–20** |
| **Annual subtotal** | **~$115/year** |

**Key insight:** AI is ~100% recurring and scales with users (the dominant line at scale); infrastructure is recurring but fixed-ish per phase; true one-time costs are tiny ($25 + free setup) **unless** HIPAA is pursued — that's the one meaningful one-time investment and the gate to PHI production.

---

## Assumptions to adjust

- "Engaged user" = morning insight + ~5 chat turns + 1 check-in + 1 food log per active day. Lighter users cost proportionally less.
- MAU→DAU engagement assumed ~30–40%. Higher engagement raises the AI line linearly.
- Prompt caching assumed enabled server-side (cuts cached input ~90%). If disabled, raise AI estimates ~30–50%.
- AWS prices are us-east-1 on-demand ballparks; reserved/savings plans and right-sizing can cut infra 20–40%.
- Excludes staff/time, marketing, and any third-party analytics or push (FCM is free at this scale).
