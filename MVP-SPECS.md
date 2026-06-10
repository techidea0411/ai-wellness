# Ryppl — MVP Detailed Specifications

> **Status:** Draft v1 · 2026-06-09 · refinement of `MVP-PLAN.md` (still planning, no code yet).
> Decisions in force: three repos · iOS-first · dimension-agnostic · on-device-first · companion personality governs all copy (`ryppl-companion-voice`).

This document goes one level deeper than `MVP-PLAN.md`: the 9 dimensions, the Conversation Card Engine, screen specs, on-device + backend data models, the sanitization contract, API shapes, AI output schemas, and notification logic. It's the contract we build against — we'll keep refining it.

---

## 1. The 9 wellness dimensions → signals

The MVP is **dimension-agnostic**: all 9 exist as config; the user's active set (AI-ordered top 5 shown on the ring) and the lead cohort are tuned later. Each dimension maps to on-device signals and to the kinds of check-ins/insights it drives.

| # | Dimension | Primary signals (on-device) | Drives |
|---|---|---|---|
| 1 | Sleep Quality | sleep duration, HRV, consistency, deep-sleep ratio | morning brief, sleep check-in |
| 2 | Energy Levels | activity output, resting HR, readiness | afternoon energy check-in |
| 3 | Hydration Awareness | water logs, nudge response | hydration nudge |
| 4 | Weight Management | weight trend, nutrition balance | goal trajectory |
| 5 | Inflammation Reduction | nutrition quality, recovery, HRV trend | reflection |
| 6 | Muscle Preservation | activity type, protein intake, movement consistency | activity check-in |
| 7 | Mental Wellness | journal sentiment, stress signals, sleep correlation | evening reflection |
| 8 | Lifestyle Consistency | habit streaks, goal completion, nudge response | weekly narrative |
| 9 | Healthy Aging | long-term trend stability, vitals consistency | longitudinal insight |

**Dimension state** (per dimension, on-device): `score 0–100` (forward-looking, never shown as failure), `momentum` label (always affirming: *Strong this week · Building momentum · New focus · Room to grow*), `topSignals`, `lastUpdated`.

---

## 2. Conversation Card Engine (the core interaction)

Everything the companion asks is a **Card**. Tap-first, voice-second, type-last; skip always allowed without guilt.

### 2.1 Card model
```jsonc
Card {
  id: string,
  kind: "checkin" | "insight" | "celebration" | "reflection" | "log" | "outreach",
  dimension?: 1..9,
  trigger: "time" | "signal" | "goal" | "absence" | "post_meal" | "user_open",
  prompt: string,                 // warm, in-voice question  (≤140 chars)
  replies: QuickReply[],          // 2–4 chips
  allowVoice: true,               // 🎙 always
  allowFreeText: boolean,         // optional, last resort
  allowSkip: true,                // "Not now" — never penalized
  allowImage?: boolean,           // for log cards (food)
  source: "local_template" | "ai",
  expiresAt?: timestamp
}
QuickReply { id, label, emoji?, value, followUp?: "card_id" | "ai_turn" }
```

### 2.2 Sources
- **Local templates** (bundled, offline, instant): the everyday cards (sleep, energy, water, mood, "log lunch?"). Fast, private, no network.
- **AI-generated** (via `/ai/checkin-card`): personalized cards grounded in memory + signals when the moment warrants depth (e.g., a noticed pattern, a struggle, a milestone).

### 2.3 Flow
```mermaid
sequenceDiagram
    participant T as Trigger (time/signal/absence)
    participant E as Card Engine (device)
    participant M as Local memory + signals
    participant API as Backend /ai
    T->>E: fire
    E->>M: relevant context?
    alt everyday moment
        E->>E: pick local template card
    else needs personalization
        E->>API: sanitized context → AI card (JSON)
        API-->>E: {prompt, replies[]}
    end
    E-->>E: render card (chips + 🎙 + skip)
    Note over E: user taps / speaks / skips
    E->>M: store answer locally
    E->>API: (if conversation continues) sanitized turn → streamed reply
```

### 2.4 Rules
- Max **1 proactive card on Home at a time**; queue the rest. Frequency cap honored ("one valued, two tolerated, zero spam").
- Every card's copy passes `ryppl-companion-voice`. Skip → no streak loss, no guilt, warm acknowledgment.

---

## 3. Screen specs (MVP)

Bottom nav: **Home · Chat · Goals · Food · Metrics**. Settings via avatar. Positive-only throughout.

### 3.1 Onboarding (first run)
Splash → **Sign in with Google / Apple** (on-device OIDC; no passwords) → name + how-Ryppl-addresses-you → **goal setting** (pick from chips or speak a goal) → **AI suggests milestones** (`/ai/milestones`, user accepts/adjusts via chips) → **connect Apple Health** (permissions, iOS-first) → **notification preferences** (morning/afternoon/evening windows; "one you value, never spam" framing) → **first companion message waiting** on Home. Minimal typing: chips + voice; free text only for a custom goal.

### 3.2 Home (context-aware: morning / afternoon / evening)
- Greeting + date; **wellness ring** (composite score, tap → 9-dimension sheet showing AI-ordered top 5 with affirming momentum labels).
- **Insight card** — one positive, data-grounded insight (dimension-tagged), rotates by context.
- **Milestone + overall-goal card** — two-layer progress, forward-only.
- **Speak button** — primary CTA → Chat in voice mode; prompt text changes by context.
- **Quick metrics strip** — 3 glanceable chips (e.g., steps / sleep / resting HR) → Metrics.
- At most one proactive **Card** surfaces here when triggered.

### 3.3 Companion Chat (primary surface)
- Stream of companion + user messages (memory-aware). **Quick-reply chips** under companion messages. **Voice input bar** (STT live transcription) + **TTS** playback of replies. 📷 for food. Free-text field present but secondary.
- Food/mood/water all logged **here** via cards (no separate forms).
- Memory cues ("Ryppl remembers…"). Streamed via **SSE**. All turns sanitized before leaving device.

### 3.4 Goals
Long-term goal(s) + milestones + progress + history. AI can suggest a next milestone (chips to accept/adjust). Forward-only progress; setbacks framed with "we".

### 3.5 Food
Entry points only (recent logs, "log a meal" → opens a **log card** in Chat: 📷 Photo / 🎙 Speak / Not now). Photo → `/ai/food-vision` → nutrition estimate card to confirm. **Image stays on device;** only the confirmed derived estimate is stored locally (+ counts toward nutrition signals).

### 3.6 Metrics
Trends over time per dimension/signal (sleep, activity, HR/HRV, weight, nutrition). Narrative trajectory, not raw dumps. Reads from on-device time-series.

### 3.7 Settings
Profile (name/timezone/locale), goals, notification windows, connected health sources, **privacy & data** (what's on-device vs sent, export, delete-everything = wipe + server record delete), consent toggles.

---

## 4. On-device data model (encrypted — Drift + SQLCipher)

| Entity | Key fields |
|---|---|
| `profile` | id(pseudonymous), displayName, addressAs, timezone, locale, createdAt |
| `consent` | category, jurisdiction, granted, updatedAt |
| `dimension_state` | dimension(1–9), score, momentum, topSignals(json), updatedAt |
| `goal` | id, dimension?, title, kind, target, createdAt, status(active/achieved) |
| `milestone` | id, goalId, title, progress, window, status |
| `health_sample` | type(steps/sleep/hr/hrv/weight…), value, unit, start, end, source |
| `memory_fact` | id, kind(goal/preference/setback/win/context), content, dimension?, salience, createdAt |
| `conversation` | id, startedAt, mode(voice/text) |
| `message` | id, conversationId, role(user/companion), content, createdAt |
| `card_answer` | cardId, kind, dimension?, value, answeredAt, skipped |
| `food_log` | id, mealType, items(json), kcal, macros(json), photoLocalRef?, loggedAt |
| `insight` | id, dimension, text, basis, shownAt |
| `streak` | key, count, lastDay (positive-only display) |

**Encryption:** DB encrypted with SQLCipher; key in Keychain (iOS) / Keystore (Android) via `flutter_secure_storage`. No PHI in logs. Photos in app-sandboxed encrypted storage, never uploaded raw.

---

## 5. Backend data model (PostgreSQL — minimal, no PHI content)

| Table | Key fields |
|---|---|
| `app_user` | id(pseudonymous uuid), cognito_sub, email(login/recovery), created_at, status |
| `consent_ledger` | user_id, category, jurisdiction, granted, source, ts |
| `push_token` | user_id, platform(apns/fcm), token, updated_at |
| `notification_schedule` | user_id, window(morning/afternoon/evening), enabled, quiet_hours |
| `notification_trigger` | user_id, type(time/signal/absence), non_phi_payload(json), state |
| `ai_usage` | user_id, model, input_tok, output_tok, cached_tok, cost, ts (**no content**) |
| `audit_log` | actor, action, target, ts (immutable) |
| `backup_blob` | user_id, ciphertext(opaque/E2E), version, updated_at (server can't read) |

> Note what's **absent**: no conversations, no health samples, no journals, no food, no memory. That's the point.

---

## 6. Sanitization boundary contract (`ryppl-contracts`)

What the **device** sends to `/ai/*`. Identifiers stripped; signals summarized; pseudonymous + ephemeral.

```jsonc
AiContext {
  sessionId: uuid,                 // pseudonymous, rotating
  locale: "en-US",
  partOfDay: "morning"|"afternoon"|"evening",
  addressAs?: "Yesh",              // first-name/nickname only, optional, user-controlled
  dimensions: [                    // only what's relevant to this turn
    { dimension: 1, score: 78, momentum: "strong", recent: "sleep 7h24m, HRV +12% vs avg" }
  ],
  goals: [ { title, progressPct, milestone: { title, progressPct } } ],
  memory: [ { kind, content } ],   // top-k relevant facts, no identifiers
  recentTurns?: [ {role, text} ],  // short window, already on-device
  userInput?: { text?, voiceTranscript?, cardAnswer? },
  intent: "converse"|"insight"|"checkin_card"|"food_vision"|"milestones"
}
```
**Forbidden in payload:** full name, email, phone, device ids, precise location, raw timestamps beyond what's needed, raw health rows, raw images (except the food image bytes sent only to `/ai/food-vision`, not persisted). A device-side **Sanitizer** validates every outbound payload against this schema.

---

## 7. API contracts (MVP, indicative)

Calls carry the social-provider **ID token (JWT)** as a Bearer header; the backend **verifies it at the edge** (stateless, pseudonymous `sub`; wired Sprint 2). Backend processes **ephemerally**, persists no content, returns to device which stores locally.

| Method · Path | Body → Response |
|---|---|
| `POST /ai/converse` (SSE) | `AiContext` → streamed companion text tokens (+ optional trailing `replies[]`) |
| `POST /ai/insight` | `AiContext{intent:insight}` → `Insight` |
| `POST /ai/checkin-card` | `AiContext{intent:checkin_card}` → `Card` |
| `POST /ai/food-vision` | image + `AiContext` (multipart) → `FoodEstimate` |
| `POST /ai/milestones` | `AiContext{goals}` → `Milestone[]` (suggestions) |
| `GET/PUT /profile` | minimal profile (name, tz, locale) |
| `POST /consent` | consent change → ledger entry |
| `POST /push/register` | platform + token |
| `PUT /backup` / `GET /backup` | opaque E2E ciphertext (Sprint 5+) |
| `DELETE /account` | wipe server record (device wipes locally) |

### 7.1 AI output JSON schemas (structured output, validated)
```jsonc
Insight     { dimension, text, basis, tone:"positive" }
Card        { kind, dimension?, prompt, replies:[{label,emoji?,value}], allowImage? }
Milestone   { title, dimension, target, window, rationale }
FoodEstimate{ items:[{name, qty}], kcal, macros:{protein,carbs,fat}, confidence, note }
```
Every text field must satisfy `ryppl-companion-voice` (warm, positive, "we", no medical claims).

---

## 8. AI orchestration detail

- **System prompt (cached):** companion identity + 7 characteristics (hard rules) + emotional-wellbeing-first + ask-before-advice + "we not you" + positive-only + safety/escalation + output contract. Stable → **prompt cache**; the per-user stable memory block cached too.
- **Routing:** **Haiku** → check-in cards, intent + red-flag classification, food-vision text, quick replies, short acknowledgments. **Sonnet** → morning brief, weekly narrative, emotional/struggle conversations, milestone suggestions.
- **Guardrails:** input classifier (crisis/self-harm/acute medical → escalation response + resources, bypass normal flow); output medical-claim filter + gentle disclaimer; ask-before-advice enforced.
- **Cost telemetry:** `ai_usage` per turn (tokens, cached, model, cost) → admin **$/active-user/day**.

---

## 9. Notification / proactive-presence logic

Triggers evaluated on-device (signals never leave as PHI; backend only gets a non-PHI trigger type to schedule/deliver, or device schedules local notifications directly).

| Trigger | Example | Copy characteristic |
|---|---|---|
| **Time** | morning brief, evening reflection | warm, contextual |
| **Signal** | low HRV → recovery; step goal within reach | helpful, not alarming |
| **Absence** | quiet 3+ days → "thinking of you, no rush" | Proactive Presence (care, not alert) |
| **Goal/Milestone** | milestone hit → celebrate + share | Champion Energy |

Quality score (open/action/opt-out per type) gates frequency. **Never** a "you missed X" framing.

---

## 10. What we'll refine next (pick any)

- Per-screen **component inventory** + states (loading/empty/offline) for Flutter.
- The **local-template card library** (the actual everyday cards + copy).
- `ryppl-contracts` **OpenAPI** file + JSON Schemas (the real artifact for codegen).
- **System-prompt v1** full text (companion) + guardrail classifier prompts.
- On-device **memory ranking** algorithm (recency + salience + dimension match).
- Sprint 0 **repo scaffolding checklists** per repo (still no feature code).
