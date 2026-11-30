"use client";

import type { ReactNode } from "react";
import Link from "next/link";

import { UserRound } from "lucide-react";
import { useAuth } from "@/context/auth-context";
import { AuthProvider } from "@/context/auth-context";

const navigation = [
  {
    name: "Overview",
    href: "/dashboard",
  },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();
  if (isLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-zinc-900 dark:text-white">
          Verifying authentication...
        </p>
      </main>
    );
  }

  return (
    <AuthProvider>
      <div className="flex min-h-screen bg-zinc-100 dark:bg-black">
        {/* Sidebar */}
        <aside className="fixed inset-y-0 left-0 z-40 flex min-w-64 flex-col border-r border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          {/* Brand */}
          <div className="flex h-16 items-center border-b border-zinc-200 px-6 dark:border-zinc-800">
            <Link
              href="/dashboard"
              className="text-xl font-bold text-zinc-900 dark:text-white"
            >
              Donation Admin
            </Link>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-4 p-4">
            <p className="mb-4 px-3 text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-400">
              Workspace
            </p>

            {navigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="block rounded-lg bg-zinc-100 px-3 py-3 text-sm font-medium text-zinc-900 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-white dark:hover:bg-zinc-700"
              >
                {item.name}
              </Link>
            ))}
          </nav>

          {/* Footer */}
          <div className="border-t text-center border-zinc-200 p-4 dark:border-zinc-800">
            <Link
              href="/"
              className="block rounded-lg px-3 py-2 text-sm text-zinc-600 
            bg-zinc-100
            hover:bg-zinc-200 dark:text-zinc-300 
            dark:bg-zinc-800 
            dark:hover:bg-zinc-700"
            >
              Visit Website
            </Link>
          </div>
        </aside>

        {/* Main Dashboard Content */}
        <div className="ml-64 flex min-h-screen min-w-0 flex-1 flex-col">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-zinc-200 bg-white px-8 dark:border-zinc-800 dark:bg-zinc-900">
            <h1 className="text-lg font-semibold text-zinc-900 dark:text-white">
              Admin Dashboard
            </h1>

            <div>
              <UserRound
                size={20}
                className="text-zinc-500 dark:text-zinc-400"
              />
            </div>

            <span className="text-sm font-medium text-zinc-700 dark:text-zinc-200">
              {isLoading ? "Loading..." : (user?.username ?? "Unknown User")}
            </span>
          </header>

          {/* Page Content */}
          <main className="flex-1 p-8">{children}</main>
        </div>
      </div>
    </AuthProvider>
  );
}
