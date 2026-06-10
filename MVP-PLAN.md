# Ryppl — MVP Build Plan

> **Status:** Draft v1.1 · 2026-06-09 · *plan first, build by iteration*
> **Reads with:** `CLAUDE.md` (product + rules), `MVP-SPECS.md` (detailed specs), `requirement/ARCHITECTURE.md` (full architecture), `.claude/skills/ryppl-companion-voice` (voice rules).
> **Confirmed stack:** Flutter · JDK 25 + Spring Boot 4 · Angular 21 · PostgreSQL · Claude via AWS Bedrock (BAA) · Cognito.
> **Defining constraints:** (1) **on-device-first** data — bulk on the phone, minimal sanitized data to backend/AI; (2) **minimal-typing**, app-driven **multiple-choice event cards** + voice + image; (3) market-grade, intuitive, delightful; (4) companion personality (7 characteristics) governs everything.
>
> **✅ Confirmed decisions (2026-06-09):** **three separate repos** (`ryppl-mobile`, `ryppl-backend`, `ryppl-admin`, `ryppl-contracts`) · **iOS-first** for the first internal build (Android follows, same codebase) · **beachhead decided later** → MVP built **dimension-agnostic** (all 9 dimensions configurable; lead cohort tuned pre-launch) · **refining the plan before any code**.

---

## 1. MVP goal

Ship a companion that, from **day one**, feels genuinely intelligent and emotionally present: it greets you by context (morning/afternoon/evening), reflects real insight from your health signals, drives short tap-or-speak check-ins, logs food by photo/voice, remembers your journey, celebrates wins, and reaches out with care — all while keeping your data on your phone.

**In scope (MVP):** onboarding + login · home (context-aware, wellness ring, insight, milestone+goal) · companion chat with multiple-choice card engine (voice + text) · health integration (HealthKit / Health Connect read) · food logging via chat + photo · daily AI insight · goals & milestones · basic metrics/trends · proactive notifications (time + signal + absence) · on-device encrypted storage · AI backend (Bedrock + sanitization + guardrails) · minimal admin console.

**Deferred (post-MVP):** voice biomarkers · social scorecard/leaderboards · prescription/lab document intelligence (Phase 4, SaMD) · advanced analytics · wearables beyond Apple/Android Health · clinician advisory console.

---

## 2. Architecture at MVP (on-device-first)

```mermaid
flowchart TB
    subgraph phone[📱 Flutter App — bulk of data lives here, encrypted]
        ui[Touch · Voice · Camera UI<br/>positive-only, low-typing]
        cards[Conversation Card Engine<br/>question + 2-4 quick replies]
        ldb[(Encrypted local DB — Drift+SQLCipher<br/>health · chats · memory · goals · food)]
        ctx[Context Assembler + Sanitizer<br/>strip identifiers · summarize signals]
        health[HealthKit / Health Connect]
    end
    subgraph aws[☁️ AWS Backend — minimal, no PHI content]
        api[Spring Boot 4 · virtual threads]
        ai[AI Orchestration — Spring AI<br/>personality prompt · guardrails · cache · routing]
        min[(PostgreSQL — pseudonymous account ·<br/>consent · push tokens · metering · audit)]
        cog[Cognito]
        push[APNs / FCM]
    end
    bedrock[AWS Bedrock — Claude Sonnet/Haiku · BAA]

    health --> ldb
    ui --> cards --> ldb
    cards --> ctx
    ctx -->|sanitized, pseudonymous, ephemeral| api
    api --> ai --> bedrock
    ai -->|stream| api -->|SSE| cards
    api --> min
    api --> push --> phone
    api <--> cog
```

**Principle:** the phone is the system of record. The backend is a thin, stateless **AI gateway + identity + notification** layer that never stores conversation content.

---

## 3. Mobile app (Flutter) — the product

### 3.1 Screens (MVP)
Home · Companion Chat · Goals · Food (entry points only; logging via chat) · Metrics · Settings · Onboarding. Bottom nav: **Home · Chat · Goals · Food · Metrics**.

### 3.2 The Conversation Card Engine (core differentiator)
The app **drives** interaction with cards — each is a warm question + **2–4 tappable quick replies**, plus 🎙 voice and (optional) free text and a graceful skip.
- **Triggers:** time-of-day, health signal (low HRV, step goal), goal/milestone, absence, post-meal.
- **Sources:** on-device rule templates (fast, offline) + AI-generated (personalized) via backend.
- **Examples:** *"How did you sleep?"* → `Slept great · A bit restless · Rough night · 🎙`; *"Energy right now?"* → `⚡ High · 🙂 Medium · 🪫 Low`; *"Want to log lunch?"* → `📷 Photo · 🎙 Speak · Not now`.
- Answers persist locally and feed the next AI context. **All copy follows `ryppl-companion-voice`.**

### 3.3 Input modalities
- **Touch:** chips, sliders, the wellness ring (→ 9-dimension sheet), swipeable cards.
- **Voice:** `speech_to_text` for live capture; `flutter_tts` for the companion's spoken replies; voice journaling.
- **Image:** `camera`/`image_picker` → food photo. Image stays on device; only the **derived nutrition estimate** (from Bedrock vision via backend, sanitized) is stored.
- Typing is always optional and last-resort.

### 3.4 Local data & storage
- **Drift (SQLite) + SQLCipher**; encryption key in **Keychain/Keystore** via `flutter_secure_storage`.
- Stores: health samples, conversations, memory facts, dimension states, goals/milestones/streaks, food logs + photo refs, check-in answers, insight history.
- **Memory engine (on-device):** structured facts (goals, preferences, setbacks, wins) + recency window + lightweight relevance ranking. (On-device embeddings deferred; recency + tags for MVP.)

### 3.5 Stack & structure
- State **Riverpod**; routing **go_router**; networking **Dio + SSE**; health **`health`** plugin (foreground sync MVP, background delivery sprint-later); push **firebase_messaging** + **flutter_local_notifications**; auth **social sign-in** (`google_sign_in`, `sign_in_with_apple`) — OIDC ID token held on-device, profile on-device.
- Layers: `presentation/` · `state/` · `domain/` · `data/` (repositories, local DB, sync, sanitizer, health) · `companion/` (card engine + memory) · `design_system/` (DM Sans, Ryppl palette, positive-only components).

### 3.6 Design system
Reuse the wireframe language: DM Sans, the Ryppl palette, rounded cards, the wellness ring, **no red states**. Build shared widgets: `QuickReplyChips`, `CompanionMessage`, `InsightCard`, `MilestoneCard`, `SpeakButton`, `MetricChip`, `WellnessRing`, `DimensionSheet`.

---

## 4. Backend (Spring Boot 4 / JDK 25) — thin AI gateway

Modular monolith. Modules:
- **identity** — Cognito JWT validation, pseudonymous user id, sessions.
- **consent** — consent ledger (categories, jurisdiction, timestamps).
- **ai-orchestration** (Spring AI) — assembles final prompt from the sanitized device context + cached personality block; **model routing** (Haiku: check-ins, classification, food text; Sonnet: daily brief, weekly narrative, emotional/struggle turns, milestone suggestions); **prompt caching**; **structured output**; streams via **SSE** (virtual threads).
- **guardrails** — input red-flag detection (crisis/medical) → escalation response + resources; output medical-claim filter + disclaimer; enforces "ask before advice".
- **notification** — schedules + sends proactive nudges (time, signal-derived from device-reported non-PHI triggers, absence); applies **quality score / frequency caps**; APNs/FCM.
- **sync** — minimal profile + **end-to-end-encrypted backup blob** (opaque to server) for device migration.
- **metering & audit** — per-pseudonymous-user AI cost/usage (no content), immutable access audit.

**Endpoints (MVP, indicative):** `POST /ai/converse` (SSE) · `POST /ai/insight` · `POST /ai/checkin-card` · `POST /ai/food-vision` · `GET/POST /profile` · `POST /consent` · `POST /push/register` · `POST /backup` (E2E blob). **No endpoint persists conversation content.**

**Data (PostgreSQL, minimal/no-PHI):** `user(pseudonymous)`, `consent`, `push_token`, `notification_schedule`, `ai_usage`, `audit_log`, `backup_blob(encrypted)`. Redis for cache, rate-limit, prompt-cache coordination.

---

## 5. Admin console (Angular 21) — minimal MVP

Internal only, RBAC: **AI observability** (cost/latency/model mix, prompt versions) · **companion-copy & check-in-card template** management (the on-device card library + AI prompt fragments) · **notification rules & quality score** · **audit log / DSAR** viewer. (Clinical-advisory deferred.) Standalone components + Signals; Angular Material or PrimeNG.

---

## 6. AI integration

- **System prompt** = companion identity + 7 characteristics + emotional-wellbeing-first + "we not you" + "ask before advice" + positive-only + safety/escalation. Stable block first → **prompt-cached**.
- **Routing:** Haiku (frequent/cheap: check-in phrasing, intent + red-flag classification, food-text, quick replies) · Sonnet (deep: morning brief, weekly narrative, emotional/struggle conversations, milestone suggestions).
- **Structured output** (JSON, validated) for: insight, check-in card (question + chips), milestone suggestions, food nutrition.
- **Sanitization boundary:** device sends summarized signals + relevant memory, identifiers stripped, pseudonymous session; backend processes **ephemerally**, persists no content.
- **Cost control** (Strategic Review's #1 risk): caching + Haiku-first + bounded context; track **$/active-user/day** in admin from day one.
- **Safety:** crisis/red-flag → care + escalation + resources, never coaching; disclaimers in-voice.

---

## 7. Build sequence (sprints)

| Sprint | Theme | Key deliverables |
|---|---|---|
| **0 — Foundations** | Rails before features | Four repos (`ryppl-mobile/backend/admin/contracts`) · CI/CD · AWS IaC · Cognito · Bedrock BAA · encrypted local DB skeleton · **sanitization-boundary contract** (`ryppl-contracts`) · companion system-prompt v1 + guardrail skeleton · design-system seed · cost telemetry · **iOS project + TestFlight pipeline first** |
| **1 — Onboarding + shell** | First run | Social sign-in (Google/Apple) · onboarding (goals → **AI milestone suggestion** → health connect → notification prefs) · home shell + bottom nav · local DB live |
| **2 — Companion + card engine** | The core | Chat UI + **SSE streaming** · **multiple-choice card engine** · voice STT/TTS · `/ai/converse` + personality prompt + guardrails · on-device memory v1 |
| **3 — Health + insight** | Real intelligence | HealthKit / Health Connect read · 9-dimension states · daily AI insight + home insight card · wellness ring + dimension sheet · basic metrics |
| **4 — Food + check-ins + nudges** | Daily loop | Food via chat + **photo→vision** · daily **check-in cards** · proactive notifications (time + signal + **absence**, with care copy) · quality score |
| **5 — Goals + trends + polish** | Make it ship-ready | Goals/milestones + progress · metrics trends · basic streaks (positive-only) · accessibility · store builds (TestFlight / Play internal) · hardening |

Admin console grows alongside (prompt/cost observability from Sprint 0–2; card templates Sprint 2–4).

> Effort/timeline for this MVP ≈ Phase 0 + 1 from `ARCHITECTURE.md §14` (~6.5 months, ~54 engineer-months at ~9 people) — adjust to actual team.

---

## 8. Definition of done (MVP)

- Every screen/card/string passes the **7-characteristic** check and is **positive-only**.
- A new user can onboard, get a context-aware home, hold a memory-aware voice/tap conversation, log food by photo, see real insights, set a goal, and receive a caring proactive nudge — **with almost no typing**.
- **No conversation content** is stored server-side; deletion = wipe device + delete minimal record.
- Crisis inputs escalate safely. $/active-user/day visible in admin.

---

## 9. Decisions

**✅ Confirmed (2026-06-09):** three separate repos · iOS-first · beachhead decided later (dimension-agnostic MVP) · refine plan before code.

**❓ Still open (recommendations in parentheses — confirm when convenient):**
1. **MVP food scope:** photo→AI estimate only, or also barcode/manual? *(recommend photo + voice only for MVP.)*
2. **Voice STT:** on-device only (fast, private) vs backend transcription (more accurate)? *(recommend on-device first.)*
3. **Backup:** E2E-encrypted cloud backup in MVP, or local-only + export? *(recommend local-only + manual export in MVP; E2E backup Sprint 5+.)*
4. **Auth:** Cognito Hosted UI vs fully custom in-app screens? *(recommend Cognito + custom-styled screens via SDK so onboarding stays on-brand.)*
