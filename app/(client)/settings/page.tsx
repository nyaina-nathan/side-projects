import Link from "next/link";
import { SettingsProfileSection } from "@/components/settings/SettingsProfileSection";
import { SettingsSubscriptionSection } from "@/components/settings/SettingsSubscriptionSection";
import { requireCurrentUserProfile } from "@/lib/current-user";
import { getSubscriptionSummary } from "@/services/subscription.services";

export const metadata = {
  title: "Settings · Side projects",
  description: "Manage your profile.",
};

export default async function SettingsPage() {
  const profile = await requireCurrentUserProfile();
  const subscription = await getSubscriptionSummary(profile.id);

  return (
    <div className="flex flex-col gap-10 py-2">
      <header className="flex flex-col gap-4">
        <Link
          href="/home"
          className="self-start text-[11px] font-bold uppercase tracking-[0.22em] text-neutral-400 transition hover:text-neutral-900"
        >
          ← Back to home
        </Link>
        <div className="flex flex-col gap-2">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {"// settings"}
          </span>
          <h1 className="font-display text-3xl leading-none text-neutral-900">
            Settings
          </h1>
        </div>
      </header>

      <SettingsProfileSection profile={profile} />
      <SettingsSubscriptionSection
        subscription={subscription}
        userId={profile.id}
        userEmail={profile.email}
      />
    </div>
  );
}
