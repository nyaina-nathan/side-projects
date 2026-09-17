import type { ReactNode } from "react";

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col border border-neutral-900 bg-white shadow-[8px_8px_0_0_var(--color-neutral-900)] lg:flex-row">
      {children}
    </div>
  );
}
