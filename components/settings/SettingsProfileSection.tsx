"use client";

import { useState } from "react";
import { UserAvatar } from "@/components/home/UserAvatar";
import { EditProfileDialog } from "@/components/settings/EditProfileDialog";
import { GithubSyncButton } from "@/components/settings/GithubSyncButton";
import { getInitials } from "@/lib/format";
import type { UserProfile } from "@/types/auth.types";

export function SettingsProfileSection({ profile }: { profile: UserProfile }) {
  const [editing, setEditing] = useState(false);
  const displayName = profile.full_name ?? profile.username ?? "Your name";

  return (
    <section className="flex flex-col gap-6 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// profile"}
        </span>
        <div className="flex items-center gap-2">
          <GithubSyncButton />
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="border border-neutral-300 bg-neutral-50 px-4 py-2 text-xs font-bold uppercase tracking-[0.14em] text-neutral-700 transition hover:bg-neutral-100"
          >
            Edit
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start">
        <UserAvatar
          initials={getInitials(displayName)}
          src={profile.profile_picture_url}
        />

        <div className="flex flex-col items-center gap-3 text-center sm:items-start sm:text-left">
          <h2 className="font-display text-2xl leading-none text-neutral-900">
            {displayName}
          </h2>
          {profile.username ? (
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-neutral-400">
              @{profile.username}
            </span>
          ) : null}
          <p className="max-w-md text-sm italic leading-relaxed text-neutral-500">
            {profile.bio && profile.bio.length > 0 ? profile.bio : "No bio yet."}
          </p>
          <span className="text-xs text-neutral-400">{profile.email}</span>
        </div>
      </div>

      {editing ? (
        <EditProfileDialog
          profile={profile}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(false);
            }
          }}
        />
      ) : null}
    </section>
  );
}
