import type { ButtonHTMLAttributes } from "react";

const VARIANTS = {
  primary:
    "border-neutral-900 bg-neutral-900 text-white hover:bg-white hover:text-neutral-900",
  secondary:
    "border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-100",
  danger: "border-red-300 bg-red-50 text-red-700 hover:bg-red-100",
} as const;

type WizardButtonProps = {
  variant?: keyof typeof VARIANTS;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function WizardButton({
  variant = "primary",
  className,
  ...props
}: WizardButtonProps) {
  return (
    <button
      type="button"
      className={`h-11 flex-1 border px-4 text-xs font-bold uppercase tracking-[0.18em] transition disabled:cursor-not-allowed disabled:opacity-60 ${VARIANTS[variant]}${className ? ` ${className}` : ""}`}
      {...props}
    />
  );
}
