# Ryppl (formerly MyVivo) — Technical Architecture & Stack Review

> **Status:** Pre-build architecture review · Draft v1.1 · 2026-06-04
>
> **Confirmed decisions (2026-06-04):** ☁️ **Cloud = AWS**, LLM via **Bedrock under BAA** · 🖥️ **Angular = internal Admin / Clinical / Compliance console** · 🧱 **Backend = modular monolith first** (extract services only when load demands).
> **Scope:** Stack validation + reference architecture for mobile (Flutter), web/admin (Angular), backend (JDK 25 / Spring Boot 4), data (PostgreSQL), and the AI/LLM subsystem.
> **Source material reviewed:** *AI Wellness — MyVivo Market Research (Draft, May 2026)*, *MyVivo Strategic Review (24 May 2026)*, *Ryppl Home Wireframe v2*, system-loop & onboarding flow diagrams.
> **Verdict up front:** The stack is a **strong, modern, defensible choice**. The biggest architectural decisions are *not* in the languages/frameworks you listed — they are in **how the LLM is accessed (HIPAA/BAA), how memory is engineered, how proactive nudges are triggered, and how cost-per-DAU is controlled.** This document focuses there.

---

## 1. Product in one paragraph (so the architecture is grounded)

Ryppl is a **mobile-first, AI wellness companion** with *persistent longitudinal memory*. It ingests real health signals (Apple HealthKit / Android Health Connect), reasons over them across **9 wellness dimensions**, delivers **earned, data-grounded insights**, and **proactively re-engages** the user multiple times a day via data-triggered nudges (morning/afternoon/evening/goal). Phases: **(1)** chat + health integration + insights + memory + notifications (MVP); **(2)** voice + gamification/scorecard; **(3)** image intelligence (food/body photos); **(4)** medical-document intelligence (prescriptions, labs) — the long-term moat, and the highest regulatory burden.

The architecture must therefore optimize for four things the product docs make non-negotiable:
1. **Longitudinal memory** as the core mechanic (the moat).
2. **Proactive, data-triggered engagement** (a real-time eventing problem, not a cron job).
3. **HIPAA-ready, multi-jurisdiction compliance** from Day 1 (retrofitting is far more expensive).
4. **Controlled LLM unit-economics** at "multiple conversations + nudges per DAU per day."

---

## 2. Stack Review — verdict per technology

| Layer | Your choice | Verdict | Notes / required additions |
|---|---|---|---|
| **Mobile** | Flutter (iOS + Android) | ✅ **Strong** | Single codebase for the two platforms the docs require (Android = ~55% of users). Watch: HealthKit/Health Connect **background delivery** needs native platform-channel work; the `health` plugin covers reads but background observers need custom native code. |
| **Backend** | JDK 25 + Spring Boot 4 | ✅ **Excellent fit** | JDK 25 = LTS. **Virtual threads (Loom)** are a perfect match for long-lived, I/O-bound LLM streaming calls — you can hold thousands of concurrent SSE/streaming conversations cheaply. Risk: Spring Boot 4 / Spring Framework 7 is new — pin versions, watch library maturity. Use **Spring AI** for the LLM layer (Bedrock + pgvector + RAG + tool-calling + structured output, native to this stack). |
| **Web** | Angular 21 | ✅ **Good — for the right surface** | Angular is heavy for a consumer marketing page but **ideal for data-dense internal dashboards**. Recommended purpose: **Admin / Ops / Clinical-advisory / Compliance console** (see §6). A consumer web companion can be a later add. Signals + standalone components in v21 are mature. |
| **Database** | PostgreSQL | ✅ **Excellent** | One engine, three jobs: **relational** (users, goals, memory facts), **vector** (`pgvector`, HNSW) for semantic memory, **time-series** (`TimescaleDB` hypertables) for high-volume health metrics. Add **Redis** for sessions/cache/rate-limits and **object storage** (S3) for images/documents (Phase 3/4). |
| **AI** | Claude (Sonnet 4.6 / Haiku 4.5) + vector memory | ✅ **Right models** | **Access them via AWS Bedrock, not the direct API** — Bedrock is HIPAA-eligible under a BAA, which §3 makes mandatory. Add: **prompt caching** (huge cost lever), **model routing** (Haiku for frequent/cheap, Sonnet for deep), **guardrails** (medical-claim + escalation), **structured outputs**, and a **rolling-summary memory** pipeline. |

**Net:** keep the stack. The work is in the subsystems below.

---

## 3. The compliance constraints that drive the design (from the Strategic Review)

These are architecture inputs, not legal footnotes:

- **HIPAA-ready from Day 1.** Even in pure B2C mode you are under FTC Health Breach Notification Rule, Washington My Health My Data Act, CA CMIA, Illinois BIPA (Phase 2/3 biometrics), GDPR Art. 9. Build encryption, audit logging, access control, and data-flow isolation **now**.
- **LLM access must be BAA-covered** → **AWS Bedrock** (or Azure OpenAI-equivalent under BAA). Direct consumer LLM APIs generally are not a fit for regulated health data at the moment you sign your first B2B2C/health-plan deal.
- **No-train / right-to-erasure.** Never put user health data into model training. Use **RAG + retrieval, never fine-tuning on PII.** Keep all user memory in *your* stores so deletion is a DB operation, not a model retrain.
- **Disclaimer + escalation architecture.** Phase 1 "insights" already create liability. Need a guardrail layer that (a) keeps language general/wellness (avoids FDA SaMD), (b) injects disclaimers, (c) detects red-flag inputs and escalates ("please consult a clinician").
- **Data residency.** Design region-pinned data stores so EU/India/etc. can be served from in-region later (China requires localization).
- **Notification quality, not quantity.** "One the user values, two they tolerate, zero spam." Make a **notification-quality score** a first-class metric, not an afterthought.

---

> 📐 **Single-page diagram:** an editable, protocol-labelled overview of this whole architecture lives in [`diagram/`](diagram/) — `ryppl-architecture.png` (view), `.svg` (vector), and `.drawio` (edit in diagrams.net / import into Lucidchart). See [`diagram/README.md`](diagram/README.md).

## 4. System Context (C4 Level 1)

```mermaid
flowchart TB
    user([User<br/>iOS / Android])
    admin([Ops · Clinical Advisor ·<br/>Compliance team])

    subgraph ryppl[Ryppl Platform]
        mobile[Flutter Mobile App]
        web[Angular Admin / Clinical Console]
        api[Spring Boot 4 Backend<br/>JDK 25 · Virtual Threads]
        data[(PostgreSQL + pgvector<br/>+ TimescaleDB)]
        ai[AI / LLM Orchestration<br/>Spring AI]
    end

    subgraph external[External Services]
        health[Apple HealthKit /<br/>Android Health Connect]
        bedrock[AWS Bedrock<br/>Claude Sonnet / Haiku · BAA]
        push[APNs / FCM<br/>Push Notifications]
        food[Food / Nutrition DB API]
        ocr[OCR / Vision<br/>Phase 3-4]
    end

    user --> mobile
    admin --> web
    mobile <--> api
    web <--> api
    mobile <-->|on-device read| health
    api --> data
    api --> ai
    ai --> bedrock
    api --> push --> user
    api --> food
    ai --> ocr
```

---

## 5. Mobile App Architecture (Flutter)

```mermaid
flowchart TB
    subgraph presentation[Presentation Layer]
        screens[Screens<br/>Home · Chat · Goals · Food · Metrics · Settings]
        ring[Wellness Ring +<br/>9-Dimension Sheet]
        voice[Voice UI · STT/TTS<br/>Phase 2]
    end

    subgraph state[State Management — Riverpod / Bloc]
        vm[View Models / Controllers]
        ctx[Context state<br/>morning · afternoon · evening]
    end

    subgraph domain[Domain Layer]
        uc[Use Cases<br/>insights · goals · chat · sync]
        models[Entities · 9 dimensions]
    end

    subgraph dataL[Data Layer]
        repo[Repositories]
        apiClient[API Client — Dio<br/>REST + SSE streaming]
        healthSvc[Health Sync Service<br/>platform channels]
        localDB[(Local cache<br/>Drift / sqflite)]
        secure[Secure Storage<br/>Keychain / Keystore]
        pushSvc[Push — firebase_messaging<br/>+ local_notifications]
    end

    subgraph native[Native Platform Channels]
        hk[HealthKit observer<br/>+ background delivery]
        hc[Health Connect<br/>+ background workers]
    end

    screens --> vm
    ring --> vm
    voice --> vm
    vm --> ctx
    vm --> uc
    uc --> models
    uc --> repo
    repo --> apiClient
    repo --> healthSvc
    repo --> localDB
    apiClient -->|JWT in secure storage| secure
    healthSvc --> hk
    healthSvc --> hc
    pushSvc --> vm
```

**Key mobile decisions**
- **State:** Riverpod (or Bloc) — predictable, testable; the home screen is heavily context-driven (morning/afternoon/evening) so a clean state machine matters.
- **Chat streaming:** consume **Server-Sent Events** from the backend for token-by-token responses (pairs with virtual-threads on the server).
- **Health sync:** reads via the `health` plugin; **background delivery** (new data → silent push to backend) needs native `HKObserverQuery` (iOS) and `Health Connect` background workers (Android). This is the one place you will write real native code.
- **Offline-first:** cache last insights/metrics in Drift so the home screen renders instantly; reconcile on reconnect.
- **Security:** tokens in Keychain/Keystore via `flutter_secure_storage`; certificate pinning; no PHI in logs.

---

## 6. Web / Admin Console Architecture (Angular 21)

> **Recommended purpose:** internal **Admin · Ops · Clinical-Advisory · Compliance** console — the data-dense surface Angular excels at. (A consumer web companion, if ever wanted, is a separate later app.)

```mermaid
flowchart LR
    subgraph ng[Angular 21 — Standalone + Signals]
        shell[App Shell · Auth · RBAC]
        d1[Insight Template &<br/>Prompt Management]
        d2[AI Observability<br/>cost · latency · model mix]
        d3[Notification Rule<br/>& Quality-Score Console]
        d4[User Support<br/>consented, audited]
        d5[Compliance / Audit-Log<br/>Viewer · DSAR · erasure]
        d6[Clinical Advisory<br/>insight-category review]
        d7[Content & Dimension<br/>Config]
    end
    api[Spring Boot Admin APIs<br/>separate, hardened, RBAC]
    shell --> d1 & d2 & d3 & d4 & d5 & d6 & d7
    d1 & d2 & d3 & d4 & d5 & d6 & d7 --> api
```

- **Stack:** Angular 21 standalone components + Signals, Angular Material or PrimeNG, NgRx Signals store only where state is genuinely shared.
- **Hard rule:** admin APIs are a **separate, hardened surface** with strict RBAC and full audit logging — every access to user PHI is recorded (HIPAA Security Rule).

---

## 7. Backend Architecture (Spring Boot 4 — Modular Monolith → selective extraction)

> **Recommendation: start as a modular monolith**, not microservices. The product is pre-build; a clean module boundary now lets you extract the 2–3 services that actually need independent scaling (AI orchestration, ingestion, notifications) once load demands it. Don't pay the distributed-systems tax on Day 1.

```mermaid
flowchart TB
    gw[API Gateway / Edge<br/>auth · rate-limit · WAF]

    subgraph app[Spring Boot 4 Application · JDK 25 · Virtual Threads]
        identity[Identity & Consent<br/>auth · RBAC · consent ledger]
        profile[User & Goals<br/>9-dimension profile · milestones]
        ingest[Health Ingestion<br/>HealthKit / Health Connect]
        memory[Memory Service<br/>facts · embeddings · summaries]
        aiorch[AI Orchestration<br/>Spring AI · routing · guardrails]
        insight[Insight & Recommendation<br/>engine]
        engage[Proactive Engagement<br/>rules · nudge generation]
        notify[Notification Service<br/>quality score · APNs/FCM]
        food[Food / Nutrition]
        game[Scorecard / Ranking · Phase 2]
        media[Image & Document<br/>Phase 3-4 · SaMD-gated]
        audit[Audit & Compliance<br/>DSAR · erasure · logging]
    end

    subgraph infra[Platform Services]
        pg[(PostgreSQL<br/>relational)]
        vec[(pgvector<br/>HNSW)]
        ts[(TimescaleDB<br/>metrics)]
        redis[(Redis<br/>cache · sessions · locks)]
        bus[[Event Bus<br/>Kafka / SQS]]
        obj[(Object Store<br/>S3 · encrypted)]
    end

    gw --> identity & profile & ingest & memory & aiorch & insight & engage & notify & food & game & media & audit

    ingest --> ts
    ingest --> bus
    bus --> engage
    bus --> insight
    engage --> aiorch
    insight --> aiorch
    aiorch --> memory
    memory --> vec
    memory --> pg
    aiorch -.-> redis
    insight --> notify
    engage --> notify
    profile --> pg
    identity --> pg
    game --> pg
    media --> obj
    audit --> pg
    notify --> redis
```

**Module responsibilities**
- **Identity & Consent** — auth (OIDC/JWT), RBAC, and a **consent ledger** (which data categories, which jurisdiction, granular opt-ins — required for GDPR/MHMDA/BIPA).
- **Health Ingestion** — accepts batched/streamed signals, writes to TimescaleDB, emits domain events ("new HRV sample", "step goal missed").
- **Memory Service** — the moat. Structured facts (goals, setbacks, preferences) + `pgvector` embeddings + **rolling summaries** that bound the context window.
- **AI Orchestration (Spring AI)** — see §8.
- **Proactive Engagement** — subscribes to health-event stream, applies **rule logic** ("low HRV → recovery nudge", "missed sleep goal 3 nights → reflection"), calls AI to phrase the nudge.
- **Notification** — assembles nudges, applies the **quality score / frequency caps**, delivers via APNs/FCM.
- **Media (Phase 3/4)** — gated behind regulatory review; image → vision model, document → OCR + extraction.
- **Audit & Compliance** — central DSAR / right-to-erasure / access logging.

---

## 8. AI / LLM Subsystem (the heart of the product)

```mermaid
flowchart TB
    req[Request<br/>chat turn · insight · nudge]

    subgraph orch[AI Orchestration — Spring AI]
        router{Model Router}
        ctxb[Context Builder<br/>assemble prompt]
        guard_in[Input Guardrails<br/>PII minimize · red-flag detect]
        cache[Prompt Cache<br/>system + memory blocks]
        guard_out[Output Guardrails<br/>medical-claim · disclaimer · escalation]
        struct[Structured Output<br/>JSON schema]
    end

    subgraph mem[Memory & Retrieval]
        facts[(Structured facts<br/>goals · history)]
        embeds[(pgvector<br/>semantic memory)]
        summ[(Rolling summaries)]
        metrics[(TimescaleDB<br/>recent signals)]
    end

    subgraph models[AWS Bedrock · BAA]
        haiku[Claude Haiku<br/>frequent · cheap · nudges · classify]
        sonnet[Claude Sonnet<br/>deep insight · weekly narrative]
        emb[Embeddings model]
        vision[Vision · Phase 3]
    end

    req --> guard_in --> ctxb
    ctxb --> facts & embeds & summ & metrics
    ctxb --> cache --> router
    router -->|simple / high-freq| haiku
    router -->|deep / longitudinal| sonnet
    haiku & sonnet --> guard_out --> struct --> resp[Response / Nudge / Insight]
    embeds --- emb
    struct -->|new facts| facts
    struct -->|summarize| summ
```

**The cost & quality levers (directly answering the Strategic Review's unit-economics risk)**
1. **Prompt caching** — cache the system prompt + the user's stable memory block. At "multiple conversations/day" this is the single largest cost saving.
2. **Model routing** — Haiku handles the high-frequency, low-complexity work (nudge phrasing, intent classification, "is this a red-flag input"); Sonnet only for genuine longitudinal reasoning (daily brief, weekly narrative, hard questions).
3. **Bounded context via rolling summaries** — never resend the full history; maintain a compact, periodically-regenerated summary + retrieve only the top-k relevant memories.
4. **Embeddings/RAG, not fine-tuning** — keeps PHI out of models and makes erasure a DB delete.
5. **Structured output** — force JSON so insights/nudges/extracted facts are machine-usable and validated, not free text to re-parse.
6. **Guardrails as code** — input red-flag detection + output medical-claim classification + disclaimer injection + escalation path. This is both a safety and an FDA-exposure control.

---

## 9. Data Architecture

```mermaid
erDiagram
    USER ||--o{ CONSENT : grants
    USER ||--o{ GOAL : sets
    USER ||--o{ DIMENSION_STATE : has
    USER ||--o{ MEMORY_FACT : owns
    USER ||--o{ HEALTH_SAMPLE : generates
    USER ||--o{ CONVERSATION : has
    USER ||--o{ NUDGE : receives
    GOAL ||--o{ MILESTONE : contains
    CONVERSATION ||--o{ MESSAGE : contains
    MEMORY_FACT ||--o{ EMBEDDING : indexed_by
    CONVERSATION ||--o{ SUMMARY : rolled_into

    USER { uuid id PK }
    CONSENT { uuid id PK string category string jurisdiction bool granted ts at }
    GOAL { uuid id PK string dimension string target }
    DIMENSION_STATE { uuid id PK string dimension float score string momentum }
    MEMORY_FACT { uuid id PK string kind text content ts at }
    HEALTH_SAMPLE { uuid id PK string type float value ts at }
    EMBEDDING { uuid id PK vector vec uuid fact_id FK }
    NUDGE { uuid id PK string trigger float quality_score ts sent_at }
```

**Storage strategy**
- **PostgreSQL (relational)** — users, consent ledger, goals, milestones, dimension state, conversations, nudges. ACID where it matters.
- **TimescaleDB hypertables** — `HEALTH_SAMPLE` (steps, HRV, sleep, HR). High write volume, time-range queries, automatic partitioning + compression + continuous aggregates for trends.
- **pgvector (HNSW index)** — `EMBEDDING` for semantic memory retrieval.
- **Redis** — sessions, rate-limit counters, distributed locks (e.g., one nudge-generation per user per window), hot dashboard cache.
- **S3 (encrypted, Phase 3/4)** — food/body images, prescription/lab documents. Pre-signed URLs; never serve PHI media publicly.
- **Encryption** — TLS in transit; AES-256 at rest (KMS-managed keys); field-level encryption for the most sensitive columns. Region-pinned for residency.

---

## 10. Two key flows

### 10a. Proactive nudge (data-triggered — the retention engine)

```mermaid
sequenceDiagram
    participant HK as HealthKit/Health Connect
    participant M as Mobile (bg delivery)
    participant I as Ingestion
    participant B as Event Bus
    participant E as Engagement Rules
    participant AI as AI Orchestration
    participant N as Notification (quality score)
    participant P as APNs/FCM

    HK->>M: new sample (e.g. low HRV)
    M->>I: sync batch (silent push)
    I->>B: emit "metric.updated"
    B->>E: deliver event
    E->>E: evaluate rules (low HRV + recovery goal)
    E->>AI: request nudge (Haiku, memory-aware)
    AI-->>E: phrased, grounded nudge + disclaimer
    E->>N: candidate nudge
    N->>N: quality score + frequency cap (1 valued / 2 tolerated / 0 spam)
    alt passes
        N->>P: deliver
        P-->>M: push
    else suppressed
        N->>N: log, do not send
    end
```

### 10b. Memory-aware chat turn

```mermaid
sequenceDiagram
    participant U as User
    participant API as Backend (virtual thread)
    participant G as Guardrails
    participant Mem as Memory + Timescale
    participant Cache as Prompt Cache
    participant LLM as Bedrock (Sonnet/Haiku)

    U->>API: message (SSE open)
    API->>G: input check (PII min · red-flag)
    G->>Mem: retrieve facts + top-k embeddings + recent signals + summary
    Mem-->>API: context block
    API->>Cache: system + stable memory (cached)
    API->>LLM: stream completion
    LLM-->>API: tokens
    API-->>U: stream tokens (SSE)
    API->>G: output check (medical-claim · disclaimer)
    API->>Mem: persist new facts + update rolling summary
```

---

## 11. Deployment & Scalability

```mermaid
flowchart TB
    cdn[CDN · WAF]
    lb[Load Balancer]
    subgraph k8s[Container Platform · K8s / ECS — multi-AZ]
        api1[API pods<br/>HPA autoscale]
        aiw[AI workers<br/>scale on queue depth]
        ingw[Ingestion workers]
        notw[Notification workers]
    end
    subgraph dataT[Managed Data Tier]
        pgw[(Postgres primary)]
        pgr[(Read replicas)]
        ts[(Timescale)]
        rds[(Redis cluster)]
        kafka[[Kafka / SQS]]
        s3[(S3)]
    end
    bedrock[AWS Bedrock]

    cdn --> lb --> api1
    api1 --> pgw
    api1 --> pgr
    api1 --> rds
    api1 --> kafka
    kafka --> aiw & ingw & notw
    aiw --> bedrock
    ingw --> ts
    api1 --> s3
    pgw --> pgr
```

**Scaling by user-base tier**

| Tier | Architecture posture |
|---|---|
| **0–10k users (MVP)** | Modular monolith, single Postgres (with pgvector + Timescale extensions), Redis, managed K8s/ECS. Vertical scale + 2–3 API replicas. Focus on correctness + cost telemetry. |
| **~100k users** | Extract **AI Orchestration**, **Ingestion**, **Notification** into independently-scaled services (already clean modules). Postgres read replicas; Timescale compression + continuous aggregates. Kafka for the event backbone. Per-DAU cost dashboards drive prompt-cache/routing tuning. |
| **1M+ users** | Shard/partition by user; consider Citus for Postgres horizontal scale; regional deployments for residency (EU/India/China); multi-region Bedrock; aggressive caching + Haiku-first routing; dedicated bias-audit + observability pipeline. |

**Why the stack scales well here:** virtual threads make the I/O-bound LLM concurrency cheap; the event bus decouples ingestion spikes from insight generation; Postgres-with-extensions avoids three separate datastores until you genuinely need them; Flutter keeps two app platforms on one codebase.

---

## 12. Security & Compliance architecture (HIPAA-ready Day 1)

```mermaid
flowchart LR
    subgraph edge[Edge]
        waf[WAF · DDoS]
        mtls[TLS 1.3 · cert pinning]
    end
    subgraph trust[Trust & Access]
        oidc[OIDC / JWT]
        rbac[RBAC + least privilege]
        consent[Consent ledger]
    end
    subgraph dataprot[Data Protection]
        enc[AES-256 at rest · KMS]
        fle[Field-level encryption PHI]
        region[Region pinning / residency]
        minim[PII minimization before LLM]
    end
    subgraph gov[Governance]
        audit[Immutable audit log]
        dsar[DSAR · right-to-erasure]
        baa[BAA-covered subprocessors<br/>Bedrock]
        bias[AI bias audits]
        incident[Incident response<br/>72h GDPR / 60d HBNR]
    end
    edge --> trust --> dataprot --> gov
```

- **Erasure-by-design:** all user memory lives in your stores; deletion = cascading DB delete + embedding purge. No PHI in model training, ever.
- **Auditability:** every PHI access (admin console included) is logged immutably.
- **Subprocessors:** Bedrock (BAA), push providers, food API — maintain a DPA/subprocessor inventory.
- **AI safety:** disclaimer + escalation guardrails; model/system cards; quarterly bias audits at scale.

---

## 13. Phased build → architecture mapping

| Phase | Product scope | Architecture activated |
|---|---|---|
| **0 (Pre-build)** | Compliance & foundations | Consent ledger, audit, encryption, CI/CD, IaC, Bedrock BAA, threat model |
| **1 (MVP)** | Chat · HealthKit/Health Connect · insights · memory · notifications | §5 mobile, §7 core modules, §8 AI subsystem (Haiku+Sonnet+pgvector+caching), §10 both flows |
| **2** | Voice · scorecard/ranking | STT/TTS in Flutter, voice-biomarker **BIPA** controls, gamification module (opt-in social) |
| **3** | Image intelligence | Media module, S3, vision model, biometric-photo consent |
| **4** | Prescription / lab intelligence | SaMD-gated Media module, OCR/extraction, clinician-in-the-loop, FDA pathway |

---

## 14. Effort & Timeline Estimates (rough order-of-magnitude)

> ⚠️ **Planning-grade estimates (±40–50%)**, not commitments. Effort moves with team seniority, how much native HealthKit/Health-Connect work each platform needs, and how polished the MVP bar is. Treat the *sequence and relative sizes* as the takeaway. Regulatory workstreams (FDA Pre-Sub, DPIA, trademark, clinical validation) run in parallel and are owned by counsel — they gate Phase 4 but are not engineering effort.

### 14.1 Assumptions

- **Engineer-month** = one full-time engineer for one month. "½" = a part-time/shared role.
- **Phases run mostly sequentially** as in §13, but Phase 0 foundations and early compliance work overlap the start of Phase 1.
- Design effort is light — you already have wireframes and the 9-dimension system; budget a **part-time product designer** through Phases 1–3.

### 14.2 Effort & team by phase

| Phase | Duration | Core team | Engineer-months |
|---|---|---|---|
| **0 — Foundations** | ~1.5 mo | ~6 — lead, 2 backend, 1 AI, DevOps, PM | **~9** |
| **1 — MVP** | ~5 mo | ~9 — lead, 2 backend, 2 Flutter, 1 AI, ½ Angular, QA, ½ DevOps, PM | **~45** |
| **2 — Voice + Gamification** | ~4 mo | ~9 | **~36** |
| **3 — Image intelligence** | ~4 mo | ~8 | **~32** |
| **4 — Medical documents** | ~6–7 mo | ~10 + regulatory (parallel) | **~70** |
| **Through MVP (0 + 1)** | **~6.5 mo** | — | **~54** |
| **Through Phase 4 (cumulative)** | **~21 mo** | — | **~192** |

> The biggest effort risks are concentrated in the **native health-sync layer** (background delivery on iOS/Android), the **memory + guardrail subsystem** (§8), and the **proactive-nudge eventing engine** (§10a) — size these generously; they are the hard, product-defining parts, not the screens.

### 14.3 Timeline

```mermaid
gantt
    title Ryppl build timeline (indicative)
    dateFormat YYYY-MM
    axisFormat %b %y
    section Foundations
    Phase 0 (compliance + AI skeleton)   :p0, 2026-07, 2M
    section MVP
    Phase 1 (chat·health·insights·memory·nudges) :p1, after p0, 5M
    MVP launch (beachhead cohort)        :milestone, m1, after p1, 0d
    section Engagement
    Phase 2 (voice + scorecard)          :p2, after p1, 4M
    section Multimodal
    Phase 3 (image intelligence)         :p3, after p2, 4M
    section Clinical
    Phase 4 (Rx + lab docs · SaMD)       :p4, after p3, 7M
```

### 14.4 Headline

- **To a launchable MVP (Phase 0 + 1): ~6.5 months, ~54 engineer-months** with a ~9-person team.
- **To the Phase-4 clinical moat: ~21 months cumulative, ~192 engineer-months.**
- Engineering can hit these dates only if the **regulatory/compliance workstreams run in parallel from Day 0** — they gate the Phase 4 release, not the build itself.

---

## 15. Decisions

**✅ Confirmed (2026-06-04)**
1. **Cloud & LLM route:** **AWS**; Claude via **Bedrock under BAA**. All diagrams reflect this.
2. **Web app purpose:** Angular = **internal Admin / Clinical / Compliance console** (§6). A consumer web companion, if ever wanted, is a separate later app.
3. **Backend shape:** **modular monolith first**; extract AI orchestration / ingestion / notifications only when load demands (§7, §11).

**❓ Still open (do not change the diagrams, but needed before/early in build)**
4. **Auth:** managed IdP (Cognito recommended on AWS, or Auth0/Keycloak) vs in-house — recommend **managed** for speed + compliance.
5. **Beachhead user** (from Strategic Review): longevity-curious 35–55 vs pre-diabetic/hypertensive — affects which of the 9 dimensions/insights to prioritize first.
6. **Trademark:** "Ryppl" clearance (the review flagged "Vivo" conflicts) — confirm name is locked before app-store/brand work.

---

## 16. Recommendation

**Proceed with the stack — it is well-chosen and modern.** Before writing feature code, stand up the **Phase 0 compliance/AI foundations** (consent ledger, audit, encryption, Bedrock BAA, the memory + guardrail skeleton, cost telemetry). Those are the pieces that are expensive to retrofit and that the Strategic Review explicitly warns about. Everything else in the diagrams can then be built phase-by-phase on that base.
