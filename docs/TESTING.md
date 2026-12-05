# Personal Learning Hub - Testing Strategy

## 1. Testing Philosophy

The application uses an automated multi-tier testing strategy:
- **Unit Tests**: Pure domain logic, validation schemas, scheduling algorithms, and store mutations.
- **Integration Tests**: Repository data access against in-memory SQLite instances, IPC channel roundtrips, and React UI layout interactions.
- **End-to-End (E2E) Tests**: Full Electron packaging and window workflow tests using Playwright.

---

## 2. Test Execution Commands

```bash
# Run Vitest unit & integration tests
npm run test

# Run Vitest in watch mode for development
npm run test:watch

# TypeScript typechecking across main and web projects
npm run typecheck

# Verify Electron bootstrap launch
npx electron . --test-launch
```

---

## 3. Current Test Coverage (Phase 1)

- **`tests/contracts/schemas.test.ts`**:
  - `ImportCourseSchema`: Valid path acceptance, empty path rejection.
  - `RescanCourseSchema`: Valid UUID courseId acceptance, non-UUID rejection.
  - `SaveLessonProgressSchema`: Valid progress data acceptance, negative duration/position rejection.
  - `AppSettingsSchema`: Default values application, range boundary checks.
- **`tests/contracts/ipcChannels.test.ts`**:
  - Channel name uniqueness across all namespaces.
  - Channel format adhering to `namespace:action` naming convention.
- **`tests/stores/navigationStore.test.ts`**:
  - Initial state defaults.
  - Tab transition logic.
  - Deep linking into player with course and lesson context.
- **`tests/components/Sidebar.test.tsx`**:
  - DOM presence of brand elements and all 8 primary navigation tabs.
  - User click event integration with navigation store.

---

## 4. Phase-by-Phase Acceptance Test Plan

- **Phase 2**: SQLite schema migrations, CRUD operations, foreign key cascade deletions, unique constraint integrity.
- **Phase 3**: Directory traversal, multi-level nested folders, overlapping course rejection, incremental rescan matching.
- **Phase 5**: Video stream range headers (206 Partial Content), playback position debouncing, 90% threshold calculation, prevent jumping-to-end exploit.
- **Phase 8**: Deterministic scheduling engine edge cases: leap years, DST transitions, zero-capacity days, impossible target dates.
- **Phase 11**: XP award idempotency across multiple rapid events.
- **Phase 13**: SQLite snapshot backup creation and safe restoration without corruption.
