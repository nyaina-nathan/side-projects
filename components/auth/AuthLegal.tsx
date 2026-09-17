export function AuthLegal() {
  return (
    <p className="text-xs leading-relaxed text-neutral-400">
      By continuing, you agree to our{" "}
      <a
        href="/terms"
        className="underline decoration-1 underline-offset-2 transition hover:text-neutral-900"
      >
        Terms of Service
      </a>{" "}
      and{" "}
      <a
        href="/privacy"
        className="underline decoration-1 underline-offset-2 transition hover:text-neutral-900"
      >
        Privacy Policy
      </a>
      .
    </p>
  );
}
