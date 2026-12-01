"use client";

import React, { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import api, { initializeCsrf } from "@/lib/axios";

import { useAuth } from "@/context/auth-context";

// Validation schema
const loginSchema = z.object({
  username: z
    .string()
    .trim()
    .min(2, "Username must contain at least 2 characters"),

  password: z.string().min(8, "Password is required"),
});

type LoginData = z.infer<typeof loginSchema>;

export default function Login() {
  const router = useRouter();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<Partial<Record<keyof LoginData, string>>>(
    {},
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { setAuthenticatedUser } = useAuth();

  // Handle Login

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // Valiate Form
    const result = loginSchema.safeParse({
      username,
      password,
    });

    if (!result.success) {
      const fieldErrors: Partial<Record<keyof LoginData, string>> = {};

      result.error.issues.forEach((issue) => {
        const field = issue.path[0] as keyof LoginData;

        if (!fieldErrors[field]) {
          fieldErrors[field] = issue.message;
        }
      });

      setError(fieldErrors);
      return;
    }

    setError({});
    // Next: Send loginData to your Django API.
    const loginData: LoginData = {
      ...result.data,
    };
    setIsSubmitting(true);

    try {
      // 1. Initialize CSRF cookie
      // await api.get("/auth/csrf/");
      await initializeCsrf();

      // 2. Authenticate staff user(Send credentials to Django)
      await api.post("/auth/token/", loginData);

      // 3. Verify the authenticated session
      const userResponse = await api.get("/auth/me/");

      if (!userResponse.data.is_staff) {
        throw new Error("Staff access is required.");
      }

      // 4. Create this tab's session marker
      sessionStorage.setItem("staff_dashboard_session", "active");

      // 5. Update React authentication context
      setAuthenticatedUser(userResponse.data);

      // 6. Successful login
      toast.success("Login successful!");

      // 7. Navigate to dashboard
      router.replace("/dashboard");
    } catch (error) {
      console.error("Login error:", error);

      if (axios.isAxiosError(error)) {
        const message =
          error.response?.data?.detail ??
          error.response?.data?.message ??
          "Unable to connect to the login server.";

        toast.error(message);
      } else if (error instanceof Error) {
        toast.error(error.message);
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
  // -------------------------------------------
  // 1. Main layout
  // -------------------------------------------

  const containerClass =
    "flex min-h-screen w-full flex-col bg-white text-[#0B0B0C] dark:bg-[#0B0B0C] dark:text-white";

  const mainClass =
    "flex w-full flex-1 flex-col items-center justify-center px-4 py-5";

  // -------------------------------------------
  // 2. Login form card
  // -------------------------------------------

  const formClass =
    "w-full max-w-sm space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-[#141416] sm:p-8";

  // -------------------------------------------
  // 3. Form heading
  // -------------------------------------------

  const headingWrapperClass =
    "flex flex-col items-center gap-3 border-b border-zinc-200 pb-5 dark:border-zinc-800";

  const headingClass = "text-xl font-black text-[#0B0B0C] dark:text-white";

  const descriptionClass = "mt-1 text-xs text-zinc-500 dark:text-zinc-400";
  // -------------------------------------------
  // 4. Labels
  // -------------------------------------------

  const labelClass =
    "mb-2 block text-sm font-semibold text-zinc-800 dark:text-zinc-200";

  // -------------------------------------------
  // 5. Input fields
  // -------------------------------------------

  const inputClass =
    "w-full rounded-lg border border-[#E5D5EC] bg-white px-4 py-3 text-zinc-900 text-sm outline-none transition-colors bg-transparent transition-all duration-200 placeholder:text-zinc-400 focus:border-[#A56BB8] focus:ring-2 focus:ring-[#A56BB8]/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-white dark:placeholder:text-zinc-500 dark:focus:border-[#A56BB8]";
  // -------------------------------------------
  // 6. Validation errors
  // -------------------------------------------

  const errorClass = "mt-2 text-sm text-red-600 dark:text-red-400";
  // -------------------------------------------
  // 7. Primary button
  // -------------------------------------------

  const buttonClass =
    "group flex w-full items-center justify-center gap-2 rounded-xl bg-[#A56BB8] px-6 py-3.5 text-sm font-bold text-white shadow-[0_4px_20px_rgba(165,107,184,0.16)] transition-all duration-200 ease-out hover:bg-[#89539F] hover:shadow-[0_6px_24px_rgba(165,107,184,0.28)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A2D8] focus-visible:ring-offset-2 focus-visible:ring-offset-white dark:focus-visible:ring-offset-[#0B0B0C] disabled:cursor-not-allowed disabled:opacity-60 disabled:shadow-none";
  // -------------------------------------------
  // 8. Button icon
  // -------------------------------------------

  const buttonIconClass =
    "h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1";

  // -------------------------------------------
  // 9. Loading icon
  // -------------------------------------------

  const loadingIconClass = "h-5 w-5 animate-spin";

  return (
    <div className={containerClass}>
      <main className={mainClass}>
        <form onSubmit={handleSubmit} noValidate className={formClass}>
          {/* Form heading */}
          <div className={headingWrapperClass}>
            <h2 className={headingClass}>Login</h2>
            <p className={descriptionClass}>
              Welcome Back to AUWC managemant !!!
            </p>
          </div>
          <div>
            <label htmlFor="username" className={labelClass}>
              Username
            </label>
            <input
              id="username"
              name="username"
              type="text"
              autoComplete="username"
              placeholder="Enter username"
              value={username}
              required
              aria-invalid={!!error.username}
              aria-describedby={error.username ? "username-error" : undefined}
              onChange={(e) => {
                setUsername(e.target.value);
                setError((prev) => ({
                  ...prev,
                  username: undefined,
                }));
              }}
              className={inputClass}
            />
            {error.username && (
              <p id="username-error" className={errorClass}>
                {error.username}
              </p>
            )}
          </div>
          <div>
            <label htmlFor="password" className={labelClass}>
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Your Password"
              value={password}
              required
              aria-invalid={!!error.password}
              aria-describedby={error.password ? "password-error" : undefined}
              onChange={(e) => {
                setPassword(e.target.value);
                setError((prev) => ({
                  ...prev,
                  password: undefined,
                }));
              }}
              className={inputClass}
            />
            {error.password && (
              <p id="password-error" className={errorClass}>
                {error.password}
              </p>
            )}
          </div>
          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className={buttonClass}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className={loadingIconClass} />
                  <span>Signing in...</span>
                </>
              ) : (
                <>
                  <span>Sign in to Dashboard</span>
                  <ArrowRight className={buttonIconClass} strokeWidth={2.5} />
                </>
              )}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
