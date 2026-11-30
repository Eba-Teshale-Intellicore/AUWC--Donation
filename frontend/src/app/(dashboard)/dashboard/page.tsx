"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import axios from "axios";
import LogoutButton from "@/app/(auth)/login/logoutButton";

import api, { initializeCsrf } from "@/lib/axios";

interface StaffUser {
  id: number;
  username: string;
  email: string;
  is_staff: boolean;
}

export default function DashboardPage() {
  const router = useRouter();

  const [user, setUser] = useState<StaffUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // useEffect(() => {
  //   let active = true;

  //   const checkAuthentication = async () => {
  //     try {
  //       // 1. Check current authenticated user
  //       const res = await api.get("/auth/me/");

  //       if (!active) return;

  //       setUser(res.data);
  //     } catch (error) {
  //       if (!axios.isAxiosError(error)) {
  //         if (active) {
  //           router.replace("/login");
  //         }
  //         return;
  //       }

  //       // 2. Try refreshing an expired access token
  //       if (error.response?.status === 401) {
  //         try {
  //           await initializeCsrf();
  //           await api.post("/auth/token/refresh/");

  //           // 3. Verify the new access token
  //           const res = await api.get("/auth/me/");

  //           if (!active) return;

  //           setUser(res.data);
  //         } catch {
  //           if (active) {
  //             router.replace("/login");
  //           }
  //         }
  //       } else {
  //         if (active) {
  //           router.replace("/login");
  //         }
  //       }
  //     } finally {
  //       if (active) {
  //         setIsLoading(false);
  //       }
  //     }
  //   };

  //   checkAuthentication();

  //   return () => {
  //     active = false;
  //   };
  // }, [router]);

  // if (isLoading) {
  //   return (
  //     <main className="flex min-h-screen items-center justify-center">
  //       <p className="text-zinc-900 dark:text-white">
  //         Verifying authentication...
  //       </p>
  //     </main>
  //   );
  // }

  // if (!user) {
  //   return null;
  // }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
          Overview <LogoutButton />
        </h2>

        <p className="mt-1 text-sm text-zinc-500 dark:text-white">
          Welcome to your donation platform administration. Welcome,{" "}
          {/* {user.username}!<strong>User ID:</strong> {user.id}
          <strong className="text-zinc-900 dark:text-white">Email:</strong>{" "}
          {user.email || "Not provided"}
          <strong>Staff access:</strong>{" "}
          {user.is_staff ? "Enabled" : "Disabled"} */}
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Total Donations</p>
          <h3 className="mt-3 text-3xl font-bold">0 ETB</h3>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Successful Donations</p>
          <h3 className="mt-3 text-3xl font-bold">0</h3>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Pending Donations</p>
          <h3 className="mt-3 text-3xl font-bold">0</h3>
        </div>
      </div>
    </div>
  );
}
