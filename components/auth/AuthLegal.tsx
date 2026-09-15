export function AuthLegal() {
  return (
    <p className="text-center text-xs leading-relaxed text-neutral-400">
      By continuing, you agree to our{" "}
      <a
        href="/terms"
        className="underline underline-offset-2 transition hover:text-neutral-600"
      >
        Terms of Service
      </a>{" "}
      and{" "}
      <a
        href="/privacy"
        className="underline underline-offset-2 transition hover:text-neutral-600"
      >
        Privacy Policy
      </a>
      .
    </p>
  );
}
