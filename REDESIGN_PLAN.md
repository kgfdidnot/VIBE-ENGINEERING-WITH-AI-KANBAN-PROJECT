# ORISIS KANBAN redesign plan

- [x] Phase 1 - Auth and brand: Supabase sign-in, sign-up with full name, email verification, password recovery/reset, ORISIS KANBAN brand, account email, and sign-out. Success: auth actions use Supabase and validate form input.
- [x] Phase 2 - Workspace shell: responsive collapsible navigation, mobile drawer, top bar, search shortcut, theme control, notifications empty state, and profile menu. Success: navigation opens its view and mobile layout works.
- [x] Phase 3 - Board and data views: persistent tasks with priority, due date, labels, and project links; persistent project CRUD; board-driven metrics, reports, calendar, and activity; shared workspace membership, email invitations, and owner-managed member roles. Success: workspace data uses Supabase RLS and invites can be accepted by the matching email account.
- [ ] Phase 4 - Code verification: lint, unit tests, Playwright auth/mobile flows, and production build. Supabase database behavior still requires the SQL setup in the project dashboard.

## Setup remaining

Run `supabase/schema.sql` in the Supabase SQL Editor, configure Auth email and redirect URLs, then verify registration, board persistence, and invitations with your project. Expanded notification preferences and a live notification feed remain outside this MVP.
