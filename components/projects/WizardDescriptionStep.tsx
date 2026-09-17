import { FormTextArea } from "@/components/ui/FormTextArea";
import { WizardButton } from "@/components/projects/WizardButton";

export function WizardDescriptionStep({
  value,
  onChange,
  onBack,
  onNext,
}: {
  value: string;
  onChange: (value: string) => void;
  onBack: () => void;
  onNext: () => void;
}) {
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onNext();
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
        <WizardButton variant="secondary" onClick={onBack}>
          Back
        </WizardButton>
        <WizardButton type="submit">Next</WizardButton>
      </div>
    </form>
  );
}
