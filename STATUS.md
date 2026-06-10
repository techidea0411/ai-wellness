# Ryppl — Build Status & Resume Notes

> Last updated: 2026-06-09 · Sprint 0 (foundations) in progress. Read this first when resuming.

## Where everything lives
```
/Users/velmuruganpichandi/
  ai-wellness/                 ← PLANNING HUB (this folder): docs, specs, wireframes, skill
    CLAUDE.md  MVP-PLAN.md  MVP-SPECS.md  STATUS.md
    contracts/openapi.yaml     (working copy; canonical lives in ryppl-contracts)
    specs/  requirement/  .claude/skills/ryppl-companion-voice/
  ryppl/                       ← BUILD REPOS (grouped parent; each is its own git repo)
    ryppl-backend/             Spring Boot 4 · JDK 25 — BUILDS & BOOTS ✓
    ryppl-mobile/              Flutter skeleton (hand-scaffolded)
    ryppl-admin/               Angular 21 skeleton (hand-scaffolded)
    ryppl-contracts/           OpenAPI source of truth
```

## Confirmed decisions (do not re-litigate)
- Stack: Flutter · JDK 25 + Spring Boot 4 · Angular 21 · PostgreSQL · Claude via AWS Bedrock (BAA).
- **Three separate repos**, grouped under `ryppl/`. **iOS-first.** Beachhead decided later (dimension-agnostic MVP).
- **On-device-first**: bulk of data encrypted on phone; only sanitized, pseudonymous `AiContext` leaves.
- **Auth**: social sign-in (Google/Apple) on-device; profile on-device. Backend has **no login system**; it only **verifies the provider JWT at the edge** (stateless, pseudonymous sub) — documented now, **wired in Sprint 2**. Gateway open for local/MVP.
- Package/namespace: **`com.ryppl`** (iOS bundle id, Android applicationId, Java base package).

## Done so far (Sprint 0)
- ✅ `ryppl-backend`: real Maven SB4/Java-25 project. Modular packages `com.ryppl.{ai, ai.dto, guardrails, common}`. AI gateway: `AiController` (SSE `/v1/ai/converse`, `/insight`, `/checkin-card`) → `CompanionService` (StubCompanionService, real companion voice) → `ModelRouter` (Haiku↔Sonnet) + `PromptProvider` (cached system prompt in `resources/prompts/`) + `SafetyClassifier` (escalation stub). **`./mvnw test` passes; boots on `local` profile (no DB/auth).**
- ✅ `ryppl-contracts`: `openapi.yaml` (10 paths, 16 schemas) with `AiContext` sanitization boundary (`additionalProperties:false`) + provider-JWT security scheme; codegen scripts.
- ✅ `ryppl-mobile`: `pubspec.yaml` (MVP deps), design tokens (`AppColors`/`AppTheme`, positive-only), runnable placeholder `main.dart`, `lib/` structure (features·companion·data·core·design_system), bundled `assets/cards/card-library.yaml`.
- ✅ `ryppl-admin`: minimal Angular 21 standalone app (shell + routing + zoneless).
- ✅ Planning docs all updated for the above decisions.

## Sprint 1 — Onboarding + shell — CODE COMPLETE (✅ written, ⏳ unverified: Flutter not installed)
Built ~3,100 lines across 33 Dart files in `ryppl-mobile/lib`, aligned to the new `ryppl-use-cases.docx` (UC-01→05):
- **Domain**: 9 dimensions + momentum, Profile (name/sex/DOB/height/weight/units), Goal/Milestone, NotificationPrefs (5 types), Feeling.
- **Local DB**: Drift + **SQLCipher** encrypted connection (key in keychain), tables + `LocalRepository`.
- **Auth**: `AuthService` (Google/Apple on-device; ID token → secure storage; email fallback stubbed).
- **Design system**: QuickReplyChips, OnboardScaffold+ProgressDots, PrimaryButton, BottomNav, WellnessRing, InsightCard, MilestoneCard, SpeakButton, MetricsStrip, MomentumBadge, DimensionSheet, GentleEmpty.
- **Onboarding flow** (8 steps): welcome → auth → name → about-you (sex/DOB/height/weight) → goal (8 chips+text) → challenges → AI plan+milestone → health-connect+5 notifications.
- **Home**: context-aware (morning/afternoon/evening), **emotional check-in FIRST** (emotion before data), insight, milestone+goal, speak, metrics, wellness-ring → dimension sheet.
- **Shell**: 5-tab bottom nav (Home live; Chat/Goals/Food/Metrics warm placeholders) + RootGate (onboarding vs shell).

### To verify/run Sprint 1 (needs Flutter installed — NOT on this machine)
1. `cd ryppl-mobile && flutter create --org com.ryppl --project-name ryppl --platforms=ios,android .` (adds native folders)
2. `flutter pub get`
3. **`dart run build_runner build --delete-conflicting-outputs`** ← REQUIRED: generates `lib/data/local/database.g.dart` (Drift). The analyzer/compile will error on `part 'database.g.dart'` until this runs.
4. Add DM Sans `.ttf` files to `assets/fonts/` (referenced in pubspec).
5. `flutter analyze` then `flutter run` (iOS sim). Expect minor analyzer nits to clean up — code was written without a local compiler.

## Sprint 2 — Companion + card engine — CODE COMPLETE (mobile ⏳ unverified; backend ✅ builds + boots on Postgres)
Mobile (~1,200 more lines; 45 Dart files total):
- **Remote/SSE**: `CompanionApi` streams `/v1/ai/converse` (Dio SSE); `AiContext` model + **`ContextSanitizer`** (only path off-device, allow-list validated) + `MemoryRanker` (recency+salience top-k).
- **Memory**: `memory_facts` table + repo; onboarding now seeds the first goal/challenge facts (moat from day 1).
- **Card engine**: parses bundled `card-library.yaml` (`CardEngine`), `CompanionCard`/`CardReply` models, `ConversationCard` widget; surfaced inline in Chat as a part-of-day check-in.
- **Voice**: `VoiceService` (speech_to_text + flutter_tts) — hold-to-talk STT + spoken replies.
- **Chat**: `ChatController` (streams, persists every turn locally, voice mode, card answers) + `ChatScreen` (bubbles, listening bar, input bar). Home's emotional check-in ("Tell Ryppl") + speak button now open Chat with context; Chat tab is live in the shell.
- New DB tables: `messages`, `memory_facts`, `card_answers` (→ still needs `build_runner` codegen).

Backend (✅ verified):
- **JWT edge-verification** added: multi-issuer (Google + Apple) resource-server on non-local profiles; `local` stays open. Builds green.
- **Local PostgreSQL wired**: `local` profile → `localhost:5432/ryppl` (role/db `ryppl`/`ryppl`), `ddl-auto=update`. Booted successfully; Hibernate created the `ai_usage` table (no-PHI metering entity under `com.ryppl.metering`).
- New **`test`** profile is hermetic (no DB) for the context-load test; `./mvnw test` green.

### Postgres (already created on this machine)
Role `ryppl` / db `ryppl` exist. To recreate elsewhere: `psql -d postgres -c "CREATE ROLE ryppl LOGIN PASSWORD 'ryppl';" -c "CREATE DATABASE ryppl OWNER ryppl;"`

## Sprint 3 — Health + insight — CODE COMPLETE (mobile ⏳ unverified; backend ✅ green)
Mobile (51 Dart files, ~5,060 lines):
- **Real health reads**: `HealthService` now uses the `health` plugin (configure + requestAuthorization + reads steps/sleep/HR/HRV/active-energy/weight; daily step bucketing). New `health_samples` table + repo.
- **DimensionEngine**: turns signals → positive-only 9-dimension scores + affirming momentum (trend = recent vs earlier half) + composite ring + home metric chips. Pure/deterministic.
- **Health sync**: `dimensionResultProvider` reads live (if authorized) → persists on-device → computes; falls back to stored data offline.
- **Real AI insight**: `InsightApi` fetches `/ai/insight` through the sanitizer; Home shows it (warm fallback when offline/thin). `home_controller` rebuilt around real dimensions + metrics + insight.
- **Metrics screen**: 9-dimension grid + per-dimension trend sheet (`SparkChart` via fl_chart); Metrics tab now live in the shell.

Backend (✅ verified): `StubCompanionService.insight` now grounds the insight in the lead dimension's sanitized signal/momentum. `./mvnw test` green, boots on local Postgres.

### iOS/Android health permissions (add after `flutter create` generates native folders)
- **iOS**: enable the HealthKit capability; add `NSHealthShareUsageDescription` (and `NSHealthUpdateUsageDescription`) to `ios/Runner/Info.plist`; add the HealthKit entitlement.
- **Android**: add Health Connect permissions + the permissions-rationale activity to `AndroidManifest.xml` (see the `health` plugin README).

## Sprint 4 — Food + check-ins + nudges — CODE COMPLETE (mobile ⏳ unverified; backend ✅ green)
Mobile (57 Dart files, ~5,870 lines):
- **Food by photo (UC-06)**: `FoodVisionApi` (multipart → `/ai/food-vision`), chat camera button → estimate → **confirm card** → store. `food_logs` table + repo; photo stays on device.
- **Food screen**: today's timeline + kcal/protein/meals totals; "Log a meal" → chat photo flow. Tab is live.
- **Local notifications**: `NotificationService` (flutter_local_notifications + timezone) schedules morning/afternoon/evening from prefs, **quality cap** (`NotificationQuality.maxPerDay`), tap → Chat (`pendingTabProvider` + opener). Scheduled on onboarding-complete + app start.
- **Proactive triggers (UC-07/20)**: on-device `ProactiveTriggers` (absence ≥2 days, short-sleep signal) → one caring Home card slot + optional notification. Care, never surveillance.
- App now boots via `UncontrolledProviderScope` (shared container for notification init).
- New deps: `timezone`, `flutter_timezone`. New DB table: `food_logs` (→ still needs `build_runner`).

Backend (✅ verified): added `POST /ai/food-vision` (multipart image + context → FoodEstimate; image processed in-memory, never stored). **Note: Spring Boot 4 ships Jackson 3** — `ObjectMapper` is `tools.jackson.databind.ObjectMapper` (not `com.fasterxml...`). `./mvnw test` green; boots on local Postgres.

### Native notes for Sprint 4 (after `flutter create`)
- iOS: camera + photo-library usage strings (`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`); enable Push/Notifications; `flutter_local_notifications` iOS setup.
- Android: `POST_NOTIFICATIONS` permission (API 33+), exact-alarm considerations for scheduling.

## Sprint 5 — Goals + trends + polish — CODE COMPLETE (mobile ⏳ unverified; backend ✅ green)
Mobile (64 Dart files, ~6,600 lines):
- **Goals screen (UC-10/12)**: dual progress per goal, positive momentum notes, **Adjust** bottom sheet (ask-before-advice → recalibrate easier/stretch), **Mark complete** path. Tab live.
- **Milestone celebration (UC-11)**: `CelebrationSheet` (Champion Energy) + **champion share** via `share_plus`; proposes next milestone (AI `/ai/milestones` with local fallback). Completing a milestone records a `win` memory fact.
- **Weekly review (UC-15)**: on-device `weeklyReviewProvider` composes a warm narrative + 3 earned wins + gentle next focus; `WeeklyReviewScreen` + share; "This week" card on Home.
- **Streaks (positive-only)**: `streakProvider` counts consecutive engagement days (Child's Grace — never "broken"); banner on Goals.
- **Accessibility**: Semantics on the wellness ring + bottom nav (more to layer in).
- New dep: `share_plus`. New API client: `MilestonesApi`.

Backend (✅ verified): added `POST /ai/milestones` (suggestions). `./mvnw test` green; boots on local Postgres.

---

## ✅ VERIFICATION PASS DONE (2026-06-10) — all three apps compile
Flutter 3.44.1 / Dart 3.12.1 installed via Homebrew. Results:
- **ryppl-mobile**: `flutter create` (native folders generated) · `flutter pub get` ✓ · `build_runner` generated `database.g.dart` (9 tables, Drift validated) · **`flutter analyze` → No issues found ✓** · **`flutter test` ✓**.
  Fixes made during the pass: `dart fix` auto-applied 139 lint fixes; renamed `Tab`→`AppTab` (collided with Material `Tab`); `OnboardScaffold` param `totalSteps`→`total`; hid Drift row classes (`Profile`/`Goal`/… clash with domain) in `local_repository`; added `sqlite3/open.dart` import; added `uiLocalNotificationDateInterpretation` to `zonedSchedule`; replaced default `widget_test`; **commented out the DM Sans `fonts:` block in pubspec (fonts not yet added — uses system font; drop `.ttf`s into `assets/fonts/` and re-enable).**
- **ryppl-backend**: `./mvnw test` ✓, boots on local Postgres (ai_usage table created).
- **ryppl-admin**: bumped `typescript`→`~5.9.2` (Angular 21 peer); `npm install` ✓ · `ng build` ✓.

### To RUN each app
- **Backend** (Postgres must be running): `cd ryppl/ryppl-backend && ./mvnw spring-boot:run -Dspring-boot.run.profiles=local` → http://localhost:8080
- **Admin**: `cd ryppl/ryppl-admin && npm start` → http://localhost:4200
- **Mobile**: needs **Xcode** (iOS) or **Android Studio** (Android) — neither installed yet. After installing one: `cd ryppl/ryppl-mobile && flutter run`. (Web/macOS targets won't work — native plugins SQLCipher/HealthKit/etc. are mobile-only.) Set the gateway URL with `--dart-define=RYPPL_API_BASE=http://<your-ip>:8080` (iOS sim can use localhost; Android emulator uses `http://10.0.2.2:8080`).

## 🎉 MVP feature-complete (Sprints 0–5) — pending real-device run + Bedrock
All five MVP sprints are written. The product loop exists end-to-end:
**onboard → real health → living 9 dimensions → grounded daily insight → memory-aware voice/card chat → food-by-photo → proactive caring nudges → goals/celebration/weekly-review** — on-device-first through a sanitizing AI gateway on local Postgres.

### The remaining gates before it actually runs
1. **Install Flutter and verify** (still not installed here): `flutter create --org com.ryppl --project-name ryppl --platforms=ios,android .` → `flutter pub get` → **`dart run build_runner build --delete-conflicting-outputs`** (generates `database.g.dart` for 9 tables) → `flutter analyze` (expect accumulated nits to clean) → `flutter run`. Add DM Sans fonts to `assets/fonts/`.
2. **Native permissions** (per sprint, after `flutter create`): HealthKit (S3), camera/photo + notifications (S4) — see the iOS/Android notes in the sprint sections above.
3. **Swap the AI stub → Bedrock**: replace `StubCompanionService` with a Spring AI Bedrock impl once the SB4-compatible Spring AI line is pinned (the whole pipeline — router, guardrails, prompt assembly, SSE, all endpoints — is already built around the `CompanionService` interface).
4. **Backend hardening**: enable JWT edge-verification on a deployed profile; add the remaining no-PHI entities (consent ledger, push tokens) as needed.

### Post-MVP (deferred by design)
Voice biomarkers · social scorecard/leaderboards · Phase-4 prescription/lab document intelligence (SaMD) · E2E-encrypted cloud backup · wearables beyond Apple/Android Health.

## Known notes
- Flutter not installed here → mobile native folders (`ios/`, `android/`) are generated by `flutter create` (gitignored). DM Sans font files still need to be dropped into `ryppl-mobile/assets/fonts/`.
- Spring AI / Bedrock dependency is commented in the backend pom until the SB4-compatible line is pinned; the AI layer runs on `StubCompanionService` until then.
- A background `spring-boot:run` once filled the harness temp fs — kill stray `java`/`spring-boot:run` processes if output capture acts up.
