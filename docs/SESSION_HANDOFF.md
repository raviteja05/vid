# Personal Learning Hub - Session Handoff Document

## 1. Session Status
- **Current Phase**: Phase 9 & Phase 10
- **Status**: **Phase 9 and Phase 10 Complete**. Ready for Phase 11.

---

## 2. Completed Features & Deliverables

### Phase 9: Practice Tasks, Assignments & Workload Estimates
1. **Domain Models & Pure Algorithms**:
   - `src/domain/practice/workload.ts`:
     - `calculateWorkload`: Evaluates true study workload taking video duration, playback speed, note-taking, revision, and practice into account:
       $$\text{Total Workload} = \frac{\text{videoMinutes}}{\text{playbackSpeed}} + \text{notesMinutes} + \text{revisionMinutes} + \text{practiceMinutes}$$
     - `resolveAssignmentStatus`: Determines status based on `dueDate`, reference date, and completion flag, dynamically computing `OVERDUE` for uncompleted tasks past due date.
     - `shouldInsertPracticeCheckpoint`: Milestone trigger helper for periodic practice checkpoints every N lessons or hours.
   - Re-exported via `src/domain/practice/index.ts`.
2. **Shared Schemas, Types & Contracts**:
   - `src/shared/schemas/index.ts`: Added `CreateAssignmentSchema`, `UpdateAssignmentSchema`, `CreatePracticeTaskSchema`, `UpdatePracticeTaskSchema`, `DeleteTaskSchema`, `CalculateWorkloadSchema`.
   - `src/shared/types/index.ts`: Added `Assignment`, `PracticeTask`, `AssignmentProgress`, `WorkloadEstimate`.
   - `src/shared/contracts/index.ts`: Registered `IPC_CHANNELS.PRACTICE`: `list-tasks`, `create-task`, `update-task`, `delete-task`, `list-assignments`, `create-assignment`, `update-assignment`, `delete-assignment`, `calculate-workload`.
   - `src/preload/api.ts`: Implemented typed `WindowApi.practice` bridges.
3. **Practice Repository**:
   - `src/infrastructure/repositories/practiceRepository.ts`:
     - SQLite CRUD operations for `practice_tasks`, `assignments`, and `assignment_progress` with course joins.
     - Dynamic evaluation of overdue states based on due dates.
   - Re-exported via `src/infrastructure/repositories/index.ts`.
4. **IPC Handlers**:
   - Registered handlers in `src/main/ipc/registerIpc.ts` for all practice and assignment operations with Zod validation.
5. **Interactive UI (`PracticeView.tsx`)**:
   - Summary cards: Pending, In Progress, Completed, Overdue.
   - Interactive Workload Calculator widget with speed selector (1.0x to 2.0x) and buffer adjusters.
   - Tab switching between Assignments and Practice Tasks.
   - Filter by course dropdown.
   - Create task/assignment modal with title, course, description, estimated minutes, and due date.
   - Complete / Reopen status toggle, duration badges, and delete actions.

---

### Phase 10: Missed-Session Rescheduling & Learning Debt Recovery
1. **Pure TypeScript Rescheduling Engine**:
   - `src/domain/scheduling/rescheduler.ts`:
     - Preserves completed historical study logs prior to reference date.
     - Detects past missed or partial sessions (`scheduledStart < today` and uncompleted).
     - Calculates accumulated learning debt in minutes and hours.
     - Supports 3 adaptive recovery strategies:
       - `AUTO_REALLOCATE`: Sequentially shifts missed lessons into future active study days starting from today without overloading daily availability capacity.
       - `EXTEND_DEADLINE`: Shifts target completion deadline outwards by required days at standard daily pace.
       - `INCREASE_CAPACITY`: Calculates required extra daily minutes (or applies custom minutes) to maintain existing deadline.
     - Generates updated schedule entries and previews changes.
   - Re-exported via `src/domain/scheduling/index.ts`.
2. **Shared Schemas, Types & Contracts**:
   - `src/shared/schemas/index.ts`: Added `ReschedulePlanSchema`.
   - `src/shared/types/index.ts`: Defined `RescheduleStrategy`, `ReschedulePreview`.
   - `src/shared/contracts/index.ts`: Added `IPC_CHANNELS.CALENDAR`: `PREVIEW_RESCHEDULE`, `APPLY_RESCHEDULE`.
   - `src/preload/api.ts`: Implemented `calendar.previewReschedule` and `calendar.applyReschedule`.
3. **Atomic Reschedule Persistence**:
   - `ScheduleRepository.applyReschedulePlan()` in `src/infrastructure/repositories/scheduleRepository.ts`:
     - Replaces scheduled entries and updates `learning_plans.target_date` inside an atomic SQLite transaction.
4. **IPC Handlers**:
   - Registered handlers in `src/main/ipc/registerIpc.ts` for preview and apply rescheduling.
5. **Interactive UI Integration**:
   - `src/renderer/src/features/calendar/RescheduleDialog.tsx`:
     - Modal displaying exact learning debt callout.
     - Strategy selector with custom minutes input for capacity boost.
     - Live impact preview showing reallocated session counts, new deadline, and explanation.
     - "Apply Reschedule" button committing updates atomically and refreshing timetable immediately.
   - `src/renderer/src/features/calendar/CalendarView.tsx`:
     - Quick "Reschedule" button next to "Behind: Xm Debt" badge when learning debt exists.
   - `src/renderer/src/features/dashboard/DashboardView.tsx`:
     - Prominent Learning Debt alert banner when active plan is behind, linking directly to Calendar Rescheduler.

---

## 3. Files Created / Modified
- `src/domain/practice/workload.ts` (New)
- `src/domain/practice/index.ts` (New)
- `src/domain/scheduling/rescheduler.ts` (New)
- `src/domain/scheduling/index.ts` (Modified)
- `src/shared/types/index.ts` (Modified)
- `src/shared/schemas/index.ts` (Modified)
- `src/shared/contracts/index.ts` (Modified)
- `src/preload/api.ts` (Modified)
- `src/infrastructure/repositories/practiceRepository.ts` (New)
- `src/infrastructure/repositories/scheduleRepository.ts` (Modified)
- `src/infrastructure/repositories/index.ts` (Modified)
- `src/main/ipc/registerIpc.ts` (Modified)
- `src/renderer/src/features/practice/PracticeView.tsx` (Modified)
- `src/renderer/src/features/calendar/RescheduleDialog.tsx` (New)
- `src/renderer/src/features/calendar/CalendarView.tsx` (Modified)
- `src/renderer/src/features/dashboard/DashboardView.tsx` (Modified)
- `tests/domain/workload.test.ts` (New)
- `tests/domain/rescheduler.test.ts` (New)
- `tests/repositories/practiceRepository.test.ts` (New)
- `tests/repositories/rescheduling.test.ts` (New)
- `tests/components/PracticeView.test.tsx` (New)
- `tests/components/RescheduleDialog.test.tsx` (New)
- `tests/contracts/schemas.test.ts` (Modified)
- `docs/IMPLEMENTATION_PLAN.md` (Updated)
- `docs/DECISIONS.md` (Updated - ADR-015 and ADR-016 added)
- `docs/KNOWN_ISSUES.md` (Updated)
- `docs/SESSION_HANDOFF.md` (Updated)

---

## 4. Test Results & Verification
- **Typecheck**: `npm run typecheck` -> 0 errors.
- **Unit & Integration Tests**: `npm run test` -> 33 test suites, 160 passed, 0 failed.
- **Production Build**: `npm run build` -> Clean SSR, preload, and renderer bundles.
- **Electron Launch**: `npx electron . --test-launch` -> Initialized database, registered media protocol, clean exit.

---

## 5. Instructions for Next Session (Phase 11)
- **Target Milestone**: Phase 11 - Analytics, Learning Streaks, Heatmap & Gamification (XP / Level System).
- **Key Tasks**:
  1. Calculate consecutive daily study streaks and total hours learned.
  2. Implement year-grid activity heatmap (GitHub/Udemy style).
  3. Wire idempotent XP awards and level progressions into `RewardsView.tsx` and `AnalyticsView.tsx`.
