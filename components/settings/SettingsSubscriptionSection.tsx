import { ManageSubscriptionButton } from "@/components/settings/ManageSubscriptionButton";
import { SubscriptionControls } from "@/components/settings/SubscriptionControls";
import { formatDate } from "@/lib/format";
import type { SubscriptionSummary } from "@/types/subscription.types";

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-neutral-100 py-3 last:border-b-0">
      <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-400">
        {label}
      </span>
      <span className="text-sm font-medium text-neutral-900">{children}</span>
    </div>
  );
}

export function SettingsSubscriptionSection({
  subscription,
  userId,
  userEmail,
}: {
  subscription: SubscriptionSummary;
  userId: string;
  userEmail: string;
}) {
  const { is_active, cancels_at_period_end, next_billing_date } = subscription;

  return (
    <section className="flex flex-col gap-4 border border-neutral-900 bg-white p-6 shadow-[8px_8px_0_0_var(--color-neutral-900)] sm:p-8">
      <div className="flex items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
          {"// subscription"}
        </span>
      </div>

      <div className="flex flex-col">
        <InfoRow label="Status">
          <span className={is_active ? "text-neutral-900" : "text-neutral-400"}>
            {is_active ? "Active" : "Not active"}
          </span>
        </InfoRow>
        <InfoRow label="Next billing date">
          {next_billing_date ? formatDate(next_billing_date) : "—"}
        </InfoRow>
      </div>

      {cancels_at_period_end ? (
        <p className="text-xs font-medium text-amber-600">
          Cancels at the end of your billing cycle.
        </p>
      ) : null}

      {is_active && !cancels_at_period_end ? <SubscriptionControls /> : null}

      {!is_active ? (
        <ManageSubscriptionButton userId={userId} userEmail={userEmail} />
      ) : null}
    </section>
  );
}
