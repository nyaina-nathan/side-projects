import { FormTextArea } from "@/components/ui/FormTextArea";
import { WizardButton } from "@/components/projects/WizardButton";

export function WizardDescriptionStep({
  value,
  pending,
  onChange,
  onBack,
  onCreate,
}: {
  value: string;
  pending: boolean;
  onChange: (value: string) => void;
  onBack: () => void;
  onCreate: (includeDescription: boolean) => void;
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onCreate(true);
      }}
      noValidate
    >
      <FormTextArea
        label="Description"
        name="description"
        placeholder="What is this project about? (optional)"
        value={value}
        autoFocus
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="flex flex-col gap-2 sm:flex-row">
        <WizardButton variant="secondary" onClick={onBack} disabled={pending}>
          Back
        </WizardButton>
        <WizardButton
          variant="secondary"
          onClick={() => onCreate(false)}
          disabled={pending}
        >
          Skip
        </WizardButton>
        <WizardButton type="submit" disabled={pending}>
          Create
        </WizardButton>
      </div>
    </form>
  );
}
