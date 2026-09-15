import { AuthCard } from "@/components/auth/AuthCard";
import { AuthFormPanel } from "@/components/auth/AuthFormPanel";
import { AuthInfoPanel } from "@/components/auth/AuthInfoPanel";

export const metadata = {
  title: "Log in · Side projects",
  description: "Log in or create an account for Side projects.",
};

export default function LoginPage() {
  return (
    <AuthCard>
      <AuthInfoPanel />
      <AuthFormPanel />
    </AuthCard>
  );
}
