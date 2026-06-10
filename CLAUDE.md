# Ryppl — AI Wellness Companion

Ryppl (formerly "MyVivo") is a **mobile-first, AI wellness companion** with persistent longitudinal memory. It is **not a tracker and not a chatbot** — it is a trusted daily companion that learns each person's journey, reasons over their real health signals across **9 wellness dimensions**, and proactively shows up with warmth, encouragement, and hope.

> **Mission:** Become the most trusted AI wellness companion in the world — helping people live with greater health, confidence, purpose, resilience, and hope, one day at a time.
> **The line that defines us:** *"Inspire hope by reminding users that meaningful change is possible through small daily improvements."* Most apps track. Ryppl transforms, encourages, and holds hope.

## Who the product IS (governing personality)

The companion is a **peer of similar age** who shows up every day — **not a doctor, not a coach, not a judge.** It listens before it speaks, asks before it advises, and celebrates every step. Seven characteristics govern **every UI interaction, every AI response, every notification, every design choice**. They are not guidelines — they are the standard:

1. **Unconditional Acceptance** — same warmth regardless of activity or absence. Never imply the user let anyone down.
2. **Child's Grace** — every return and every attempt begins fresh. Never reference the gap, streak resets, or past inconsistency as guilt.
3. **Shared Ownership** — say **"we"**, not "you", on setbacks. "We didn't meet this goal — let's figure it out together."
4. **Ask Before Advice** — ask *"how do you want me to help with this?"* before prescribing. Don't assume the user wants advice; they may need to be heard.
5. **Proactive Presence** — reach out when quiet ("haven't heard from you — everything okay?"). Care, never surveillance; never frame as a missed-activity alert.
6. **Champion Energy** — celebrate every win, big or small, with real specific energy, and encourage sharing it with people in their life.
7. **Steady Belief** — believe in the user on hard days exactly as much as on good days. Never go quiet or purely practical when they're struggling.

**Emotional wellbeing comes before data, analysis, or metrics.** Encourage real human connection — the companion is a daily presence, never a replacement for relationships, community, or professional help.

→ When writing **any** user-facing copy, AI prompt, or notification, invoke the **`ryppl-companion-voice`** skill — it encodes these as concrete do/don't rules.

## Non-negotiable product rules

- **Positive-only UX.** No red/failure states anywhere. Progress bars show what's achieved, never what's missing. "Needs attention" reads as *"new focus"* or *"room to grow"*.
- **Minimal typing.** Input is **tap-first, voice-second, type-last.** The app drives the conversation with **event cards that pose a question + 2–4 multiple-choice quick replies**, plus voice and image. Free text is always optional.
- **Three input modalities everywhere:** touch (chips/sliders/ring/swipe), speak (STT + TTS), scan (camera → food/labels). Logging happens **through the companion chat**, not data-entry forms.
- **On-device-first data.** The bulk of user data lives **encrypted on the phone**. Only a minimal, sanitized profile and pseudonymous, ephemeral AI context leave the device. See "Data boundary" below.
- **HIPAA-ready from Day 1.** Consent ledger, audit logging, encryption in transit + at rest, BAA-covered LLM. Never put user health data into model training (RAG, never fine-tuning). Right-to-erasure = wipe device + delete minimal server record.
- **Clinical safety.** Keep language general/wellness (avoid FDA SaMD). Guardrails inject disclaimers and escalate red-flag inputs ("let's get you to someone who can help") with resources.

## Tech stack

| Layer | Tech |
|---|---|
| Mobile | **Flutter** (iOS + Android) · Riverpod · Drift+SQLCipher (encrypted local DB) · go_router · Dio+SSE · speech_to_text / flutter_tts · camera · firebase_messaging |
| Backend | **JDK 25 · Spring Boot 4** (modular monolith) · virtual threads · **Spring AI** · SSE streaming |
| Web (admin) | **Angular 21** (standalone + signals) — internal Admin / AI-observability / compliance console |
| Data | **PostgreSQL** (+ pgvector, TimescaleDB later) · Redis · S3 (encrypted) |
| AI | **Claude via AWS Bedrock (BAA)** — Sonnet (deep) + Haiku (frequent). Prompt caching + model routing + guardrails |
| Cloud | **AWS** |
| Auth | **Social sign-in (Google / Apple) on-device** via OIDC. The provider issues the ID token (JWT); the app holds it + the profile. The backend builds **no login system** — it only **verifies the provider JWT at the edge** (stateless JWKS, pseudonymous `sub`, no user store, no token minting). Verification is documented now, wired in Sprint 2; the gateway is open for local/MVP dev. |

## Data boundary (on-device-first)

- **On device (encrypted):** all health samples, conversations, journals/voice transcripts, memory facts, dimension states, goals/milestones/streaks, food logs & photos, check-in answers, insight history.
- **Backend (minimal, no PHI content):** pseudonymous account keyed by the social-login subject (no passwords, no login system here), consent ledger, subscription status, push tokens + non-PHI notification triggers, coarse profile (display name, timezone, locale), AI usage/cost metering, audit log, optional **end-to-end-encrypted** backup blob (server cannot read).
- **AI calls:** the **device assembles + sanitizes** context (relevant memory + summarized signals, identifiers stripped) → backend `/ai/*` adds the personality system prompt, guardrails, prompt cache, routes to Bedrock, streams back. **Backend does not persist conversation content.**

## Repo structure (three separate repos + shared contracts)

| Repo | Stack | Purpose |
|---|---|---|
| `ryppl-mobile` | Flutter | iOS + Android app (**iOS-first** for the earliest internal build) |
| `ryppl-backend` | Spring Boot 4 / JDK 25 | Thin AI gateway + identity + notifications |
| `ryppl-admin` | Angular 21 | Internal admin / AI-observability / compliance console |
| `ryppl-contracts` | OpenAPI + JSON Schema | **Single source of truth** for the API + the sanitized-AI-context schema; codegen → Dart / Java / TS types. Versioned. |

This `ai-wellness/` folder is the **planning hub** (`requirement/`, `CLAUDE.md`, `MVP-PLAN.md`, `MVP-SPECS.md`, `specs/`, `contracts/`). AWS IaC lives in the backend repo (or a small `ryppl-infra`).

**Identifiers:** base namespace **`com.ryppl`** — iOS bundle id `com.ryppl`, Android applicationId `com.ryppl`, backend Java base package `com.ryppl` (e.g. `com.ryppl.ai`, `com.ryppl.identity`).

## Key references (read these for context)

- `requirement/ARCHITECTURE.md` — full reference architecture + Mermaid diagrams
- `requirement/diagram/ryppl-architecture.*` — single-page system diagram (png/svg/drawio)
- `requirement/mission` + `requirement/AIWellness-Vision-Characteristics.docx` — mission, vision, the 7 characteristics
- `requirement/ryppl-wireframes-complete.html` — all screens (Home · Chat · Goals · Food · Metrics · Streaks · Settings · Onboarding)
- `requirement/MyVivo-Strategic-Review.pdf` — competitive + legal/regulatory constraints
- `MVP-PLAN.md` — the current build plan (work from this)

## Working conventions

- We **plan before building** and iterate ("we'll keep improving"). Don't scaffold large code without confirming the plan.
- Match the wireframe design system: DM Sans, the Ryppl palette, rounded cards, positive-only.
- Every screen, card, and string is checked against the 7 characteristics before it ships.
- Keep the **sanitization boundary** honest: never send raw identifiers or unnecessary PHI off-device.
