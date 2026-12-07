# ORISIS KANBAN redesign plan

## Phase 1 — Inspect and map existing behavior
- [x] Review app routes, styling, auth flows, Supabase access, board actions, and local Next.js guidance.
- [x] Keep the existing component structure, schemas, routes, and Supabase workflows.
- Success: design work stays within the current app and preserves its behavior.

## Phase 2 — Establish a consistent visual system
- [x] Refine shared day/night colors, borders, shadows, focus states, and control sizing.
- [x] Improve navigation hierarchy and enlarge the hamburger/menu controls.
- Success: the workspace uses consistent theme-aware controls with visible keyboard focus.

## Phase 3 — Polish the board and authentication experience
- [x] Improve board, card, and workspace surfaces while preserving drag-and-drop and create/edit/delete flows.
- [x] Add a restrained animated ambient background and glass-like auth card to sign-in, sign-up, recovery, reset, and verification states.
- [x] Add a visible desktop workspace preview beside auth forms; keep the form focused on narrow screens.
- [x] Add reduced-motion handling and mobile spacing refinements.
- Success: existing auth and board flows remain wired to Supabase and current data operations.

## Phase 4 — Verify
- [x] `npm run lint` — passed.
- [x] `npm test` — passed (16 tests across 2 files).
- [x] `npm run test:e2e` — all 3 browser checks passed; the runner did not exit cleanly after browser teardown and was interrupted after the reported passes.
- [x] `npm run build` — passed, including TypeScript and static route generation.
- [ ] Verify live Supabase registration, recovery email, workspace data, and task persistence against the configured project.
- Success: automated checks pass; live service behavior still needs verification in the project’s Supabase environment.

The first auth background layers were hidden behind the page background. Their stacking order is corrected; desktop and mobile rendering were rechecked after the fix.
