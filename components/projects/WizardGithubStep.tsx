import { WizardButton } from "@/components/projects/WizardButton";

export function WizardGithubStep({
  pending,
  onConnect,
  onSkip,
}: {
  pending: boolean;
  onConnect: () => void;
  onSkip: () => void;
}) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="text-sm font-bold tracking-tight text-neutral-900">
          Connect a GitHub repository
        </h3>
        <p className="text-xs leading-relaxed text-neutral-500">
          Link this project to a repo to pull its commit history into your
          dashboard. You can also do this later from the project page.
        </p>
      </div>

      <div className="flex flex-col gap-2">
        <WizardButton onClick={onConnect} disabled={pending}>
          Connect GitHub
        </WizardButton>
        <WizardButton variant="secondary" onClick={onSkip} disabled={pending}>
          Skip &amp; discard
        </WizardButton>
      </div>

      <p className="text-[11px] leading-relaxed text-neutral-400">
        Skipping or dismissing this step discards the project you just created.
      </p>
    </div>
  );
}
