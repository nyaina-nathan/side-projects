"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { FormField } from "@/components/auth/FormField";
import { PasswordHints } from "@/components/auth/PasswordHints";
import { submitAuth } from "@/lib/auth-client";
import type { AuthMode } from "@/types/auth.types";

type FieldValues = {
  email: string;
  password: string;
  confirm_password: string;
  full_name: string;
  username: string;
};

type FieldErrors = Partial<Record<keyof FieldValues, string>>;

const EMPTY_VALUES: FieldValues = {
  email: "",
  password: "",
  confirm_password: "",
  full_name: "",
  username: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateFields(mode: AuthMode, values: FieldValues): FieldErrors {
  const errors: FieldErrors = {};
  const email = values.email.trim();

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (mode === "signup" && values.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  }

  if (mode === "signup") {
    if (!values.confirm_password) {
      errors.confirm_password = "Please confirm your password.";
    } else if (values.confirm_password !== values.password) {
      errors.confirm_password = "Passwords do not match.";
    }

    if (!values.full_name.trim()) {
      errors.full_name = "Full name is required.";
    }
    if (!values.username.trim()) {
      errors.username = "Username is required.";
    }
  }

  return errors;
}

export function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const [values, setValues] = useState<FieldValues>(EMPTY_VALUES);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const isSignup = mode === "signup";

  function updateField(field: keyof FieldValues) {
    return (event: React.ChangeEvent<HTMLInputElement>) => {
      const { value } = event.target;
      setValues((prev) => ({ ...prev, [field]: value }));
      setErrors((prev) => {
        const keysToClear: (keyof FieldValues)[] =
          field === "password" ? ["password", "confirm_password"] : [field];

        if (!keysToClear.some((key) => prev[key])) {
          return prev;
        }

        const next = { ...prev };
        for (const key of keysToClear) {
          delete next[key];
        }
        return next;
      });
    };
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const fieldErrors = validateFields(mode, values);
    setErrors(fieldErrors);

    if (Object.keys(fieldErrors).length > 0) {
      return;
    }

    setPending(true);
    setFormError(null);

    const result = await submitAuth(mode, {
      email: values.email.trim().toLowerCase(),
      password: values.password,
      ...(isSignup
        ? {
            full_name: values.full_name.trim(),
            username: values.username.trim(),
          }
        : {}),
    });

    if (!result.ok) {
      setFormError(result.message);
      setPending(false);
      return;
    }

    router.push("/home");
  }

  return (
    <div className="flex flex-1 order-1 flex-col justify-center p-8 sm:p-10 lg:order-2 lg:p-14">
      <div className="mx-auto flex w-full max-w-md flex-col gap-8">
        <div className="flex flex-col gap-3">
          <span className="text-[10px] font-bold uppercase tracking-[0.22em] text-neutral-400">
            {isSignup ? "// create account" : "// authenticate"}
          </span>
          <div className="flex flex-col gap-2">
            <h2 className="font-display text-3xl leading-none text-neutral-900">
              {isSignup ? "Join Us" : "Welcome back"}
            </h2>
            <p className="text-sm leading-relaxed text-neutral-500">
              {isSignup
                ? "Create an account to get started."
                : "Log in to continue to your projects."}
            </p>
          </div>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit}
          noValidate
        >
          {formError ? (
            <div
              role="alert"
              className="border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700"
            >
              {formError}
            </div>
          ) : null}

          <FormField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={values.email}
            onChange={updateField("email")}
            error={errors.email}
          />

          {isSignup ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="Full Name"
                name="full_name"
                autoComplete="name"
                placeholder="Jane Doe"
                value={values.full_name}
                onChange={updateField("full_name")}
                error={errors.full_name}
              />
              <FormField
                label="Username"
                name="username"
                autoComplete="username"
                placeholder="janedoe"
                value={values.username}
                onChange={updateField("username")}
                error={errors.username}
              />
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <FormField
              label="Password"
              name="password"
              type="password"
              autoComplete={isSignup ? "new-password" : "current-password"}
              placeholder="••••••••"
              value={values.password}
              onChange={updateField("password")}
              error={errors.password}
            />
            {isSignup ? <PasswordHints /> : null}
          </div>

          {isSignup ? (
            <FormField
              label="Confirm Password"
              name="confirm_password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••"
              value={values.confirm_password}
              onChange={updateField("confirm_password")}
              error={errors.confirm_password}
            />
          ) : null}

          <AuthSubmitButton pending={pending}>Continue</AuthSubmitButton>
        </form>

        <p className="text-xs text-neutral-500">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <Link
            href={isSignup ? "/login" : "/register"}
            className="font-bold text-neutral-900 uppercase tracking-[0.14em] underline decoration-1 underline-offset-4 transition hover:text-neutral-400"
          >
            {isSignup ? "Log in" : "Sign up"}
          </Link>
        </p>

      </div>
    </div>
  );
}
