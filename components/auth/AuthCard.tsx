import type { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-svh w-full flex-1 flex-col bg-white lg:flex-row">
      {children}
    </div>
  );
}
