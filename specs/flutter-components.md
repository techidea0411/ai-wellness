# Ryppl — Flutter Screen & Component Inventory (MVP)

> For `ryppl-mobile`. Design language from the wireframes: DM Sans, the Ryppl palette, rounded cards, **no red states**. iOS-first.
> **App identifiers:** base namespace **`com.ryppl`** — iOS bundle id `com.ryppl`, Android applicationId `com.ryppl`.

---

## 1. Design tokens

```dart
// colors (from wireframe palette) — NO red/failure colors in product UI
bg=#F4F5F9  surface=#FFFFFF  border=#D8DAE5
text1=#1A1D2E  text2=#555A78  text3=#9096B8
accent=#4A5CF7  accentL=#EEF0FE
green=#1DA85A   comp=#8B5CF6   teal=#0D9488   amber=#E89B2A   rose=#E84591
// momentum colors map to: strong=green, building=teal, balanced=comp, new_focus=accent, room_to_grow=amber
radius=12  ring=… ; font="DM Sans" (+ DM Mono for small labels)
```
A single `RypplTheme` + `AppColors`/`AppText`/`AppSpacing`. "Error"/empty states are **gentle** (soft, encouraging), never red.

---

## 2. Shared design-system components (`design_system/`)

| Widget | Purpose | Key props |
|---|---|---|
| `RypplScaffold` | screen shell + bottom nav + status | `body`, `activeTab` |
| `BottomNav` | Home·Chat·Goals·Food·Metrics | `active`, `onTap` |
| `WellnessRing` | composite score arc in header | `score`, `onTap` (→ dimension sheet) |
| `DimensionSheet` | bottom sheet, AI-ordered top-5 | `dimensions[]` |
| `InsightCard` | one positive insight | `insight` (dimension tag, text, basis) |
| `MilestoneCard` | milestone + overall-goal, forward-only | `milestone`, `goal` |
| `SpeakButton` | primary CTA → Chat voice mode | `promptText` |
| `MetricChip` / `MetricsStrip` | glanceable metrics | `value`, `label`, `onTap` |
| `CompanionMessage` | AI message bubble + TTS | `text`, `onSpeak` |
| `UserMessage` | user bubble | `text` |
| `QuickReplyChips` | 2–4 tappable replies | `replies[]`, `onSelect` |
| `VoiceInputBar` | mic + live transcription | `onResult`, `listening` |
| `ConversationCard` | renders a `Card` (prompt+chips+🎙+📷+skip) | `card`, `onAnswer` |
| `CelebrationOverlay` | Champion Energy moment | `title`, `onShare` |
| `ProgressTrack` | forward-only progress bar | `pct` (never shows deficit) |
| `MomentumBadge` | affirming dimension label | `momentum` |
| `GentleEmpty` | warm empty/offline state | `message`, `cta` |

**Rule:** any user-facing string in these widgets is sourced through the companion-voice rules; no widget renders a red/failure state.

---

## 3. Per-screen inventory

Each screen lists components + data source + states. States are **loading / ready / gentle-empty / offline** (offline = serve local data; AI features show a soft "I'll catch up in a sec" rather than an error).

### Onboarding (`features/onboarding/`)
- Splash → AuthScreen (**Sign in with Google / Apple**, on-device OIDC; ID token → secure storage) → NameStep → GoalStep (chips + voice) → MilestoneStep (`/ai/milestones`, accept/adjust chips) → HealthConnectStep (Apple Health perms) → NotificationPrefsStep → handoff to Home with first companion card waiting.
- Components: `OnboardStepScaffold`, `QuickReplyChips`, `VoiceInputBar`, `ProgressDots`.
- Data: writes profile/goals/consent locally + minimal `PUT /profile`, `POST /consent`.

### Home (`features/home/`)
- `WellnessRing` (→ `DimensionSheet`), `InsightCard`, `MilestoneCard`, `SpeakButton`, `MetricsStrip`, at most one `ConversationCard`.
- Context-aware (morning/afternoon/evening) — `HomeController` (Riverpod) picks greeting, insight, card.
- Data: local DB (dimension_state, insight, goal, health_sample); insight may refresh via `/ai/insight`.
- States: ready instantly from cache; insight hydrates async.

### Companion Chat (`features/chat/`)
- Message list (`CompanionMessage`/`UserMessage`), `QuickReplyChips`, `VoiceInputBar` (STT), TTS playback, 📷 food entry, secondary free-text field.
- `ChatController` streams `/ai/converse` (SSE via Dio); appends tokens; persists messages locally; sends only sanitized `AiContext`.
- Logging (food/mood/water) happens here as `ConversationCard`s.

### Goals (`features/goals/`)
- Goal list, `MilestoneCard`s, history, "suggest a milestone" (`/ai/milestones`). Forward-only progress; setbacks framed with "we".

### Food (`features/food/`)
- Recent logs, "log a meal" → opens `log_meal` card in Chat (📷/🎙). Photo → `/ai/food-vision` → `confirm_food` card. **Image stays on device;** only confirmed `FoodEstimate` persisted.

### Metrics (`features/metrics/`)
- Per-dimension/signal trend charts from on-device time-series; narrative trajectory. `fl_chart` or similar.

### Settings (`features/settings/`)
- Profile, goals, notification windows, connected health, **Privacy & Data** (what's on-device vs sent, export, delete-everything = wipe + `DELETE /account`), consent toggles.

---

## 4. Folder structure (`ryppl-mobile`)

```
lib/
  main.dart
  app/                 # RypplApp, router (go_router), theme
  design_system/       # tokens + shared widgets (section 2)
  features/
    onboarding/  home/  chat/  goals/  food/  metrics/  settings/
      (each: presentation/  controller/ (Riverpod)  models/)
  companion/
    card_engine/       # trigger eval, template loader, queueing
    memory/            # on-device facts + recency/salience ranking
    cards/             # bundled card-library.yaml asset + parser
  data/
    local/             # Drift DB (SQLCipher), DAOs
    health/            # HealthKit/Health Connect (platform channels)
    remote/            # Dio client, SSE, generated ryppl-contracts models
    sanitizer/         # AiContext builder + outbound validator
    sync/              # minimal profile/consent/push/backup
  core/                # secure storage, result types, logging (no PHI)
assets/
  cards/card-library.yaml
ios/  android/         # bundle id / applicationId: com.ryppl
```

## 5. Key packages

`flutter_riverpod` · `go_router` · `drift` + `sqlcipher_flutter_libs` · `flutter_secure_storage` · `dio` (+ SSE) · `health` · `speech_to_text` · `flutter_tts` · `camera`/`image_picker` · `firebase_messaging` + `flutter_local_notifications` · **`google_sign_in` + `sign_in_with_apple`** (social OIDC; ID token to secure storage) · `fl_chart`.

## 6. Cross-cutting rules

- **No PHI in logs/analytics.** Crash/analytics scrub content.
- **Offline-first:** every screen renders from local DB; AI is enhancement, never a blocker.
- **Sanitizer is the only path out:** no repository calls `/ai/*` without passing through the `AiContext` builder + validator.
- **Accessibility:** large tap targets (chips), VoiceOver/TalkBack labels, dynamic type, voice as a first-class input.
- Every widget reviewed against the 7 characteristics + positive-only before merge.
