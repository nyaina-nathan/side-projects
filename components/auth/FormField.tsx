import type { InputHTMLAttributes } from "react";

type FormFieldProps = {
  label: string;
  name: string;
  error?: string;
} & InputHTMLAttributes<HTMLInputElement>;

export function FormField({
  label,
  name,
  error,
  id,
  className,
  ...props
}: FormFieldProps) {
  const inputId = id ?? name;
  const base =
    "h-11 w-full rounded-xl border bg-white px-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:ring-2";
  const state = error
    ? "border-red-300 focus:border-red-500 focus:ring-red-500/10"
    : "border-neutral-200 focus:border-neutral-900 focus:ring-neutral-900/10";

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-xs font-medium text-neutral-700">
        {label}
      </label>
      <input
        id={inputId}
        name={name}
        aria-invalid={error ? true : undefined}
        className={`${base} ${state}${className ? ` ${className}` : ""}`}
        {...props}
      />
      {error ? <p className="text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
