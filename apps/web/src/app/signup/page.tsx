"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signupSchema, type SignupInput } from "@mela/shared";
import { api, ApiError } from "@/lib/api";
import { Button, Field, Input, Textarea } from "@/components/ui";
import { ImageUpload } from "@/components/image-upload";
import { useToast } from "@/components/toast";

export default function SignupPage() {
  const router = useRouter();
  const toast = useToast();
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { orgName: "", email: "", phone: "", password: "", description: "" },
  });

  const onSubmit = async (values: SignupInput) => {
    setServerError("");

    try {
      await api.post("/auth/signup", { ...values, logoUrl: "" });

      if (logoFile) {
        let uploadedUrl = "";
        try {
          const { url } = await api.upload(logoFile);
          uploadedUrl = url;
          await api.patch("/auth/org", { logoUrl: url });
        } catch {
          // Do not leave the image behind if the logo could not be attached.
          if (uploadedUrl) {
            void api.del("/uploads", { url: uploadedUrl }).catch(() => undefined);
          }
          toast.error("Account created, but the logo could not be saved. You can add it from the organisation settings.");
          router.replace("/dashboard");
          return;
        }
      }

      router.replace("/dashboard");
    } catch (error) {
      setServerError(error instanceof ApiError ? error.message : "Could not create the account");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-xl flex-col justify-center px-5 py-12">
      <Link href="/" className="mb-10 inline-flex items-center gap-2 text-sm font-medium">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-cream">
          m
        </span>
        Mela
      </Link>

      <h1 className="hero-serif text-4xl">Start hosting.</h1>
      <p className="mt-2 text-sm text-muted">
        One account, unlimited events and a public page for each one.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Organisation name" htmlFor="orgName" error={errors.orgName?.message}>
            <Input id="orgName" placeholder="Lumen Events Collective" {...register("orgName")} />
          </Field>
          <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
            <Input id="phone" placeholder="+91 98100 10101" {...register("phone")} />
          </Field>
        </div>

        <Field label="Work email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" placeholder="team@yourorg.com" {...register("email")} />
        </Field>

        <Field
          label="Password"
          htmlFor="password"
          hint="At least 8 characters."
          error={errors.password?.message}
        >
          <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        </Field>

        <Field label="About the organisation" htmlFor="description" error={errors.description?.message}>
          <Textarea
            id="description"
            rows={3}
            placeholder="A student-run collective hosting technology and design events."
            {...register("description")}
          />
        </Field>

        <ImageUpload
          label="Logo (optional)"
          value=""
          file={logoFile}
          onSelect={setLogoFile}
          onRemove={() => setLogoFile(null)}
          hint="PNG, JPG or WebP, up to 5 MB. You can add this later too."
        />

        {serverError ? (
          <p className="rounded-md bg-accent-soft px-3 py-2 text-sm text-danger">{serverError}</p>
        ) : null}

        <Button type="submit" loading={isSubmitting} className="w-full">
          Create account
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-ink underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </main>
  );
}
