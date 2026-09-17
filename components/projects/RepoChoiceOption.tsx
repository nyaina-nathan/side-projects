export function RepoChoiceOption({
  name,
  value,
  label,
  hint,
  selected,
  onSelect,
}: {
  name: string;
  value: string;
  label: string;
  hint?: string;
  selected: boolean;
  onSelect: (value: string) => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 border p-3 transition ${
        selected
          ? "border-neutral-900 bg-neutral-50"
          : "border-neutral-200 hover:bg-neutral-50"
      }`}
    >
      <input
        type="radio"
        name={name}
        value={value}
        checked={selected}
        onChange={() => onSelect(value)}
        className="mt-1 size-4 shrink-0 accent-neutral-900"
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-bold text-neutral-900">
          {label}
        </span>
        {hint ? (
          <span className="text-xs leading-relaxed text-neutral-500">
            {hint}
          </span>
        ) : null}
      </span>
    </label>
  );
}
