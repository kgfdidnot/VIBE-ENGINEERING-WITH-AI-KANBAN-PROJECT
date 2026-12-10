"use client";

import { useEffect, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { setRememberSession, supabase } from "@/lib/supabase";
import { BrandMark } from "./BrandMark";
import { KanbanBoard } from "./KanbanBoard";
import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "./ThemeProvider";
import type { WorkspaceOption } from "./WorkspaceChrome";

type AuthMode = "signin" | "signup" | "forgot" | "reset" | "verify";

export function AuthGate() {
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [ready, setReady] = useState(!supabase);
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { resolvedTheme, toggleTheme } = useTheme();

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      setWorkspaceReady(false);
      if (event === "PASSWORD_RECOVERY") setMode("reset");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session || !supabase || mode === "reset") return;
    let active = true;
    void (async () => {
      const inviteId = new URLSearchParams(window.location.search).get("invite");
      if (inviteId) {
        const { error: inviteError } = await supabase.rpc("accept_orisis_invite", { invite_id: inviteId });
        if (inviteError && active) setError(inviteError.message);
        if (!inviteError) window.history.replaceState({}, "", window.location.pathname);
      }
      const { data, error: workspaceError } = await supabase.from("workspace_members")
        .select("workspace_id, role, workspaces!inner(id, owner_id, name)")
        .eq("user_id", session.user.id);
      if (!active) return;
      if (workspaceError || !data?.length) {
        const fallback = { id: `personal-${session.user.id}`, ownerId: session.user.id, name: "Personal workspace", role: "owner" };
        setWorkspaces([fallback]);
        setWorkspaceId(fallback.id);
        if (workspaceError) setError(`Workspace setup is incomplete: ${workspaceError.message}`);
      } else {
        const options = (data as unknown as { workspace_id: string; role: string; workspaces: { id: string; owner_id: string; name: string } }[]).map((row) => ({ id: row.workspace_id, ownerId: row.workspaces.owner_id, name: row.workspaces.name, role: row.role }));
        setWorkspaces(options);
        const stored = window.localStorage.getItem("orisis-workspace");
        setWorkspaceId(options.some((option) => option.id === stored) ? stored! : options[0].id);
      }
      setWorkspaceReady(true);
    })();
    return () => { active = false; };
  }, [session, mode]);

  function selectWorkspace(id: string) {
    setWorkspaceId(id);
    window.localStorage.setItem("orisis-workspace", id);
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setRememberSession(remember);
    setMessage("");
    setError("");

    if (mode === "signup" && password !== confirmPassword) {
      setError("Your passwords do not match.");
      setBusy(false);
      return;
    }
    if (mode === "signup" && !termsAccepted) {
      setError("Please accept the terms to create your account.");
      setBusy(false);
      return;
    }

    if (mode === "signup") {
      const { data, error: authError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() } },
      });
      if (authError) setError(authError.message);
      else if (!data.session) { setMode("verify"); setMessage("A verification message has been sent if the address can receive sign-in email."); }
      else setMessage("Your account is ready.");
    } else if (mode === "forgot") {
      const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/?mode=reset`,
      });
      if (authError) setError(authError.message);
      else setMessage("If an account matches that email, a reset link is on its way.");
    } else if (mode === "reset") {
      const { error: authError } = await supabase.auth.updateUser({ password });
      if (authError) setError(authError.message);
      else {
        setMode("signin");
        setMessage("Your password has been updated.");
      }
    } else {
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (authError) setError(authError.message);
    }
    setBusy(false);
  }

  async function resendVerification() {
    if (!supabase) return;
    setBusy(true);
    setMessage("");
    setError("");
    const { error: authError } = await supabase.auth.resend({ type: "signup", email: email.trim() });
    if (authError) setError(authError.message);
    else setMessage("If this account is still waiting for verification, a new email is on its way.");
    setBusy(false);
  }

  if (!ready) return <AuthLoading />;
  if (session && mode !== "reset" && !workspaceReady) return <AuthLoading />;
  if (session && mode !== "reset") {
    const activeWorkspace = workspaces.find((workspace) => workspace.id === workspaceId) ?? workspaces[0];
    return (
      <KanbanBoard
        key={activeWorkspace?.id ?? session.user.id}
        userId={session.user.id}
        boardOwnerId={activeWorkspace?.ownerId ?? session.user.id}
        workspaceId={activeWorkspace?.id ?? `personal-${session.user.id}`}
        workspaces={workspaces}
        onWorkspaceChange={selectWorkspace}
        userEmail={session.user.email ?? ""}
        userName={session.user.user_metadata.full_name ?? ""}
        onSignOut={() => void supabase?.auth.signOut()}
      />
    );
  }

  const title = mode === "signup" ? "Create your account" : mode === "forgot" ? "Reset your password" : mode === "reset" ? "Choose a new password" : mode === "verify" ? "Verify your email" : "Welcome back";
  const description = mode === "signup" ? "Set up your workspace and bring your work together." : mode === "forgot" ? "We’ll email you a secure link to reset your password." : mode === "reset" ? "Use a new password you haven’t used before." : mode === "verify" ? `We sent a verification email to ${email}. Confirm it to finish setting up your account.` : "Sign in to pick up where your team left off.";

  return (
    <main className="auth-page">
      <div className="auth-theme-corner">
        <ThemeToggle theme={resolvedTheme} onToggle={(origin) => toggleTheme({ originElement: origin })} />
      </div>
      <div className="auth-shell">
        <aside className="auth-showcase" aria-label="ORISIS Kanban workspace preview">
          <div className="showcase-kicker"><span className="showcase-kicker-dot" /> TEAM WORK, IN FOCUS</div>
          <h2>Make room for<br /><span>great work.</span></h2>
          <p className="showcase-description">A calmer way to turn team plans into steady, visible progress.</p>
          <div className="showcase-board" aria-hidden="true">
            <div className="showcase-board-top"><span><i /> PRODUCT LAUNCH</span><span className="showcase-board-menu">•••</span></div>
            <h3>A clearer path from idea to done</h3>
            <div className="showcase-progress"><span /></div>
            <div className="showcase-board-meta"><span>3 of 5 tasks complete</span><span>60%</span></div>
            <div className="showcase-task"><span className="showcase-task-check"><Check size={12} /></span><span>Finalize launch direction</span><small>DONE</small></div>
            <div className="showcase-task"><span className="showcase-task-check pending" /><span>Review the first prototype</span><small>IN PROGRESS</small></div>
            <div className="showcase-board-bottom"><span className="showcase-avatar">A</span><span>Shared progress, fewer loose ends</span><ArrowRight size={15} /></div>
          </div>
          <div className="showcase-note"><span className="showcase-note-line" /> Plan clearly. Move confidently.</div>
        </aside>
        <section key={mode} className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand"><BrandMark size={42} /><span><strong>ORISIS KANBAN</strong><small>Work smarter. Stay organized.</small></span></div>
        <div className="auth-heading"><h1 id="auth-title">{title}</h1><p>{description}</p></div>
        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === "signup" && <label className="auth-label">Full name<span className="auth-input-wrap"><UserRound size={17} /><input required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" /></span></label>}
          {mode !== "reset" && mode !== "verify" && <label className="auth-label">Email address<span className="auth-input-wrap"><Mail size={17} /><input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></span></label>}
          {(mode === "signin" || mode === "signup" || mode === "reset") && <label className="auth-label">{mode === "reset" ? "New password" : "Password"}<span className="auth-input-wrap"><LockKeyhole size={17} /><input required minLength={8} type={showPassword ? "text" : "password"} autoComplete={mode === "signup" || mode === "reset" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 8 characters" />{mode !== "reset" && <button type="button" className="auth-icon-button" aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>}</span></label>}
          {mode === "signup" && <label className="auth-label">Confirm password<span className="auth-input-wrap"><LockKeyhole size={17} /><input required minLength={8} type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Enter your password again" /></span></label>}
          {mode === "signin" && <div className="auth-options"><label className="remember-option"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in</label><button type="button" className="text-button" onClick={() => switchMode("forgot")}>Forgot password?</button></div>}
          {mode === "signup" && <label className="remember-option terms-option"><input required type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} />I agree to the terms and privacy policy.</label>}
          {error && <p className="auth-feedback auth-error" role="alert">{error}</p>}
          {message && <p className="auth-feedback" role="status">{message}</p>}
          {!supabase && <p className="auth-feedback auth-error">Supabase is not configured. Check the project URL and publishable key in .env.local.</p>}
          {mode !== "verify" && <button className="auth-submit" disabled={busy || !supabase}>{busy ? "Please wait…" : mode === "signup" ? "Create account" : mode === "forgot" ? "Send reset link" : mode === "reset" ? "Update password" : "Sign in"}</button>}
        </form>
        {mode === "verify" && <button type="button" className="auth-submit verify-resend" disabled={busy || !supabase} onClick={() => void resendVerification()}>{busy ? "Sending…" : "Resend verification email"}</button>}
        <div className="auth-switch">{mode === "signin" ? <>New to ORISIS? <button type="button" className="text-button" onClick={() => switchMode("signup")}>Create an account</button></> : mode === "signup" ? <>Already have an account? <button type="button" className="text-button" onClick={() => switchMode("signin")}>Sign in</button></> : <button type="button" className="text-button" onClick={() => switchMode("signin")}>Back to sign in</button>}</div>
        </section>
      </div>
      <p className="auth-footer">A calmer place to move work forward.</p>
    </main>
  );
}

function AuthLoading() {
  return <main className="auth-page"><section className="auth-card auth-skeleton" aria-label="Loading account"><div className="skeleton-block" /><div className="skeleton-block short" /><div className="skeleton-block" /><div className="skeleton-block" /></section></main>;
}
