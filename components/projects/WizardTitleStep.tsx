import { FormField } from "@/components/auth/FormField";
import { WizardButton } from "@/components/projects/WizardButton";

export function WizardTitleStep({
  value,
  onChange,
  onNext,
}: {
  value: string;
  onChange: (value: string) => void;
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
      <FormField
        label="Project name"
        name="title"
        placeholder="study-buddy"
        value={value}
        maxLength={255}
        autoFocus
        onChange={(event) => onChange(event.target.value)}
      />
      <div className="flex gap-2">
        <WizardButton type="submit" disabled={!value.trim()}>
          Next
        </WizardButton>
      </div>
    </form>
  );
}
