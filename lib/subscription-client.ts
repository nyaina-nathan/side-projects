export type CancelSubscriptionResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

export async function cancelSubscription(): Promise<CancelSubscriptionResult> {
  try {
    const response = await fetch("/api/paddle/subscription-cancel", {
      method: "POST",
      credentials: "include",
    });

    if (!response.ok) {
      const data = (await response.json().catch(() => undefined)) as
        | { error?: { message?: string } }
        | undefined;

      return {
        ok: false,
        status: response.status,
        message:
          data?.error?.message ?? "Something went wrong. Please try again.",
      };
    }

    return { ok: true };
  } catch {
    return { ok: false, status: 0, message: "Network error. Please try again." };
  }
}
