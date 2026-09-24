"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function LogoutButton() {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function handleLogout() {
    setPending(true);

    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.replace("/");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={pending}
      className="h-11 w-full border border-neutral-900 bg-neutral-900 px-6 text-xs font-bold uppercase tracking-[0.22em] text-white transition hover:bg-white hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
    >
      {pending ? "Logging out…" : "Logout"}
    </button>
  );
}
