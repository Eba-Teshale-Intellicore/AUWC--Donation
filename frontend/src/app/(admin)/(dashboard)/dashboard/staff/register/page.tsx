"use client";

import React, { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, UserPlus } from "lucide-react";

import api, { initializeCsrf } from "@/lib/axios";

// ---------------------------------------------
// 1. Validation schema
// ---------------------------------------------

const staffRegistrationSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(2, "Username must contain at least 2 characters.")
      .max(150, "Username cannot exceed 150 characters."),

    email: z.string().trim().email("Please enter a valid email address."),

    first_name: z
      .string()
      .trim()
      .min(2, "First name must contain at least 2 characters."),

    last_name: z
      .string()
      .trim()
      .min(2, "Last name must contain at least 2 characters."),

    password: z.string().min(8, "Password must contain at least 8 characters."),

    password_confirm: z.string().min(1, "Please confirm the password."),
  })
  .refine((data) => data.password === data.password_confirm, {
    message: "Passwords do not match.",
    path: ["password_confirm"],
  });

type StaffRegistrationData = z.infer<typeof staffRegistrationSchema>;

type FormErrors = Partial<Record<keyof StaffRegistrationData, string>>;

// ---------------------------------------------
// 2. Registration component
// ---------------------------------------------

export default function RegisterStaffPage() {
  const router = useRouter();

  // Form state
  const [formData, setFormData] = useState<StaffRegistrationData>({
    username: "",
    email: "",
    first_name: "",
    last_name: "",
    password: "",
    password_confirm: "",
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // -------------------------------------------
  // 3. Handle input changes
  // -------------------------------------------

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    const field = name as keyof StaffRegistrationData;

    setFormData((previous) => ({
      ...previous,
      [field]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [field]: undefined,
    }));
  };

  // -------------------------------------------
  // 4. Handle registration
  // -------------------------------------------

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Validate form
    const result = staffRegistrationSchema.safeParse(formData);

    if (!result.success) {
      const fieldErrors: FormErrors = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof StaffRegistrationData;

        if (field && !fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setErrors(fieldErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);

    try {
      // 1. Initialize CSRF protection
      await initializeCsrf();

      // 2. Prepare registration data
      const registrationData = {
        username: result.data.username,
        email: result.data.email.toLowerCase(),
        first_name: result.data.first_name,
        last_name: result.data.last_name,
        password: result.data.password,
        password_confirm: result.data.password_confirm,
      };

      // 3. Send registration request to Django
      await api.post("/staff/", registrationData);

      // 4. Notify successful registration
      toast.success("Staff account created successfully!");

      // 5. Return to Staff Directory
      router.replace("/dashboard/staff");
    } catch (error) {
      console.error("Staff registration error:", error);

      if (axios.isAxiosError(error)) {
        const responseData = error.response?.data;

        if (error.response?.status === 403) {
          toast.error("You do not have permission to register staff accounts.");
          return;
        }

        if (responseData && typeof responseData === "object") {
          const backendErrors: FormErrors = {};

          const fields: (keyof StaffRegistrationData)[] = [
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "password_confirm",
          ];

          fields.forEach((field) => {
            const message = responseData[field];

            if (Array.isArray(message) && message.length > 0) {
              backendErrors[field] = String(message[0]);
            } else if (typeof message === "string") {
              backendErrors[field] = message;
            }
          });

          setErrors(backendErrors);

          const generalMessage =
            responseData.detail ??
            responseData.non_field_errors?.[0] ??
            responseData.message;

          if (generalMessage) {
            toast.error(String(generalMessage));
          } else if (Object.keys(backendErrors).length > 0) {
            toast.error("Please correct the highlighted fields.");
          } else {
            toast.error("Unable to create the staff account.");
          }
        } else {
          toast.error("Unable to connect to the registration server.");
        }
      } else {
        toast.error("An unexpected error occurred.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  // -------------------------------------------
  // 5. Reusable input styling
  // -------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-zinc-400 bg-transparent px-4 py-3 text-zinc-900 outline-none transition placeholder:text-zinc-400 focus:border-amber-600 dark:border-zinc-700 dark:text-white";

  // -------------------------------------------
  // 6. User interface
  // -------------------------------------------

  return (
    <div className=" space-y-8">
      {/* mx-auto max-w-3xl */}
      {/* Page heading */}

      <section>
        <Link
          href="/dashboard/staff"
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-zinc-500 transition hover:text-zinc-400 dark:hover:text-zinc-400"
        >
          <ArrowLeft size={17} />
          Back
        </Link>

        <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
          Register New Staff
        </h1>

        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Create a new staff account and grant access to the Fellowship Fund
          dashboard.
        </p>
      </section>

      {/* Registration form */}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm max-w-4xl dark:border-zinc-800 dark:bg-zinc-900 sm:p-8"
      >
        {/* Form heading */}

        <div className="flex items-center gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-400">
            <UserPlus size={22} />
          </div>

          <div>
            <h2 className="font-bold text-zinc-900 dark:text-white">
              Staff Information
            </h2>

            <p className="mt-1 text-xs text-zinc-500">
              Enter the new staff member&apos;s details.
            </p>
          </div>
        </div>

        {/* Username */}

        <div>
          <label
            htmlFor="username"
            className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
          >
            Username
          </label>

          <input
            id="username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="Enter username"
            value={formData.username}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={!!errors.username}
            className={inputClass}
          />

          {errors.username && (
            <p className="mt-2 text-sm text-red-600">{errors.username}</p>
          )}
        </div>

        {/* Email */}

        <div>
          <label
            htmlFor="email"
            className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
          >
            Email Address
          </label>

          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="example@email.com"
            value={formData.email}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={!!errors.email}
            className={inputClass}
          />

          {errors.email && (
            <p className="mt-2 text-sm text-red-600">{errors.email}</p>
          )}
        </div>

        {/* First name and last name */}

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="first_name"
              className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
            >
              First Name
            </label>

            <input
              id="first_name"
              name="first_name"
              type="text"
              autoComplete="given-name"
              placeholder="First name"
              value={formData.first_name}
              onChange={handleChange}
              disabled={isSubmitting}
              aria-invalid={!!errors.first_name}
              className={inputClass}
            />

            {errors.first_name && (
              <p className="mt-2 text-sm text-red-600">{errors.first_name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="last_name"
              className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
            >
              Last Name
            </label>

            <input
              id="last_name"
              name="last_name"
              type="text"
              autoComplete="family-name"
              placeholder="Last name"
              value={formData.last_name}
              onChange={handleChange}
              disabled={isSubmitting}
              aria-invalid={!!errors.last_name}
              className={inputClass}
            />

            {errors.last_name && (
              <p className="mt-2 text-sm text-red-600">{errors.last_name}</p>
            )}
          </div>
        </div>

        {/* Password */}

        <div>
          <label
            htmlFor="password"
            className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
          >
            Password
          </label>

          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            value={formData.password}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={!!errors.password}
            className={inputClass}
          />

          {errors.password && (
            <p className="mt-2 text-sm text-red-600">{errors.password}</p>
          )}

          <p className="mt-2 text-xs text-zinc-500">
            Use a strong password. Django will also enforce its configured
            password validation rules.
          </p>
        </div>

        {/* Confirm password */}

        <div>
          <label
            htmlFor="password_confirm"
            className="mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200"
          >
            Confirm Password
          </label>

          <input
            id="password_confirm"
            name="password_confirm"
            type="password"
            autoComplete="new-password"
            placeholder="Confirm password"
            value={formData.password_confirm}
            onChange={handleChange}
            disabled={isSubmitting}
            aria-invalid={!!errors.password_confirm}
            className={inputClass}
          />

          {errors.password_confirm && (
            <p className="mt-2 text-sm text-red-600">
              {errors.password_confirm}
            </p>
          )}
        </div>

        {/* Account permissions notice */}

        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
          <p className="font-semibold">Account permissions</p>

          <p className="mt-1">
            This account will be created as an active staff member. Superuser
            privileges are not granted.
          </p>
        </div>

        {/* Submit */}

        <div className="flex flex-col-reverse gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800 sm:flex-row sm:justify-end">
          <Link
            href="/dashboard/staff"
            className="rounded-lg border border-zinc-300 px-6 py-3 text-center text-sm font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-amber-900 px-6 py-3 text-sm font-bold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <UserPlus size={17} />

            {isSubmitting ? "Creating Account..." : "Create Staff Account"}
          </button>
        </div>
      </form>
    </div>
  );
}
