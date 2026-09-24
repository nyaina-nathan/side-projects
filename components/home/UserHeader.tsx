import Link from "next/link";
import { LogoutButton } from "@/components/home/LogoutButton";
import { UserAvatar } from "@/components/home/UserAvatar";
import { getInitials } from "@/lib/format";
import type { UserProfile } from "@/types/auth.types";
import PaddleButton from "./PaddleButton";

export function UserHeader({ profile }: { profile: UserProfile }) {
  const displayName = profile.full_name ?? profile.username ?? "Your name";

  return (
    <section className="flex flex-col items-center gap-6 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:flex-row sm:items-start sm:p-8">
      <UserAvatar
        initials={getInitials(displayName)}
        src={profile.profile_picture_url}
      />

      <div className="flex w-full flex-col items-center gap-3 text-center sm:items-start sm:text-left">
        <div className="flex w-full flex-col items-center gap-3 sm:flex-row sm:items-start sm:justify-between">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {"// profile"}
          </span>
          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-700 transition hover:bg-neutral-100"
            >
              Settings
            </Link>
            <PaddleButton userId={profile.id} userEmail={profile.email} />
            <LogoutButton />
          </div>
        </div>
        <h1 className="font-display text-3xl leading-none text-neutral-900 sm:text-4xl">
          {displayName}
        </h1>
        <p className="max-w-md text-sm italic leading-relaxed text-neutral-400">
          {profile.bio && profile.bio.length > 0
            ? profile.bio
            : "No bio yet."}
        </p>
      </div>
    </section>
  );
}
