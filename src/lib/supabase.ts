import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let rememberSession = true;

export function setRememberSession(remember: boolean) {
  rememberSession = remember;
}

const authStorage = {
  getItem: (key: string) => {
    if (typeof window === "undefined") return null;
    return (rememberSession ? window.localStorage : window.sessionStorage).getItem(key);
  },
  setItem: (key: string, value: string) => {
    if (typeof window !== "undefined") (rememberSession ? window.localStorage : window.sessionStorage).setItem(key, value);
  },
  removeItem: (key: string) => {
    if (typeof window !== "undefined") (rememberSession ? window.localStorage : window.sessionStorage).removeItem(key);
  },
};

export function getAuthRedirectUrl(path = "/"): string {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  const origin =
    configuredOrigin ||
    (typeof window !== "undefined" ? window.location.origin : "");
  if (!origin) return path;
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  return `${origin}${normalizedPath}`;
}

export const supabase =
  supabaseUrl && supabaseKey
    ? createClient(supabaseUrl, supabaseKey, { auth: { storage: authStorage } })
    : null;
