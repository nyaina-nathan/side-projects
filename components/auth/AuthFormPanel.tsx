"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLegal } from "@/components/auth/AuthLegal";
import { AuthSubmitButton } from "@/components/auth/AuthSubmitButton";
import { FormField } from "@/components/auth/FormField";
import { PasswordHints } from "@/components/auth/PasswordHints";
import { submitAuth } from "@/lib/auth-client";
import type { AuthMode } from "@/types/auth.types";

type FieldValues = {
  email: string;
  password: string;
  full_name: string;
  username: string;
};

type FieldErrors = Partial<Record<keyof FieldValues, string>>;

const EMPTY_VALUES: FieldValues = {
  email: "",
  password: "",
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
    if (!values.full_name.trim()) {
      errors.full_name = "Full name is required.";
    }
    if (!values.username.trim()) {
      errors.username = "Username is required.";
    }
  }

  return errors;
}

export function AuthFormPanel() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signup");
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
        if (!prev[field]) {
          return prev;
        }
        const next = { ...prev };
        delete next[field];
        return next;
      });
    };
  }

  function switchMode(next: AuthMode) {
    setMode(next);
    setValues(EMPTY_VALUES);
    setErrors({});
    setFormError(null);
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

    router.push("/");
  }

  return (
    <div className="flex flex-1 flex-col justify-center p-8 sm:p-10 lg:p-16">
      <div className="mx-auto flex w-full max-w-md flex-col gap-6">
        <div className="flex flex-col gap-1 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-neutral-900">
            {isSignup ? "Join Us" : "Welcome back"}
          </h2>
          <p className="text-sm text-neutral-500">
            {isSignup
              ? "Create an account to get started."
              : "Log in to continue to your projects."}
          </p>
        </div>

        <form
          className="flex flex-col gap-4"
          onSubmit={handleSubmit}
          noValidate
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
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

          <AuthSubmitButton pending={pending}>Continue</AuthSubmitButton>
        </form>

        <p className="text-center text-xs text-neutral-500">
          {isSignup ? "Already have an account? " : "Don't have an account? "}
          <button
            type="button"
            onClick={() => switchMode(isSignup ? "login" : "signup")}
            className="font-medium text-neutral-900 underline underline-offset-2 transition hover:text-neutral-700"
          >
            {isSignup ? "Log in" : "Sign up"}
          </button>
        </p>

        <AuthLegal />
      </div>
    </div>
  );
}
