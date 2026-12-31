"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import {
  AlertCircle, ArrowRight, Check, Eye, EyeOff, Loader2,
  LockKeyhole, Mail, ShieldCheck, UserRound,
} from "lucide-react";
import { getAuthRedirectUrl, setRememberSession, supabase } from "@/lib/supabase";
import { BrandMark } from "./BrandMark";
import { KanbanBoard } from "./KanbanBoard";
import { ThemePicker } from "./ThemePicker";
import { ThemeToggle } from "./ThemeToggle";
import { useTheme } from "./ThemeProvider";
import { useSpotlight } from "@/lib/useSpotlight";
import type { WorkspaceOption } from "./WorkspaceChrome";

export type AuthMode = "signin" | "signup" | "forgot" | "reset" | "verify" | "invite" | "expired";
type ExpiredLinkKind = "reset" | "invite" | "verify";

interface AuthGateProps {
  initialMode?: AuthMode;
}

type FieldErrors = Partial<Record<"name" | "email" | "password" | "confirmPassword" | "terms", string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseUrlParams(): {
  isResetRoute: boolean;
  hasRecoveryToken: boolean;
  inviteId: string | null;
  linkError: string;
  expiredKind: ExpiredLinkKind | null;
} {
  if (typeof window === "undefined") {
    return { isResetRoute: false, hasRecoveryToken: false, inviteId: null, linkError: "", expiredKind: null };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith("#")
    ? window.location.hash.slice(1)
    : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);

  const errorCode = hashParams.get("error_code") ?? searchParams.get("error_code");
  const errorParam = hashParams.get("error") ?? searchParams.get("error");
  const errorDesc = hashParams.get("error_description") ?? searchParams.get("error_description");
  const typeParam = hashParams.get("type") ?? searchParams.get("type");
  const modeParam = searchParams.get("mode");
  const inviteId = searchParams.get("invite");
  const isResetPath = window.location.pathname === "/reset-password";
  const isResetRoute = isResetPath || modeParam === "reset" || typeParam === "recovery";

  const hasRecoveryToken =
    typeParam === "recovery" ||
    Boolean(hashParams.get("access_token") && typeParam === "recovery") ||
    Boolean(searchParams.get("code") && (isResetPath || modeParam === "reset"));

  let linkError = "";
  let expiredKind: ExpiredLinkKind | null = null;
  if (errorCode === "otp_expired" || errorParam === "access_denied" || errorParam || errorDesc) {
    if (inviteId || typeParam === "invite") {
      expiredKind = "invite";
      linkError = "This invitation link has expired or has already been used. Request a new link below.";
    } else if (isResetRoute) {
      expiredKind = "reset";
      linkError = "This password reset link has expired or has already been used. Request a new link below.";
    } else {
      expiredKind = "verify";
      linkError = "This verification link has expired or has already been used. Request a new link below.";
    }
  }

  return {
    isResetRoute: isResetRoute || Boolean(linkError && isResetPath),
    hasRecoveryToken,
    inviteId,
    linkError,
    expiredKind,
  };
}

function toFriendlyAuthError(rawMessage: string): string {
  const normalized = rawMessage.toLowerCase();
  if (
    normalized.includes("failed to fetch") ||
    normalized.includes("network") ||
    normalized.includes("load failed")
  ) {
    return "We couldn’t reach the sign-in service. Check your connection and try again.";
  }
  if (normalized.includes("invalid login credentials")) {
    return "That email or password didn’t match our records. Please double-check and try again.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Please confirm your email address before signing in. Check your inbox for the verification link.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Too many attempts right now. Please wait a minute and try again.";
  }
  if (normalized.includes("same password") || normalized.includes("different from the old")) {
    return "Please choose a new password that is different from your current one.";
  }
  if (normalized.includes("password") && normalized.includes("least")) {
    return "Your password must be at least 8 characters long.";
  }
  if (normalized.includes("expired") || normalized.includes("invalid") || normalized.includes("session missing")) {
    return "This reset session has expired. Please request a new password reset link.";
  }
  return "We couldn’t complete your request right now. Please try again.";
}

export function AuthGate({ initialMode = "signin" }: AuthGateProps) {
  const [session, setSession] = useState<Session | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceOption[]>([]);
  const [workspaceId, setWorkspaceId] = useState("");
  const [workspaceReady, setWorkspaceReady] = useState(false);
  const [ready, setReady] = useState(!supabase);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [recoveryReady, setRecoveryReady] = useState(false);
  const [pendingInviteId, setPendingInviteId] = useState<string | null>(null);
  const [expiredKind, setExpiredKind] = useState<ExpiredLinkKind>("verify");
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
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [tabHidden, setTabHidden] = useState(false);
  const submittingRef = useRef(false);
  const { resolvedTheme, toggleTheme } = useTheme();
  const spotlight = useSpotlight<HTMLElement>();
  const baseId = useId();

  useEffect(() => {
    function handleVisibility() {
      setTabHidden(document.hidden);
    }
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const parsed = parseUrlParams();
      setSession(data.session);
      setReady(true);

      if (parsed.linkError) {
        setExpiredKind(parsed.expiredKind ?? "verify");
        setPendingInviteId(parsed.inviteId);
        setMode("expired");
        setError(parsed.linkError);
        setRecoveryReady(false);
      } else if (parsed.hasRecoveryToken || parsed.isResetRoute || initialMode === "reset") {
        setMode("reset");
        if (data.session) {
          setRecoveryReady(true);
        }
      } else if (parsed.inviteId) {
        setPendingInviteId(parsed.inviteId);
        if (data.session) {
          const existingName = data.session.user.user_metadata?.full_name;
          if (typeof existingName === "string" && existingName.trim()) {
            setName((prev) => prev || existingName);
          }
          setMode("invite");
        }
      }
    });

    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setMode("reset");
        setRecoveryReady(true);
        setError("");
      } else if (event === "SIGNED_OUT") {
        setWorkspaces([]);
        setWorkspaceId("");
        setWorkspaceReady(false);
        setRecoveryReady(false);
        setPendingInviteId(null);
        setMode("signin");
      } else if (nextSession) {
        const parsed = parseUrlParams();
        if (parsed.linkError) {
          setExpiredKind(parsed.expiredKind ?? "verify");
          setPendingInviteId(parsed.inviteId);
          setMode("expired");
          setError(parsed.linkError);
        } else if (parsed.inviteId) {
          setPendingInviteId(parsed.inviteId);
          const existingName = nextSession.user.user_metadata?.full_name;
          if (typeof existingName === "string" && existingName.trim()) {
            setName((prev) => prev || existingName);
          }
          setMode("invite");
        } else {
          setWorkspaceReady(false);
        }
      }
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [initialMode]);

  useEffect(() => {
    if (!session || !supabase || mode === "reset" || mode === "invite" || mode === "expired") return;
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
        try {
          const stored = window.localStorage.getItem("orisis-workspace");
          setWorkspaceId(options.some((option) => option.id === stored) ? stored! : options[0].id);
        } catch {
          setWorkspaceId(options[0].id);
        }
      }
      setWorkspaceReady(true);
    })();
    return () => { active = false; };
  }, [session, mode]);

  function selectWorkspace(id: string) {
    setWorkspaceId(id);
    try {
      window.localStorage.setItem("orisis-workspace", id);
    } catch {
      // Ignore storage failures.
    }
  }

  function clearFieldError(field: keyof FieldErrors) {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setMessage("");
    setError("");
    setFieldErrors({});
    setShowPassword(false);
    if (nextMode !== "reset" && typeof window !== "undefined" && window.location.pathname === "/reset-password") {
      window.history.replaceState({}, "", "/");
    }
    if (nextMode !== "expired" && nextMode !== "invite" && typeof window !== "undefined" && window.location.hash) {
      window.history.replaceState({}, "", window.location.pathname + window.location.search);
    }
  }

  function validateForm(): FieldErrors {
    const errors: FieldErrors = {};
    const trimmedEmail = email.trim();

    if ((mode === "signup" || mode === "invite") && !name.trim()) {
      errors.name = "Please enter your full name.";
    }
    if (mode !== "reset" && mode !== "verify" && mode !== "invite") {
      if (!trimmedEmail) {
        errors.email = "Please enter your email address.";
      } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
        errors.email = "Please enter a valid email address.";
      }
    }
    if (mode === "signin" && !password) {
      errors.password = "Please enter your password.";
    }
    if ((mode === "signup" || mode === "reset" || mode === "invite") && password.length < 8) {
      errors.password = "Use at least 8 characters for your password.";
    }
    if ((mode === "signup" || mode === "reset" || mode === "invite") && password !== confirmPassword) {
      errors.confirmPassword = "Your passwords do not match.";
    }
    if (mode === "signup" && !termsAccepted) {
      errors.terms = "Please accept the terms and privacy policy to continue.";
    }

    return errors;
  }

  async function completeInviteJoin(skipPasswordUpdate = false) {
    if (!supabase || !session) return;
    const inviteId = pendingInviteId ?? new URLSearchParams(window.location.search).get("invite");
    if (!inviteId) {
      setError("This invitation link is missing its invite ID.");
      return;
    }

    if (!skipPasswordUpdate) {
      const trimmedName = name.trim();
      const { error: updateError } = await supabase.auth.updateUser({
        password,
        data: trimmedName ? { full_name: trimmedName } : undefined,
      });
      if (updateError) {
        setError(toFriendlyAuthError(updateError.message));
        return;
      }
    }

    const { data: acceptedWorkspaceId, error: inviteError } = await supabase.rpc("accept_orisis_invite", {
      invite_id: inviteId,
    });
    if (inviteError) {
      if (inviteError.message.toLowerCase().includes("expired") || inviteError.message.toLowerCase().includes("invalid")) {
        setExpiredKind("invite");
        setEmail(session.user.email ?? "");
        setMode("expired");
        setError(inviteError.message);
      } else {
        setError(inviteError.message);
      }
      return;
    }

    if (typeof acceptedWorkspaceId === "string" && acceptedWorkspaceId) {
      try {
        window.localStorage.setItem("orisis-workspace", acceptedWorkspaceId);
      } catch {
        // Ignore storage failures.
      }
    }

    setPassword("");
    setConfirmPassword("");
    setPendingInviteId(null);
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/");
    }
    setWorkspaceReady(false);
    setMode("signin");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase || busy || submittingRef.current) return;

    setMessage("");
    setError("");

    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setError(Object.values(errors)[0] ?? "Please review the highlighted fields.");
      return;
    }

    setFieldErrors({});
    submittingRef.current = true;
    setBusy(true);
    setRememberSession(remember);

    try {
      if (mode === "signup") {
        const { data, error: authError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: { full_name: name.trim() },
            emailRedirectTo: getAuthRedirectUrl("/"),
          },
        });
        if (authError) {
          const lower = authError.message.toLowerCase();
          if (lower.includes("already registered") || lower.includes("already exists")) {
            setMode("verify");
            setMessage("A verification message has been sent if the address can receive sign-in email.");
          } else {
            setError(toFriendlyAuthError(authError.message));
          }
        } else if (!data.session) {
          setMode("verify");
          setMessage("A verification message has been sent if the address can receive sign-in email.");
        } else {
          setMessage("Your account is ready.");
        }
      } else if (mode === "forgot") {
        const { error: authError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: getAuthRedirectUrl("/reset-password"),
        });
        if (authError && (authError.message.toLowerCase().includes("rate limit") || authError.message.toLowerCase().includes("fetch"))) {
          setError(toFriendlyAuthError(authError.message));
        } else {
          setMessage("If an account matches that email, a reset link is on its way.");
        }
      } else if (mode === "reset") {
        const { error: authError } = await supabase.auth.updateUser({ password });
        if (authError) {
          setError(toFriendlyAuthError(authError.message));
        } else {
          setPassword("");
          setConfirmPassword("");
          setRecoveryReady(false);
          if (typeof window !== "undefined") {
            window.history.replaceState({}, "", "/");
          }
          setMode("signin");
          setMessage("Your password has been updated.");
        }
      } else if (mode === "invite") {
        await completeInviteJoin(false);
      } else if (mode === "expired") {
        const targetEmail = email.trim();
        let authError: { message: string } | null = null;
        if (expiredKind === "reset") {
          const res = await supabase.auth.resetPasswordForEmail(targetEmail, {
            redirectTo: getAuthRedirectUrl("/reset-password"),
          });
          authError = res.error;
        } else if (expiredKind === "invite") {
          const res = await supabase.auth.signInWithOtp({
            email: targetEmail,
            options: {
              shouldCreateUser: true,
              emailRedirectTo: getAuthRedirectUrl(pendingInviteId ? `/?invite=${pendingInviteId}` : "/"),
            },
          });
          authError = res.error;
        } else {
          const res = await supabase.auth.resend({
            type: "signup",
            email: targetEmail,
            options: { emailRedirectTo: getAuthRedirectUrl("/") },
          });
          authError = res.error;
        }

        if (authError && (authError.message.toLowerCase().includes("rate limit") || authError.message.toLowerCase().includes("fetch"))) {
          setError(toFriendlyAuthError(authError.message));
        } else {
          if (typeof window !== "undefined") {
            window.history.replaceState({}, "", pendingInviteId ? `/?invite=${pendingInviteId}` : "/");
          }
          setMessage(`A new link has been sent to ${targetEmail}. Check your inbox.`);
        }
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authError) {
          setError(toFriendlyAuthError(authError.message));
        }
      }
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleSkipPasswordJoin() {
    if (!supabase || busy || submittingRef.current) return;
    setMessage("");
    setError("");
    submittingRef.current = true;
    setBusy(true);
    try {
      await completeInviteJoin(true);
    } catch {
      setError("We couldn’t complete your invitation right now. Please try again.");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function resendVerification() {
    if (!supabase || busy || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    setMessage("");
    setError("");
    try {
      const { error: authError } = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: getAuthRedirectUrl("/") },
      });
      if (authError && (authError.message.toLowerCase().includes("rate limit") || authError.message.toLowerCase().includes("fetch"))) {
        setError(toFriendlyAuthError(authError.message));
      } else {
        setMessage("If this account is still waiting for verification, a new email is on its way.");
      }
    } catch {
      setError("We couldn’t reach the sign-in service. Check your connection and try again.");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  async function handleSignOut() {
    if (!supabase) return;
    await supabase.auth.signOut();
    setSession(null);
    setWorkspaces([]);
    setWorkspaceId("");
    setWorkspaceReady(false);
    setRecoveryReady(false);
    setPassword("");
    setConfirmPassword("");
    setMode("signin");
    if (typeof window !== "undefined") {
      window.history.replaceState({}, "", "/");
    }
  }

  if (!ready) return <AuthLoading />;
  if (session && mode !== "reset" && mode !== "invite" && mode !== "expired" && !workspaceReady) return <AuthLoading />;
  if (session && mode !== "reset" && mode !== "invite" && mode !== "expired") {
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
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const isExpiredOrMissingReset = mode === "reset" && !recoveryReady && !session;
  const title =
    mode === "signup"
      ? "Create your account"
      : mode === "forgot"
        ? "Reset your password"
        : mode === "reset"
          ? isExpiredOrMissingReset
            ? "Reset link unavailable"
            : "Choose a new password"
          : mode === "invite"
            ? "Join your team"
            : mode === "expired"
              ? expiredKind === "invite"
                ? "Invitation link expired"
                : expiredKind === "reset"
                  ? "Reset link expired"
                  : "Verification link expired"
              : mode === "verify"
                ? "Verify your email"
                : "Welcome back";

  const description =
    mode === "signup"
      ? "Set up your workspace and bring your work together."
      : mode === "forgot"
        ? "We’ll email you a secure link to reset your password."
        : mode === "reset"
          ? isExpiredOrMissingReset
            ? "This recovery link may have expired or was opened without an active reset session."
            : "Use a new password you haven’t used before."
          : mode === "invite"
            ? `You’ve been invited as ${session?.user.email ?? "a team member"}. Set your password to accept and join the workspace.`
            : mode === "expired"
              ? "Enter your email address below and we’ll send you a fresh link."
              : mode === "verify"
                ? `We sent a verification email to ${email || "your inbox"}. Confirm it to finish setting up your account.`
                : "Sign in to pick up where your team left off.";

  const nameId = `${baseId}-name`;
  const emailId = `${baseId}-email`;
  const passwordId = `${baseId}-password`;
  const confirmId = `${baseId}-confirm`;
  const rememberId = `${baseId}-remember`;
  const termsId = `${baseId}-terms`;

  return (
    <main className="auth-page" data-tab-hidden={tabHidden ? "true" : "false"}>
      <div className="auth-mesh" aria-hidden="true">
        <span className="auth-mesh-orb auth-mesh-orb-a" />
        <span className="auth-mesh-orb auth-mesh-orb-b" />
        <span className="auth-mesh-orb auth-mesh-orb-c" />
      </div>

      <div className="auth-theme-corner" style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <ThemePicker />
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

        <section
          className="auth-card spotlight-surface"
          aria-labelledby="auth-title"
          onPointerMove={spotlight.onPointerMove}
          onPointerLeave={spotlight.onPointerLeave}
        >
          <div className="auth-brand">
            <BrandMark size={42} />
            <span>
              <strong>ORISIS KANBAN</strong>
              <small>Work smarter. Stay organized.</small>
            </span>
          </div>

          <div key={mode} className="auth-mode-panel">
            <div className="auth-heading">
              <h1 id="auth-title">{title}</h1>
              <p>{description}</p>
            </div>

            {isExpiredOrMissingReset ? (
              <div className="auth-form">
                <div className="auth-live" aria-live="polite" aria-atomic="true">
                  <p className="auth-feedback auth-error" role="alert">
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>{error || "Your password reset link is missing, expired, or has already been used."}</span>
                  </p>
                </div>
                <button
                  type="button"
                  className="auth-submit"
                  onClick={() => switchMode("forgot")}
                >
                  Send a new link
                </button>
              </div>
            ) : (
              <form className="auth-form" onSubmit={handleSubmit} noValidate>
                <fieldset className="auth-fieldset" disabled={busy}>
                  {(mode === "signup" || mode === "invite") && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor={nameId}>Full name</label>
                      <div className={`auth-input-wrap${fieldErrors.name ? " has-error" : ""}`}>
                        <UserRound size={17} aria-hidden="true" />
                        <input
                          id={nameId}
                          name="name"
                          required
                          autoComplete="name"
                          aria-invalid={Boolean(fieldErrors.name)}
                          aria-describedby={fieldErrors.name ? `${nameId}-err` : undefined}
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            clearFieldError("name");
                          }}
                          placeholder="Your name"
                        />
                      </div>
                      {fieldErrors.name && (
                        <p id={`${nameId}-err`} className="auth-field-error">{fieldErrors.name}</p>
                      )}
                    </div>
                  )}

                  {mode !== "reset" && mode !== "verify" && mode !== "invite" && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor={emailId}>Email address</label>
                      <div className={`auth-input-wrap${fieldErrors.email ? " has-error" : ""}`}>
                        <Mail size={17} aria-hidden="true" />
                        <input
                          id={emailId}
                          name="email"
                          required
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          aria-invalid={Boolean(fieldErrors.email)}
                          aria-describedby={fieldErrors.email ? `${emailId}-err` : undefined}
                          value={email}
                          onChange={(e) => {
                            setEmail(e.target.value);
                            clearFieldError("email");
                          }}
                          placeholder="you@example.com"
                        />
                      </div>
                      {fieldErrors.email && (
                        <p id={`${emailId}-err`} className="auth-field-error">{fieldErrors.email}</p>
                      )}
                    </div>
                  )}

                  {(mode === "signin" || mode === "signup" || mode === "reset" || mode === "invite") && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor={passwordId}>
                        {mode === "reset" || mode === "invite" ? "New password" : "Password"}
                      </label>
                      <div className={`auth-input-wrap${fieldErrors.password ? " has-error" : ""}`}>
                        <LockKeyhole size={17} aria-hidden="true" />
                        <input
                          id={passwordId}
                          name="password"
                          required
                          minLength={mode === "signin" ? undefined : 8}
                          type={showPassword ? "text" : "password"}
                          autoComplete={mode === "signup" || mode === "reset" || mode === "invite" ? "new-password" : "current-password"}
                          aria-invalid={Boolean(fieldErrors.password)}
                          aria-describedby={fieldErrors.password ? `${passwordId}-err` : undefined}
                          value={password}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            clearFieldError("password");
                          }}
                          placeholder="At least 8 characters"
                        />
                        <button
                          type="button"
                          className="auth-icon-button"
                          aria-label={showPassword ? "Hide password" : "Show password"}
                          aria-pressed={showPassword}
                          onClick={() => setShowPassword((prev) => !prev)}
                        >
                          {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                        </button>
                      </div>
                      {fieldErrors.password && (
                        <p id={`${passwordId}-err`} className="auth-field-error">{fieldErrors.password}</p>
                      )}
                    </div>
                  )}

                  {(mode === "signup" || mode === "reset" || mode === "invite") && (
                    <div className="auth-field">
                      <label className="auth-label" htmlFor={confirmId}>Confirm password</label>
                      <div className={`auth-input-wrap${fieldErrors.confirmPassword ? " has-error" : ""}`}>
                        <LockKeyhole size={17} aria-hidden="true" />
                        <input
                          id={confirmId}
                          name="confirmPassword"
                          required
                          minLength={8}
                          type={showPassword ? "text" : "password"}
                          autoComplete="new-password"
                          aria-invalid={Boolean(fieldErrors.confirmPassword)}
                          aria-describedby={fieldErrors.confirmPassword ? `${confirmId}-err` : undefined}
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            clearFieldError("confirmPassword");
                          }}
                          placeholder="Enter your password again"
                        />
                      </div>
                      {fieldErrors.confirmPassword && (
                        <p id={`${confirmId}-err`} className="auth-field-error">{fieldErrors.confirmPassword}</p>
                      )}
                    </div>
                  )}

                  {mode === "signin" && (
                    <div className="auth-options">
                      <label className="remember-option" htmlFor={rememberId}>
                        <input
                          id={rememberId}
                          type="checkbox"
                          checked={remember}
                          onChange={(e) => setRemember(e.target.checked)}
                        />
                        Keep me signed in
                      </label>
                      <button type="button" className="text-button" onClick={() => switchMode("forgot")}>
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {mode === "signup" && (
                    <div className="auth-field">
                      <label className="remember-option terms-option" htmlFor={termsId}>
                        <input
                          id={termsId}
                          type="checkbox"
                          checked={termsAccepted}
                          aria-invalid={Boolean(fieldErrors.terms)}
                          onChange={(e) => {
                            setTermsAccepted(e.target.checked);
                            clearFieldError("terms");
                          }}
                        />
                        I agree to the terms and privacy policy.
                      </label>
                      {fieldErrors.terms && (
                        <p className="auth-field-error">{fieldErrors.terms}</p>
                      )}
                    </div>
                  )}

                  <div className="auth-live" aria-live="polite" aria-atomic="true">
                    {error && (
                      <p className="auth-feedback auth-error" role="alert">
                        <AlertCircle size={15} aria-hidden="true" />
                        <span>{error}</span>
                      </p>
                    )}
                    {message && (
                      <p className="auth-feedback auth-success" role="status">
                        <ShieldCheck size={15} aria-hidden="true" />
                        <span>{message}</span>
                      </p>
                    )}
                    {!supabase && (
                      <p className="auth-feedback auth-error" role="alert">
                        <AlertCircle size={15} aria-hidden="true" />
                        <span>Supabase is not configured. Check the project URL and publishable key in .env.local.</span>
                      </p>
                    )}
                  </div>

                  {mode !== "verify" && (
                    <button
                      type="submit"
                      className="auth-submit"
                      disabled={busy || !supabase}
                      aria-busy={busy}
                    >
                      {busy && <Loader2 size={16} className="auth-spinner" aria-hidden="true" />}
                      <span>
                        {busy
                          ? "Please wait…"
                          : mode === "signup"
                            ? "Create account"
                            : mode === "forgot"
                              ? "Send reset link"
                              : mode === "reset"
                                ? "Update password"
                                : mode === "invite"
                                  ? "Set password & join team"
                                  : mode === "expired"
                                    ? "Send a new link"
                                    : "Sign in"}
                      </span>
                    </button>
                  )}
                  {mode === "invite" && (
                    <button
                      type="button"
                      className="text-button"
                      disabled={busy || !supabase}
                      onClick={() => void handleSkipPasswordJoin()}
                    >
                      Already have a password? Join workspace
                    </button>
                  )}
                </fieldset>
              </form>
            )}

            {mode === "verify" && (
              <button
                type="button"
                className="auth-submit verify-resend"
                disabled={busy || !supabase}
                aria-busy={busy}
                onClick={() => void resendVerification()}
              >
                {busy && <Loader2 size={16} className="auth-spinner" aria-hidden="true" />}
                <span>{busy ? "Sending…" : "Resend verification email"}</span>
              </button>
            )}
          </div>

          <div className="auth-switch">
            {mode === "signin" ? (
              <>
                New to ORISIS?{" "}
                <button type="button" className="text-button" onClick={() => switchMode("signup")}>
                  Create an account
                </button>
              </>
            ) : mode === "signup" ? (
              <>
                Already have an account?{" "}
                <button type="button" className="text-button" onClick={() => switchMode("signin")}>
                  Sign in
                </button>
              </>
            ) : (
              <button type="button" className="text-button" onClick={() => switchMode("signin")}>
                Back to sign in
              </button>
            )}
          </div>
        </section>
      </div>
      <p className="auth-footer">A calmer place to move work forward.</p>
    </main>
  );
}

function AuthLoading() {
  return (
    <main className="auth-page">
      <section className="auth-card auth-skeleton" aria-label="Loading account">
        <div className="skeleton-block" />
        <div className="skeleton-block short" />
        <div className="skeleton-block" />
        <div className="skeleton-block" />
      </section>
    </main>
  );
}
