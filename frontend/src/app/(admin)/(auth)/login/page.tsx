"use client";

import React, { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import axios from "axios";
import { useRouter } from "next/navigation";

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

  return (
    <div className="flex min-h-screen w-full flex-col bg-zinc-100 dark:bg-black">
      <main className="flex w-full flex-1 flex-col items-center justify-center px-4 py-5 text-zinc-900 dark:text-white">
        <form
          onSubmit={handleSubmit}
          noValidate
          className="flex min-h-[350px] w-full max-w-md flex-col gap-5 rounded-2xl border border-amber-600 p-10 text-center"
        >
          <h1 className="text-2xl font-black">Login</h1>
          <div className="text-left">
            <div className="mt-4">
              <div className="w-full flex flex-col">
                <label htmlFor="username" className="mb-3 block font-bold">
                  Username
                </label>
                <input
                  id="username"
                  type="text"
                  autoComplete="username"
                  placeholder="Your username"
                  value={username}
                  required
                  aria-invalid={!!error.username}
                  aria-describedby={
                    error.username ? "username-error" : undefined
                  }
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setError((prev) => ({
                      ...prev,
                      username: undefined,
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-500 bg-transparent px-4 py-3 outline-none focus:border-amber-500"
                />

                {error.username && (
                  <p
                    id="username-error"
                    className="mt-2 text-sm font-medium text-red-600"
                  >
                    {error.username}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div className="text-left">
            <div className="mt-4 ">
              <div className="w-full flex flex-col">
                <label htmlFor="password" className="pb-3 block font-bold">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  placeholder="Your Password"
                  value={password}
                  required
                  aria-invalid={!!error.password}
                  aria-describedby={
                    error.password ? "password-error" : undefined
                  }
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError((prev) => ({
                      ...prev,
                      password: undefined,
                    }));
                  }}
                  className="w-full rounded-lg border border-gray-500 bg-transparent px-4 py-3 outline-none focus:border-amber-500"
                />
                {error.password && (
                  <p
                    id="password-error"
                    className="mt-2 text-sm font-medium text-red-600"
                  >
                    {error.password}
                  </p>
                )}
              </div>
            </div>
          </div>
          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-8 w-full rounded-lg bg-amber-900 px-6 py-4 font-bold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Logging in..." : "Login"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
