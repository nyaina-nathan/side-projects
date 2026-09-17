import { UserAvatar } from "@/components/home/UserAvatar";
import { getInitials } from "@/lib/format";
import type { UserProfile } from "@/types/auth.types";

export function UserHeader({ profile }: { profile: UserProfile }) {
  const displayName = profile.full_name ?? profile.username ?? "Your name";

  return (
    <section className="flex flex-col items-center gap-6 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:flex-row sm:items-start sm:p-8">
      <UserAvatar initials={getInitials(displayName)} />

      <div className="flex flex-col items-center gap-3 text-center sm:items-start sm:text-left">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// profile"}
        </span>
        <h1 className="font-display text-3xl leading-none text-neutral-900 sm:text-4xl">
          {displayName}
        </h1>
        <p className="max-w-md text-sm italic leading-relaxed text-neutral-400">
          [Bio goes here — e.g., &quot;Building side projects at 3 AM&quot;]
        </p>
      </div>
    </section>
  );
}
