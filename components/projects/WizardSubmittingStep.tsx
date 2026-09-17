export function WizardSubmittingStep({
  label = "Creating your project…",
}: {
  label?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center gap-4 py-6 text-center"
    >
      <span
        aria-hidden
        className="size-8 animate-spin border-2 border-neutral-300 border-t-neutral-900"
      />
      <div className="flex flex-col gap-1">
        <p className="text-sm font-bold text-neutral-900">{label}</p>
        <p className="text-xs text-neutral-500">This will only take a moment.</p>
      </div>
    </div>
  );
}
