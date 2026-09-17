import type { TextareaHTMLAttributes } from "react";

type FormTextAreaProps = {
  label: string;
  name: string;
  error?: string;
} & TextareaHTMLAttributes<HTMLTextAreaElement>;

export function FormTextArea({
  label,
  name,
  error,
  id,
  className,
  ...props
}: FormTextAreaProps) {
  const inputId = id ?? name;
  const base =
    "min-h-28 w-full resize-none border bg-white px-3 py-2 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:ring-2";
  const state = error
    ? "border-red-300 focus:border-red-500 focus:ring-red-500/10"
    : "border-neutral-300 focus:border-neutral-900 focus:ring-neutral-900/10";

  return (
    <div className="flex flex-col gap-2">
      <label
        htmlFor={inputId}
        className="text-[10px] font-bold uppercase tracking-[0.18em] text-neutral-500"
      >
        {label}
      </label>
      <textarea
        id={inputId}
        name={name}
        aria-invalid={error ? true : undefined}
        className={`${base} ${state}${className ? ` ${className}` : ""}`}
        {...props}
      />
      {error ? (
        <p className="text-xs font-medium text-red-600">{error}</p>
      ) : null}
    </div>
  );
}
