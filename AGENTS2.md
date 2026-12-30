# AGENTS2.md: ORISIS Kanban redesign

## 1. Mission
Renovate the existing ORISIS Kanban app
(live: https://vibe-engineering-with-ai-kanban-pro-alpha.vercel.app/).
This is a redesign of a working app, **not** a rewrite from scratch.

Fix, in this order of priority:
1. Cards cannot be dragged on mobile (most important).
2. The theme/visual design is weak.
3. Functionality and cross-device compatibility need work.
4. Performance and polish.

**Work autonomously:** complete all phases in one go. Do not stop to ask for approval
unless an action could lose user data or needs something listed in section 2.

## 2. Hard rules
- Read the codebase before changing anything. Detect the real framework, styling
  method, state management, storage and drag library. Do not assume them.
- Keep every existing feature unless the owner approves removing it.
- **Never lose user data.** Find the current storage keys/schema first. If the
  schema changes, write a versioned, idempotent migration and back up the old value.
- Work on a new branch `redesign`. Small commits, one concern each.
- Do not deploy, push to `main`, add a backend/auth, or swap the framework without asking.
- Add a dependency only if it clearly earns its size. State why.
- Never claim something works unless you ran it. Say what you could not test.

## 3. Phase 0: audit (no code changes)
Run the app and the production build. Report:
- Stack, folder structure, feature list, data model, storage keys.
- Why touch drag fails (point to the exact file and line). Common causes: native
  HTML5 `draggable` / `onDragStart` events (unreliable on touch), mouse-only
  events, a library without a touch sensor, or wrong `touch-action`.
- Theme problems: hard-coded colors, contrast failures, inconsistent spacing.
- Layout at 320, 375, 768, 1024 and 1440 px.
- Baseline Lighthouse (mobile) scores and bundle size.

Then write a short plan and continue straight to Phase 1.

## 4. Phase 1: drag and drop
Library: React → `@dnd-kit/core` + `@dnd-kit/sortable`. Non-React → `SortableJS`.
Check current official docs before installing. Remove the old drag code completely.

Required behavior:
- Works with mouse, touch, pen and keyboard.
- Reorder inside a column, move across columns and lanes, drop into empty columns.
- Touch: long-press about 200 ms (tolerance about 8 px) starts the drag, so a
  normal swipe still scrolls. Mouse: starts after 5 px of movement.
- Cards use `touch-action: manipulation`; do not put `touch-action: none` on the
  whole card. If a dedicated drag handle is used, `none` goes on the handle only.
- Prevent text selection and the iOS long-press callout on cards.
- Auto-scroll horizontally and vertically near edges. Turn CSS scroll-snap off
  while dragging, then restore it.
- Show a lifted drag preview and a clear drop placeholder. Cancel with Escape.
- Order persists after reload.
- Every card also has a **"Move to…"** menu (column and lane), for people who
  cannot or prefer not to drag.

## 5. Phase 2: design
Concept: a real team wall of sticky notes with swimlanes. Clean, bright, readable.
Reference layout: columns **To Do / In Progress / Done** across the top, lanes
**Marketing / Design / Development** down the side, sticky-note cards.
If the existing app has different columns or no lanes, keep the user's data and
propose a mapping first (old cards go to a default "General" lane).

### Tokens (CSS variables only, no hard-coded colors in components)
| Token | Light | Dark |
|---|---|---|
| `--bg` | #EEF1F4 | #12161D |
| `--surface` | #FFFFFF | #1B212B |
| `--ink` | #1D2430 | #E8ECF2 |
| `--ink-muted` | #5A6472 | #A5AFBD |
| `--header` | #4A5260 | #2A323F |
| `--accent` | #2F5BD7 | #8AA8FF |
| `--lane-marketing` | #DDEFD6 | #1C2A22 |
| `--lane-design` | #D6ECF8 | #172834 |
| `--lane-dev` | #F8DCE0 | #2D1E24 |
| `--note-yellow` | #FFE58A | #E9CF6B |
| `--note-white` | #FDFDFB | #D9DEE5 |

- Notes keep dark text (`#1D2430`) in both themes.
- Theme: Light / Dark / System. Remember the choice. No flash of wrong theme on load.
- Update `meta theme-color` with the theme.
- Font: Figtree (self-hosted, `font-display: swap`) with a system fallback.
- Spacing on a 4/8 px scale. Note radius 3 px, panels 10 px.
- Signature detail: sticky notes with a soft bottom-corner lift shadow. Keep
  everything else quiet. No heavy gradients, glassmorphism or decorative animation.
- Motion only in response to user actions, 150–200 ms, respect
  `prefers-reduced-motion`.

### Responsive layout
- **≥1024 px:** full grid, sticky column headers and lane labels.
- **640–1023 px:** columns scroll horizontally, lane labels stay visible.
- **<640 px:** one column about 85vw wide with the next one peeking, swipe with
  scroll-snap, status tabs with card counts on top (tap to jump), lanes as
  collapsible sections, "Add task" button reachable by thumb.
- Use `100dvh`, safe-area insets, touch targets at least 44×44 px, inputs at
  least 16 px (prevents iOS zoom). No page-level horizontal scroll.

## 6. Phase 3: functionality
Keep what exists; add what is missing:
- Create, edit, duplicate, delete tasks. Delete offers **Undo**.
- Fields: title (required), description, lane, status, priority, due date, note color.
- Overdue and priority shown with text or icon, not color alone.
- Search, plus filters for lane and priority.
- Autosave. Handle corrupt or full storage without crashing.
- Export and import JSON, with validation and confirmation before overwrite.
- Helpful empty states and clear error messages.
- Task editor: bottom sheet on mobile, dialog on desktop, focus trapped, Escape closes.

## 7. Phase 4: performance and quality
Targets (measure before and after, never regress the baseline):
- Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95.
- LCP < 2.5 s, CLS < 0.1, INP < 200 ms.
- Initial JS under 200 KB gzip where the current stack allows.
- Smooth dragging with 200 cards: memoize cards, animate only `transform` and
  `opacity`, no storage writes during drag (write on drop).
- Lazy-load the editor and import/export code.

Accessibility: WCAG AA contrast, visible focus, semantic headings and buttons,
screen-reader announcements for drag actions.

Compatibility: current Chrome, Edge, Firefox, Safari, iOS Safari, Android Chrome.

## 8. Verification
- Lint, type-check (if used) and production build pass with no console errors.
- Add Playwright tests: create, edit, delete/undo, move between columns, reload
  persistence, theme switch. Run desktop Chrome, mobile Chrome and mobile WebKit.
- Emulation does not prove touch drag. Give the owner a checklist for a **real
  phone**: swipe to scroll, long-press drag, drag to an off-screen column, drop
  into an empty column, reload.

## 9. Finish and show
After each phase, verify it, commit, and continue to the next without waiting.
When everything is done, run the app, open it in the browser, and show
screenshots at 375 px and 1440 px. End with a short summary: what changed,
what was tested, and what still needs a check on a real phone. Finish with the
line: "Kaam ho gaya hai, review kar lein." Say this only if it is true; if
anything is unfinished, name it.
