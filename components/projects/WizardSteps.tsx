export type WizardStep = "title" | "description" | "repo" | "submitting";

const STEPS = [
  { key: "title", label: "Name" },
  { key: "description", label: "Description" },
  { key: "repo", label: "GitHub" },
] as const;

export function WizardSteps({ current }: { current: WizardStep }) {
  const activeIndex =
    current === "submitting"
      ? STEPS.length - 1
      : STEPS.findIndex((step) => step.key === current);

  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((step, index) => {
        const state =
          index < activeIndex
            ? "done"
            : index === activeIndex
              ? "active"
              : "upcoming";
        const marker =
          state === "active"
            ? "border-neutral-900 bg-neutral-900 text-white"
            : state === "done"
              ? "border-neutral-900 bg-white text-neutral-900"
              : "border-neutral-300 bg-white text-neutral-400";
        const label =
          state === "upcoming" ? "text-neutral-400" : "text-neutral-900";

        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              className={`flex size-6 shrink-0 items-center justify-center border text-[10px] font-bold ${marker}`}
            >
              {index + 1}
            </span>
            <span
              className={`text-[10px] font-bold uppercase tracking-[0.18em] ${label}`}
            >
              {step.label}
            </span>
            {index < STEPS.length - 1 ? (
              <span
                aria-hidden
                className="ml-1 h-px w-4 bg-neutral-200 sm:w-8"
              />
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
