"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@mela/shared";
import { api, ApiError } from "@/lib/api";
import { Button, Field, Input } from "@/components/ui";

export default function LoginPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError("");
    try {
      await api.post("/auth/login", values);
      router.replace("/dashboard");
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : "Could not sign in");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-medium">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
          m
        </span>
        Mela
      </Link>

      <h1 className="hero-serif text-4xl">Welcome back.</h1>
      <p className="mt-2 text-sm text-muted">
        Sign in to manage your events, pages and registrations.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@organisation.com"
            {...register("email")}
          />
        </Field>

        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            {...register("password")}
          />
        </Field>

        {serverError ? (
          <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">{serverError}</p>
        ) : null}

        <Button type="submit" loading={isSubmitting} className="w-full">
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="font-medium text-ink underline underline-offset-4">
          Create an organisation account
        </Link>
      </p>

      <p className="mt-10 text-xs text-muted">
        Demo account: demo@mela.test / Demo@1234
      </p>
    </main>
  );
}
