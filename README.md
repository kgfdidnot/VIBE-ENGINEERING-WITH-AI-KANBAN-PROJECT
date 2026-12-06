# ORISIS KANBAN

Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Never add a database password or service-role key to the frontend.

Run `supabase/schema.sql` in the Supabase SQL Editor, enable email sign-ups under **Authentication**, and add your local and deployed app URLs to Supabase **Authentication → URL Configuration → Redirect URLs**. Email verification, password recovery, and team invitations use Supabase Auth email links. Team invitations and shared workspaces depend on the schema being installed. Then start the app with `npm run dev -- --port 3001`.

Run checks with `npm run lint`, `npm test`, `npm run test:e2e`, and `npm run build`.
