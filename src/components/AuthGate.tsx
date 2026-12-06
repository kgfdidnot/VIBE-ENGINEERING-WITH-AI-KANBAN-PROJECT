"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { KanbanBoard } from "./KanbanBoard";

export function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(!supabase);
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) =>
      setSession(nextSession)
    );
    return () => data.subscription.unsubscribe();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    const result = register
      ? await supabase.auth.signUp({ email, password })
      : await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (result.error) setMessage(result.error.message);
    else if (register && !result.data.session)
      setMessage("Check your email to confirm your account, then sign in.");
  }

  if (!ready) return <div className="p-10 text-center">Loading your workspace…</div>;
  if (session) return <KanbanBoard userId={session.user.id} onSignOut={() => void supabase?.auth.signOut()} />;

  return (
    <main className="flex min-h-screen items-center justify-center p-6" style={{ background: "var(--bg-canvas)", color: "var(--text-primary)" }}>
      <form onSubmit={handleSubmit} className="w-full max-w-md space-y-5 rounded-2xl border bg-white p-8 shadow-xl">
        <div>
          <p className="text-sm font-semibold uppercase tracking-widest text-indigo-600">ORISIS</p>
          <h1 className="mt-2 text-2xl font-bold">{register ? "Create your workspace" : "Sign in to your workspace"}</h1>
          <p className="mt-2 text-sm text-slate-600">Your board is private to your account.</p>
        </div>
        <label className="block text-sm font-medium">Email
          <input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </label>
        <label className="block text-sm font-medium">Password
          <input required type="password" minLength={6} autoComplete={register ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5" />
        </label>
        {message && <p role="status" className="text-sm text-slate-700">{message}</p>}
        {!supabase && <p className="text-sm text-red-700">Set the Supabase URL and publishable key in frontend/.env.local, then restart the app.</p>}
        <button disabled={busy || !supabase} className="w-full rounded-lg bg-indigo-700 px-4 py-3 font-semibold text-white disabled:opacity-50">{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
        <button type="button" onClick={() => { setRegister(!register); setMessage(""); }} className="w-full text-sm font-medium text-indigo-700">{register ? "Already registered? Sign in" : "Need an account? Sign up"}</button>
      </form>
    </main>
  );
}
