import { AuthGate } from "@/components/AuthGate";

export default function ResetPasswordPage() {
  return <AuthGate initialMode="reset" />;
}
