"use client";

import { useAuth } from "@/context/auth-context";
import LogoutButton from "@/app/(auth)/login/logoutButton";

export default function DashboardPage() {
  const { user, isLoading } = useAuth();

  // if (isLoading) {
  //   return <p>Verifying authentication...</p>;
  // }

  // if (!user) {
  //   return null;
  // }

  return (
    <div className="space-y-6">
      {/* Welcome Section */}
      <div>
        <div className="flex items-center justify-between">
          <h2 className="text-2xl font-bold text-zinc-900 dark:text-white">
            Overview
          </h2>

          <LogoutButton />
        </div>

        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Welcome to your donation platform administration,{" "}
          <strong>
            {isLoading ? "Admin Page..." : (user?.username ?? "Unknown User")}
          </strong>
          !
        </p>

        <div className="mt-4 space-y-2 text-sm text-zinc-600 dark:text-zinc-300">
          <p>
            <strong>User ID:</strong> {user?.id}
          </p>

          <p>
            <strong>Email:</strong> {user?.email || "Not provided"}
          </p>

          <p>
            <strong>Staff access:</strong>{" "}
            {user?.is_staff ? "Enabled" : "Disabled"}
          </p>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Total Donations</p>

          <h3 className="mt-3 text-3xl font-bold text-zinc-900 dark:text-white">
            0 ETB
          </h3>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Successful Donations</p>

          <h3 className="mt-3 text-3xl font-bold text-zinc-900 dark:text-white">
            0
          </h3>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-sm text-zinc-500">Pending Donations</p>

          <h3 className="mt-3 text-3xl font-bold text-zinc-900 dark:text-white">
            0
          </h3>
        </div>
      </div>
    </div>
  );
}
