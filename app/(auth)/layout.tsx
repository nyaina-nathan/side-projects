import { AuthCard } from "@/components/auth/AuthCard";
import { AuthInfoPanel } from "@/components/auth/AuthInfoPanel";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-1 flex-col bg-neutral-100">
      <AuthCard>
        <AuthInfoPanel />
        {children}
      </AuthCard>
    </div>
  );
}
